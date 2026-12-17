// Outils pour assembler un SVG de personnage.
//
// - SvgBuilder : gère les <defs> (dégradés, masques, motifs) avec des identifiants uniques,
//   et range chaque morceau de dessin dans un « calque » rattaché à une partie du squelette.
// - Painter : la « façon de peindre » d'un style. Les formes (visage, vêtements...) sont
//   les mêmes pour tous les styles, c'est le peintre qui décide du rendu : contour épais et
//   ombre en aplat (Cartoon), dégradés doux (Semi-réaliste), etc.
import type { RigPart } from '@atelier/shared';

export interface Layer {
  part: RigPart | null;
  svg: string;
}

export class SvgBuilder {
  private defs: string[] = [];
  private counter = 0;
  readonly layers: Layer[] = [];

  constructor(readonly prefix: string) {}

  /** Nouvel identifiant unique (pour les dégradés, masques...). */
  uid(name: string): string {
    return `${this.prefix}-${name}-${this.counter++}`;
  }

  addDef(svg: string) {
    this.defs.push(svg);
  }

  /** Ajoute du dessin dans le calque d'une partie (null = décor fixe). */
  add(part: RigPart | null, svg: string) {
    if (!svg) return;
    const last = this.layers[this.layers.length - 1];
    if (last && last.part === part) last.svg += svg;
    else this.layers.push({ part, svg });
  }

  /** Dégradé linéaire. Les coordonnées sont celles du dessin si `space` = 'user'. */
  linear(stops: [number, string, number?][], x1 = 0, y1 = 0, x2 = 0, y2 = 1, space: 'user' | 'box' = 'box'): string {
    const id = this.uid('lg');
    const units = space === 'user' ? ' gradientUnits="userSpaceOnUse"' : '';
    this.addDef(
      `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${units}>` +
        stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('') +
        `</linearGradient>`,
    );
    return `url(#${id})`;
  }

  radial(stops: [number, string, number?][], cx = 0.5, cy = 0.5, r = 0.5, space: 'user' | 'box' = 'box'): string {
    const id = this.uid('rg');
    const units = space === 'user' ? ' gradientUnits="userSpaceOnUse"' : '';
    this.addDef(
      `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${units}>` +
        stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('') +
        `</radialGradient>`,
    );
    return `url(#${id})`;
  }

  /** Masque qui cache la zone `d` décalée de (dx, dy) : sert à dessiner des ombres en croissant. */
  offsetMask(d: string, dx: number, dy: number): string {
    const id = this.uid('m');
    this.addDef(
      `<mask id="${id}" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1200" height="1400">` +
        `<rect x="-400" y="-400" width="1200" height="1400" fill="#fff"/>` +
        `<path d="${d}" transform="translate(${dx} ${dy})" fill="#000"/></mask>`,
    );
    return `url(#${id})`;
  }

  clip(d: string): string {
    const id = this.uid('c');
    this.addDef(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
    return `url(#${id})`;
  }

  /** Assemble le SVG final. `transforms` donne la matrice de chaque partie (pose de départ). */
  toSvg(viewBox: string, pivots: Partial<Record<RigPart, [number, number]>>, transforms: Partial<Record<RigPart, string>>, extraAttrs = ''): string {
    const body = this.layers
      .map(({ part, svg }) => {
        if (!part) return svg;
        const [px, py] = pivots[part] ?? [0, 0];
        const t = transforms[part];
        return `<g data-part="${part}" data-pivot="${px.toFixed(1)} ${py.toFixed(1)}"${t ? ` transform="${t}"` : ''}>${svg}</g>`;
      })
      .join('');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${extraAttrs}>` +
      `<defs>${this.defs.join('')}</defs>${body}</svg>`
    );
  }
}

/** Options pour peindre une forme. */
export interface ShapeOptions {
  /** Couleur de remplissage si différente de la couleur de base (ex. un motif). */
  fill?: string;
  /** Force de l'ombre, 0 à 1 (défaut 1). */
  shade?: number;
  /** Ajoute un reflet de lumière. */
  gloss?: boolean;
  /** Épaisseur du contour (0 = pas de contour). */
  outline?: number;
  /** Type de matière, pour adapter le rendu (le métal brille davantage...). */
  material?: 'peau' | 'tissu' | 'cheveux' | 'metal' | 'cuir' | 'plat' | 'magie';
  /** Opacité globale. */
  opacity?: number;
}

export interface Painter {
  readonly b: SvgBuilder;
  /** Couleur des contours. */
  readonly ink: string;
  /** Épaisseur de contour de référence. */
  readonly lineWidth: number;
  /** Peint une forme fermée (corps, vêtement, cheveux...). */
  shape(d: string, color: string, opts?: ShapeOptions): string;
  /** Trace un trait (pli, couture, mèche). */
  line(d: string, color: string, width: number, opts?: { opacity?: number; cap?: 'round' | 'butt' }): string;
  /** Petit détail plat, sans contour ni ombre. */
  flat(d: string, color: string, opacity?: number): string;
}
