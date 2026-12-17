// Protocole réseau : la liste des messages échangés par Socket.IO.
// Les deux côtés importent ce fichier, donc TypeScript vérifie que les noms
// et les données des messages correspondent exactement.
import { z } from 'zod';
import { NICKNAME_MAX, ROOM_CODE_LENGTH, type RoomSettings } from './game-rules.js';

// ---------- Données envoyées par le client (toujours vérifiées par le serveur) ----------

export const NicknameSchema = z
  .string()
  .trim()
  .min(1, 'Choisis un pseudo.')
  .max(NICKNAME_MAX, `Pseudo trop long (${NICKNAME_MAX} caractères max).`);

export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(ROOM_CODE_LENGTH, `Le code fait ${ROOM_CODE_LENGTH} lettres.`);

export const CreateRoomSchema = z.object({ nickname: NicknameSchema });
export const JoinRoomSchema = z.object({ nickname: NicknameSchema, code: RoomCodeSchema });
/** L'hôte peut envoyer seulement une partie des réglages. */
export const UpdateSettingsSchema = z.record(z.string(), z.unknown());

/** Ce que le client donne en se connectant (handshake Socket.IO). */
export const HandshakeAuthSchema = z.object({
  password: z.string().max(200),
  playerId: z.string().max(64).optional(),
  token: z.string().max(128).optional(),
  /**
   * true si l'identité vient du sessionStorage de cet onglet (rechargement de page) :
   * le serveur reprend alors la place même si une ancienne connexion traîne encore.
   * false si elle vient du localStorage (onglet rouvert) : le serveur ne la reprend
   * que si ce joueur n'est pas déjà connecté ailleurs (cas de plusieurs onglets).
   */
  takeover: z.boolean().optional(),
});
export type HandshakeAuth = z.infer<typeof HandshakeAuthSchema>;

// ---------- Données envoyées par le serveur ----------

export interface PublicPlayer {
  id: string;
  nickname: string;
  isHost: boolean;
  /** false si le joueur a perdu la connexion (il a quelques secondes pour revenir). */
  connected: boolean;
}

export type RoomPhase = 'lobby';

export interface RoomState {
  code: string;
  phase: RoomPhase;
  players: PublicPlayer[];
  settings: RoomSettings;
}

/** Identité du joueur, à garder dans le localStorage pour retrouver sa place. */
export interface SessionInfo {
  playerId: string;
  token: string;
}

/** Réponse standard d'une action : ok, ou un message d'erreur lisible. */
export type Ack = { ok: true } | { ok: false; error: string };

/** Erreur renvoyée au moment de la connexion si le mot de passe est faux. */
export const AUTH_ERRORS = {
  badPassword: 'MOT_DE_PASSE_INCORRECT',
  tooManyAttempts: 'TROP_DE_TENTATIVES',
} as const;

export interface ServerToClientEvents {
  session: (info: SessionInfo) => void;
  'room:state': (state: RoomState | null) => void;
  notice: (message: string) => void;
}

export interface ClientToServerEvents {
  'room:create': (data: unknown, ack: (res: Ack) => void) => void;
  'room:join': (data: unknown, ack: (res: Ack) => void) => void;
  'room:leave': (ack: (res: Ack) => void) => void;
  'room:settings': (data: unknown, ack: (res: Ack) => void) => void;
  'game:start': (ack: (res: Ack) => void) => void;
}
