// Écran d'attente : pour un joueur arrivé en cours de manche, ou pendant le vote s'il ne participe pas.
import type { PublicGame } from '@atelier/shared';
import { useGame } from '../net/game-connection';
import { Scoreboard } from './Scoreboard';
import { TimerPill } from './TimerPill';
import { useCountdown } from './useCountdown';

const PHASE_LABELS: Record<string, string> = {
  apparence: 'Les joueurs créent leur personnage',
  pouvoirs: 'Les joueurs choisissent leurs pouvoirs',
  vote: 'Les joueurs votent',
};

export function WaitingScreen({ game }: { game: PublicGame }) {
  const net = useGame();
  const left = useCountdown(game.endsAt, 600);
  return (
    <main className="page page--center waiting">
      <div className="card stack waiting__card">
        <div className="waiting__spinner" aria-hidden>
          🎨
        </div>
        <h1>Tu rejoins la prochaine manche !</h1>
        <p>
          {PHASE_LABELS[game.phase] ?? 'Manche en cours'} sur le thème <strong>{game.theme}</strong>.
        </p>
        <TimerPill seconds={left} />
      </div>
      {game.scores.length > 0 && <Scoreboard scores={game.scores} myId={net.myId} />}
    </main>
  );
}
