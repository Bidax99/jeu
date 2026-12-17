// Lecture de la configuration (fichier .env à la racine du projet).
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Dossier racine du projet (celui qui contient package.json et .env). */
export const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface Config {
  password: string;
  port: number;
}

export function loadConfig(): Config {
  const envPath = resolve(ROOT_DIR, '.env');
  // Node sait lire un fichier .env tout seul depuis la version 20.12 : pas besoin de bibliothèque.
  if (existsSync(envPath)) process.loadEnvFile(envPath);

  const password = process.env.GAME_PASSWORD?.trim();
  if (!password) {
    console.error(
      '\n❌ Aucun mot de passe défini.\n' +
        '   Copie le fichier .env.example en .env (à la racine du projet),\n' +
        '   puis remplace « change-moi » par le mot de passe de ton choix.\n',
    );
    process.exit(1);
  }
  if (password === 'change-moi') {
    console.warn('⚠️  Le mot de passe est encore « change-moi » : pense à le changer dans .env.');
  }

  const port = Number(process.env.PORT ?? 3000);
  return { password, port: Number.isInteger(port) && port > 0 ? port : 3000 };
}
