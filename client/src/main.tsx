// Démarrage de l'application React.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Polices incluses dans le projet (aucun téléchargement au lancement, ça marche hors ligne).
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import './styles.css';
import { App } from './App';
import { GameProvider } from './net/game-connection';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider>
      <App />
    </GameProvider>
  </StrictMode>,
);
