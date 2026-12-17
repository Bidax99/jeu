// Compile le serveur (et le code partagé) en un seul fichier JavaScript : dist/index.js.
// esbuild est très rapide et fonctionne pareil sous Windows, macOS et Linux.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Les bibliothèques installées par npm restent à part (elles sont dans node_modules).
  external: ['express', 'socket.io', 'zod'],
  sourcemap: true,
  logLevel: 'info',
});
