// Choisit la page à afficher selon l'état de la partie.
import { useEffect } from 'react';
import { useGame } from './net/game-connection';
import { Home } from './pages/Home';
import { Lobby } from './pages/Lobby';

export function App() {
  const { room, status, notice, clearNotice } = useGame();

  // Les petits messages disparaissent tout seuls après 4 secondes.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, 4000);
    return () => clearTimeout(t);
  }, [notice, clearNotice]);

  return (
    <div className="app">
      {status === 'offline' && <div className="banner">Connexion perdue… reconnexion en cours</div>}
      {room ? <Lobby room={room} /> : <Home />}
      {notice && (
        <div className="toast" role="status" onClick={clearNotice}>
          {notice}
        </div>
      )}
    </div>
  );
}
