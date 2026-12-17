// Phase « Pouvoirs » : le joueur donne 2 capacités et choisit 2 emotes à son personnage.
// L'apparence est verrouillée (le serveur ignore tout changement d'apparence pendant cette phase).
import type { PublicGame, RoomState } from '@atelier/shared';
import { PowersEditor, withPowers } from '../powers/PowersEditor';
import { LOCK_GRACE_MS, RoundBar, useCountdownBeeps } from './CreationPhase';
import { useCharacterSync } from './useCharacterSync';
import { useCountdown } from './useCountdown';
import { loadAtelierCharacter, withAllowedStyle } from './util';

export function PowersPhase({ room, game }: { room: RoomState; game: PublicGame }) {
  const left = useCountdown(game.endsAt, LOCK_GRACE_MS);
  useCountdownBeeps(left);
  const { initial, onChange } = useCharacterSync(
    `adh.brouillon.${room.code}.${game.round}.pouvoirs`,
    () => withPowers(withAllowedStyle(game.myCharacter ?? loadAtelierCharacter(), room.settings)),
    left,
  );
  return <PowersEditor key={game.round} initial={initial} onChange={onChange} header={<RoundBar game={game} seconds={left} label="Phase 2 : Pouvoirs" />} />;
}
