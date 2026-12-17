// Compte à rebours synchronisé sur l'horloge du serveur.
import { useEffect, useState } from 'react';
import { useGame } from '../net/game-connection';

/**
 * Secondes restantes avant `endsAt` (mis à jour 4 fois par seconde).
 * `marginMs` retire une petite marge (le serveur laisse ~0,6 s de tolérance après la fin
 * de la création, pour recevoir le dernier envoi : on ne l'affiche pas).
 */
export function useCountdown(endsAt: number | null, marginMs = 0): number {
  const { serverNow } = useGame();
  const compute = () => (endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - marginMs - serverNow()) / 1000)));
  const [left, setLeft] = useState(compute);
  useEffect(() => {
    setLeft(compute());
    const t = setInterval(() => setLeft(compute()), 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);
  return left;
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
