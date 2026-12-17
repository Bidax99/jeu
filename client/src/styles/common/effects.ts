// Effets visuels partagés par les styles « peints » (Semi-réaliste et Fantasy) :
// filtre « coup de pinceau », éclairage d'ambiance, aura, cercle de runes et particules magiques.
// Les animations utilisent les balises <animate> de SVG : elles marchent même dans une image.
import type { DrawContext } from './context';
import type { SvgBuilder } from './builder';
import { lightOf, mix, saturation } from './color';
import { lerp, seededRandom } from './geometry';

/** Filtre qui déforme très légèrement les bords, comme des coups de pinceau. */
export function paintFilter(b: SvgBuilder, strength = 1.6): string {
  const id = b.uid('paint');
  b.addDef(
    `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="4" result="bruit"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="bruit" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/>` +
      `</filter>`,
  );
  return `url(#${id})`;
}

/**
 * Halo doux autour du personnage (« bloom ») : une copie floue et teintée placée derrière.
 * Cela adoucit la silhouette comme une peinture éclairée.
 */
export function softGlowFilter(b: SvgBuilder, tint: string, strength: number): string {
  const id = b.uid('bloom');
  b.addDef(
    `<filter id="${id}" x="-15%" y="-10%" width="130%" height="120%" color-interpolation-filters="sRGB">` +
      `<feGaussianBlur in="SourceAlpha" stdDeviation="7" result="flou"/>` +
      `<feFlood flood-color="${tint}" flood-opacity="${strength}"/>` +
      `<feComposite in2="flou" operator="in" result="halo"/>` +
      `<feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge>` +
      `</filter>`,
  );
  return `url(#${id})`;
}

/** Éclairage d'ambiance : lumière chaude en haut à gauche et bords assombris (vignettage). */
export function ambientLight(ctx: DrawContext, warmth = 0.16, vignette = 0.5): string {
  const { b } = ctx;
  const light = b.radial(
    [
      [0, '#ffe9b8', warmth],
      [1, '#ffe9b8', 0],
    ],
    60,
    40,
    360,
    'user',
  );
  const dark = b.radial(
    [
      [0, '#120818', 0],
      [0.62, '#120818', 0],
      [1, '#120818', vignette],
    ],
    200,
    280,
    400,
    'user',
  );
  return `<rect x="-400" y="-50" width="1200" height="660" fill="${light}"/><rect x="-400" y="-50" width="1200" height="660" fill="${dark}"/>`;
}

/** Couleur « magique » du personnage : ses yeux s'ils sont colorés, sinon un bleu arcane. */
export function magicColor(ctx: DrawContext): string {
  const iris = ctx.c.face.eyes.iris;
  return saturation(iris) > 0.35 ? lightOf(iris, 0.15) : '#8ab4ff';
}

/** Halo lumineux derrière le personnage, qui « respire ». */
export function aura(ctx: DrawContext, still: boolean): string {
  const { L, b } = ctx;
  const col = magicColor(ctx);
  const fill = b.radial([
    [0, col, 0.55],
    [0.5, col, 0.2],
    [1, col, 0],
  ]);
  const cy = (L.head.cy + L.ground) / 2;
  const ry = (L.ground - L.head.cy) * 0.75 + 30;
  const anim = still ? '' : `<animate attributeName="opacity" values="0.75;1;0.75" dur="3.2s" repeatCount="indefinite"/>`;
  return `<ellipse cx="${L.cx}" cy="${cy}" rx="${ry * 0.62}" ry="${ry}" fill="${fill}" opacity="0.85">${anim}</ellipse>`;
}

/** Une rune : quelques traits tirés au hasard (mais toujours les mêmes grâce à la graine). */
function runeGlyph(rand: () => number, size: number): string {
  const pts = [
    [0, -1],
    [0, 1],
    [-0.6, -0.5],
    [0.6, -0.5],
    [-0.6, 0.5],
    [0.6, 0.5],
    [0, 0],
  ] as const;
  let d = `M0 ${-size}V${size}`;
  const n = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.floor(rand() * pts.length)]!;
    const z = pts[Math.floor(rand() * pts.length)]!;
    d += `M${(a[0] * size).toFixed(1)} ${(a[1] * size).toFixed(1)}L${(z[0] * size).toFixed(1)} ${(z[1] * size).toFixed(1)}`;
  }
  return d;
}

/** Cercle de runes au sol, vu en perspective, qui tourne lentement. */
export function runeCircle(ctx: DrawContext, still: boolean): string {
  const { L, b } = ctx;
  const col = magicColor(ctx);
  const R = Math.max(L.shoulderHalf * 2.3, 86);
  const rand = seededRandom(11);
  const glowId = b.uid('runeglow');
  b.addDef(`<filter id="${glowId}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="f"/><feMerge><feMergeNode in="f"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
  let ring = `<circle r="${R}" fill="none" stroke="${col}" stroke-width="3"/>`;
  ring += `<circle r="${R * 0.8}" fill="none" stroke="${col}" stroke-width="1.6"/>`;
  ring += `<circle r="${R * 0.42}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="6 5"/>`;
  // Étoile à 6 branches inscrite
  let star = '';
  for (let i = 0; i < 6; i++) {
    const a1 = (i / 6) * Math.PI * 2;
    const a2 = ((i + 2) / 6) * Math.PI * 2;
    star += `M${(Math.cos(a1) * R * 0.78).toFixed(1)} ${(Math.sin(a1) * R * 0.78).toFixed(1)}L${(Math.cos(a2) * R * 0.78).toFixed(1)} ${(Math.sin(a2) * R * 0.78).toFixed(1)}`;
  }
  ring += `<path d="${star}" stroke="${col}" stroke-width="1.2" fill="none" opacity="0.8"/>`;
  // Runes entre les deux cercles
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 360;
    ring += `<g transform="rotate(${a}) translate(0 ${-R * 0.9}) "><path d="${runeGlyph(rand, R * 0.065)}" stroke="${lightOf(col, 0.4)}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
  }
  const spin = still ? '' : `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="24s" repeatCount="indefinite"/>`;
  const pulse = still ? '' : `<animate attributeName="opacity" values="0.65;0.95;0.65" dur="2.6s" repeatCount="indefinite"/>`;
  return (
    `<g transform="translate(${L.cx} ${L.ground - 6}) scale(1 0.3)" filter="url(#${glowId})" opacity="0.85">${pulse}` +
    `<g>${spin}${ring}</g></g>`
  );
}

/** Particules magiques qui montent lentement autour du personnage. */
export function particles(ctx: DrawContext, still: boolean, count = 16): string {
  const { L } = ctx;
  const col = magicColor(ctx);
  const rand = seededRandom(5);
  let svg = '';
  for (let i = 0; i < count; i++) {
    // Réparties sur les côtés, pour ne pas passer devant le visage.
    const side = i % 2 ? 1 : -1;
    const x = L.cx + side * (L.shoulderHalf * 0.9 + rand() * L.shoulderHalf * 1.6);
    const y = lerp(L.ground - 10, L.head.cy - 40, rand());
    const r = 1.4 + rand() * 2.4;
    const dur = (3 + rand() * 3).toFixed(1);
    const delay = (-rand() * 5).toFixed(1);
    const core = mix(col, '#ffffff', 0.6);
    const anim = still
      ? ''
      : `<animate attributeName="cy" values="${y + 40};${y - 60}" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>` +
        `<animate attributeName="opacity" values="0;1;0" dur="${dur}s" begin="${delay}s" repeatCount="indefinite"/>`;
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 2.4).toFixed(1)}" fill="${col}" opacity="0.25">${anim}</circle>`;
    svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${core}">${anim}</circle>`;
  }
  return svg;
}

/** Lueur des yeux (suit la tête). */
export function eyeGlow(ctx: DrawContext): string {
  const { c, U, f, L, b } = ctx;
  const col = magicColor(ctx);
  const spacing = lerp(0.3, 0.47, c.face.eyes.spacing);
  const fill = b.radial([
    [0, col, 0],
    [0.55, col, 0.28],
    [1, col, 0],
  ]);
  let svg = '';
  for (const s of [-1, 1]) {
    const [x, y] = U(s * spacing, f.eyeLevel);
    svg += `<ellipse cx="${x}" cy="${y}" rx="${L.head.rx * 0.26}" ry="${L.head.rx * 0.17}" fill="${fill}"/>`;
  }
  return svg;
}
