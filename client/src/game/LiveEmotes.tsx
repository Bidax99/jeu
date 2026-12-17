// Emotes en direct : touches 1 à 4 (ou boutons) au salon, aux résultats et au podium.
// Le serveur les relaie à toute la salle (1 emote toutes les 3 s maximum par joueur),
// et la vignette du joueur la joue chez tout le monde.
import { memo, useEffect, useRef, useState } from 'react';
import { EMOTES, LIVE_EMOTE_COOLDOWN_MS, type CharacterData, type EmoteId } from '@atelier/shared';
import { EMOTE_ANIMATIONS, EMOTE_ICONS, liveEmotes } from '../anim/library';
import { CharacterView, type CharacterViewHandle } from '../components/CharacterView';
import { useGame } from '../net/game-connection';

/** Vignette animée d'un joueur, qui joue ses emotes en direct. */
export const PlayerAvatar = memo(function PlayerAvatar({
  playerId,
  character,
  className,
  focus = 'visage',
  background = false,
}: {
  playerId: string;
  character: CharacterData;
  className?: string;
  focus?: 'buste' | 'entier' | 'visage';
  background?: boolean;
}) {
  const { onEmote } = useGame();
  const view = useRef<CharacterViewHandle>(null);
  const [bubble, setBubble] = useState<{ emote: EmoteId; key: number } | null>(null);

  useEffect(
    () =>
      onEmote((id, emote) => {
        if (id !== playerId) return;
        view.current?.play(EMOTE_ANIMATIONS[emote]);
        setBubble({ emote, key: Date.now() });
      }),
    [onEmote, playerId],
  );

  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 2000);
    return () => clearTimeout(t);
  }, [bubble]);

  return (
    <div className={`live-avatar ${className ?? ''}`}>
      <CharacterView ref={view} character={character} focus={focus} background={background} animated still3d className="live-avatar__view" />
      {bubble && (
        <span className="live-avatar__bubble" key={bubble.key}>
          {EMOTE_ICONS[bubble.emote]}
        </span>
      )}
    </div>
  );
});

/** Barre des 4 emotes (touches 1 à 4) avec le temps de recharge. */
export function EmoteKeys({ chosen }: { chosen?: readonly EmoteId[] }) {
  const { sendEmote } = useGame();
  const list = liveEmotes(chosen);
  const [coolUntil, setCoolUntil] = useState(0);
  const [, force] = useState(0);
  const listRef = useRef(list);
  listRef.current = list;
  const coolRef = useRef(coolUntil);
  coolRef.current = coolUntil;

  const fire = (emote: EmoteId) => {
    if (Date.now() < coolRef.current) return;
    sendEmote(emote);
    setCoolUntil(Date.now() + LIVE_EMOTE_COOLDOWN_MS);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // On ignore les touches tapées dans un champ de texte.
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && listRef.current[n - 1]) fire(listRef.current[n - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rafraîchit l'affichage pendant la recharge.
  useEffect(() => {
    if (coolUntil <= Date.now()) return;
    const t = setInterval(() => force((x) => x + 1), 200);
    const end = setTimeout(() => clearInterval(t), coolUntil - Date.now() + 50);
    return () => {
      clearInterval(t);
      clearTimeout(end);
    };
  }, [coolUntil]);

  const cooling = coolUntil > Date.now();
  const progress = cooling ? (coolUntil - Date.now()) / LIVE_EMOTE_COOLDOWN_MS : 0;

  return (
    <div className="emote-keys" role="toolbar" aria-label="Emotes en direct">
      <span className="emote-keys__label">Emotes :</span>
      {list.map((id, i) => (
        <button key={id} className="emote-key" disabled={cooling} onClick={() => fire(id)} title={EMOTES.labels[id]}>
          <kbd>{i + 1}</kbd>
          <span className="emote-key__icon">{EMOTE_ICONS[id]}</span>
          <span className="emote-key__name">{EMOTES.labels[id]}</span>
        </button>
      ))}
      {cooling && <span className="emote-keys__cool" style={{ transform: `scaleX(${progress})` }} />}
    </div>
  );
}
