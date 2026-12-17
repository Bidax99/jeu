// Le « peintre » du style Semi-réaliste, façon peinture numérique :
// - pas de contour noir : un liseré fin de la couleur assombrie ;
// - volume par dégradés : lumière chaude en haut à gauche, ombre froide en bas à droite ;
// - ombre propre « douce » (trois couches de plus en plus décalées) et assombrissement des bords ;
// - reflets spéculaires sur le métal et les matières brillantes.
import type { Painter, ShapeOptions, SvgBuilder } from '../common/builder';
import { lightOf, mix, shadowOf } from '../common/color';
import { translatePath } from '../common/geometry';

/** Couleur des traits de détail (semi-transparente, pour rester doux). */
export const SOFT_INK = 'rgba(48, 28, 36, 0.72)';

export interface SoftPainterOptions {
  /** Ajoute une lueur aux matières magiques et métalliques (style Fantasy). */
  glow?: boolean;
}

export function softPainter(b: SvgBuilder, options: SoftPainterOptions = {}): Painter {
  const lineWidth = 2;
  // Un seul dégradé « modelé » partagé par toutes les formes (il s'adapte à la taille de chacune).
  const modelling = b.linear(
    [
      [0, '#fff4d8', 0.32],
      [0.38, '#fff4d8', 0],
      [0.62, '#1d0d30', 0],
      [1, '#1d0d30', 0.42],
    ],
    0.15,
    0,
    0.7,
    1,
  );
  // Flou partagé pour les lueurs (Fantasy).
  let glowFilter = '';
  if (options.glow) {
    const id = b.uid('glow');
    b.addDef(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>`);
    glowFilter = `url(#${id})`;
  }

  return {
    b,
    ink: SOFT_INK,
    lineWidth,

    shape(d: string, color: string, opts: ShapeOptions = {}) {
      const shade = opts.shade ?? 1;
      const fill = opts.fill ?? color;
      const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
      const metal = opts.material === 'metal';
      const magic = opts.material === 'magie';
      let svg = `<g${op}>`;
      // Lueur derrière les objets magiques / métalliques
      if (glowFilter && (metal || magic)) {
        svg += `<path d="${d}" fill="${lightOf(color, 0.5)}" filter="${glowFilter}" opacity="0.7"/>`;
      }
      svg += `<path d="${d}" fill="${fill}"/>`;
      const clip = b.clip(d);
      svg += `<g clip-path="${clip}">`;
      // Volume général
      if (shade > 0 && opts.material !== 'plat') svg += `<path d="${d}" fill="${modelling}" opacity="${(0.55 + 0.45 * shade).toFixed(2)}"/>`;
      // Ombre propre douce : trois couches décalées
      if (shade > 0) {
        const tone = shadowOf(color, 0.5);
        const base = opts.material === 'peau' ? 3.5 : opts.material === 'cheveux' ? 3 : 4.5;
        for (const k of [1, 2, 3]) {
          svg += `<path d="${d}${translatePath(d, -base * k, -base * k * 0.8)}" fill-rule="evenodd" fill="${tone}" opacity="${(0.13 * shade).toFixed(2)}"/>`;
        }
        // Bords légèrement assombris (occlusion ambiante)
        svg += `<path d="${d}" fill="none" stroke="${shadowOf(color, 0.6)}" stroke-width="5" opacity="${(0.22 * shade).toFixed(2)}"/>`;
      }
      // Liseré de lumière en haut à gauche
      if (shade > 0) {
        svg += `<path d="${d}${translatePath(d, 2.2, 2.2)}" fill-rule="evenodd" fill="${lightOf(color, 0.7)}" opacity="${metal ? 0.75 : opts.gloss ? 0.5 : 0.22}"/>`;
      }
      // Reflets de matière : mèches de cheveux, éclat du métal
      if (opts.material === 'cheveux') {
        svg += `<path d="${d}${translatePath(d, 1.2, 4)}" fill-rule="evenodd" fill="${lightOf(color, 0.55)}" opacity="0.28"/>`;
      }
      if (metal || opts.gloss) {
        svg += `<path d="${d}${translatePath(d, 5, 5)}" fill-rule="evenodd" fill="${mix(color, '#ffffff', 0.85)}" opacity="${metal ? 0.35 : 0.18}"/>`;
      }
      svg += `</g>`;
      // Liseré fin, de la couleur assombrie (pas d'encre noire)
      const outline = opts.outline ?? lineWidth;
      if (outline > 0) {
        svg += `<path d="${d}" fill="none" stroke="${shadowOf(color, 0.68)}" stroke-width="${Math.min(1.4, outline * 0.45).toFixed(2)}" stroke-linejoin="round" opacity="0.9"/>`;
      }
      return svg + '</g>';
    },

    line(d, color, width, opts = {}) {
      const op = opts.opacity ?? 1;
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${(width * 0.7).toFixed(2)}" stroke-linecap="${opts.cap ?? 'round'}" stroke-linejoin="round" opacity="${op * 0.9}"/>`;
    },

    flat(d, color, opacity) {
      return `<path d="${d}" fill="${color}"${opacity !== undefined ? ` opacity="${opacity}"` : ''}/>`;
    },
  };
}
