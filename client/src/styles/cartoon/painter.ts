// Le « peintre » du style Cartoon :
// - contour épais, plus épais en bas à droite (effet d'encre, grâce à une copie décalée) ;
// - ombre en aplat en forme de croissant (lumière venant d'en haut à gauche) ;
// - petit reflet blanc sur les matières brillantes.
import type { Painter, ShapeOptions, SvgBuilder } from '../common/builder';
import { lightOf, shadowOf } from '../common/color';
import { translatePath } from '../common/geometry';

export const CARTOON_INK = '#2b1b33';

export function cartoonPainter(b: SvgBuilder): Painter {
  const ink = CARTOON_INK;
  const lineWidth = 3.6;

  return {
    b,
    ink,
    lineWidth,

    shape(d: string, color: string, opts: ShapeOptions = {}) {
      const outline = opts.outline ?? lineWidth;
      const shade = opts.shade ?? 1;
      const fill = opts.fill ?? color;
      const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
      let svg = `<g${op}>`;
      // 1. Encre épaisse, décalée vers le bas à droite : le trait paraît plus gras de ce côté.
      if (outline > 0) {
        svg += `<path d="${d}" fill="${ink}" stroke="${ink}" stroke-width="${outline * 1.25}" stroke-linejoin="round" transform="translate(0.9 1.3)"/>`;
      }
      // 2. Couleur de base.
      svg += `<path d="${d}" fill="${fill}"/>`;
      // 3. Ombre en croissant : la forme, moins sa copie décalée vers la lumière.
      //    Astuce : avec la règle « evenodd », la forme + sa copie décalée ne colorie que
      //    la zone qui n'est PAS commune aux deux ; on découpe ensuite selon la forme.
      const needsClip = shade > 0 || opts.gloss || opts.material === 'metal';
      const clip = needsClip ? b.clip(d) : '';
      if (shade > 0) {
        const offset = opts.material === 'cheveux' ? 5 : 7;
        const alpha = (opts.material === 'metal' ? 0.5 : 0.36) * shade;
        svg += `<path d="${d}${translatePath(d, -offset, -offset * 0.8)}" fill-rule="evenodd" clip-path="${clip}" fill="${shadowOf(color, 0.55)}" opacity="${alpha.toFixed(2)}"/>`;
      }
      // 4. Reflet : même principe, de l'autre côté, en très clair.
      if (opts.gloss || opts.material === 'metal') {
        const strength = opts.material === 'metal' ? 0.7 : 0.4;
        svg += `<path d="${d}${translatePath(d, 3.5, 3.5)}" fill-rule="evenodd" clip-path="${clip}" fill="${lightOf(color, 0.85)}" opacity="${strength}"/>`;
      }
      // 5. Contour net par-dessus.
      if (outline > 0) {
        svg += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${outline}" stroke-linejoin="round"/>`;
      }
      return svg + '</g>';
    },

    line(d, color, width, opts = {}) {
      const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${opts.cap ?? 'round'}" stroke-linejoin="round"${op}/>`;
    },

    flat(d, color, opacity) {
      return `<path d="${d}" fill="${color}"${opacity !== undefined ? ` opacity="${opacity}"` : ''}/>`;
    },
  };
}
