// Tests de la partie : phases, minuteur, verrouillage, votes et scores.
// On utilise une « fausse horloge » que l'on avance à la main.
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CHARACTER, DEFAULT_SETTINGS, type RoomSettings } from '@atelier/shared';
import { DURATIONS, Game, type Clock } from './game.js';

class FakeClock implements Clock {
  time = 1_000_000;
  private timers: { at: number; fn: () => void; id: number }[] = [];
  private nextId = 1;
  now() {
    return this.time;
  }
  setTimeout(fn: () => void, ms: number) {
    const id = this.nextId++;
    this.timers.push({ at: this.time + ms, fn, id });
    return id;
  }
  clearTimeout(id: unknown) {
    this.timers = this.timers.filter((t) => t.id !== id);
  }
  /** Avance le temps et déclenche les minuteurs arrivés à échéance. */
  advance(ms: number) {
    const target = this.time + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at);
      const next = this.timers[0];
      if (!next || next.at > target) break;
      this.timers.shift();
      this.time = next.at;
      next.fn();
    }
    this.time = target;
  }
}

function setup(overrides: Partial<RoomSettings> = {}) {
  const clock = new FakeClock();
  const players = [
    { id: 'a', nickname: 'Alice', connected: true },
    { id: 'b', nickname: 'Bob', connected: true },
    { id: 'c', nickname: 'Chloé', connected: true },
  ];
  const settings: RoomSettings = { ...DEFAULT_SETTINGS, rounds: 2, creationSeconds: 60, powersEnabled: false, ...overrides };
  let changes = 0;
  const game = new Game({ players: () => players, settings: () => settings, themes: () => ['Pirate', 'Fée'], changed: () => changes++ }, clock, () => 0.3);
  return { clock, game, players, settings, changes: () => changes };
}

const creation = (s: RoomSettings) => s.creationSeconds * 1000 + DURATIONS.lockGrace;

describe('Game', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
    ctx.game.start();
  });

  it('commence par la phase Apparence avec un thème et un minuteur', () => {
    expect(ctx.game.phase).toBe('apparence');
    expect(ctx.game.round).toBe(1);
    expect(['Pirate', 'Fée']).toContain(ctx.game.theme);
    expect(ctx.game.endsAt).toBe(ctx.clock.time + creation(ctx.settings));
  });

  it('passe au défilé quand le minuteur arrive à zéro, puis au vote', () => {
    ctx.clock.advance(creation(ctx.settings));
    expect(ctx.game.phase).toBe('defile');
    expect(ctx.game.entries).toHaveLength(3);
    ctx.clock.advance(DURATIONS.paradeEntry * 3);
    expect(ctx.game.phase).toBe('vote');
  });

  it('verrouille le personnage : les envois après la fin sont refusés', () => {
    const red = { ...DEFAULT_CHARACTER, face: { ...DEFAULT_CHARACTER.face, skin: '#ff0000' } };
    expect(ctx.game.submitCharacter('a', red)).toBe(true);
    ctx.clock.advance(creation(ctx.settings) - 1);
    ctx.clock.time += 2; // on dépasse la fin sans encore déclencher le minuteur
    const blue = { ...DEFAULT_CHARACTER, face: { ...DEFAULT_CHARACTER.face, skin: '#0000ff' } };
    expect(ctx.game.submitCharacter('a', blue)).toBe(false);
    ctx.clock.advance(10);
    expect(ctx.game.entries.find((e) => e.playerId === 'a')!.character.face.skin).toBe('#ff0000');
  });

  it('refuse un personnage invalide', () => {
    expect(ctx.game.submitCharacter('a', { version: 1, style: 'cartoon' })).toBe(false);
  });

  it('impose le style choisi par l’hôte', () => {
    ctx.settings.styleMode = 'impose';
    ctx.settings.imposedStyle = 'fantasy';
    ctx.game.submitCharacter('a', DEFAULT_CHARACTER);
    expect(ctx.game.characters.get('a')!.style).toBe('fantasy');
  });

  it('interdit de voter pour soi et termine le vote quand tout le monde a validé', () => {
    ctx.clock.advance(creation(ctx.settings) + DURATIONS.paradeEntry * 3);
    const id = (p: string) => ctx.game.entries.find((e) => e.playerId === p)!.entryId;
    expect(ctx.game.vote('a', { [id('a')]: 5 }, true)).toMatch(/propre/);
    expect(ctx.game.vote('a', { [id('b')]: 5, [id('c')]: 3 }, true)).toBeNull();
    expect(ctx.game.vote('b', { [id('a')]: 4, [id('c')]: 3 }, true)).toBeNull();
    expect(ctx.game.phase).toBe('vote');
    expect(ctx.game.vote('c', { [id('a')]: 4, [id('b')]: 5 }, true)).toBeNull();
    expect(ctx.game.phase).toBe('resultats');
    // Bob : (5 + 5) / 2 = 5 → 500 + 50 de bonus
    expect(ctx.game.scores.get('b')).toBe(550);
    expect(ctx.game.scores.get('a')).toBe(400);
    expect(ctx.game.scores.get('c')).toBe(300);
  });

  it('termine le vote au bout de 30 secondes même si personne n’a validé', () => {
    ctx.clock.advance(creation(ctx.settings) + DURATIONS.paradeEntry * 3);
    ctx.clock.advance(DURATIONS.vote);
    expect(ctx.game.phase).toBe('resultats');
    expect(ctx.game.history[0]!.entries.every((e) => e.points === 0)).toBe(true);
  });

  it('enchaîne les manches puis affiche le podium', () => {
    const roundTime = creation(ctx.settings) + DURATIONS.paradeEntry * 3 + DURATIONS.vote + DURATIONS.results;
    ctx.clock.advance(roundTime);
    expect(ctx.game.round).toBe(2);
    expect(ctx.game.phase).toBe('apparence');
    expect(ctx.game.theme).not.toBe(ctx.game.history[0]!.theme); // pas deux fois le même thème
    ctx.clock.advance(roundTime);
    expect(ctx.game.phase).toBe('podium');
    expect(ctx.game.history).toHaveLength(2);
  });

  it('garde les défilés anonymes', () => {
    ctx.clock.advance(creation(ctx.settings));
    const view = ctx.game.toPublic('a');
    expect(JSON.stringify(view.parade)).not.toContain('"playerId"');
  });

  it('ajoute la phase Pouvoirs quand elle est activée', () => {
    const c2 = setup({ powersEnabled: true, powersSeconds: 90 });
    c2.game.start();
    c2.clock.advance(creation(c2.settings));
    expect(c2.game.phase).toBe('pouvoirs');
    c2.clock.advance(90_000 + DURATIONS.lockGrace);
    expect(c2.game.phase).toBe('defile');
    expect(c2.game.toPublic('a').parade!.entryDuration).toBe(DURATIONS.paradeEntryWithPowers);
  });

  it('fait participer à la manche suivante un joueur arrivé en cours', () => {
    ctx.players.push({ id: 'd', nickname: 'Dan', connected: true });
    expect(ctx.game.toPublic('d').spectating).toBe(true);
    const roundTime = creation(ctx.settings) + DURATIONS.paradeEntry * 3 + DURATIONS.vote + DURATIONS.results;
    ctx.clock.advance(roundTime);
    expect(ctx.game.toPublic('d').spectating).toBe(false);
  });
});
