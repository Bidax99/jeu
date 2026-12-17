// Connexion au serveur du jeu, partagée par toute l'application grâce à un « contexte » React.
// Les pages appellent useGame() pour lire l'état (salle, joueurs...) et envoyer des actions.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  AUTH_ERRORS,
  type Ack,
  type ClientToServerEvents,
  type RoomSettings,
  type RoomState,
  type ServerToClientEvents,
  type SessionInfo,
} from '@atelier/shared';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'offline';

// Clés de stockage dans le navigateur.
const KEY_SESSION = 'adh.session';
const KEY_PASSWORD = 'adh.password';
const KEY_NICKNAME = 'adh.nickname';

/**
 * Où garder l'identité du joueur ?
 * - sessionStorage : propre à chaque onglet, survit au rechargement. C'est ce qui permet
 *   de tester à plusieurs onglets sans qu'ils se « volent » la même identité.
 * - localStorage : partagé par tout le navigateur, survit à la fermeture de l'onglet.
 * On lit d'abord le premier, puis le second en secours.
 */
function readSession(): { info: SessionInfo; fromThisTab: boolean } | null {
  for (const [storage, fromThisTab] of [
    [sessionStorage, true],
    [localStorage, false],
  ] as const) {
    try {
      const raw = storage.getItem(KEY_SESSION);
      if (raw) return { info: JSON.parse(raw) as SessionInfo, fromThisTab };
    } catch {
      /* valeur abîmée : on l'ignore */
    }
  }
  return null;
}

function saveSession(info: SessionInfo) {
  const raw = JSON.stringify(info);
  sessionStorage.setItem(KEY_SESSION, raw);
  localStorage.setItem(KEY_SESSION, raw);
}

interface GameContextValue {
  status: ConnectionStatus;
  /** Message d'erreur de connexion (mot de passe faux...). */
  authError: string | null;
  /** Petit message à afficher (ex. « Tout est prêt ! »). */
  notice: string | null;
  clearNotice: () => void;
  room: RoomState | null;
  myId: string | null;
  savedNickname: string;
  hasSavedPassword: boolean;
  connect: (password: string) => void;
  forgetPassword: () => void;
  createRoom: (nickname: string) => Promise<Ack>;
  joinRoom: (nickname: string, code: string) => Promise<Ack>;
  leaveRoom: () => Promise<Ack>;
  updateSettings: (changes: Partial<RoomSettings>) => Promise<Ack>;
  startGame: () => Promise<Ack>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<GameSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [hasSavedPassword, setHasSavedPassword] = useState(() => !!localStorage.getItem(KEY_PASSWORD));

  const connect = useCallback((password: string) => {
    socketRef.current?.disconnect();
    setAuthError(null);
    setStatus('connecting');

    const socket: GameSocket = io({
      // auth est une fonction : elle est relue à chaque reconnexion automatique,
      // donc on renvoie toujours l'identité la plus récente.
      auth: (cb) => {
        const saved = readSession();
        cb({
          password,
          playerId: saved?.info.playerId,
          token: saved?.info.token,
          takeover: saved?.fromThisTab ?? false,
        });
      },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('connected');
      localStorage.setItem(KEY_PASSWORD, password);
      setHasSavedPassword(true);
    });
    socket.on('connect_error', (err) => {
      if (err.message === AUTH_ERRORS.badPassword || err.message === AUTH_ERRORS.tooManyAttempts) {
        // Mauvais mot de passe : inutile de réessayer en boucle.
        socket.disconnect();
        localStorage.removeItem(KEY_PASSWORD);
        setHasSavedPassword(false);
        setStatus('idle');
        setAuthError(
          err.message === AUTH_ERRORS.badPassword
            ? 'Mot de passe incorrect.'
            : 'Trop de tentatives. Patiente une minute avant de réessayer.',
        );
      } else {
        // Serveur injoignable : Socket.IO réessaie tout seul.
        setStatus('offline');
      }
    });
    socket.on('disconnect', () => setStatus((s) => (s === 'idle' ? s : 'offline')));
    socket.on('session', (info) => {
      saveSession(info);
      setMyId(info.playerId);
    });
    socket.on('room:state', (state) => setRoom(state));
    socket.on('notice', (message) => setNotice(message));
  }, []);

  // Si un mot de passe est déjà enregistré, on se reconnecte tout seul au chargement.
  useEffect(() => {
    const saved = localStorage.getItem(KEY_PASSWORD);
    if (saved) connect(saved);
    return () => {
      socketRef.current?.disconnect();
    };
  }, [connect]);

  /** Envoie une action au serveur et attend sa réponse (avec un délai maximum). */
  const send = useCallback((emit: (socket: GameSocket, ack: (res: Ack) => void) => void): Promise<Ack> => {
    const socket = socketRef.current;
    if (!socket?.connected) return Promise.resolve({ ok: false, error: 'Pas connecté au serveur.' });
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, error: 'Le serveur ne répond pas.' }), 5000);
      emit(socket, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
    });
  }, []);

  const value = useMemo<GameContextValue>(
    () => ({
      status,
      authError,
      notice,
      clearNotice: () => setNotice(null),
      room,
      myId,
      savedNickname: localStorage.getItem(KEY_NICKNAME) ?? '',
      hasSavedPassword,
      connect,
      forgetPassword: () => {
        socketRef.current?.disconnect();
        localStorage.removeItem(KEY_PASSWORD);
        setHasSavedPassword(false);
        setStatus('idle');
        setRoom(null);
      },
      createRoom: (nickname) => {
        localStorage.setItem(KEY_NICKNAME, nickname);
        return send((s, ack) => s.emit('room:create', { nickname }, ack));
      },
      joinRoom: (nickname, code) => {
        localStorage.setItem(KEY_NICKNAME, nickname);
        return send((s, ack) => s.emit('room:join', { nickname, code }, ack));
      },
      leaveRoom: () => send((s, ack) => s.emit('room:leave', ack)),
      updateSettings: (changes) => send((s, ack) => s.emit('room:settings', changes, ack)),
      startGame: () => send((s, ack) => s.emit('game:start', ack)),
    }),
    [status, authError, notice, room, myId, hasSavedPassword, connect, send],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame() doit être utilisé dans <GameProvider>.');
  return ctx;
}
