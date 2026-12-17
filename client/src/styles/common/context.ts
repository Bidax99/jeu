// Le « contexte de dessin » transmis à toutes les fonctions qui dessinent une partie du perso.
import type { CharacterData } from '@atelier/shared';
import type { Painter, SvgBuilder } from './builder';
import type { Pt } from './geometry';
import type { Layout } from './layout';

/** Petites différences de forme propres à chaque style. */
export interface Flavor {
  /** Taille des yeux (1 = normal). */
  eyeScale: number;
  /** Taille de l'iris par rapport à l'œil. */
  irisRatio: number;
  /** Nombre de reflets dans les yeux. */
  eyeHighlights: number;
  /** Hauteur des yeux sur le visage (0 = milieu). */
  eyeLevel: number;
  /** Rougeur des joues par défaut (0 à 1). */
  blush: number;
  /** Mèches pointues (0 = arrondies, 1 = très pointues). */
  hairSpikes: number;
  /** Taille du nez et de la bouche. */
  noseScale: number;
  mouthScale: number;
  /** Façon de dessiner les détails du visage (yeux, nez). */
  look: 'cartoon' | 'anime' | 'realiste';
  /** Affinement du menton (0 = aucun, 0.3 = menton pointu). */
  chinTaper: number;
}

export interface DrawContext {
  c: CharacterData;
  L: Layout;
  p: Painter;
  b: SvgBuilder;
  f: Flavor;
  /** Point du visage en coordonnées « tête » : u de -1 (gauche) à 1, v de -1 (haut) à 1 (menton). */
  U: (u: number, v: number) => Pt;
}

export function makeHeadMapper(L: Layout) {
  const { cx, cy, rx, ry } = L.head;
  return (u: number, v: number): Pt => [cx + u * rx, cy + v * ry];
}
