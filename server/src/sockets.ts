// Branche la logique du jeu sur Socket.IO : connexion, mot de passe, salles.
import type { Server, Socket } from 'socket.io';
import {
  AUTH_ERRORS,
  CreateRoomSchema,
  HandshakeAuthSchema,
  JoinRoomSchema,
  UpdateSettingsSchema,
  type Ack,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@atelier/shared';
import { AttemptLimiter, passwordMatches, SessionStore } from './auth.js';
import { RoomManager, type Room } from './rooms.js';

/** Données qu'on attache à chaque connexion après vérification. */
export interface SocketData {
  playerId: string;
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/** Temps laissé à un joueur déconnecté pour revenir avant de perdre sa place. */
export const RECONNECT_GRACE_MS = 30_000;

export function registerSockets(io: GameServer, password: string): void {
  const rooms = new RoomManager();
  const sessions = new SessionStore();
  const limiter = new AttemptLimiter();
  /** Connexion actuelle de chaque joueur (un seul onglet actif par joueur). */
  const socketOfPlayer = new Map<string, string>();
  /** Minuteurs de « délai de grâce » des joueurs déconnectés. */
  const graceTimers = new Map<string, NodeJS.Timeout>();

  /** Envoie l'état de la salle à tous ses joueurs. */
  const broadcastRoom = (room: Room | undefined) => {
    if (room) io.to(room.code).emit('room:state', rooms.toPublic(room));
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
      const fresh = sessions.create();
      socket.data.playerId = fresh.playerId;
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
        // La boucle de jeu (manches, timer, vote) arrive à l'étape 3.
        io.to(res.value.code).emit('notice', "Tout est prêt ! La boucle de jeu arrive à l'étape 3.");
        return { ok: true };
      }),
    );

    // ---------- 3. Déconnexion ----------
    socket.on('disconnect', () => {
      // Si un autre onglet a pris le relais, on ne touche à rien.
      if (socketOfPlayer.get(playerId) !== socket.id) return;
      socketOfPlayer.delete(playerId);
      const room = rooms.setConnected(playerId, false);
      if (!room) return;
      broadcastRoom(room);
      // On lui garde sa place un moment (le temps de recharger la page).
      graceTimers.set(
        playerId,
        setTimeout(() => {
          graceTimers.delete(playerId);
          broadcastRoom(rooms.removePlayer(playerId));
        }, RECONNECT_GRACE_MS),
      );
    });
  });
}
