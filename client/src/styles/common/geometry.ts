// Outils de géométrie pour construire des chemins SVG propres.

export type Pt = [number, number];

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const r1 = (v: number) => Math.round(v * 10) / 10;
const p = ([x, y]: Pt) => `${r1(x)} ${r1(y)}`;

/**
 * Courbe lisse qui passe par tous les points (méthode Catmull-Rom convertie en Bézier).
 * C'est l'outil principal pour dessiner des formes organiques sans angles.
 * tension : 0 = très rond, 1 = presque des lignes droites.
 */
export function smoothPath(points: Pt[], closed = true, tension = 0): string {
  const n = points.length;
  if (n < 2) return '';
  const k = (1 - tension) / 6;
  const get = (i: number): Pt => {
    if (closed) return points[(i + n) % n]!;
    return points[Math.max(0, Math.min(n - 1, i))]!;
  };
  let d = `M${p(points[0]!)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${p(c1)} ${p(c2)} ${p(p2)}`;
  }
  return closed ? `${d}Z` : d;
}

/** Ajoute le symétrique (par rapport à l'axe vertical x = cx) d'une moitié de forme. */
export function mirrorHalf(half: Pt[], cx: number): Pt[] {
  const mirrored = [...half].reverse().map(([x, y]) => [2 * cx - x, y] as Pt);
  // On évite de dupliquer les points posés sur l'axe.
  const onAxis = (pt: Pt) => Math.abs(pt[0] - cx) < 0.01;
  const start = onAxis(half[half.length - 1]!) ? 1 : 0;
  const end = onAxis(half[0]!) ? mirrored.length - 1 : mirrored.length;
  return [...half, ...mirrored.slice(start, end)];
}

/** Polygone simple (angles vifs). */
export function polyPath(points: Pt[], closed = true): string {
  return points.map((pt, i) => `${i ? 'L' : 'M'}${p(pt)}`).join('') + (closed ? 'Z' : '');
}

/** Ellipse sous forme de chemin. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0Z`;
}

/** Transforme des points exprimés dans un repère (centre, demi-largeur, demi-hauteur). */
export function frame(cx: number, cy: number, sx: number, sy: number) {
  return (pts: Pt[]): Pt[] => pts.map(([u, v]) => [cx + u * sx, cy + v * sy]);
}

/** Membre (bras, jambe) : un « tube » arrondi entre deux points, d'épaisseurs w1 puis w2. */
export function limbPath(a: Pt, b: Pt, w1: number, w2: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Pt[] = [
    [a[0] + nx * w1, a[1] + ny * w1],
    [a[0] + dx * 0.5 + nx * (w1 + w2) * 0.52, a[1] + dy * 0.5 + ny * (w1 + w2) * 0.52],
    [b[0] + nx * w2, b[1] + ny * w2],
    [b[0] + dx / len * w2 * 0.9, b[1] + dy / len * w2 * 0.9],
    [b[0] - nx * w2, b[1] - ny * w2],
    [a[0] + dx * 0.5 - nx * (w1 + w2) * 0.52, a[1] + dy * 0.5 - ny * (w1 + w2) * 0.52],
    [a[0] - nx * w1, a[1] - ny * w1],
    [a[0] - dx / len * w1 * 0.9, a[1] - dy / len * w1 * 0.9],
  ];
  return smoothPath(pts, true, 0.15);
}

/** Petit générateur pseudo-aléatoire reproductible (mêmes données = même dessin). */
export function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Décale un chemin SVG de (dx, dy). Nos chemins commencent toujours par une commande
 * absolue : il suffit de décaler les coordonnées des commandes absolues (majuscules) ;
 * les commandes relatives (minuscules) suivent toutes seules.
 */
export function translatePath(d: string, dx: number, dy: number): string {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let out = '';
  let cmd = '';
  let argIndex = 0;
  for (const tok of tokens) {
    if (/[a-zA-Z]/.test(tok)) {
      cmd = tok;
      argIndex = 0;
      out += tok;
      continue;
    }
    let v = parseFloat(tok);
    if (cmd === cmd.toUpperCase()) {
      switch (cmd) {
        case 'H':
          v += dx;
          break;
        case 'V':
          v += dy;
          break;
        case 'A': {
          const k = argIndex % 7;
          if (k === 5) v += dx;
          if (k === 6) v += dy;
          break;
        }
        default:
          v += argIndex % 2 === 0 ? dx : dy;
      }
    }
    argIndex++;
    out += `${Math.round(v * 10) / 10} `;
  }
  return out;
}

/**
 * Boîte englobante approximative d'un chemin en coordonnées absolues (points de contrôle inclus).
 * Renvoie null si le chemin utilise des commandes relatives ou des arcs (calcul impossible simplement).
 */
export function pathBBox(d: string): [number, number, number, number] | null {
  if (/[a-yA]/.test(d.replace(/[eE][-+]?\d/g, ''))) return null;
  const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/g);
  if (!nums || nums.length < 4) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}
