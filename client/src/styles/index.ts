// Registre des packs de style disponibles.
import type { StyleId, StylePack } from '@atelier/shared';
import { animePack } from './anime';
import { cartoonPack } from './cartoon';
import { fantasyPack } from './fantasy';
import { semiRealistePack } from './semi-realiste';
import { realiste3dPack } from './realiste-3d';

/** Tous les packs. Pour en ajouter un : créer son dossier, puis l'inscrire ici. */
export const STYLE_PACKS: Partial<Record<StyleId, StylePack>> = {
  cartoon: cartoonPack,
  anime: animePack,
  'semi-realiste': semiRealistePack,
  fantasy: fantasyPack,
  'realiste-3d': realiste3dPack,
};

export function getStylePack(id: StyleId): StylePack {
  return STYLE_PACKS[id] ?? cartoonPack;
}
