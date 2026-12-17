// Branche la logique du jeu sur Socket.IO : connexion, mot de passe, salles, partie.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Server, Socket } from 'socket.io';
import {
  AUTH_ERRORS,
  CharacterDataSchema,
  CreateRoomSchema,
  EmoteRequestSchema,
  HandshakeAuthSchema,
  JoinRoomSchema,
  LIVE_EMOTE_COOLDOWN_MS,
  UpdateSettingsSchema,
  VoteSchema,
  type Ack,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@atelier/shared';
import { AttemptLimiter, passwordMatches, SessionStore } from './auth.js';
import { ROOT_DIR } from './config.js';
import { Game } from './game.js';
import { RoomManager, type Room } from './rooms.js';

/** Données qu'on attache à chaque connexion après vérification. */
export interface SocketData {
  playerId: string;
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/** Temps laissé à un joueur déconnecté du salon pour revenir avant de perdre sa place. */
export const RECONNECT_GRACE_MS = 30_000;

const THEMES_FILE = resolve(ROOT_DIR, 'server', 'src', 'data', 'themes.json');

/** Lit la liste des thèmes à chaque partie : on peut modifier le fichier sans relancer le serveur. */
function loadThemes(): string[] {
  try {
    const data = JSON.parse(readFileSync(THEMES_FILE, 'utf8')) as { themes?: unknown };
    const list = Array.isArray(data.themes) ? data.themes.filter((t): t is string => typeof t === 'string' && t.trim() !== '') : [];
    if (list.length) return list;
  } catch (err) {
    console.error('⚠️  Impossible de lire themes.json :', err);
  }
  return ['Héros mystère'];
}

export function registerSockets(io: GameServer, password: string): void {
  const rooms = new RoomManager();
  const sessions = new SessionStore();
  const limiter = new AttemptLimiter();
  /** Connexion actuelle de chaque joueur (un seul onglet actif par joueur). */
  const socketOfPlayer = new Map<string, string>();
  /** Minuteurs de « délai de grâce » des joueurs déconnectés. */
  const graceTimers = new Map<string, NodeJS.Timeout>();
  /** Dernier changement d'avatar de chaque joueur (anti-spam). */
  const lastAvatar = new Map<string, number>();
  /** Dernière emote de chaque joueur (anti-spam). */
  const lastEmote = new Map<string, number>();

  /** Envoie l'état de la salle à chacun de ses joueurs (chacun reçoit sa propre version). */
  const broadcastRoom = (room: Room | undefined) => {
    if (!room) return;
    for (const p of room.players) {
      const socketId = socketOfPlayer.get(p.id);
      if (socketId) io.to(socketId).emit('room:state', rooms.toPublic(room, p.id));
    }
  };

  const startGame = (room: Room) => {
    room.phase = 'partie';
    room.game = new Game({
      players: () => room.players,
      settings: () => room.settings,
      themes: loadThemes,
      changed: () => broadcastRoom(room),
    });
    room.game.start();
    console.log(`🎬 Partie lancée dans la salle ${room.code}`);
  };

  // ---------- 1. Vérification du mot de passe, avant même d'accepter la connexion ----------
  io.use((socket, next) => {
    const ip = socket.handshake.address;
    if (limiter.isBlocked(ip)) return next(new Error(AUTH_ERRORS.tooManyAttempts));

    const auth = HandshakeAuthSchema.safeParse(socket.handshake.auth);
    if (!auth.success || !passwordMatches(auth.data.password, password)) {
      limiter.recordFailure(ip);
      return next(new Error(AUTH_ERRORS.badPassword));
    }
    limiter.recordSuccess(ip);

    // Le joueur revient-il avec une identité connue ?
    const { playerId, token, takeover } = auth.data;
    const known = sessions.isValid(playerId, token);
    const alreadyOnline = known && socketOfPlayer.has(playerId!);
    if (known && (takeover || !alreadyOnline)) {
      socket.data.playerId = playerId!;
    } else {
      // Nouvelle identité (premier passage, ou 2e onglet du même navigateur).
      socket.data.playerId = sessions.create().playerId;
    }
    next();
  });

  // ---------- 2. Une fois connecté ----------
  io.on('connection', (socket: GameSocket) => {
    const playerId = socket.data.playerId;

    // Si ce joueur avait un autre onglet ouvert, on ferme l'ancienne connexion.
    const previous = socketOfPlayer.get(playerId);
    if (previous && previous !== socket.id) {
      const old = io.sockets.sockets.get(previous);
      old?.emit('notice', 'Tu as ouvert le jeu dans un autre onglet.');
      old?.disconnect(true);
    }
    socketOfPlayer.set(playerId, socket.id);

    // On (re)donne au client son identité, pour qu'il la garde.
    socket.emit('session', { playerId, token: sessions.tokenOf(playerId) ?? '' });

    // Il était dans une salle ? On le remet dedans.
    clearTimeout(graceTimers.get(playerId));
    graceTimers.delete(playerId);
    const existing = rooms.setConnected(playerId, true);
    if (existing) {
      socket.join(existing.code);
      broadcastRoom(existing);
    } else {
      socket.emit('room:state', null);
    }

    // Petite fonction utilitaire : exécute une action et répond au client.
    const handle = (ack: unknown, action: () => Ack) => {
      const reply = typeof ack === 'function' ? (ack as (res: Ack) => void) : () => {};
      try {
        reply(action());
      } catch (err) {
        console.error(err);
        reply({ ok: false, error: 'Erreur interne du serveur.' });
      }
    };

    socket.on('room:create', (data, ack) =>
      handle(ack, () => {
        const parsed = CreateRoomSchema.safeParse(data);
        if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
        const res = rooms.createRoom(playerId, parsed.data.nickname);
        if (!res.ok) return res;
        socket.join(res.value.code);
        broadcastRoom(res.value);
        console.log(`🏠 Salle ${res.value.code} créée par ${parsed.data.nickname}`);
        return { ok: true };
      }),
    );

    socket.on('room:join', (data, ack) =>
      handle(ack, () => {
        const parsed = JoinRoomSchema.safeParse(data);
        if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
        const res = rooms.joinRoom(playerId, parsed.data.nickname, parsed.data.code);
        if (!res.ok) return res;
        socket.join(res.value.code);
        broadcastRoom(res.value);
        return { ok: true };
      }),
    );

    socket.on('room:leave', (ack) =>
      handle(ack, () => {
        const room = rooms.getRoomOfPlayer(playerId);
        if (room) socket.leave(room.code);
        broadcastRoom(rooms.removePlayer(playerId));
        socket.emit('room:state', null);
        return { ok: true };
      }),
    );

    socket.on('room:settings', (data, ack) =>
      handle(ack, () => {
        const parsed = UpdateSettingsSchema.safeParse(data);
        if (!parsed.success) return { ok: false, error: 'Réglages invalides.' };
        const res = rooms.updateSettings(playerId, parsed.data);
        if (!res.ok) return res;
        broadcastRoom(res.value);
        return { ok: true };
      }),
    );

    socket.on('game:start', (ack) =>
      handle(ack, () => {
        const res = rooms.checkCanStart(playerId);
        if (!res.ok) return res;
        startGame(res.value);
        return { ok: true };
      }),
    );

    // Envoi du personnage : pas de réponse (ça arrive toutes les 5 secondes).
    socket.on('game:character', (data) => {
      rooms.getRoomOfPlayer(playerId)?.game?.submitCharacter(playerId, data);
    });

    socket.on('game:vote', (data, ack) =>
      handle(ack, () => {
        const game = rooms.getRoomOfPlayer(playerId)?.game;
        if (!game) return { ok: false, error: 'Aucune partie en cours.' };
        const parsed = VoteSchema.safeParse(data);
        if (!parsed.success) return { ok: false, error: 'Vote invalide (1 à 5 étoiles).' };
        const error = game.vote(playerId, parsed.data.votes, parsed.data.done);
        return error ? { ok: false, error } : { ok: true };
      }),
    );

    socket.on('game:next', (ack) =>
      handle(ack, () => {
        const room = rooms.getRoomOfPlayer(playerId);
        if (!room?.game || room.hostId !== playerId) return { ok: false, error: "Seul l'hôte peut passer à la suite." };
        return room.game.skipResults() ? { ok: true } : { ok: false, error: 'Rien à passer pour le moment.' };
      }),
    );

    socket.on('game:replay', (ack) =>
      handle(ack, () => {
        const res = rooms.backToLobby(playerId);
        if (!res.ok) return res;
        broadcastRoom(res.value);
        return { ok: true };
      }),
    );

    socket.on('player:avatar', (data) => {
      const parsed = CharacterDataSchema.safeParse(data);
      if (!parsed.success) return;
      // Anti-spam : au plus un changement d'avatar par seconde.
      const now = Date.now();
      if (now - (lastAvatar.get(playerId) ?? 0) < 1000) return;
      lastAvatar.set(playerId, now);
      const room = rooms.setAvatar(playerId, parsed.data);
      if (room && room.phase === 'lobby') broadcastRoom(room);
    });

    socket.on('player:emote', (data) => {
      const room = rooms.getRoomOfPlayer(playerId);
      const parsed = EmoteRequestSchema.safeParse(data);
      if (!room || !parsed.success) return;
      // Les emotes en direct sont interdites pendant la création, le défilé et le vote (anonymat).
      const phase = room.game?.phase;
      if (room.phase === 'partie' && phase !== 'resultats' && phase !== 'podium') return;
      const now = Date.now();
      if (now - (lastEmote.get(playerId) ?? 0) < LIVE_EMOTE_COOLDOWN_MS) return;
      lastEmote.set(playerId, now);
      io.to(room.code).emit('player:emote', { playerId, emote: parsed.data.emote });
    });

    // ---------- 3. Déconnexion ----------
    socket.on('disconnect', () => {
      // Si un autre onglet a pris le relais, on ne touche à rien.
      if (socketOfPlayer.get(playerId) !== socket.id) return;
      socketOfPlayer.delete(playerId);
      const room = rooms.setConnected(playerId, false);
      if (!room) return;
      broadcastRoom(room);
      // Au salon, on lui garde sa place un moment (le temps de recharger la page).
      // Pendant une partie, il garde sa place jusqu'au retour au salon.
      graceTimers.set(
        playerId,
        setTimeout(() => {
          graceTimers.delete(playerId);
          const current = rooms.getRoomOfPlayer(playerId);
          if (current && current.phase === 'lobby') broadcastRoom(rooms.removePlayer(playerId));
        }, RECONNECT_GRACE_MS),
      );
    });
  });
}
