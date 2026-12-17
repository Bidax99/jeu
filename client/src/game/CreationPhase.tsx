// Phase « Apparence » : l'éditeur, avec le thème imposé et le compte à rebours.
// Le personnage part au serveur toutes les 5 secondes (et une dernière fois juste avant la fin).
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { CharacterDataSchema, type CharacterData, type PublicGame, type RoomState } from '@atelier/shared';
import { sounds } from '../audio';
import { Editor } from '../editor/Editor';
import { useGame } from '../net/game-connection';
import { useCountdown } from './useCountdown';
import { TimerPill } from './TimerPill';
import { loadAtelierCharacter, withAllowedStyle } from './util';

export const LOCK_GRACE_MS = 600;
const SEND_EVERY_MS = 5000;

/** Joue les bips à 30 s et 10 s, et un petit tic les 5 dernières secondes. */
export function useCountdownBeeps(left: number) {
  const prev = useRef(left);
  useEffect(() => {
    const before = prev.current;
    prev.current = left;
    if (before === left) return;
    if (before > 30 && left <= 30 && left > 10) sounds.warning();
    else if (before > 10 && left <= 10 && left > 0) sounds.urgent();
    else if (left > 0 && left <= 5) sounds.tick();
    else if (before > 0 && left === 0) sounds.end();
  }, [left]);
}

function loadDraft(key: string): CharacterData | null {
  try {
    const parsed = CharacterDataSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function CreationPhase({ room, game }: { room: RoomState; game: PublicGame }) {
  const { sendCharacter } = useGame();
  const left = useCountdown(game.endsAt, LOCK_GRACE_MS);
  useCountdownBeeps(left);

  // Point de départ, dans l'ordre : le brouillon de cet onglet (rechargement en pleine manche),
  // le perso déjà envoyé au serveur (manche suivante), ou celui de l'atelier solo.
  const draftKey = `adh.brouillon.${room.code}.${game.round}`;
  const initial = useMemo(
    () => withAllowedStyle(loadDraft(draftKey) ?? game.myCharacter ?? loadAtelierCharacter(), room.settings),
    // On ne recalcule qu'au changement de manche (l'éditeur est recréé).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.round],
  );

  const latest = useRef<CharacterData>(initial);
  const dirty = useRef(true);
  const onChange = useCallback(
    (c: CharacterData) => {
      latest.current = c;
      dirty.current = true;
      try {
        sessionStorage.setItem(draftKey, JSON.stringify(c));
      } catch {
        /* stockage plein ou désactivé : pas grave */
      }
    },
    [draftKey],
  );

  const flush = useCallback(() => {
    if (!dirty.current) return;
    dirty.current = false;
    sendCharacter(latest.current);
  }, [sendCharacter]);

  // Envoi régulier + envoi immédiat au démarrage.
  useEffect(() => {
    flush();
    const t = setInterval(flush, SEND_EVERY_MS);
    // On envoie aussi quand l'onglet se ferme ou se recharge.
    window.addEventListener('pagehide', flush);
    return () => {
      clearInterval(t);
      window.removeEventListener('pagehide', flush);
      flush(); // dernier envoi en quittant la phase
    };
  }, [flush]);

  // Dernier envoi juste avant la fin du temps.
  useEffect(() => {
    if (left === 1) {
      dirty.current = true;
      flush();
    }
  }, [left, flush]);

  const allowed = room.settings.styleMode === 'impose' ? [room.settings.imposedStyle] : room.settings.allowedStyles;

  return (
    <Editor
      key={game.round}
      initial={initial}
      onChange={onChange}
      allowedStyles={allowed}
      header={
        <div className="round-bar">
          <span className="badge">
            Manche {game.round} / {game.totalRounds}
          </span>
          <div className="round-bar__theme">
            <small>Thème</small>
            <strong>{game.theme}</strong>
          </div>
          <TimerPill seconds={left} />
        </div>
      }
    />
  );
}
