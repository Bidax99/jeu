// Le « peintre » du style Animé (cel-shading) :
// - trait fin et coloré (le contour prend une teinte sombre de la couleur, comme en animation) ;
// - ombre nette à bord franc, légèrement violette (deux tons seulement, pas de dégradé) ;
// - reflet « anneau de lumière » sur les cheveux, reflets vifs sur le métal.
import type { Painter, ShapeOptions, SvgBuilder } from '../common/builder';
import { lightOf, mix, shadowOf } from '../common/color';
import { pathBBox, translatePath } from '../common/geometry';

export const ANIME_INK = '#2a1830';

export function animePainter(b: SvgBuilder): Painter {
  const ink = ANIME_INK;
  const lineWidth = 2.4;

  /** Reflet en bande dentelée, typique des cheveux d'animé. */
  function hairRing(d: string, color: string, clip: string): string {
    const box = pathBBox(d);
    if (!box) return '';
    const [x0, y0, x1, y1] = box;
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 30 || h < 30) return '';
    const y = y0 + h * 0.26;
    const n = Math.max(4, Math.round(w / 14));
    let top = `M${x0} ${y}`;
    let bottom = '';
    for (let i = 0; i <= n; i++) {
      const x = x0 + (w * i) / n;
      const wave = Math.sin((i / n) * Math.PI) * -h * 0.05;
      top += `L${x.toFixed(1)} ${(y + wave).toFixed(1)}`;
      // Bord inférieur en dents de scie
      bottom = `L${x.toFixed(1)} ${(y + wave + (i % 2 ? h * 0.07 : h * 0.025)).toFixed(1)}` + bottom;
    }
    return `<path d="${top}${bottom}Z" clip-path="${clip}" fill="${lightOf(color, 0.6)}" opacity="0.7"/>`;
  }

  return {
    b,
    ink,
    lineWidth,

    shape(d: string, color: string, opts: ShapeOptions = {}) {
      const outline = (opts.outline ?? lineWidth * 1.4) * 0.72;
      const shade = opts.shade ?? 1;
      const fill = opts.fill ?? color;
      const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
      // Trait coloré : sombre, mais de la même famille que la couleur.
      const line = mix(shadowOf(color, 0.72), ink, 0.45);
      let svg = `<g${op}><path d="${d}" fill="${fill}"/>`;
      const isHair = opts.material === 'cheveux';
      const shiny = opts.gloss || opts.material === 'metal';
      const needsClip = shade > 0 || shiny || isHair;
      const clip = needsClip ? b.clip(d) : '';
      if (shade > 0) {
        // Ombre « cel » : bord net, une seule teinte.
        const offset = opts.material === 'peau' ? 6 : isHair ? 7 : 9;
        const tone = mix(shadowOf(color, 0.4), '#6c4fb8', 0.12);
        svg += `<path d="${d}${translatePath(d, -offset, -offset * 0.75)}" fill-rule="evenodd" clip-path="${clip}" fill="${tone}" opacity="${(0.82 * shade).toFixed(2)}"/>`;
      }
      if (isHair) svg += hairRing(d, color, clip);
      if (shiny) {
        svg += `<path d="${d}${translatePath(d, 2.5, 2.5)}" fill-rule="evenodd" clip-path="${clip}" fill="#ffffff" opacity="${opts.material === 'metal' ? 0.85 : 0.5}"/>`;
      }
      if (outline > 0) {
        svg += `<path d="${d}" fill="none" stroke="${line}" stroke-width="${outline}" stroke-linejoin="round"/>`;
      }
      return svg + '</g>';
    },

    line(d, color, width, opts = {}) {
      const op = opts.opacity !== undefined ? ` opacity="${opts.opacity}"` : '';
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width * 0.8}" stroke-linecap="${opts.cap ?? 'round'}" stroke-linejoin="round"${op}/>`;
    },

    flat(d, color, opacity) {
      return `<path d="${d}" fill="${color}"${opacity !== undefined ? ` opacity="${opacity}"` : ''}/>`;
    },
  };
}
