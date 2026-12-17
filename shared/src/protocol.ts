// Protocole réseau : la liste des messages échangés par Socket.IO.
// Les deux côtés importent ce fichier, donc TypeScript vérifie que les noms
// et les données des messages correspondent exactement.
import { z } from 'zod';
import { EMOTES, type CharacterData, type EmoteId } from './character.js';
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
/** Votes : identifiant du perso → nombre d'étoiles (1 à 5). */
export const VoteSchema = z.object({
  votes: z.record(z.string().max(40), z.number().int().min(1).max(5)),
  done: z.boolean(),
});
export const EmoteRequestSchema = z.object({ emote: EMOTES.schema });
/** Délai minimum entre deux emotes en direct d'un même joueur. */
export const LIVE_EMOTE_COOLDOWN_MS = 3000;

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
  /** Son personnage, pour la vignette du salon (null pendant une partie). */
  avatar: CharacterData | null;
}

export type RoomPhase = 'lobby' | 'partie';

export type GamePhase = 'apparence' | 'pouvoirs' | 'defile' | 'vote' | 'resultats' | 'podium';

/** Un personnage présenté anonymement (défilé, vote). */
export interface AnonEntry {
  entryId: string;
  character: CharacterData;
}

/** Résultat d'un personnage à la fin d'une manche (auteurs révélés). */
export interface EntryResult {
  entryId: string;
  playerId: string;
  nickname: string;
  character: CharacterData;
  /** Moyenne des étoiles reçues (0 si aucun vote). */
  average: number;
  votes: number;
  points: number;
  bonus: number;
}

export interface RoundResult {
  round: number;
  theme: string;
  entries: EntryResult[];
}

export interface ScoreLine {
  playerId: string;
  nickname: string;
  total: number;
}

/** Ce que chaque joueur voit de la partie (personnalisé : chacun ne connaît que SON personnage). */
export interface PublicGame {
  round: number;
  totalRounds: number;
  theme: string;
  phase: GamePhase;
  /** Fin de la phase (horloge du serveur, en millisecondes). */
  endsAt: number | null;
  /** Heure du serveur au moment de l'envoi, pour corriger le décalage d'horloge. */
  serverNow: number;
  /** true si ce joueur attend la prochaine manche (arrivé en cours de partie). */
  spectating: boolean;
  /** Le dernier personnage envoyé par ce joueur (pour le retrouver après un rechargement). */
  myCharacter: CharacterData | null;
  parade?: { entries: AnonEntry[]; index: number; entryDuration: number };
  vote?: { entries: AnonEntry[]; myEntryId: string | null; myVotes: Record<string, number>; done: boolean; doneCount: number; voterCount: number };
  results?: RoundResult;
  scores: ScoreLine[];
  /** Toutes les manches terminées (pour la galerie de fin). */
  history: RoundResult[];
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  players: PublicPlayer[];
  settings: RoomSettings;
  game: PublicGame | null;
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
  /** Un joueur joue une emote en direct (salon, résultats, podium). */
  'player:emote': (data: { playerId: string; emote: EmoteId }) => void;
}

export interface ClientToServerEvents {
  'room:create': (data: unknown, ack: (res: Ack) => void) => void;
  'room:join': (data: unknown, ack: (res: Ack) => void) => void;
  'room:leave': (ack: (res: Ack) => void) => void;
  'room:settings': (data: unknown, ack: (res: Ack) => void) => void;
  'game:start': (ack: (res: Ack) => void) => void;
  /** Envoi du personnage en cours de création (toutes les 5 s). */
  'game:character': (data: unknown) => void;
  'game:vote': (data: unknown, ack: (res: Ack) => void) => void;
  /** L'hôte passe à la suite sans attendre la fin du minuteur (résultats). */
  'game:next': (ack: (res: Ack) => void) => void;
  /** Le joueur montre son personnage dans le salon (vignette animée). */
  'player:avatar': (data: unknown) => void;
  /** L'hôte ramène tout le monde au salon pour rejouer. */
  'game:replay': (ack: (res: Ack) => void) => void;
  'player:emote': (data: unknown) => void;
}
