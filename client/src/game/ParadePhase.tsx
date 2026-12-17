// Défilé anonyme : les personnages entrent en scène un par un.
// Avec la phase Pouvoirs, chaque passage dure 15 s :
//   entrée → emote 1 → capacité 1 → capacité 2 → emote 2.
import { useEffect, useRef, useState } from 'react';
import { EMOTES, STYLE_NAMES, type Capacite, type EmoteId, type PublicGame } from '@atelier/shared';
import { EMOTE_ICONS } from '../anim/library';
import { sounds } from '../audio';
import { useGame } from '../net/game-connection';
import { capaciteIcon } from '../powers/icon';
import { PowerStage, type PowerStageHandle } from '../powers/PowerStage';

type Step = { at: number; kind: 'emote'; emote: EmoteId } | { at: number; kind: 'capacite'; cap: Capacite };

/** Programme du passage d'un personnage (en millisecondes depuis son entrée). */
function programme(emotes: EmoteId[], caps: Capacite[], long: boolean): Step[] {
  const steps: Step[] = [];
  if (!long) {
    if (emotes[0]) steps.push({ at: 3000, kind: 'emote', emote: emotes[0] });
    return steps;
  }
  if (emotes[0]) steps.push({ at: 2400, kind: 'emote', emote: emotes[0] });
  if (caps[0]) steps.push({ at: 5300, kind: 'capacite', cap: caps[0] });
  if (caps[1]) steps.push({ at: 8700, kind: 'capacite', cap: caps[1] });
  if (emotes[1]) steps.push({ at: 12100, kind: 'emote', emote: emotes[1] });
  return steps;
}

export function ParadePhase({ game }: { game: PublicGame }) {
  const { serverNow } = useGame();
  const parade = game.parade!;
  const entry = parade.entries[parade.index];
  const stage = useRef<PowerStageHandle>(null);
  const [caption, setCaption] = useState<Step | null>(null);

  useEffect(() => {
    if (!entry) return;
    sounds.whoosh();
    setCaption(null);
    const long = parade.entryDuration >= 12000;
    // Temps déjà écoulé dans ce passage (utile si on recharge la page en plein défilé).
    const elapsed = game.endsAt ? Math.max(0, parade.entryDuration - (game.endsAt - serverNow())) : 0;
    const timers = programme(entry.character.emotes, entry.character.capacites, long)
      .filter((s) => s.at >= elapsed - 500)
      .map((s) =>
        setTimeout(() => {
          setCaption(s);
          if (s.kind === 'emote') stage.current?.playEmote(s.emote);
          else stage.current?.playCapacite(s.cap);
        }, s.at - elapsed),
      );
    return () => {
      timers.forEach(clearTimeout);
      stage.current?.stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.entryId]);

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
        <PowerStage ref={stage} character={entry.character} className="parade__hero" />
        {caption && (
          <div className="parade__caption" key={caption.at}>
            {caption.kind === 'capacite' ? (
              <>
                <span className="parade__caption-icon" dangerouslySetInnerHTML={{ __html: capaciteIcon(caption.cap, 'cap') }} />
                <span>
                  <strong>{caption.cap.nom || 'Capacité mystère'}</strong>
                  {caption.cap.description && <small>{caption.cap.description}</small>}
                </span>
              </>
            ) : (
              <>
                <span className="parade__caption-emoji">{EMOTE_ICONS[caption.emote]}</span>
                <strong>{EMOTES.labels[caption.emote]}</strong>
              </>
            )}
          </div>
        )}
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
