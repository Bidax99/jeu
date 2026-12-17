// Gestion des salles : création, codes à 4 lettres, joueurs, hôte et réglages.
// Ce fichier ne connaît pas Socket.IO : il ne fait que manipuler des données.
// C'est voulu, cela permet de le tester facilement avec Vitest.
import {
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  RoomSettingsSchema,
  type CharacterData,
  type RoomPhase,
  type RoomSettings,
  type RoomState,
} from '@atelier/shared';
import type { Game } from './game.js';

export interface Player {
  id: string;
  nickname: string;
  connected: boolean;
  /** Personnage montré dans le salon (vignette qui joue les emotes en direct). */
  avatar: CharacterData | null;
}

export interface Room {
  code: string;
  hostId: string;
  /** Joueurs dans l'ordre d'arrivée (le plus ancien d'abord). */
  players: Player[];
  settings: RoomSettings;
  phase: RoomPhase;
  /** La partie en cours (null au salon). */
  game: Game | null;
}

/** Résultat d'une action : soit ça marche, soit un message d'erreur pour le joueur. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

export class RoomManager {
  private rooms = new Map<string, Room>();
  /** Pour retrouver vite la salle d'un joueur. */
  private roomOfPlayer = new Map<string, string>();

  /** random() est injectable pour que les tests soient reproductibles. */
  constructor(private random: () => number = Math.random) {}

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  getRoomOfPlayer(playerId: string): Room | undefined {
    const code = this.roomOfPlayer.get(playerId);
    return code ? this.rooms.get(code) : undefined;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  /** Tire un code de 4 lettres qui n'est pas déjà utilisé. */
  private generateCode(): string {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(this.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    // 24^4 = 331 776 codes possibles : on n'arrive jamais ici en pratique.
    throw new Error('Impossible de trouver un code de salle libre.');
  }

  /** Si le pseudo est déjà pris dans la salle, on ajoute un numéro : « Léa », « Léa 2 »... */
  private uniqueNickname(room: Room, nickname: string): string {
    const taken = new Set(room.players.map((p) => p.nickname.toLowerCase()));
    if (!taken.has(nickname.toLowerCase())) return nickname;
    for (let n = 2; ; n++) {
      const candidate = `${nickname} ${n}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  createRoom(playerId: string, nickname: string): Result<Room> {
    if (this.roomOfPlayer.has(playerId)) return fail('Tu es déjà dans une salle.');
    const room: Room = {
      code: this.generateCode(),
      hostId: playerId,
      players: [{ id: playerId, nickname, connected: true, avatar: null }],
      // On copie les réglages par défaut pour ne jamais modifier l'original.
      settings: structuredClone(DEFAULT_SETTINGS),
      phase: 'lobby',
      game: null,
    };
    this.rooms.set(room.code, room);
    this.roomOfPlayer.set(playerId, room.code);
    return ok(room);
  }

  joinRoom(playerId: string, nickname: string, code: string): Result<Room> {
    if (this.roomOfPlayer.has(playerId)) return fail('Tu es déjà dans une salle.');
    const room = this.rooms.get(code);
    if (!room) return fail(`Aucune salle avec le code ${code}.`);
    if (room.players.length >= MAX_PLAYERS) return fail(`La salle est pleine (${MAX_PLAYERS} joueurs max).`);
    // Pendant une partie, le nouveau venu regarde, puis joue à partir de la manche suivante.
    room.players.push({ id: playerId, nickname: this.uniqueNickname(room, nickname), connected: true, avatar: null });
    this.roomOfPlayer.set(playerId, room.code);
    return ok(room);
  }

  /**
   * Retire un joueur de sa salle. Si c'était l'hôte, le rôle passe au joueur
   * connecté le plus ancien. Si la salle est vide, elle est supprimée.
   * Renvoie la salle (ou undefined si elle a disparu).
   */
  removePlayer(playerId: string): Room | undefined {
    const room = this.getRoomOfPlayer(playerId);
    if (!room) return undefined;
    room.players = room.players.filter((p) => p.id !== playerId);
    this.roomOfPlayer.delete(playerId);
    if (room.players.length === 0) {
      room.game?.destroy();
      this.rooms.delete(room.code);
      return undefined;
    }
    if (room.hostId === playerId) this.transferHost(room);
    return room;
  }

  /** Donne le rôle d'hôte au joueur connecté le plus ancien (ou au plus ancien tout court). */
  private transferHost(room: Room): void {
    const next = room.players.find((p) => p.connected) ?? room.players[0];
    if (next) room.hostId = next.id;
  }

  /** Marque un joueur connecté ou déconnecté (il garde sa place pendant un délai de grâce). */
  setConnected(playerId: string, connected: boolean): Room | undefined {
    const room = this.getRoomOfPlayer(playerId);
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player) return undefined;
    player.connected = connected;
    // Si l'hôte est déconnecté, on passe tout de suite le rôle à quelqu'un de présent.
    if (!connected && room.hostId === playerId && room.players.some((p) => p.connected)) {
      this.transferHost(room);
    }
    return room;
  }

  /** L'hôte modifie une partie des réglages. Tout est revérifié avec Zod. */
  updateSettings(playerId: string, changes: Record<string, unknown>): Result<Room> {
    const room = this.getRoomOfPlayer(playerId);
    if (!room) return fail("Tu n'es dans aucune salle.");
    if (room.hostId !== playerId) return fail("Seul l'hôte peut changer les réglages.");
    if (room.phase !== 'lobby') return fail('Les réglages se changent seulement dans le salon.');
    const parsed = RoomSettingsSchema.safeParse({ ...room.settings, ...changes });
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Réglages invalides.');
    room.settings = parsed.data;
    return ok(room);
  }

  /** Vérifie que l'hôte peut lancer la partie. */
  checkCanStart(playerId: string): Result<Room> {
    const room = this.getRoomOfPlayer(playerId);
    if (!room) return fail("Tu n'es dans aucune salle.");
    if (room.hostId !== playerId) return fail("Seul l'hôte peut lancer la partie.");
    if (room.phase !== 'lobby') return fail('La partie est déjà lancée.');
    const present = room.players.filter((p) => p.connected).length;
    if (present < MIN_PLAYERS) return fail(`Il faut au moins ${MIN_PLAYERS} joueurs connectés.`);
    if (room.players.length > MAX_PLAYERS) return fail(`${MAX_PLAYERS} joueurs maximum.`);
    return ok(room);
  }

  /** Retour au salon après une partie : on oublie la partie et les joueurs partis. */
  backToLobby(playerId: string): Result<Room> {
    const room = this.getRoomOfPlayer(playerId);
    if (!room) return fail("Tu n'es dans aucune salle.");
    if (room.hostId !== playerId) return fail("Seul l'hôte peut relancer.");
    room.game?.destroy();
    room.game = null;
    room.phase = 'lobby';
    for (const p of room.players.filter((pl) => !pl.connected)) this.removePlayer(p.id);
    return ok(room);
  }

  /** Change l'avatar d'un joueur (déjà validé par Zod). Renvoie la salle à rediffuser. */
  setAvatar(playerId: string, avatar: CharacterData): Room | null {
    const room = this.getRoomOfPlayer(playerId);
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player) return null;
    player.avatar = avatar;
    return room;
  }

  /** Version « publique » de la salle pour un joueur (sans aucun secret des autres). */
  toPublic(room: Room, forPlayerId = ''): RoomState {
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      game: room.game ? room.game.toPublic(forPlayerId) : null,
      players: room.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        isHost: p.id === room.hostId,
        connected: p.connected,
        // Pendant une partie, on n'envoie pas les avatars (ils pourraient trahir l'auteur d'un perso).
        avatar: room.phase === 'lobby' ? p.avatar : null,
      })),
    };
  }
}
