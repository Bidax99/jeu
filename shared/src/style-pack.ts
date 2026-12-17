// Interface commune de tous les packs de style.
// Chaque pack (client/src/styles/<nom>/) exporte un objet qui respecte ce contrat.
import type { CharacterData } from './character.js';
import type { StyleId } from './game-rules.js';
import type { Pose } from './rig.js';

export interface StylePalettes {
  skin: string[];
  hair: string[];
  eyes: string[];
  cloth: string[];
  metal: string[];
  fantasy: string[];
}

/** Zone à cadrer : le personnage entier, ou un gros plan. */
export type FocusArea = 'entier' | 'visage' | 'buste' | 'jambes' | 'pieds';

export interface RenderOptions {
  /** Préfixe unique pour les identifiants SVG (dégradés, masques) : obligatoire si plusieurs persos sont affichés sur la page. */
  idPrefix: string;
  /** Cadrage (défaut : entier). */
  focus?: FocusArea;
  /** Afficher le décor de fond (défaut : oui). */
  background?: boolean;
  /** Pose de départ (défaut : celle du personnage). */
  pose?: Pose;
  /** Image fixe : pas d'effets animés (particules, runes qui tournent). Pour les vignettes. */
  still?: boolean;
}

export interface StylePack {
  id: StyleId;
  name: string;
  description: string;
  palettes: StylePalettes;
  /**
   * Renvoie le SVG complet du personnage (une chaîne de caractères).
   * Les parties articulées sont des groupes <g data-part="..." data-pivot="x y">,
   * les variantes d'expression sont marquées data-mouth="..." et data-eyes="...".
   */
  render(character: CharacterData, options: RenderOptions): string;
}
