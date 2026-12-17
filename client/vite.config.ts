import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, Vite (port 5173) transmet les messages temps réel
// au serveur du jeu (port 3000). On n'a donc qu'une seule adresse à ouvrir.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // accessible depuis les autres appareils du réseau
    port: 5173,
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
      '/api': { target: 'http://localhost:3000' },
    },
  },
});
