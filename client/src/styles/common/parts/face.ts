// Le visage : forme de la tête, oreilles, yeux, sourcils, nez, bouche et marques.
// Toutes les positions sont exprimées en coordonnées « tête » (u, v) via ctx.U(u, v),
// ce qui permet de garder les mêmes formes quelle que soit la taille de la tête.
import { EXPRESSIONS, type ExpressionId } from '@atelier/shared';
import { mix, shade, shadowOf } from '../color';
import type { DrawContext } from '../context';
import { ellipsePath, lerp, mirrorHalf, seededRandom, smoothPath, type Pt } from '../geometry';

// ---------------------------------------------------------------------------
// Forme de la tête
// ---------------------------------------------------------------------------

/** Demi-contours (du haut du crâne jusqu'au menton), côté droit de l'écran. */
const FACE_HALVES: Record<string, Pt[]> = {
  ovale: [[0, -1], [0.62, -0.88], [0.95, -0.45], [1, 0.05], [0.9, 0.46], [0.64, 0.8], [0.3, 0.97], [0, 1]],
  rond: [[0, -1], [0.7, -0.86], [1, -0.4], [1.02, 0.1], [0.93, 0.55], [0.66, 0.86], [0.32, 0.99], [0, 1]],
  carre: [[0, -1], [0.7, -0.92], [0.98, -0.55], [1, 0.05], [0.98, 0.5], [0.86, 0.8], [0.45, 0.97], [0, 0.98]],
  coeur: [[0, -0.98], [0.75, -0.9], [1.03, -0.45], [0.99, 0.05], [0.8, 0.48], [0.47, 0.83], [0.17, 0.98], [0, 1]],
  long: [[0, -1], [0.6, -0.9], [0.92, -0.45], [0.95, 0.12], [0.86, 0.56], [0.6, 0.86], [0.28, 0.98], [0, 1]],
};

export function faceOutline(ctx: DrawContext): string {
  const { c, U } = ctx;
  const jaw = lerp(0.82, 1.16, c.face.jaw);
  const taper = ctx.f.chinTaper;
  const half = FACE_HALVES[c.face.shape]!.map(([u, v]) => {
    // La mâchoire n'élargit que le bas du visage.
    let k = v > 0.2 ? lerp(1, jaw, Math.min(1, (v - 0.2) / 0.6)) : 1;
    // Menton affiné selon le style (pointu en Animé).
    if (v > 0.25) k *= 1 - taper * Math.min(1, (v - 0.25) / 0.7);
    return U(u * k, v);
  });
  const pts = mirrorHalf(half, ctx.L.head.cx);
  return smoothPath(pts, true, c.face.shape === 'carre' ? 0.12 : 0);
}

// ---------------------------------------------------------------------------
// Oreilles
// ---------------------------------------------------------------------------

/** Oreilles sur les côtés (humaines, elfiques) : dessinées derrière la tête. */
export function drawSideEars(ctx: DrawContext): string {
  const { c, U, p } = ctx;
  if (c.face.ears === 'animales') return '';
  const skin = c.face.skin;
  let svg = '';
  for (const s of [-1, 1]) {
    let pts: Pt[];
    if (c.face.ears === 'elfiques') {
      pts = [U(s * 0.9, -0.12), U(s * 1.18, -0.3), U(s * 1.62, -0.72), U(s * 1.3, -0.08), U(s * 1.1, 0.3), U(s * 0.9, 0.34)];
    } else {
      pts = [U(s * 0.92, -0.12), U(s * 1.12, -0.2), U(s * 1.2, 0.05), U(s * 1.1, 0.3), U(s * 0.92, 0.34)];
    }
    const d = smoothPath(pts, true, 0.05);
    svg += p.shape(d, skin, { material: 'peau' });
    // Creux de l'oreille
    const inner =
      c.face.ears === 'elfiques'
        ? smoothPath([U(s * 1.0, 0.0), U(s * 1.3, -0.4), U(s * 1.1, 0.15)], false)
        : smoothPath([U(s * 0.98, -0.06), U(s * 1.1, 0.04), U(s * 1.0, 0.22)], false);
    svg += p.line(inner, shadowOf(skin, 0.5), 2.4);
  }
  return svg;
}

/** Oreilles animales, sur le dessus de la tête (couleur des cheveux). */
export function drawTopEars(ctx: DrawContext): string {
  const { c, U, p } = ctx;
  if (c.face.ears !== 'animales') return '';
  let svg = '';
  for (const s of [-1, 1]) {
    const outer = smoothPath([U(s * 0.3, -0.82), U(s * 0.62, -1.55), U(s * 0.95, -0.55)], true, 0.35);
    svg += p.shape(outer, c.hair.color1, { material: 'cheveux' });
    const inner = smoothPath([U(s * 0.44, -0.86), U(s * 0.62, -1.32), U(s * 0.82, -0.72)], true, 0.35);
    svg += p.flat(inner, mix(c.face.skin, '#ff8fa8', 0.45), 0.95);
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Tête : forme, joues, marques
// ---------------------------------------------------------------------------

export function drawHead(ctx: DrawContext): string {
  const { c, U, p, f } = ctx;
  const skin = c.face.skin;
  const d = faceOutline(ctx);
  let svg = p.shape(d, skin, { material: 'peau' });

  // Joues roses (plus fortes avec le maquillage « joues »).
  const blush = c.face.marks.makeup === 'joues' ? 0.55 : f.blush;
  if (blush > 0) {
    const color = c.face.marks.makeup === 'joues' ? c.face.marks.color : '#ff6f7d';
    const grad = ctx.b.radial([
      [0, color, blush],
      [1, color, 0],
    ]);
    for (const s of [-1, 1]) {
      const [x, y] = U(s * 0.52, 0.36);
      svg += `<ellipse cx="${x}" cy="${y}" rx="${ctx.L.head.rx * 0.24}" ry="${ctx.L.head.ry * 0.13}" fill="${grad}"/>`;
    }
  }
  svg += drawMarks(ctx);
  return svg;
}

function drawMarks(ctx: DrawContext): string {
  const { c, U, p } = ctx;
  const m = c.face.marks;
  let svg = '';

  if (m.freckles) {
    const rand = seededRandom(7);
    const color = shade(c.face.skin, 0.32);
    // Plus discrètes dans les styles détaillés.
    const k = ctx.f.look === 'cartoon' ? 1 : 0.6;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const [x, y] = U(s * (0.32 + rand() * 0.32), 0.22 + rand() * 0.22);
        svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((1.3 + rand() * 1) * k).toFixed(1)}" fill="${color}" opacity="${0.75 * k}"/>`;
      }
      // quelques taches sur le nez
      const [x, y] = U(s * 0.12, 0.3);
      svg += `<circle cx="${x}" cy="${y}" r="1.2" fill="${color}" opacity="0.7"/>`;
    }
  }

  // Tatouages (couleur des marques)
  const tc = m.color;
  if (m.tattoo === 'traits') {
    for (const s of [-1, 1]) {
      for (const dv of [0, 0.1]) {
        svg += p.line(smoothPath([U(s * 0.48, 0.3 + dv), U(s * 0.72, 0.26 + dv)], false), tc, 3.2);
      }
    }
  } else if (m.tattoo === 'etoile') {
    const [x, y] = U(0.5, 0.32);
    svg += `<path d="${starPath(x, y, 8, 3.4, 5)}" fill="${tc}"/>`;
  } else if (m.tattoo === 'runes') {
    const [x, y] = U(0, -0.52);
    svg += p.line(`M${x - 12} ${y + 6}l6 -12 6 12M${x - 6} ${y - 6}v12M${x + 6} ${y - 6}v12M${x - 2} ${y}h4`, tc, 2.6);
  }

  // Maquillage de guerre : une bande sur les yeux.
  if (m.makeup === 'guerre') {
    const band = smoothPath(
      [U(-0.95, -0.02), U(0, 0.04), U(0.95, -0.02), U(0.95, 0.2), U(0, 0.28), U(-0.95, 0.2)],
      true,
      0.3,
    );
    svg += `<path d="${band}" fill="${tc}" opacity="0.8" clip-path="${ctx.b.clip(faceOutline(ctx))}"/>`;
  }

  // Cicatrices
  if (m.scar !== 'aucune') {
    const scarColor = mix(c.face.skin, '#9c3d4a', 0.55);
    const [a, bb]: [Pt, Pt] =
      m.scar === 'joue' ? [U(-0.72, 0.22), U(-0.38, 0.5)] : m.scar === 'oeil' ? [U(0.5, -0.32), U(0.34, 0.38)] : [U(-0.25, -0.75), U(0.18, -0.48)];
    svg += p.line(`M${a[0]} ${a[1]}L${bb[0]} ${bb[1]}`, scarColor, 3.4);
    // points de suture
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const x = lerp(a[0], bb[0], t);
      const y = lerp(a[1], bb[1], t);
      const nx = -(bb[1] - a[1]);
      const ny = bb[0] - a[0];
      const n = Math.hypot(nx, ny);
      svg += p.line(`M${x - (nx / n) * 4} ${y - (ny / n) * 4}L${x + (nx / n) * 4} ${y + (ny / n) * 4}`, scarColor, 1.8);
    }
  }
  return svg;
}

export function starPath(cx: number, cy: number, r1: number, r2: number, n: number): string {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = (Math.PI * i) / n - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'Z';
}

// ---------------------------------------------------------------------------
// Yeux
// ---------------------------------------------------------------------------

interface EyeGeom {
  cx: number;
  cy: number;
  w: number; // demi-largeur
  top: number; // hauteur du haut
  bottom: number; // hauteur du bas
  tilt: number; // coin extérieur vers le haut (+) ou le bas (-)
  lid: number; // part couverte par la paupière (0 à 1)
}

function eyeGeom(ctx: DrawContext, side: -1 | 1): EyeGeom {
  const { c, U, f, L } = ctx;
  const e = c.face.eyes;
  const size = lerp(0.8, 1.28, e.size) * f.eyeScale;
  const spacing = lerp(0.3, 0.47, e.spacing);
  const [cx, cy] = U(side * spacing, f.eyeLevel);
  const base = L.head.rx * 0.17 * size;
  const shapes: Record<string, Omit<EyeGeom, 'cx' | 'cy'>> = {
    amande: { w: base * 1.15, top: base * 1.05, bottom: base * 0.75, tilt: base * 0.18, lid: 0 },
    rond: { w: base * 1.0, top: base * 1.1, bottom: base * 1.0, tilt: 0, lid: 0 },
    tombant: { w: base * 1.1, top: base * 1.0, bottom: base * 0.8, tilt: -base * 0.32, lid: 0.1 },
    percant: { w: base * 1.2, top: base * 0.72, bottom: base * 0.6, tilt: base * 0.4, lid: 0.05 },
    endormi: { w: base * 1.1, top: base * 1.0, bottom: base * 0.78, tilt: 0, lid: 0.45 },
  };
  return { cx, cy, ...shapes[e.shape]! };
}

/** Contour de l'œil : coin intérieur → haut → coin extérieur → bas. `side` = -1 à gauche de l'écran. */
function eyePath(g: EyeGeom, side: -1 | 1): string {
  const inner: Pt = [g.cx - side * g.w, g.cy + 1];
  const outer: Pt = [g.cx + side * g.w, g.cy - g.tilt];
  return (
    `M${inner[0]} ${inner[1]}` +
    `C${inner[0] + side * g.w * 0.15} ${g.cy - g.top * 1.25} ${outer[0] - side * g.w * 0.35} ${g.cy - g.top * 1.3 - g.tilt * 0.5} ${outer[0]} ${outer[1]}` +
    `C${outer[0] - side * g.w * 0.2} ${g.cy + g.bottom * 1.25} ${inner[0] + side * g.w * 0.3} ${g.cy + g.bottom * 1.3} ${inner[0]} ${inner[1]}Z`
  );
}

function upperLid(g: EyeGeom, side: -1 | 1, extra = 0): string {
  const inner: Pt = [g.cx - side * g.w, g.cy + 1];
  const outer: Pt = [g.cx + side * (g.w + extra), g.cy - g.tilt - extra * 0.4];
  return (
    `M${inner[0]} ${inner[1]}` +
    `C${inner[0] + side * g.w * 0.15} ${g.cy - g.top * 1.25} ${outer[0] - side * g.w * 0.35} ${g.cy - g.top * 1.3 - g.tilt * 0.5} ${outer[0]} ${outer[1]}`
  );
}

export function drawEyes(ctx: DrawContext): string {
  let svg = '';
  for (const side of [-1, 1] as const) {
    const id = side === -1 ? 'd' : 'g'; // à gauche de l'écran = œil droit du personnage
    const g = eyeGeom(ctx, side);
    svg += `<g data-eye="${id}">`;
    svg += `<g data-eyestate="ouverts">${openEye(ctx, g, side)}</g>`;
    svg += `<g data-eyestate="fermes" display="none">${closedEye(ctx, g, side, false)}</g>`;
    svg += `<g data-eyestate="joie" display="none">${closedEye(ctx, g, side, true)}</g>`;
    svg += `</g>`;
  }
  return svg;
}

function openEye(ctx: DrawContext, g: EyeGeom, side: -1 | 1): string {
  if (ctx.f.look === 'anime') return openEyeAnime(ctx, { ...g, top: g.top * 1.22, bottom: g.bottom * 1.05 }, side);
  if (ctx.f.look === 'realiste') return openEyeRealistic(ctx, { ...g, top: g.top * 0.9, bottom: g.bottom * 0.85 }, side);
  const { c, p, b, f } = ctx;
  const ink = p.ink;
  const outline = eyePath(g, side);
  const clip = b.clip(outline);
  const irisR = Math.min(g.top, g.bottom * 1.3) * f.irisRatio * 1.05;
  const ix = g.cx + side * g.w * 0.04;
  const iy = g.cy + g.top * 0.05;
  const iris = c.face.eyes.iris;
  const irisFill = b.radial(
    [
      [0, mix(iris, '#ffffff', 0.25)],
      [0.55, iris],
      [1, shade(iris, 0.45)],
    ],
    0.5,
    0.62,
    0.6,
  );

  let svg = `<path d="${outline}" fill="#fffdf8"/>`;
  svg += `<g clip-path="${clip}">`;
  // ombre de la paupière sur le blanc de l'œil
  svg += `<path d="${outline}" fill="${shadowOf('#e8e2f0', 0.2)}" transform="translate(0 ${-g.top * 0.25})" opacity="0.0"/>`;
  svg += `<ellipse cx="${g.cx}" cy="${g.cy - g.top * 0.9}" rx="${g.w * 1.2}" ry="${g.top * 0.6}" fill="#c9bfdc" opacity="0.55"/>`;
  svg += `<circle cx="${ix}" cy="${iy}" r="${irisR}" fill="${irisFill}"/>`;
  svg += `<circle cx="${ix}" cy="${iy}" r="${irisR}" fill="none" stroke="${shade(iris, 0.6)}" stroke-width="1.6"/>`;
  svg += `<circle cx="${ix}" cy="${iy + irisR * 0.05}" r="${irisR * 0.46}" fill="#1a1020"/>`;
  // Reflets
  svg += `<circle cx="${ix - irisR * 0.38}" cy="${iy - irisR * 0.4}" r="${irisR * 0.3}" fill="#fff"/>`;
  if (f.eyeHighlights > 1) svg += `<circle cx="${ix + irisR * 0.42}" cy="${iy + irisR * 0.38}" r="${irisR * 0.14}" fill="#fff" opacity="0.9"/>`;
  if (f.eyeHighlights > 2)
    svg += `<path d="M${ix - irisR * 0.7} ${iy + irisR * 0.5}q${irisR * 0.7} ${irisR * 0.45} ${irisR * 1.3} 0" stroke="#fff" stroke-width="1.4" fill="none" opacity="0.6"/>`;
  // Paupière tombante (yeux endormis, tombants)
  if (g.lid > 0) {
    const lidY = g.cy - g.top * 1.3 + g.top * 2.2 * g.lid;
    svg += `<rect x="${g.cx - g.w * 1.5}" y="${g.cy - g.top * 2}" width="${g.w * 3}" height="${lidY - (g.cy - g.top * 2)}" fill="${c.face.skin}"/>`;
    svg += `<path d="M${g.cx - g.w * 1.3} ${lidY}Q${g.cx} ${lidY + g.top * 0.25} ${g.cx + g.w * 1.3} ${lidY}" stroke="${ink}" stroke-width="2.4" fill="none"/>`;
  }
  svg += `</g>`;
  // Contour fin du bas, trait épais du haut (la paupière)
  svg += `<path d="${outline}" fill="none" stroke="${ink}" stroke-width="1.6" opacity="0.7"/>`;
  svg += p.line(upperLid(g, side, 2), ink, p.lineWidth * 1.15);
  svg += lashes(ctx, g, side);
  if (c.face.marks.makeup === 'eyeliner') {
    const ox = g.cx + side * g.w;
    const oy = g.cy - g.tilt;
    svg += `<path d="M${ox - side * g.w * 0.5} ${oy - g.top * 0.75}L${ox + side * g.w * 0.55} ${oy - g.top * 0.6}L${ox} ${oy + 1}Z" fill="${c.face.marks.color}" stroke="${ink}" stroke-width="1"/>`;
  }
  return svg;
}

/** Paupière tombante commune aux trois façons de dessiner l'œil. */
function droopyLid(ctx: DrawContext, g: EyeGeom, color: string, width: number): string {
  if (g.lid <= 0) return '';
  const lidY = g.cy - g.top * 1.3 + g.top * 2.2 * g.lid;
  return (
    `<rect x="${g.cx - g.w * 1.5}" y="${g.cy - g.top * 2}" width="${g.w * 3}" height="${lidY - (g.cy - g.top * 2)}" fill="${ctx.c.face.skin}"/>` +
    `<path d="M${g.cx - g.w * 1.3} ${lidY}Q${g.cx} ${lidY + g.top * 0.25} ${g.cx + g.w * 1.3} ${lidY}" stroke="${color}" stroke-width="${width}" fill="none"/>`
  );
}

/**
 * Œil « animé » : très grand, iris ovale en dégradé vertical (sombre en haut, clair en bas),
 * gros reflets blancs, et paupière supérieure épaisse avec une petite « aile » au coin.
 */
function openEyeAnime(ctx: DrawContext, g: EyeGeom, side: -1 | 1): string {
  const { c, p, b, f } = ctx;
  const ink = p.ink;
  const outline = eyePath(g, side);
  const clip = b.clip(outline);
  const iris = c.face.eyes.iris;
  const ir = Math.min(g.w, g.top) * f.irisRatio;
  const ix = g.cx + side * g.w * 0.06;
  const iy = g.cy + g.top * 0.08;
  const irisFill = b.linear([
    [0, shade(iris, 0.6)],
    [0.45, iris],
    [0.85, mix(iris, '#ffffff', 0.45)],
    [1, mix(iris, '#ffffff', 0.6)],
  ]);
  let svg = `<path d="${outline}" fill="#ffffff"/>`;
  svg += `<g clip-path="${clip}">`;
  svg += `<ellipse cx="${ix}" cy="${iy}" rx="${ir * 0.82}" ry="${ir * 1.22}" fill="${irisFill}"/>`;
  svg += `<ellipse cx="${ix}" cy="${iy}" rx="${ir * 0.82}" ry="${ir * 1.22}" fill="none" stroke="${shade(iris, 0.65)}" stroke-width="1.4"/>`;
  svg += `<ellipse cx="${ix}" cy="${iy + ir * 0.05}" rx="${ir * 0.34}" ry="${ir * 0.55}" fill="${shade(iris, 0.8)}"/>`;
  // Ombre portée de la paupière sur le haut de l'œil (cel-shading net)
  svg += `<ellipse cx="${g.cx}" cy="${g.cy - g.top * 1.05}" rx="${g.w * 1.3}" ry="${g.top * 0.55}" fill="${shadowOf(iris, 0.55)}" opacity="0.45"/>`;
  // Reflets : un grand ovale, un petit rond, un trait courbe en bas
  svg += `<ellipse cx="${ix - side * ir * 0.3}" cy="${iy - ir * 0.5}" rx="${ir * 0.3}" ry="${ir * 0.42}" fill="#fff" transform="rotate(${side * -20} ${ix - side * ir * 0.3} ${iy - ir * 0.5})"/>`;
  svg += `<circle cx="${ix + side * ir * 0.35}" cy="${iy + ir * 0.55}" r="${ir * 0.14}" fill="#fff"/>`;
  svg += `<path d="M${ix - ir * 0.55} ${iy + ir * 0.75}Q${ix} ${iy + ir * 1.05} ${ix + ir * 0.55} ${iy + ir * 0.75}" stroke="#fff" stroke-width="1.3" fill="none" opacity="0.7"/>`;
  svg += droopyLid(ctx, g, ink, 2.4);
  svg += `</g>`;
  // Paupière supérieure épaisse, plus marquée vers l'extérieur, avec une petite « aile »
  const ox = g.cx + side * g.w;
  const oy = g.cy - g.tilt;
  svg += p.line(upperLid(g, side, 1), ink, p.lineWidth * 1.9);
  svg += `<path d="M${ox - side * g.w * 0.25} ${oy - g.top * 0.55}L${ox + side * g.w * 0.32} ${oy - g.top * 0.35}L${ox - side * 1} ${oy + 2}Z" fill="${ink}"/>`;
  // Paupière inférieure : juste un petit trait côté extérieur
  svg += p.line(`M${g.cx + side * g.w * 0.2} ${g.cy + g.bottom * 1.02}Q${g.cx + side * g.w * 0.75} ${g.cy + g.bottom * 0.9} ${ox - side * 1} ${oy + 3}`, ink, 1.4, { opacity: 0.8 });
  svg += lashes(ctx, g, side);
  if (c.face.marks.makeup === 'eyeliner') {
    svg += `<path d="M${ox - side * g.w * 0.4} ${oy - g.top * 0.7}L${ox + side * g.w * 0.65} ${oy - g.top * 0.75}L${ox} ${oy + 1}Z" fill="${c.face.marks.color}"/>`;
  }
  return svg;
}

/**
 * Œil « semi-réaliste » : iris plus petit avec un anneau sombre et des fibres,
 * coin intérieur rosé, pli de paupière, traits doux (pas d'encre noire épaisse).
 */
function openEyeRealistic(ctx: DrawContext, g: EyeGeom, side: -1 | 1): string {
  const { c, b, f } = ctx;
  const skin = c.face.skin;
  const lineCol = shade(skin, 0.62);
  const outline = eyePath(g, side);
  const clip = b.clip(outline);
  const iris = c.face.eyes.iris;
  const ir = Math.min(g.top, g.bottom * 1.25) * f.irisRatio * 1.35;
  const ix = g.cx + side * g.w * 0.05;
  const iy = g.cy + g.top * 0.02;
  const sclera = b.radial([
    [0, '#fbf8f4'],
    [0.7, '#efe6e0'],
    [1, '#cdbdb6'],
  ]);
  const irisFill = b.radial([
    [0, mix(iris, '#fff3c8', 0.35)],
    [0.45, iris],
    [0.82, shade(iris, 0.3)],
    [1, shade(iris, 0.75)],
  ]);
  let svg = `<path d="${outline}" fill="${sclera}"/>`;
  svg += `<g clip-path="${clip}">`;
  svg += `<circle cx="${ix}" cy="${iy}" r="${ir}" fill="${irisFill}"/>`;
  // Fibres de l'iris
  let fibers = '';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    fibers += `M${(ix + Math.cos(a) * ir * 0.42).toFixed(1)} ${(iy + Math.sin(a) * ir * 0.42).toFixed(1)}L${(ix + Math.cos(a) * ir * 0.88).toFixed(1)} ${(iy + Math.sin(a) * ir * 0.88).toFixed(1)}`;
  }
  svg += `<path d="${fibers}" stroke="${mix(iris, '#ffffff', 0.5)}" stroke-width="0.6" opacity="0.45"/>`;
  svg += `<circle cx="${ix}" cy="${iy}" r="${ir * 0.36}" fill="#0f0a0c"/>`;
  // Ombre douce de la paupière
  svg += `<ellipse cx="${g.cx}" cy="${g.cy - g.top * 1.0}" rx="${g.w * 1.3}" ry="${g.top * 0.7}" fill="${shadowOf(skin, 0.5)}" opacity="0.4"/>`;
  svg += `<circle cx="${ix - ir * 0.35}" cy="${iy - ir * 0.38}" r="${ir * 0.18}" fill="#fff" opacity="0.92"/>`;
  svg += `<circle cx="${ix + ir * 0.3}" cy="${iy + ir * 0.35}" r="${ir * 0.07}" fill="#fff" opacity="0.6"/>`;
  svg += droopyLid(ctx, g, lineCol, 1.6);
  svg += `</g>`;
  // Coin intérieur rosé
  svg += `<ellipse cx="${g.cx - side * g.w * 0.93}" cy="${g.cy + 1}" rx="${g.w * 0.12}" ry="${g.bottom * 0.35}" fill="#e39a9a" opacity="0.7"/>`;
  // Paupière supérieure, pli au-dessus, paupière inférieure légère
  svg += `<path d="${upperLid(g, side, 0.5)}" fill="none" stroke="#2a1a1a" stroke-width="2" stroke-linecap="round" opacity="0.85"/>`;
  const crease = upperLid({ ...g, cy: g.cy - g.top * 0.55, top: g.top * 0.9, w: g.w * 0.95 }, side);
  svg += `<path d="${crease}" fill="none" stroke="${lineCol}" stroke-width="1.2" opacity="0.5"/>`;
  svg += `<path d="M${g.cx - side * g.w * 0.8} ${g.cy + g.bottom * 0.95}Q${g.cx} ${g.cy + g.bottom * 1.35} ${g.cx + side * g.w * 0.95} ${g.cy - g.tilt + 1}" fill="none" stroke="${lineCol}" stroke-width="1" opacity="0.45"/>`;
  svg += lashes(ctx, g, side);
  if (c.face.marks.makeup === 'eyeliner') {
    const ox = g.cx + side * g.w;
    const oy = g.cy - g.tilt;
    svg += `<path d="M${ox - side * g.w * 0.6} ${oy - g.top * 0.8}L${ox + side * g.w * 0.45} ${oy - g.top * 0.55}L${ox} ${oy}Z" fill="${c.face.marks.color}" opacity="0.85"/>`;
  }
  return svg;
}

function lashes(ctx: DrawContext, g: EyeGeom, side: -1 | 1): string {
  const kind = ctx.c.face.eyes.lashes;
  if (kind === 'aucuns') return '';
  const ox = g.cx + side * g.w;
  const oy = g.cy - g.tilt;
  const len = kind === 'longs' ? g.top * 0.75 : g.top * 0.42;
  let d = '';
  const n = kind === 'longs' ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const x = ox - side * g.w * 0.45 * t;
    const y = oy - g.top * 0.55 * t - 1;
    d += `M${x} ${y}q${side * len * 0.5} ${-len * 0.2} ${side * len * 0.8} ${-len * 0.75}`;
  }
  return ctx.p.line(d, ctx.p.ink, kind === 'longs' ? 2.6 : 2.2);
}

function closedEye(ctx: DrawContext, g: EyeGeom, side: -1 | 1, happy: boolean): string {
  const { p } = ctx;
  const inner: Pt = [g.cx - side * g.w, g.cy];
  const outer: Pt = [g.cx + side * g.w, g.cy - g.tilt * 0.5];
  const bend = happy ? -g.top * 1.4 : g.bottom * 0.7;
  const d = `M${inner[0]} ${inner[1]}Q${g.cx} ${g.cy + bend} ${outer[0]} ${outer[1]}`;
  return p.line(d, p.ink, p.lineWidth * 1.1) + (happy ? '' : lashes(ctx, { ...g, tilt: g.tilt * 0.5, top: g.top * 0.4 }, side));
}

// ---------------------------------------------------------------------------
// Sourcils
// ---------------------------------------------------------------------------

export function drawBrow(ctx: DrawContext, side: -1 | 1): string {
  const { c, U, p, f } = ctx;
  const br = c.face.brows;
  const g = eyeGeom(ctx, side);
  const y = g.cy - g.top * 1.55 - 6;
  const w = g.w * 1.25;
  const t = lerp(2.2, 6.5, br.thickness) * (br.shape === 'fin' ? 0.55 : br.shape === 'broussailleux' ? 1.45 : 1);
  const inner: Pt = [g.cx - side * w * 0.95, y + 2];
  const outer: Pt = [g.cx + side * w, y + 3];
  const arch = br.shape === 'arque' ? -9 : br.shape === 'fronce' ? -2 : br.shape === 'droit' ? -2 : -5;
  const mid: Pt = [g.cx + side * w * 0.15, y + arch];
  const innerFinal: Pt = br.shape === 'fronce' ? [inner[0], inner[1] + 5] : inner;
  void U;
  void f;
  // Forme effilée : épaisse côté intérieur, fine côté extérieur.
  const top: Pt[] = [
    [innerFinal[0], innerFinal[1] - t],
    [mid[0], mid[1] - t * 0.75],
    [outer[0], outer[1] - t * 0.12],
  ];
  const bottom: Pt[] = [
    [outer[0], outer[1] + t * 0.12],
    [mid[0], mid[1] + t * 0.55],
    [innerFinal[0], innerFinal[1] + t * 0.6],
  ];
  let svg = p.shape(smoothPath([...top, ...bottom], true, 0.1), br.color, { shade: 0.4, outline: 1.2 });
  if (br.shape === 'broussailleux') {
    let hairs = '';
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const x = lerp(innerFinal[0], outer[0], k);
      const yy = lerp(innerFinal[1], outer[1], k) + (k < 0.5 ? arch * k * 2 : arch * (1 - k) * 2) * 0.9 - t * 0.6;
      hairs += `M${x} ${yy}l${side * 3} ${-4 + (i % 2) * 2}`;
    }
    svg += p.line(hairs, br.color, 2);
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Nez
// ---------------------------------------------------------------------------

export function drawNose(ctx: DrawContext): string {
  if (ctx.f.look === 'anime') return drawNoseAnime(ctx);
  if (ctx.f.look === 'realiste') return drawNoseRealistic(ctx);
  const { c, U, p, f } = ctx;
  const n = c.face.nose;
  const k = lerp(0.75, 1.3, n.size) * f.noseScale;
  const [x, y] = U(0, 0.36);
  const s = ctx.L.head.rx * 0.1 * k;
  const skinDark = shadowOf(c.face.skin, 0.45);
  const ink = p.ink;
  let svg = '';
  switch (n.shape) {
    case 'bouton':
      svg += `<ellipse cx="${x}" cy="${y}" rx="${s * 1.25}" ry="${s * 0.95}" fill="${shade(c.face.skin, 0.06)}"/>`;
      svg += p.line(`M${x - s * 1.1} ${y + s * 0.4}Q${x} ${y + s * 1.35} ${x + s * 1.2} ${y + s * 0.3}`, ink, 2.4);
      svg += `<circle cx="${x - s * 0.4}" cy="${y - s * 0.3}" r="${s * 0.32}" fill="#fff" opacity="0.6"/>`;
      break;
    case 'droit':
      svg += p.line(`M${x + s * 0.4} ${y - s * 3}L${x + s * 0.9} ${y + s * 0.2}Q${x + s * 0.4} ${y + s * 1} ${x - s * 0.6} ${y + s * 0.7}`, ink, 2.4);
      svg += p.flat(`M${x + s * 0.4} ${y - s * 3}L${x + s * 0.9} ${y + s * 0.2}L${x + s * 1.6} ${y}Z`, skinDark, 0.35);
      break;
    case 'aquilin':
      svg += p.line(`M${x + s * 0.2} ${y - s * 3.2}Q${x + s * 1.6} ${y - s * 1.6} ${x + s * 1.2} ${y + s * 0.6}Q${x + s * 0.3} ${y + s * 1.1} ${x - s * 0.7} ${y + s * 0.6}`, ink, 2.6);
      svg += `<circle cx="${x - s * 0.2}" cy="${y + s * 0.45}" r="${s * 0.25}" fill="${ink}" opacity="0.6"/>`;
      break;
    case 'large':
      svg += p.line(
        `M${x - s * 1.7} ${y}Q${x - s * 2.1} ${y + s * 1.1} ${x - s * 0.9} ${y + s * 1}Q${x} ${y + s * 1.6} ${x + s * 0.9} ${y + s * 1}Q${x + s * 2.1} ${y + s * 1.1} ${x + s * 1.7} ${y}`,
        ink,
        2.4,
      );
      svg += `<ellipse cx="${x}" cy="${y + s * 0.2}" rx="${s * 1.5}" ry="${s * 0.9}" fill="${skinDark}" opacity="0.2"/>`;
      break;
    case 'pointu':
      svg += p.shape(`M${x} ${y - s * 2.6}L${x + s * 1.3} ${y + s * 0.9}Q${x} ${y + s * 1.4} ${x - s * 0.9} ${y + s * 0.8}Z`, shade(c.face.skin, 0.04), {
        outline: 2,
        shade: 0.8,
      });
      break;
    case 'retrousse':
      svg += p.line(`M${x - s * 1} ${y + s * 0.5}Q${x - s * 0.2} ${y + s * 1.2} ${x + s * 0.9} ${y + s * 0.2}Q${x + s * 1.2} ${y - s * 0.3} ${x + s * 0.7} ${y - s * 0.6}`, ink, 2.4);
      svg += `<circle cx="${x - s * 0.1}" cy="${y + s * 0.4}" r="${s * 0.3}" fill="${ink}" opacity="0.55"/>`;
      svg += `<circle cx="${x + s * 0.2}" cy="${y - s * 0.5}" r="${s * 0.35}" fill="#fff" opacity="0.6"/>`;
      break;
  }
  return svg;
}

/** Nez « animé » : presque rien, un petit trait et une ombre nette. */
function drawNoseAnime(ctx: DrawContext): string {
  const { c, U, p, f } = ctx;
  const n = c.face.nose;
  const k = lerp(0.75, 1.3, n.size) * f.noseScale;
  const [x, y] = U(0, 0.34);
  const s = ctx.L.head.rx * 0.1 * k;
  const dark = shadowOf(c.face.skin, 0.4);
  const lift = n.shape === 'retrousse' ? -s * 0.4 : n.shape === 'aquilin' ? s * 0.3 : 0;
  const len = n.shape === 'pointu' || n.shape === 'aquilin' ? 1.4 : n.shape === 'bouton' ? 0.8 : 1;
  let svg = `<path d="M${x + s * 0.2} ${y - s * 2 * len}L${x + s * 1.1} ${y + s * 0.5 + lift}L${x + s * 0.1} ${y + s * 0.8}Z" fill="${dark}" opacity="0.45"/>`;
  svg += p.line(`M${x + s * 0.6} ${y + s * 0.35 + lift}L${x + s * 0.1} ${y + s * 0.8}`, p.ink, 1.8, { opacity: 0.85 });
  if (n.shape === 'large') svg += p.line(`M${x - s * 1.1} ${y + s * 0.7}q${s * 0.3} ${s * 0.3} ${s * 0.6} ${s * 0.2}`, p.ink, 1.4, { opacity: 0.6 });
  return svg;
}

/** Nez « semi-réaliste » : modelé par la lumière (ombre de l'arête, narines, reflet), sans contour. */
function drawNoseRealistic(ctx: DrawContext): string {
  const { c, U, b, f } = ctx;
  const n = c.face.nose;
  const k = lerp(0.8, 1.25, n.size) * f.noseScale;
  const [x, y] = U(0, 0.36);
  const s = ctx.L.head.rx * 0.1 * k;
  const skin = c.face.skin;
  const dark = shadowOf(skin, 0.55);
  // Paramètres par forme : largeur des ailes, longueur, bosse, nez relevé.
  const P = {
    bouton: { w: 1.1, len: 2.4, bump: 0, up: 0.2, tip: 1.2 },
    droit: { w: 1.2, len: 3.2, bump: 0, up: 0, tip: 1 },
    aquilin: { w: 1.2, len: 3.4, bump: 0.8, up: -0.3, tip: 1 },
    large: { w: 1.75, len: 2.8, bump: 0, up: 0, tip: 1.3 },
    pointu: { w: 1.0, len: 3.6, bump: 0.2, up: -0.2, tip: 0.8 },
    retrousse: { w: 1.15, len: 2.6, bump: -0.3, up: 0.5, tip: 1.1 },
  }[n.shape];
  const tipY = y + s * (0.3 - P.up);
  // Ombre de l'arête (côté droit de l'écran, la lumière vient d'en haut à gauche)
  const ridge = b.linear(
    [
      [0, dark, 0],
      [1, dark, 0.55],
    ],
    0,
    0,
    1,
    0,
  );
  let svg = `<path d="M${x + s * 0.2} ${y - s * P.len}Q${x + s * (0.9 + P.bump)} ${y - s * P.len * 0.4} ${x + s * 1.1} ${tipY}L${x + s * 0.35} ${tipY + s * 0.3}Q${x + s * 0.5} ${y - s * P.len * 0.5} ${x - s * 0.1} ${y - s * P.len}Z" fill="${ridge}"/>`;
  // Ombre sous le nez
  svg += `<ellipse cx="${x + s * 0.2}" cy="${tipY + s * 1.0}" rx="${s * P.w * 1.1}" ry="${s * 0.45}" fill="${dark}" opacity="0.35"/>`;
  // Ailes du nez et narines
  for (const side of [-1, 1]) {
    svg += `<path d="M${x + side * s * P.w * 0.55} ${tipY - s * 0.5}Q${x + side * s * P.w * 1.15} ${tipY + s * 0.1} ${x + side * s * P.w * 0.6} ${tipY + s * 0.75}" fill="none" stroke="${dark}" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>`;
    svg += `<ellipse cx="${x + side * s * P.w * 0.42}" cy="${tipY + s * 0.62}" rx="${s * 0.32}" ry="${s * 0.17}" fill="${shade(skin, 0.6)}" opacity="0.7" transform="rotate(${side * 15} ${x + side * s * P.w * 0.42} ${tipY + s * 0.62})"/>`;
  }
  // Reflet sur le bout du nez
  svg += `<ellipse cx="${x - s * 0.15}" cy="${tipY - s * 0.15}" rx="${s * 0.45 * P.tip}" ry="${s * 0.3 * P.tip}" fill="#fff6ea" opacity="0.4"/>`;
  return svg;
}

// ---------------------------------------------------------------------------
// Bouche : on dessine TOUTES les expressions, seule la bonne est visible.
// Le moteur d'animation change l'expression en affichant une autre variante.
// ---------------------------------------------------------------------------

export function drawMouthVariants(ctx: DrawContext): string {
  let svg = '';
  for (const id of EXPRESSIONS.ids) {
    const visible = id === ctx.c.face.mouth.expression;
    svg += `<g data-mouth="${id}"${visible ? '' : ' display="none"'}>${drawMouth(ctx, id)}</g>`;
  }
  return svg;
}

function drawMouth(ctx: DrawContext, expr: ExpressionId): string {
  const { c, U, p, f } = ctx;
  const m = c.face.mouth;
  const widths = { petite: 0.2, moyenne: 0.28, large: 0.38, pleine: 0.3 } as const;
  const w = ctx.L.head.rx * widths[m.shape] * f.mouthScale;
  const [x, y] = U(0, 0.62);
  const ink = p.ink;
  const lipK = lerp(0.2, 1, m.lips) * (m.shape === 'pleine' ? 1.5 : 1);
  const lipColor = mix(m.lipColor, c.face.skin, 0.35);
  const inside = '#6b1f35';
  const tongue = '#e8737f';
  // Trait de la bouche : plus fin en Animé et en Semi-réaliste.
  const mw = f.look === 'cartoon' ? 2.6 : f.look === 'anime' ? 1.9 : 1.3;
  let svg = '';

  const lowerLip = (yy: number, width: number) =>
    lipK > 0.25
      ? `<path d="M${x - width * 0.7} ${yy}Q${x} ${yy + 4 + lipK * 6} ${x + width * 0.7} ${yy}Q${x} ${yy + 1.5} ${x - width * 0.7} ${yy}Z" fill="${lipColor}" opacity="${Math.min(1, lipK)}"/>`
      : '';
  const corners = (yy: number, width: number, up: number) =>
    p.line(`M${x - width - 2} ${yy - up - 2}q2 ${up * 0.5 + 2} 4 ${up * 0.2 + 3}M${x + width + 2} ${yy - up - 2}q-2 ${up * 0.5 + 2} -4 ${up * 0.2 + 3}`, ink, 1.6, { opacity: 0.6 });

  switch (expr) {
    case 'neutre':
      svg += lowerLip(y + 2, w);
      svg += p.line(`M${x - w} ${y}Q${x} ${y + 3} ${x + w} ${y}`, ink, 2.8);
      break;
    case 'sourire': {
      const d = `M${x - w} ${y - 3}Q${x} ${y + 1} ${x + w} ${y - 3}Q${x + w * 0.7} ${y + w * 0.95} ${x} ${y + w * 0.95}Q${x - w * 0.7} ${y + w * 0.95} ${x - w} ${y - 3}Z`;
      const clip = ctx.b.clip(d);
      svg += `<path d="${d}" fill="${inside}"/>`;
      svg += `<g clip-path="${clip}"><rect x="${x - w}" y="${y - 6}" width="${w * 2}" height="${w * 0.32 + 5}" fill="#fff"/><ellipse cx="${x}" cy="${y + w * 0.95}" rx="${w * 0.55}" ry="${w * 0.38}" fill="${tongue}"/></g>`;
      svg += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${mw}" stroke-linejoin="round"/>`;
      svg += corners(y - 2, w, 3);
      break;
    }
    case 'rire': {
      const ww = w * 1.15;
      const d = `M${x - ww} ${y - 5}Q${x} ${y - 2} ${x + ww} ${y - 5}Q${x + ww * 0.8} ${y + ww * 1.35} ${x} ${y + ww * 1.35}Q${x - ww * 0.8} ${y + ww * 1.35} ${x - ww} ${y - 5}Z`;
      const clip = ctx.b.clip(d);
      svg += `<path d="${d}" fill="${inside}"/>`;
      svg += `<g clip-path="${clip}"><rect x="${x - ww}" y="${y - 8}" width="${ww * 2}" height="${ww * 0.3 + 6}" fill="#fff"/><ellipse cx="${x}" cy="${y + ww * 1.3}" rx="${ww * 0.6}" ry="${ww * 0.5}" fill="${tongue}"/></g>`;
      svg += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${mw}" stroke-linejoin="round"/>`;
      break;
    }
    case 'colere': {
      const d = `M${x - w} ${y + 4}Q${x} ${y - 5} ${x + w} ${y + 4}L${x + w * 0.85} ${y + w * 0.55}Q${x} ${y + w * 0.4} ${x - w * 0.85} ${y + w * 0.55}Z`;
      svg += `<path d="${d}" fill="#fff" stroke="${ink}" stroke-width="${mw}" stroke-linejoin="round"/>`;
      // dents serrées
      const midY = y + w * 0.25;
      svg += p.line(`M${x - w * 0.9} ${midY}Q${x} ${midY - 3} ${x + w * 0.9} ${midY}`, ink, 1.6);
      for (const k of [-0.45, 0, 0.45]) svg += p.line(`M${x + w * k} ${y - 1}V${y + w * 0.5}`, ink, 1.3);
      break;
    }
    case 'surprise': {
      const r = w * 0.48;
      svg += `<ellipse cx="${x}" cy="${y + r * 0.6}" rx="${r * 0.85}" ry="${r * 1.15}" fill="${inside}" stroke="${ink}" stroke-width="${mw}"/>`;
      svg += `<ellipse cx="${x}" cy="${y + r * 1.25}" rx="${r * 0.5}" ry="${r * 0.35}" fill="${tongue}"/>`;
      break;
    }
    case 'triste':
      svg += lowerLip(y + 4, w * 0.9);
      svg += p.line(`M${x - w * 0.9} ${y + 6}Q${x} ${y - 5} ${x + w * 0.9} ${y + 6}`, ink, 2.8);
      break;
    case 'moqueur':
      svg += lowerLip(y + 2, w);
      svg += p.line(`M${x - w} ${y + 2}Q${x - w * 0.1} ${y + 5} ${x + w} ${y - 6}`, ink, 2.8);
      svg += p.line(`M${x + w - 1} ${y - 9}q3 2 3 6`, ink, 1.8);
      break;
  }
  return svg;
}

/** Contour de la tête sous forme d'ellipse (utile pour certaines coiffures). */
export function headEllipse(ctx: DrawContext, k = 1): string {
  const { cx, cy, rx, ry } = ctx.L.head;
  return ellipsePath(cx, cy, rx * k, ry * k);
}
