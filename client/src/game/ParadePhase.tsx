// Défilé anonyme : les personnages entrent en scène un par un.
import { useEffect } from 'react';
import type { PublicGame } from '@atelier/shared';
import { sounds } from '../audio';
import { CharacterView } from '../components/CharacterView';
import { STYLE_NAMES } from '@atelier/shared';

export function ParadePhase({ game }: { game: PublicGame }) {
  const parade = game.parade!;
  const entry = parade.entries[parade.index];

  useEffect(() => {
    sounds.whoosh();
  }, [parade.index]);

  if (!entry) return null;
  return (
    <main className="parade">
      <header className="parade__head">
        <span className="badge">
          Manche {game.round} / {game.totalRounds}
        </span>
        <h1 className="parade__theme">{game.theme}</h1>
        <span className="badge badge--muted">
          Personnage {parade.index + 1} / {parade.entries.length}
        </span>
      </header>
      <div className="parade__stage" key={entry.entryId}>
        <div className="parade__curtain parade__curtain--left" />
        <div className="parade__curtain parade__curtain--right" />
        <CharacterView character={entry.character} animated className="parade__hero" />
        <div className="parade__plate">
          <span>Qui l’a créé ? Mystère…</span>
          <small>Style {STYLE_NAMES[entry.character.style]}</small>
        </div>
        {/* Barre de progression : se vide pendant la durée de passage. */}
        <div className="parade__progress" style={{ animationDuration: `${parade.entryDuration}ms` }} />
      </div>
      <div className="parade__dots">
        {parade.entries.map((e, i) => (
          <span key={e.entryId} className={i < parade.index ? 'dot dot--done' : i === parade.index ? 'dot dot--on' : 'dot'} />
        ))}
      </div>
    </main>
  );
}
