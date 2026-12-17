// Point d'entrée du serveur : Express (pages web) + Socket.IO (temps réel).
import { exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { loadConfig, ROOT_DIR } from './config.js';
import { registerSockets, type GameServer } from './sockets.js';

const config = loadConfig();
const app = express();
const httpServer = createServer(app);

// Socket.IO s'accroche au même serveur HTTP, donc au même port.
const io: GameServer = new Server(httpServer, {
  // On limite la taille des messages (un personnage = quelques Ko de JSON).
  maxHttpBufferSize: 100_000,
});
registerSockets(io, config.password);

// Une petite page de santé, pratique pour vérifier que le serveur tourne.
app.get('/api/sante', (_req, res) => {
  res.json({ ok: true });
});

// En mode « npm start », le serveur sert aussi le jeu compilé (client/dist).
const clientDist = resolve(ROOT_DIR, 'client', 'dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // Toute autre adresse renvoie la page du jeu.
  app.get('/{*chemin}', (_req, res) => {
    res.sendFile(resolve(clientDist, 'index.html'));
  });
}

// 0.0.0.0 = on accepte les connexions des autres appareils du réseau, pas seulement de ce PC.
// Message clair si le port est déjà pris (le jeu tourne sans doute déjà dans un autre terminal).
httpServer.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Le port ${config.port} est déjà utilisé.`);
    console.error('   Le jeu tourne peut-être déjà dans un autre terminal : ferme-le,');
    console.error('   ou choisis un autre port dans le fichier .env (par exemple PORT=3001).\n');
    process.exit(1);
  }
  throw err;
});

/** Ouvre le jeu dans le navigateur (demandé par « Lancer le jeu.bat »). */
function openBrowser(url: string) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {
    /* pas de navigateur : tant pis, l'adresse est affichée dans le terminal */
  });
}

httpServer.listen(config.port, '0.0.0.0', () => {
  if (process.env.OUVRIR_NAVIGATEUR === '1') openBrowser(`http://localhost:${config.port}`);
  console.log(`\n🎨 Atelier des Héros : serveur prêt sur le port ${config.port}`);
  console.log(`   Sur ce PC      : http://localhost:${config.port}`);
  for (const ip of localIps()) console.log(`   Pour tes amis  : http://${ip}:${config.port}`);
  if (!existsSync(clientDist)) {
    console.log('   (Mode développement : ouvre plutôt http://localhost:5173)');
  }
  console.log('');
});

/** Liste les adresses IPv4 de ce PC sur le réseau local (Wi-Fi, câble, Tailscale...). */
function localIps(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address);
}
