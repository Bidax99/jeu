// Résultats de la manche : les auteurs sont révélés, avec les points gagnés.
import { useEffect } from 'react';
import type { PublicGame, RoomState } from '@atelier/shared';
import { sounds } from '../audio';
import { EmoteKeys, PlayerAvatar } from './LiveEmotes';
import { useGame } from '../net/game-connection';
import { Scoreboard } from './Scoreboard';
import { Stars } from './Stars';
import { TimerPill } from './TimerPill';
import { useCountdown } from './useCountdown';
import { formatStars, playerColor } from './util';

export function ResultsPhase({ room, game, isHost }: { room: RoomState; game: PublicGame; isHost: boolean }) {
  const net = useGame();
  const results = game.results ?? game.history[game.history.length - 1];
  const left = useCountdown(game.endsAt);
  const last = game.round >= game.totalRounds;

  useEffect(() => sounds.reveal(), []);
  if (!results) return null;

  return (
    <main className="results page">
      <header className="vote__head">
        <div>
          <h1>Résultats de la manche {results.round}</h1>
          <p className="hint">
            Thème : <strong>{results.theme}</strong>
          </p>
        </div>
        <TimerPill seconds={left} />
      </header>
      <div className="results__grid">
        <ol className="results__list">
          {results.entries.map((e, i) => (
            <li key={e.entryId} className={e.playerId === net.myId ? 'result result--me' : 'result'} style={{ animationDelay: `${i * 140}ms` }}>
              <span className="result__rank">{i + 1}</span>
              <PlayerAvatar playerId={e.playerId} character={e.character} focus="entier" background className="result__view" />
              <div className="result__info">
                <span className="result__name">
                  <span className="player__avatar player__avatar--small" style={{ background: playerColor(e.playerId) }}>
                    {e.nickname.charAt(0).toUpperCase()}
                  </span>
                  {e.nickname}
                </span>
                <span className="result__stars">
                  <Stars value={e.average} size="small" />
                  {e.votes > 0 ? `${formatStars(e.average)} (${e.votes} vote${e.votes > 1 ? 's' : ''})` : 'aucun vote'}
                </span>
              </div>
              <div className="result__points">
                <strong>+{e.points + e.bonus}</strong>
                {e.bonus > 0 && <span className="badge badge--gold">🏆 Meilleur perso +{e.bonus}</span>}
              </div>
            </li>
          ))}
        </ol>
        <Scoreboard scores={game.scores} myId={net.myId} title={`Classement après ${game.round} manche${game.round > 1 ? 's' : ''}`} />
      </div>
      <footer className="vote__footer">
        <EmoteKeys chosen={results.entries.find((e) => e.playerId === net.myId)?.character.emotes} />
        {isHost ? (
          <button className="btn btn--primary btn--big" onClick={() => void net.nextPhase()}>
            {last ? 'Voir le podium →' : 'Manche suivante →'}
          </button>
        ) : (
          <p className="hint">{last ? 'Le podium arrive…' : 'La manche suivante arrive…'}</p>
        )}
      </footer>
    </main>
  );
}
