// Motifs de tissu : uni, rayé, écossais, runes. Ils utilisent les 2 couleurs du vêtement.
import type { Garment } from '@atelier/shared';
import type { SvgBuilder } from './builder';
import { mix } from './color';

/** Renvoie le remplissage à utiliser pour un vêtement (couleur unie ou url(#motif)). */
export function garmentFill(b: SvgBuilder, g: Pick<Garment, 'color1' | 'color2' | 'pattern'>, scale = 1): string {
  if (g.pattern === 'uni') return g.color1;
  const id = b.uid('pat');
  const c1 = g.color1;
  const c2 = g.color2;
  let size = 14 * scale;
  let content = '';
  switch (g.pattern) {
    case 'raye':
      size = 12 * scale;
      content = `<rect width="${size}" height="${size}" fill="${c1}"/><rect width="${size * 0.42}" height="${size}" fill="${c2}"/>`;
      return wrap(`patternTransform="rotate(28)"`);
    case 'ecossais': {
      size = 22 * scale;
      const s = size;
      const mid = mix(c1, c2, 0.5);
      content =
        `<rect width="${s}" height="${s}" fill="${c1}"/>` +
        `<rect y="${s * 0.3}" width="${s}" height="${s * 0.32}" fill="${c2}" opacity="0.55"/>` +
        `<rect x="${s * 0.3}" width="${s * 0.32}" height="${s}" fill="${c2}" opacity="0.55"/>` +
        `<rect y="${s * 0.8}" width="${s}" height="${s * 0.06}" fill="${mid}" opacity="0.9"/>` +
        `<rect x="${s * 0.8}" width="${s * 0.06}" height="${s}" fill="${mid}" opacity="0.9"/>`;
      return wrap('');
    }
    case 'runes': {
      size = 26 * scale;
      const s = size / 26;
      // Petits symboles inventés (traits droits), répétés en quinconce.
      const glyph = (x: number, y: number, v: number) => {
        const shapes = [
          `M${x} ${y}v8M${x} ${y + 2}l4 -2M${x} ${y + 5}l4 2`,
          `M${x} ${y}l3 4 -3 4M${x + 4} ${y}v8`,
          `M${x} ${y + 8}l2 -8 2 8M${x + 0.8} ${y + 5}h2.4`,
        ];
        return shapes[v % shapes.length];
      };
      content =
        `<rect width="${size}" height="${size}" fill="${c1}"/>` +
        `<path d="${glyph(4, 3, 0)} ${glyph(17, 15, 1)} ${glyph(16, 2, 2)} ${glyph(5, 15, 1)}" transform="scale(${s})" stroke="${c2}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
      return wrap('');
    }
  }

  function wrap(extra: string) {
    b.addDef(
      `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" ${extra}>${content}</pattern>`,
    );
    return `url(#${id})`;
  }
}
