// Petits outils partagés par les écrans de jeu.
import { CharacterDataSchema, DEFAULT_CHARACTER, type CharacterData, type RoomSettings, type RoundResult } from '@atelier/shared';

/** Une couleur stable par joueur, calculée à partir de son identifiant. */
export function playerColor(id: string): string {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return `hsl(${Math.abs(hash) % 360} 70% 62%)`;
}

/** Le personnage de l'atelier solo (s'il existe), pour bien démarrer la première manche. */
export function loadAtelierCharacter(): CharacterData {
  try {
    const parsed = CharacterDataSchema.safeParse(JSON.parse(localStorage.getItem('adh.atelier') ?? 'null'));
    if (parsed.success) return parsed.data;
  } catch {
    /* rien de sauvegardé */
  }
  return DEFAULT_CHARACTER;
}

/** Applique les règles de style de la partie (style imposé ou styles autorisés). */
export function withAllowedStyle(c: CharacterData, s: RoomSettings): CharacterData {
  if (s.styleMode === 'impose') return { ...c, style: s.imposedStyle };
  if (!s.allowedStyles.includes(c.style)) return { ...c, style: s.allowedStyles[0]! };
  return c;
}

/** Le meilleur personnage d'un joueur sur toute la partie (pour le podium). */
export function bestEntryOf(history: RoundResult[], playerId: string) {
  let best: RoundResult['entries'][number] | null = null;
  for (const round of history) {
    for (const e of round.entries) {
      if (e.playerId === playerId && (!best || e.points + e.bonus > best.points + best.bonus)) best = e;
    }
  }
  return best;
}

/** Affiche une moyenne d'étoiles : « 4,3 ». */
export function formatStars(avg: number): string {
  return avg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
