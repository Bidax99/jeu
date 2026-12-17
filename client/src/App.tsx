// Choisit la page à afficher selon l'état de la partie.
import { useEffect, useState } from 'react';
import { useGame } from './net/game-connection';
import { Atelier } from './pages/Atelier';
import { GamePage } from './pages/GamePage';
import { Home } from './pages/Home';
import { Lobby } from './pages/Lobby';

export function App() {
  const { room, status, notice, clearNotice } = useGame();
  // L'atelier solo s'ouvre avec l'adresse …/#atelier (pratique pour le garder en favori).
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Les petits messages disparaissent tout seuls après 4 secondes.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, 4000);
    return () => clearTimeout(t);
  }, [notice, clearNotice]);

  return (
    <div className="app">
      {status === 'offline' && <div className="banner">Connexion perdue… reconnexion en cours</div>}
      {room?.phase === 'partie' && room.game ? (
        <GamePage room={room} />
      ) : room ? (
        <Lobby room={room} />
      ) : hash === '#atelier' ? (
        <Atelier onBack={() => (window.location.hash = '')} />
      ) : (
        <Home />
      )}
      {notice && (
        <div className="toast" role="status" onClick={clearNotice}>
          {notice}
        </div>
      )}
    </div>
  );
}
