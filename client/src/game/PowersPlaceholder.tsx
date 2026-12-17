// Phase « Pouvoirs » (version provisoire de l'étape 3 : l'éditeur complet arrive à l'étape 5).
import type { PublicGame } from '@atelier/shared';
import { CharacterView } from '../components/CharacterView';
import { TimerPill } from './TimerPill';
import { useCountdown } from './useCountdown';
import { LOCK_GRACE_MS, useCountdownBeeps } from './CreationPhase';

export function PowersPlaceholder({ game }: { game: PublicGame }) {
  const left = useCountdown(game.endsAt, LOCK_GRACE_MS);
  useCountdownBeeps(left);
  return (
    <main className="page page--center waiting">
      <div className="card stack waiting__card">
        <h1>Phase Pouvoirs</h1>
        <p>L’éditeur de capacités arrive bientôt. Ton personnage est enregistré !</p>
        {game.myCharacter && <CharacterView character={game.myCharacter} animated className="waiting__hero" />}
        <TimerPill seconds={left} />
      </div>
    </main>
  );
}
