// Vote : 1 à 5 étoiles pour chaque personnage, sauf le sien.
import { useEffect, useState } from 'react';
import type { PublicGame } from '@atelier/shared';
import { sounds } from '../audio';
import { CharacterView } from '../components/CharacterView';
import { capaciteIcon } from '../powers/icon';
import { useGame } from '../net/game-connection';
import { Stars } from './Stars';
import { TimerPill } from './TimerPill';
import { useCountdown } from './useCountdown';
import { useCountdownBeeps } from './CreationPhase';

export function VotePhase({ game }: { game: PublicGame }) {
  const net = useGame();
  const vote = game.vote!;
  const left = useCountdown(game.endsAt);
  useCountdownBeeps(left);
  // Copie locale des votes : l'écran réagit tout de suite, le serveur suit.
  const [mine, setMine] = useState<Record<string, number>>(vote.myVotes);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setMine(vote.myVotes), [vote.myVotes]);

  const others = vote.entries.filter((e) => e.entryId !== vote.myEntryId);
  const missing = others.filter((e) => !mine[e.entryId]).length;

  const send = async (votes: Record<string, number>, done: boolean) => {
    const res = await net.vote(votes, done);
    setError(res.ok ? null : res.error);
  };

  const rate = (entryId: string, stars: number) => {
    sounds.click();
    const next = { ...mine, [entryId]: stars };
    setMine(next);
    void send(next, false);
  };

  return (
    <main className="vote page">
      <header className="vote__head">
        <div>
          <h1>Vote !</h1>
          <p className="hint">
            Thème : <strong>{game.theme}</strong>. Note l’apparence (et les pouvoirs) de chaque personnage.
          </p>
        </div>
        <TimerPill seconds={left} />
      </header>
      <div className="vote__grid">
        {vote.entries.map((e, i) => {
          const own = e.entryId === vote.myEntryId;
          return (
            <article key={e.entryId} className={own ? 'vote-card vote-card--own' : 'vote-card'} style={{ animationDelay: `${i * 70}ms` }}>
              <CharacterView character={e.character} className="vote-card__view" />
              {e.character.capacites.length > 0 && (
                <ul className="vote-card__powers">
                  {e.character.capacites.map((cap, j) => (
                    <li key={j} title={cap.description}>
                      <span className="mini-icon" dangerouslySetInnerHTML={{ __html: capaciteIcon(cap, `v${i}${j}`) }} />
                      {cap.nom || 'Capacité'}
                    </li>
                  ))}
                </ul>
              )}
              {own ? (
                <p className="vote-card__own">C’est le tien !</p>
              ) : (
                <Stars value={mine[e.entryId] ?? 0} onChange={vote.done ? undefined : (n) => rate(e.entryId, n)} />
              )}
            </article>
          );
        })}
      </div>
      <footer className="vote__footer">
        {vote.done ? (
          <>
            <p>
              ✅ Votes envoyés ! En attente des autres ({vote.doneCount} / {vote.voterCount})
            </p>
            <button className="btn" onClick={() => void send(mine, false)}>
              Modifier mes votes
            </button>
          </>
        ) : (
          <>
            <button className="btn btn--primary btn--big" onClick={() => void send(mine, true)}>
              Valider mes votes
            </button>
            <p className="hint">
              {missing > 0 ? `Il reste ${missing} personnage${missing > 1 ? 's' : ''} à noter. ` : 'Tout est noté ! '}
              {vote.doneCount} / {vote.voterCount} joueurs ont validé.
            </p>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </footer>
    </main>
  );
}
