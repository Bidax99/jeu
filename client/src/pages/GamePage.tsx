// Partie en cours : affiche l'écran qui correspond à la phase décidée par le serveur.
import type { RoomState } from '@atelier/shared';
import { CreationPhase } from '../game/CreationPhase';
import { ParadePhase } from '../game/ParadePhase';
import { PodiumPhase } from '../game/PodiumPhase';
import { PowersPlaceholder } from '../game/PowersPlaceholder';
import { ResultsPhase } from '../game/ResultsPhase';
import { VotePhase } from '../game/VotePhase';
import { WaitingScreen } from '../game/WaitingScreen';
import { useGame } from '../net/game-connection';

export function GamePage({ room }: { room: RoomState }) {
  const net = useGame();
  const game = room.game!;
  const isHost = !!room.players.find((p) => p.id === net.myId)?.isHost;

  switch (game.phase) {
    case 'apparence':
      return game.spectating ? <WaitingScreen game={game} /> : <CreationPhase room={room} game={game} />;
    case 'pouvoirs':
      return game.spectating ? <WaitingScreen game={game} /> : <PowersPlaceholder game={game} />;
    case 'defile':
      return <ParadePhase game={game} />;
    case 'vote':
      return game.spectating ? <WaitingScreen game={game} /> : <VotePhase game={game} />;
    case 'resultats':
      return <ResultsPhase room={room} game={game} isHost={isHost} />;
    case 'podium':
      return <PodiumPhase game={game} isHost={isHost} />;
  }
}
