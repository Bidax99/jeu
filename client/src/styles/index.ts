// Registre des packs de style disponibles.
import type { StyleId, StylePack } from '@atelier/shared';
import { cartoonPack } from './cartoon';

/** Les packs déjà disponibles. Les autres styles arrivent à l'étape 4. */
export const STYLE_PACKS: Partial<Record<StyleId, StylePack>> = {
  cartoon: cartoonPack,
};

export function getStylePack(id: StyleId): StylePack {
  return STYLE_PACKS[id] ?? cartoonPack;
}
