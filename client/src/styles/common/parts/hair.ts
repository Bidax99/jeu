// Coiffures, barbes et moustaches.
// Chaque coiffure a une partie « arrière » (dessinée derrière la tête et le corps)
// et une partie « avant » (par-dessus le front). Couleur en dégradé de 2 teintes.
import { lightOf, mix, shadowOf } from '../color';
import type { DrawContext } from '../context';
import { lerp, smoothPath, type Pt } from '../geometry';

interface HairShapes {
  back?: Pt[][]; // en coordonnées tête (u, v)
  front?: Pt[][];
  /** Formes dessinées avant la calotte (chignon...). */
  extraFront?: Pt[][];
  /** Mèches (traits) pour la texture. */
  strands?: Pt[][];
  /** Tension des courbes (plus élevé = plus pointu). */
  tension?: number;
  /** Bas des cheveux (pour le dégradé). */
  bottom?: number;
}

/** Calotte du crâne : de la tempe gauche à la tempe droite en passant par le haut. */
function crown(scale = 1.1, lift = 0.05, from = Math.PI, to = 2 * Math.PI, steps = 8): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    pts.push([Math.cos(a) * scale, Math.sin(a) * (scale + 0.06) - lift]);
  }
  return pts;
}

/** Calotte hérissée : alternance de pointes et de creux. */
function spikyCrown(n: number, inner: number, outer: number, from = Math.PI * 0.98, to = Math.PI * 2.02): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = from + ((to - from) * i) / (n * 2);
    const r = i % 2 ? outer : inner;
    // les pointes penchent un peu vers l'arrière, comme coiffées par le vent
    const lean = i % 2 ? 0.12 : 0;
    pts.push([Math.cos(a + lean) * r, Math.sin(a + lean) * r - 0.05]);
  }
  return pts;
}

function wavySide(x0: number, y0: number, x1: number, y1: number, waves: number, amp: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= waves * 2; i++) {
    const t = i / (waves * 2);
    pts.push([lerp(x0, x1, t) + (i % 2 ? amp : -amp) * (i ? 1 : 0), lerp(y0, y1, t)]);
  }
  return pts;
}

function bumpyCircle(cx: number, cy: number, r: number, n: number, bump: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n;
    const rr = r * (i % 2 ? 1 + bump : 1);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

function shapesFor(ctx: DrawContext): HairShapes {
  const spikes = ctx.f.hairSpikes;
  switch (ctx.c.hair.style) {
    case 'chauve':
      return {};
    case 'courte':
      return {
        front: [[...crown(1.1), [1.06, 0.12], [0.93, 0.15], [0.9, -0.28], [0.55, -0.5], [0.15, -0.58], [-0.3, -0.5], [-0.6, -0.6], [-0.9, -0.3], [-0.93, 0.15], [-1.06, 0.12]]],
        strands: [[[-0.1, -1.05], [-0.25, -0.7]], [[0.3, -1.0], [0.2, -0.65]]],
        tension: 0.05,
      };
    case 'herissee':
      return {
        front: [[...spikyCrown(6, 1.05, lerp(1.32, 1.5, spikes)), [1.04, 0.1], [0.92, 0.12], [0.88, -0.3], [0.66, -0.46], [0.5, -0.3], [0.32, -0.55], [0.12, -0.4], [-0.05, -0.6], [-0.25, -0.38], [-0.42, -0.6], [-0.62, -0.42], [-0.88, -0.3], [-0.92, 0.12], [-1.04, 0.1]]],
        tension: 0.45,
      };
    case 'raie':
      return {
        front: [[...crown(1.1), [1.06, 0.15], [0.94, 0.15], [0.92, -0.4], [0.45, -0.78], [0.2, -0.55], [-0.3, -0.4], [-0.75, -0.25], [-0.95, 0.15], [-1.08, 0.18]]],
        strands: [[[0.45, -1.05], [0.42, -0.8]], [[0.1, -0.95], [-0.4, -0.5]], [[-0.3, -1.0], [-0.8, -0.4]]],
        tension: 0.05,
      };
    case 'carre':
      return {
        back: [[...crown(1.18, 0.02), [1.2, 0.5], [1.12, 0.9], [0.6, 0.95], [-0.6, 0.95], [-1.12, 0.9], [-1.2, 0.5]]],
        front: [[...crown(1.15), [1.16, 0.88], [0.98, 0.9], [0.9, 0.2], [0.86, -0.38], [0.3, -0.42], [-0.3, -0.42], [-0.86, -0.38], [-0.9, 0.2], [-0.98, 0.9], [-1.16, 0.88]]],
        strands: [[[0.4, -1.05], [0.35, -0.5]], [[-0.3, -1.05], [-0.32, -0.5]], [[1.0, 0.0], [1.02, 0.8]]],
        tension: 0.08,
        bottom: 1,
      };
    case 'mi-longue':
      return {
        back: [[...crown(1.16, 0.02), [1.22, 0.6], [1.3, 1.35], [0.9, 1.5], [-0.9, 1.5], [-1.3, 1.35], [-1.22, 0.6]]],
        front: [[...crown(1.12), [1.14, 0.7], [1.08, 1.3], [0.92, 0.9], [0.9, 0.0], [0.7, -0.5], [0.2, -0.62], [-0.3, -0.45], [-0.75, -0.2], [-0.9, 0.3], [-1.0, 1.25], [-1.14, 0.7]]],
        strands: [[[0.2, -1.05], [0.0, -0.65]], [[-0.4, -0.95], [-0.85, 0.2]], [[1.0, 0.1], [1.05, 1.0]]],
        bottom: 1.5,
      };
    case 'longue':
      return {
        back: [[...crown(1.16, 0.02), [1.25, 0.8], [1.4, 2.0], [1.2, 2.6], [0.5, 2.5], [-0.5, 2.5], [-1.2, 2.6], [-1.4, 2.0], [-1.25, 0.8]]],
        front: [[...crown(1.12), [1.14, 0.9], [1.18, 2.1], [0.95, 1.4], [0.92, 0.2], [0.55, -0.55], [0.06, -0.78], [0, -0.72], [-0.06, -0.78], [-0.55, -0.55], [-0.92, 0.2], [-0.95, 1.4], [-1.18, 2.1], [-1.14, 0.9]]],
        strands: [[[0.05, -1.1], [0.02, -0.8]], [[0.6, -0.8], [0.98, 0.4], [1.05, 1.6]], [[-0.6, -0.8], [-0.98, 0.4], [-1.05, 1.6]]],
        bottom: 2.6,
      };
    case 'ondulee':
      return {
        back: [[...crown(1.2, 0.02), ...wavySide(1.25, 0.4, 1.4, 2.3, 4, 0.12), [0.6, 2.4], [-0.6, 2.4], ...wavySide(-1.4, 2.3, -1.25, 0.4, 4, 0.12)]],
        front: [[...crown(1.14), ...wavySide(1.16, 0.3, 1.2, 1.9, 3, 0.09), [0.96, 1.2], [0.92, 0.2], [0.6, -0.5], [0.1, -0.7], [-0.4, -0.45], [-0.85, -0.15], [-0.95, 1.2], ...wavySide(-1.2, 1.9, -1.16, 0.3, 3, 0.09)]],
        strands: [[[0.3, -1.0], [0.6, -0.6], [0.9, 0.0]], [[-0.3, -1.0], [-0.7, -0.4]]],
        bottom: 2.4,
      };
    case 'bouclee':
      return {
        back: [bumpyCircle(0, -0.25, 1.42, 11, 0.1)],
        front: [[...bumpyCircle(0, -0.42, 1.18, 9, 0.09).filter(([, v]) => v < -0.3), [1.1, 0.25], [0.92, 0.2], [0.78, -0.35], [0.55, -0.45], [0.35, -0.32], [0.15, -0.5], [-0.1, -0.36], [-0.32, -0.52], [-0.55, -0.38], [-0.8, -0.42], [-0.92, 0.2], [-1.1, 0.25]] as Pt[]],
        tension: 0.1,
        bottom: 1.2,
      };
    case 'chignon':
      return {
        extraFront: [bumpyCircle(0, -1.38, 0.42, 6, 0.06)],
        front: [[...crown(1.1), [1.05, 0.1], [0.93, 0.12], [0.9, -0.42], [0.5, -0.74], [0, -0.82], [-0.5, -0.74], [-0.9, -0.42], [-0.93, 0.12], [-1.05, 0.1]]],
        strands: [[[0.0, -0.82], [0.1, -1.1]], [[0.5, -0.74], [0.5, -1.0]], [[-0.5, -0.74], [-0.45, -1.0]]],
      };
    case 'queue-de-cheval':
      return {
        back: [[[0.55, -1.0], [1.05, -0.9], [1.5, -0.2], [1.55, 0.9], [1.3, 2.0], [1.05, 1.5], [1.08, 0.4], [0.8, -0.4]]],
        front: [[...crown(1.1), [1.05, 0.1], [0.93, 0.12], [0.9, -0.36], [0.4, -0.68], [-0.2, -0.55], [-0.7, -0.6], [-0.9, -0.32], [-0.93, 0.12], [-1.05, 0.1]]],
        strands: [[[-0.2, -1.05], [0.3, -0.7]], [[0.4, -1.1], [0.8, -0.55]]],
        bottom: 2,
      };
    case 'nattes':
      return {
        front: [[...crown(1.12), [1.06, 0.3], [0.92, 0.3], [0.9, -0.3], [0.5, -0.55], [0.03, -0.7], [0, -0.64], [-0.03, -0.7], [-0.5, -0.55], [-0.9, -0.3], [-0.92, 0.3], [-1.06, 0.3]]],
        strands: [[[0.02, -1.15], [0.02, -0.7]], [[0.5, -0.95], [0.85, -0.2]], [[-0.5, -0.95], [-0.85, -0.2]]],
        bottom: 2.3,
      };
    case 'crete':
      return {
        front: [[[-0.3, -0.62], ...spikyCrown(4, 0.95, lerp(1.4, 1.6, spikes), Math.PI * 1.36, Math.PI * 1.64).map(([u, v]) => [u, v - 0.05] as Pt), [0.3, -0.62], [0, -0.7]]],
        tension: 0.4,
      };
  }
}

/** Dégradé des cheveux, du haut de la tête jusqu'au bas de la coiffure. */
function hairGradient(ctx: DrawContext, bottom: number): string {
  const { cy, ry } = ctx.L.head;
  return ctx.b.linear(
    [
      [0, ctx.c.hair.color1],
      [0.35, ctx.c.hair.color1],
      [1, ctx.c.hair.color2],
    ],
    0,
    cy - ry * 1.3,
    0,
    cy + ry * Math.max(bottom, 0.6),
    'user',
  );
}

const toPts = (ctx: DrawContext, pts: Pt[]) => pts.map(([u, v]) => ctx.U(u, v));

/** Cheveux de derrière (cachés en partie par la tête et le corps). */
export function drawHairBack(ctx: DrawContext): string {
  const s = shapesFor(ctx);
  if (!s.back) return '';
  const fill = hairGradient(ctx, s.bottom ?? 1);
  const base = mix(ctx.c.hair.color1, ctx.c.hair.color2, 0.5);
  return s.back.map((pts) => ctx.p.shape(smoothPath(toPts(ctx, pts), true, s.tension ?? 0), shadowOf(base, 0.15), { fill, material: 'cheveux', shade: 1.3 })).join('');
}

/** Cheveux de devant (frange, calotte, mèches, nattes). */
export function drawHairFront(ctx: DrawContext): string {
  const { c, p, U } = ctx;
  if (c.hair.style === 'chauve') {
    // Petit reflet sur le crâne
    const [x, y] = U(-0.35, -0.72);
    return `<ellipse cx="${x}" cy="${y}" rx="${ctx.L.head.rx * 0.22}" ry="${ctx.L.head.ry * 0.1}" fill="#fff" opacity="0.35" transform="rotate(-25 ${x} ${y})"/>`;
  }
  const s = shapesFor(ctx);
  const fill = hairGradient(ctx, s.bottom ?? 1);
  const base = mix(c.hair.color1, c.hair.color2, 0.3);
  let svg = '';
  for (const pts of s.extraFront ?? []) {
    svg += p.shape(smoothPath(toPts(ctx, pts), true, 0.1), base, { fill, material: 'cheveux' });
  }
  if (c.hair.style === 'crete') {
    // côtés rasés : un voile de la couleur des cheveux
    const side = smoothPath(toPts(ctx, [...crown(1.02), [0.98, 0.1], [0.88, -0.3], [0, -0.55], [-0.88, -0.3], [-0.98, 0.1]]), true, 0.05);
    svg += `<path d="${side}" fill="${c.hair.color1}" opacity="0.28"/>`;
  }
  for (const pts of s.front ?? []) {
    svg += p.shape(smoothPath(toPts(ctx, pts), true, s.tension ?? 0), base, { fill, material: 'cheveux' });
  }
  if (c.hair.style === 'nattes') svg += drawBraids(ctx, fill, base);
  if (c.hair.style === 'chignon') {
    const [x, y] = U(0, -1.0);
    svg += p.line(`M${x - 10} ${y - 2}q10 6 20 0`, shadowOf(base, 0.5), 3);
  }
  if (c.hair.style === 'queue-de-cheval') {
    const [x, y] = U(0.8, -0.78);
    svg += `<ellipse cx="${x}" cy="${y}" rx="6" ry="9" fill="${c.hair.color2}" stroke="${p.ink}" stroke-width="2.4" transform="rotate(35 ${x} ${y})"/>`;
  }
  // Mèches (texture) et reflet de lumière
  for (const pts of s.strands ?? []) {
    svg += p.line(smoothPath(toPts(ctx, pts), false), shadowOf(base, 0.45), 2, { opacity: 0.7 });
  }
  const shine = smoothPath(toPts(ctx, [[-0.75, -0.62], [-0.45, -0.92], [-0.05, -1.04]]), false);
  svg += p.line(shine, lightOf(c.hair.color1, 0.7), 4, { opacity: 0.45 });
  return svg;
}

function drawBraids(ctx: DrawContext, fill: string, base: string): string {
  let svg = '';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const [x, y] = ctx.U(side * (1.02 + i * 0.015), 0.4 + i * 0.3);
      const rx = ctx.L.head.rx * 0.17 * (1 - i * 0.05);
      const ry = ctx.L.head.ry * 0.17;
      const d = smoothPath([[x - rx, y], [x, y - ry], [x + rx, y], [x, y + ry]], true, 0);
      svg += ctx.p.shape(d, base, { fill, material: 'cheveux', outline: 2.6 });
    }
    const [x, y] = ctx.U(side * 1.1, 2.25);
    svg += `<circle cx="${x}" cy="${y - 4}" r="5" fill="${ctx.c.accessories.jewelryColor}" stroke="${ctx.p.ink}" stroke-width="2"/>`;
    svg += ctx.p.shape(smoothPath([[x - 6, y], [x, y - 2], [x + 6, y], [x + 4, y + 14], [x - 4, y + 14]], true, 0.2), base, { fill, material: 'cheveux', outline: 2.4 });
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Barbe et moustache
// ---------------------------------------------------------------------------

export function drawBeard(ctx: DrawContext): string {
  const { c, p } = ctx;
  if (c.hair.beard === 'aucune') return '';
  const jaw = lerp(0.85, 1.12, c.face.jaw);
  const J = (u: number, v: number): Pt => ctx.U(u * (v > 0.2 ? jaw : 1), v);
  let pts: Pt[];
  switch (c.hair.beard) {
    case 'courte':
      pts = [J(-0.97, 0.05), J(-0.95, 0.5), J(-0.68, 0.9), J(-0.32, 1.08), J(0, 1.12), J(0.32, 1.08), J(0.68, 0.9), J(0.95, 0.5), J(0.97, 0.05), J(0.86, 0.22), J(0.62, 0.55), J(0.4, 0.6), J(0.3, 0.82), J(0, 0.86), J(-0.3, 0.82), J(-0.4, 0.6), J(-0.62, 0.55), J(-0.86, 0.22)];
      break;
    case 'longue':
      pts = [J(-0.98, 0.05), J(-0.98, 0.55), J(-0.78, 1.1), J(-0.4, 1.55), J(0, 1.78), J(0.4, 1.55), J(0.78, 1.1), J(0.98, 0.55), J(0.98, 0.05), J(0.86, 0.08), J(0.62, 0.42), J(0.38, 0.5), J(0.3, 0.8), J(0, 0.84), J(-0.3, 0.8), J(-0.38, 0.5), J(-0.62, 0.42), J(-0.86, 0.08)];
      break;
    case 'bouc':
      pts = [J(-0.26, 0.78), J(-0.3, 0.95), J(-0.12, 1.2), J(0, 1.28), J(0.12, 1.2), J(0.3, 0.95), J(0.26, 0.78), J(0, 0.84)];
      break;
    case 'collier':
      pts = [J(-0.97, 0.05), J(-0.95, 0.5), J(-0.68, 0.9), J(-0.32, 1.06), J(0, 1.1), J(0.32, 1.06), J(0.68, 0.9), J(0.95, 0.5), J(0.97, 0.05), J(0.88, 0.05), J(0.86, 0.45), J(0.6, 0.78), J(0, 0.96), J(-0.6, 0.78), J(-0.86, 0.45), J(-0.88, 0.05)];
      break;
  }
  const fill = hairGradient(ctx, 1.6);
  return p.shape(smoothPath(pts, true, 0.08), mix(c.hair.color1, c.hair.color2, 0.4), { fill, material: 'cheveux', outline: 2.8 });
}

export function drawMustache(ctx: DrawContext): string {
  const { c, p, U } = ctx;
  if (c.hair.mustache === 'aucune') return '';
  const [x, y] = U(0, 0.47);
  const w = ctx.L.head.rx * 0.34;
  let d: string;
  switch (c.hair.mustache) {
    case 'fine':
      d = `M${x} ${y - 2}Q${x - w * 0.6} ${y - 6} ${x - w} ${y + 3}Q${x - w * 0.5} ${y} ${x} ${y + 2}Q${x + w * 0.5} ${y} ${x + w} ${y + 3}Q${x + w * 0.6} ${y - 6} ${x} ${y - 2}Z`;
      break;
    case 'epaisse':
      d = smoothPath([[x, y - 7], [x - w * 0.6, y - 9], [x - w * 1.05, y + 2], [x - w * 0.9, y + 8], [x - w * 0.4, y + 4], [x, y + 6], [x + w * 0.4, y + 4], [x + w * 0.9, y + 8], [x + w * 1.05, y + 2], [x + w * 0.6, y - 9]], true, 0.1);
      break;
    default: // guidon
      d = `M${x} ${y - 5}C${x - w * 0.6} ${y - 10} ${x - w * 1.2} ${y + 2} ${x - w * 1.35} ${y - 10}C${x - w * 1.5} ${y - 18} ${x - w * 1.7} ${y - 6} ${x - w * 1.45} ${y - 2}C${x - w * 1.2} ${y + 8} ${x - w * 0.5} ${y + 5} ${x} ${y + 3}C${x + w * 0.5} ${y + 5} ${x + w * 1.2} ${y + 8} ${x + w * 1.45} ${y - 2}C${x + w * 1.7} ${y - 6} ${x + w * 1.5} ${y - 18} ${x + w * 1.35} ${y - 10}C${x + w * 1.2} ${y + 2} ${x + w * 0.6} ${y - 10} ${x} ${y - 5}Z`;
  }
  return p.shape(d, mix(c.hair.color1, c.hair.color2, 0.3), { material: 'cheveux', outline: 2.4, shade: 0.7 });
}
