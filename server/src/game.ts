// La partie : enchaînement des phases, minuteurs, personnages, votes et scores.
// Le serveur fait autorité : c'est lui qui décide quand une phase se termine.
//
//   apparence → (pouvoirs) → défilé → vote → résultats → manche suivante … → podium
//
// L'horloge est « injectée » : en vrai on utilise Date.now et setTimeout, et dans les
// tests une fausse horloge qu'on avance à la main (pas besoin d'attendre 3 minutes !).
import { randomBytes } from 'node:crypto';
import {
  CharacterDataSchema,
  DEFAULT_CHARACTER,
  type AnonEntry,
  type CharacterData,
  type GamePhase,
  type PublicGame,
  type RoomSettings,
  type RoundResult,
} from '@atelier/shared';
import { scoreRound } from './scoring.js';

export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as NodeJS.Timeout),
};

/** Durées fixes (en millisecondes). */
export const DURATIONS = {
  paradeEntry: 8_000,
  paradeEntryWithPowers: 15_000,
  vote: 30_000,
  results: 12_000,
  /** Petite marge après la fin de la création, pour recevoir les derniers envois. */
  lockGrace: 600,
};

/** Ce que la partie a besoin de savoir sur la salle. */
export interface GameHost {
  players(): { id: string; nickname: string; connected: boolean }[];
  settings(): RoomSettings;
  themes(): string[];
  /** Appelé à chaque changement : le serveur renvoie l'état à tout le monde. */
  changed(): void;
}

interface Entry {
  entryId: string;
  playerId: string;
  character: CharacterData;
}

export class Game {
  phase: GamePhase = 'apparence';
  round = 0;
  theme = '';
  endsAt: number | null = null;
  /** Joueurs qui participent à la manche en cours. */
  participants = new Set<string>();
  /** Dernier personnage reçu de chaque joueur (garde aussi celui des manches précédentes). */
  characters = new Map<string, CharacterData>();
  entries: Entry[] = [];
  paradeIndex = 0;
  votes = new Map<string, Record<string, number>>();
  doneVoters = new Set<string>();
  scores = new Map<string, number>();
  history: RoundResult[] = [];
  private usedThemes = new Set<string>();
  private timer: unknown = null;
  private random: () => number;

  constructor(
    private host: GameHost,
    private clock: Clock = realClock,
    random: () => number = Math.random,
  ) {
    this.random = random;
  }

  // ---------------------------------------------------------------------------
  // Enchaînement des phases
  // ---------------------------------------------------------------------------

  start() {
    this.startRound();
  }

  /** Arrête les minuteurs (fin de partie, salle supprimée...). */
  destroy() {
    if (this.timer) this.clock.clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(ms: number, next: () => void) {
    if (this.timer) this.clock.clearTimeout(this.timer);
    this.endsAt = this.clock.now() + ms;
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      next();
    }, ms);
  }

  private pickTheme(): string {
    const all = this.host.themes();
    let pool = all.filter((t) => !this.usedThemes.has(t));
    if (!pool.length) pool = all;
    const theme = pool[Math.floor(this.random() * pool.length)] ?? 'Héros mystère';
    this.usedThemes.add(theme);
    return theme;
  }

  private startRound() {
    this.round++;
    this.theme = this.pickTheme();
    this.phase = 'apparence';
    this.entries = [];
    this.votes.clear();
    this.doneVoters.clear();
    this.paradeIndex = 0;
    // Tous les joueurs présents dans la salle participent (y compris ceux arrivés pendant la manche précédente).
    this.participants = new Set(this.host.players().map((p) => p.id));
    for (const id of this.participants) if (!this.scores.has(id)) this.scores.set(id, 0);
    this.schedule(this.host.settings().creationSeconds * 1000 + DURATIONS.lockGrace, () => this.endCreation());
    this.host.changed();
  }

  private endCreation() {
    // La phase Pouvoirs s'ajoute ici quand elle est activée.
    if (this.host.settings().powersEnabled && this.phase === 'apparence') {
      this.phase = 'pouvoirs';
      this.schedule(this.host.settings().powersSeconds * 1000 + DURATIONS.lockGrace, () => this.startParade());
      this.host.changed();
      return;
    }
    this.startParade();
  }

  private paradeEntryDuration(): number {
    return this.host.settings().powersEnabled ? DURATIONS.paradeEntryWithPowers : DURATIONS.paradeEntry;
  }

  private startParade() {
    // On fige les personnages : le dernier état reçu de chaque participant.
    this.entries = [...this.participants].map((playerId) => ({
      entryId: randomBytes(6).toString('hex'),
      playerId,
      character: this.characters.get(playerId) ?? this.fallbackCharacter(),
    }));
    // Ordre aléatoire (mélange de Fisher-Yates), pour que l'ordre ne trahisse pas les auteurs.
    for (let i = this.entries.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [this.entries[i], this.entries[j]] = [this.entries[j]!, this.entries[i]!];
    }
    this.phase = 'defile';
    this.paradeIndex = 0;
    this.schedule(this.paradeEntryDuration(), () => this.nextParadeEntry());
    this.host.changed();
  }

  private nextParadeEntry() {
    this.paradeIndex++;
    if (this.paradeIndex >= this.entries.length) return this.startVote();
    this.schedule(this.paradeEntryDuration(), () => this.nextParadeEntry());
    this.host.changed();
  }

  private startVote() {
    this.phase = 'vote';
    this.schedule(DURATIONS.vote, () => this.endVote());
    this.host.changed();
  }

  private endVote() {
    const scored = scoreRound(this.entries, this.votes);
    const names = new Map(this.host.players().map((p) => [p.id, p.nickname]));
    const result: RoundResult = {
      round: this.round,
      theme: this.theme,
      entries: scored
        .map((s) => {
          const entry = this.entries.find((e) => e.entryId === s.entryId)!;
          this.scores.set(s.playerId, (this.scores.get(s.playerId) ?? 0) + s.points + s.bonus);
          return { ...s, nickname: names.get(s.playerId) ?? 'Joueur parti', character: entry.character };
        })
        .sort((a, b) => b.points + b.bonus - (a.points + a.bonus)),
    };
    this.history.push(result);
    this.phase = 'resultats';
    const last = this.round >= this.host.settings().rounds;
    this.schedule(DURATIONS.results, () => (last ? this.showPodium() : this.startRound()));
    this.host.changed();
  }

  private showPodium() {
    this.destroy();
    this.phase = 'podium';
    this.endsAt = null;
    this.host.changed();
  }

  /** L'hôte passe les résultats sans attendre. */
  skipResults(): boolean {
    if (this.phase !== 'resultats') return false;
    if (this.round >= this.host.settings().rounds) this.showPodium();
    else this.startRound();
    return true;
  }

  private fallbackCharacter(): CharacterData {
    const s = this.host.settings();
    return { ...DEFAULT_CHARACTER, style: s.styleMode === 'impose' ? s.imposedStyle : s.allowedStyles[0]! };
  }

  // ---------------------------------------------------------------------------
  // Actions des joueurs
  // ---------------------------------------------------------------------------

  /** Reçoit le personnage en cours de création. Refusé en dehors des phases de création. */
  submitCharacter(playerId: string, data: unknown): boolean {
    if (this.phase !== 'apparence' && this.phase !== 'pouvoirs') return false;
    if (!this.participants.has(playerId)) return false;
    // Trop tard (le minuteur est écoulé) : le dernier état reçu est verrouillé.
    if (this.endsAt !== null && this.clock.now() > this.endsAt) return false;
    const parsed = CharacterDataSchema.safeParse(data);
    if (!parsed.success) return false;
    const character = parsed.data;
    // On respecte les styles autorisés par l'hôte.
    const s = this.host.settings();
    if (s.styleMode === 'impose') character.style = s.imposedStyle;
    else if (!s.allowedStyles.includes(character.style)) character.style = s.allowedStyles[0]!;
    // Pendant la phase Apparence, on ignore les pouvoirs (et inversement), pour qu'on ne
    // puisse pas modifier l'apparence pendant la phase Pouvoirs.
    const previous = this.characters.get(playerId);
    if (this.phase === 'pouvoirs' && previous) {
      this.characters.set(playerId, { ...previous, capacites: character.capacites, emotes: character.emotes });
    } else {
      this.characters.set(playerId, character);
    }
    return true;
  }

  /** Enregistre les votes d'un joueur. `done` = il a fini (bouton « Valider »). */
  vote(playerId: string, ballot: Record<string, number>, done: boolean): string | null {
    if (this.phase !== 'vote') return "Ce n'est pas le moment de voter.";
    if (!this.participants.has(playerId)) return 'Tu participeras à la prochaine manche.';
    const mine = this.entries.find((e) => e.playerId === playerId)?.entryId;
    const clean: Record<string, number> = {};
    for (const [entryId, stars] of Object.entries(ballot)) {
      if (entryId === mine) return 'Tu ne peux pas voter pour ton propre personnage.';
      if (!this.entries.some((e) => e.entryId === entryId)) continue;
      clean[entryId] = stars;
    }
    this.votes.set(playerId, clean);
    if (done) this.doneVoters.add(playerId);
    else this.doneVoters.delete(playerId);
    // Tout le monde (de connecté) a validé : on n'attend pas la fin du minuteur.
    const connected = this.host.players().filter((p) => p.connected && this.participants.has(p.id));
    if (connected.length > 0 && connected.every((p) => this.doneVoters.has(p.id))) this.endVote();
    else this.host.changed();
    return null;
  }

  // ---------------------------------------------------------------------------
  // Ce que voit chaque joueur
  // ---------------------------------------------------------------------------

  toPublic(playerId: string): PublicGame {
    const anon = (e: Entry): AnonEntry => ({ entryId: e.entryId, character: e.character });
    const names = new Map(this.host.players().map((p) => [p.id, p.nickname]));
    const scores = [...this.scores.entries()]
      .filter(([id]) => names.has(id))
      .map(([id, total]) => ({ playerId: id, nickname: names.get(id)!, total }))
      .sort((a, b) => b.total - a.total);
    const voters = [...this.participants].filter((id) => this.host.players().some((p) => p.id === id && p.connected));

    const state: PublicGame = {
      round: this.round,
      totalRounds: this.host.settings().rounds,
      theme: this.theme,
      phase: this.phase,
      endsAt: this.endsAt,
      serverNow: this.clock.now(),
      spectating: !this.participants.has(playerId),
      myCharacter: this.characters.get(playerId) ?? null,
      scores,
      history: this.history,
    };
    if (this.phase === 'defile') {
      state.parade = { entries: this.entries.map(anon), index: this.paradeIndex, entryDuration: this.paradeEntryDuration() };
    }
    if (this.phase === 'vote') {
      state.vote = {
        entries: this.entries.map(anon),
        myEntryId: this.entries.find((e) => e.playerId === playerId)?.entryId ?? null,
        myVotes: this.votes.get(playerId) ?? {},
        done: this.doneVoters.has(playerId),
        doneCount: voters.filter((id) => this.doneVoters.has(id)).length,
        voterCount: voters.length,
      };
    }
    if (this.phase === 'resultats' || this.phase === 'podium') state.results = this.history[this.history.length - 1];
    return state;
  }
}
