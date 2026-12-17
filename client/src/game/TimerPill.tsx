// Le minuteur affiché en haut des écrans (devient rouge et pulse à la fin).
import { formatClock } from './useCountdown';

export function TimerPill({ seconds }: { seconds: number }) {
  const level = seconds <= 10 ? 'urgent' : seconds <= 30 ? 'warning' : '';
  return (
    <span className={`timer ${level ? `timer--${level}` : ''}`} role="timer">
      ⏱ {formatClock(seconds)}
    </span>
  );
}
