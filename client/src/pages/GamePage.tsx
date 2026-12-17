// Partie en cours : affiche l'écran qui correspond à la phase décidée par le serveur,
// avec une petite annonce animée à chaque changement de phase.
import { useEffect, useRef, useState } from 'react';
import type { GamePhase, PublicGame, RoomState } from '@atelier/shared';
import { sounds } from '../audio';
import { CreationPhase } from '../game/CreationPhase';
import { ParadePhase } from '../game/ParadePhase';
import { PodiumPhase } from '../game/PodiumPhase';
import { PowersPhase } from '../game/PowersPhase';
import { ResultsPhase } from '../game/ResultsPhase';
import { VotePhase } from '../game/VotePhase';
import { WaitingScreen } from '../game/WaitingScreen';
import { useGame } from '../net/game-connection';

/** Texte de l'annonce affichée au début de chaque phase. */
function announce(game: PublicGame): { title: string; subtitle?: string } | null {
  const titles: Partial<Record<GamePhase, { title: string; subtitle?: string }>> = {
    apparence: { title: `Manche ${game.round} / ${game.totalRounds}`, subtitle: game.theme },
    pouvoirs: { title: 'Phase Pouvoirs !', subtitle: 'Donne 2 capacités et 2 emotes à ton héros' },
    defile: { title: 'Le défilé commence !', subtitle: 'Qui a créé quoi ? Mystère…' },
    vote: { title: 'À vos votes !', subtitle: 'De 1 à 5 étoiles' },
  };
  return titles[game.phase] ?? null;
}

function PhaseBanner({ game }: { game: PublicGame }) {
  const key = `${game.round}-${game.phase}`;
  const last = useRef<string | null>(null);
  const [shown, setShown] = useState<{ key: string; title: string; subtitle?: string } | null>(null);

  useEffect(() => {
    if (last.current === key) return;
    const first = last.current === null;
    last.current = key;
    const a = announce(game);
    // Pas d'annonce si on arrive en pleine phase (rechargement de la page).
    if (!a || (first && game.endsAt !== null && game.endsAt - game.serverNow < 20000 && game.phase !== 'apparence')) return;
    sounds.phase();
    setShown({ key, ...a });
    const t = setTimeout(() => setShown(null), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!shown) return null;
  return (
    <div className="phase-banner" key={shown.key} aria-live="polite">
      <div className="phase-banner__inner">
        <strong>{shown.title}</strong>
        {shown.subtitle && <span>{shown.subtitle}</span>}
      </div>
    </div>
  );
}

export function GamePage({ room }: { room: RoomState }) {
  const net = useGame();
  const game = room.game!;
  const isHost = !!room.players.find((p) => p.id === net.myId)?.isHost;

  let screen;
  switch (game.phase) {
    case 'apparence':
      screen = game.spectating ? <WaitingScreen game={game} /> : <CreationPhase room={room} game={game} />;
      break;
    case 'pouvoirs':
      screen = game.spectating ? <WaitingScreen game={game} /> : <PowersPhase room={room} game={game} />;
      break;
    case 'defile':
      screen = <ParadePhase game={game} />;
      break;
    case 'vote':
      screen = game.spectating ? <WaitingScreen game={game} /> : <VotePhase game={game} />;
      break;
    case 'resultats':
      screen = <ResultsPhase room={room} game={game} isHost={isHost} />;
      break;
    case 'podium':
      screen = <PodiumPhase game={game} isHost={isHost} />;
      break;
  }
  return (
    <>
      {screen}
      <PhaseBanner game={game} />
    </>
  );
}
