// Phase « Apparence » : l'éditeur, avec le thème imposé et le compte à rebours.
// Le personnage part au serveur toutes les 5 secondes (et une dernière fois juste avant la fin).
import { useEffect, useRef } from 'react';
import type { PublicGame, RoomState } from '@atelier/shared';
import { sounds } from '../audio';
import { Editor } from '../editor/Editor';
import { TimerPill } from './TimerPill';
import { useCharacterSync } from './useCharacterSync';
import { useCountdown } from './useCountdown';
import { loadAtelierCharacter, withAllowedStyle } from './util';

export const LOCK_GRACE_MS = 600;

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

/** Barre du haut pendant la création : manche, thème, minuteur. */
export function RoundBar({ game, seconds, label }: { game: PublicGame; seconds: number; label?: string }) {
  return (
    <div className="round-bar">
      <span className="badge">
        Manche {game.round} / {game.totalRounds}
      </span>
      {label && <span className="badge badge--magic">{label}</span>}
      <div className="round-bar__theme">
        <small>Thème</small>
        <strong>{game.theme}</strong>
      </div>
      <TimerPill seconds={seconds} />
    </div>
  );
}

export function CreationPhase({ room, game }: { room: RoomState; game: PublicGame }) {
  const left = useCountdown(game.endsAt, LOCK_GRACE_MS);
  useCountdownBeeps(left);
  // Point de départ, dans l'ordre : le brouillon de cet onglet (rechargement en pleine manche),
  // le perso déjà envoyé au serveur (manche suivante), ou celui de l'atelier solo.
  const { initial, onChange } = useCharacterSync(
    `adh.brouillon.${room.code}.${game.round}.apparence`,
    () => withAllowedStyle(game.myCharacter ?? loadAtelierCharacter(), room.settings),
    left,
  );
  const allowed = room.settings.styleMode === 'impose' ? [room.settings.imposedStyle] : room.settings.allowedStyles;

  return (
    <Editor
      key={game.round}
      initial={withAllowedStyle(initial, room.settings)}
      onChange={onChange}
      allowedStyles={allowed}
      header={<RoundBar game={game} seconds={left} label={room.settings.powersEnabled ? 'Phase 1 : Apparence' : undefined} />}
    />
  );
}
