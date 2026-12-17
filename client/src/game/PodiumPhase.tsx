// Fin de partie : podium des 3 meilleurs, galerie de toutes les créations, export PNG, rejouer.
import { useEffect, useState } from 'react';
import type { PublicGame } from '@atelier/shared';
import { sounds } from '../audio';
import { CharacterView } from '../components/CharacterView';
import { useGame } from '../net/game-connection';
import { downloadCharacterPng } from './png';
import { EmoteKeys, PlayerAvatar } from './LiveEmotes';
import { Scoreboard } from './Scoreboard';
import { bestEntryOf, playerColor } from './util';

const PLACES = ['🥇', '🥈', '🥉'];

export function PodiumPhase({ game, isHost }: { game: PublicGame; isHost: boolean }) {
  const net = useGame();
  const [busy, setBusy] = useState(false);
  useEffect(() => sounds.fanfare(), []);

  const top = game.scores.slice(0, 3);
  // Ordre d'affichage classique d'un podium : 2e, 1er, 3e.
  const order = [1, 0, 2].filter((i) => top[i]);
  const myEntries = game.history.flatMap((r) => r.entries.filter((e) => e.playerId === net.myId).map((e) => ({ ...e, theme: r.theme, round: r.round })));

  const download = async (index: number) => {
    const e = myEntries[index];
    if (!e) return;
    setBusy(true);
    try {
      await downloadCharacterPng(e.character, `atelier-des-heros-manche${e.round}-${e.theme}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="podium page">
      <h1 className="podium__title">Fin de la partie !</h1>
      <div className="podium__stage">
        {order.map((i) => {
          const s = top[i]!;
          const best = bestEntryOf(game.history, s.playerId);
          return (
            <div key={s.playerId} className={`podium__place podium__place--${i + 1}`} style={{ animationDelay: `${(2 - i) * 350}ms` }}>
              {best && <PlayerAvatar playerId={s.playerId} character={best.character} focus="entier" className="podium__hero" />}
              <div className="podium__block">
                <span className="podium__medal">{PLACES[i]}</span>
                <strong>{s.nickname}</strong>
                <span>{s.total} pts</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="podium__actions">
        <EmoteKeys chosen={myEntries[myEntries.length - 1]?.character.emotes} />
        {myEntries.length > 0 && (
          <div className="podium__downloads">
            <span>Télécharger mon perso en PNG :</span>
            {myEntries.map((e, i) => (
              <button key={e.entryId} className="btn btn--small" disabled={busy} onClick={() => void download(i)} title={e.theme}>
                ⬇ Manche {e.round}
              </button>
            ))}
          </div>
        )}
        {isHost ? (
          <button className="btn btn--primary btn--big" onClick={() => void net.replay()}>
            🔁 Rejouer
          </button>
        ) : (
          <p className="hint">L’hôte peut relancer une partie avec « Rejouer ».</p>
        )}
        <button className="btn btn--ghost" onClick={() => void net.leaveRoom()}>
          Quitter la salle
        </button>
      </div>

      <div className="podium__bottom">
        <Scoreboard scores={game.scores} myId={net.myId} title="Classement final" />
        <section className="card gallery">
          <h2>Galerie</h2>
          {game.history.map((round) => (
            <div key={round.round} className="gallery__round">
              <h3>
                Manche {round.round} : {round.theme}
              </h3>
              <div className="gallery__row">
                {round.entries.map((e) => (
                  <figure key={e.entryId} className="gallery__item">
                    <CharacterView character={e.character} className="gallery__view" />
                    <figcaption>
                      <span className="player__dot" style={{ background: playerColor(e.playerId) }} />
                      {e.nickname} · {e.points + e.bonus} pts
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
