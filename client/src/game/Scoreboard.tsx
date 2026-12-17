// Classement cumulé de la partie.
import type { ScoreLine } from '@atelier/shared';
import { playerColor } from './util';

export function Scoreboard({ scores, myId, title = 'Classement' }: { scores: ScoreLine[]; myId: string | null; title?: string }) {
  return (
    <section className="card scoreboard">
      <h2>{title}</h2>
      <ol>
        {scores.map((s, i) => (
          <li key={s.playerId} className={s.playerId === myId ? 'scoreboard__me' : ''}>
            <span className="scoreboard__rank">{i + 1}</span>
            <span className="player__avatar player__avatar--small" style={{ background: playerColor(s.playerId) }}>
              {s.nickname.charAt(0).toUpperCase()}
            </span>
            <span className="scoreboard__name">{s.nickname}</span>
            <strong className="scoreboard__total">{s.total}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}
