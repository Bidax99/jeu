// Vêtements : haut, bas, chaussures, cape et armure.
// Chaque modèle est décrit par quelques réglages (longueur des manches, col, longueur...),
// puis dessiné avec les formes du corps (torsoShape, armSegment, legSegment).
import type { Garment } from '@atelier/shared';
import { lightOf, mix, shade, shadowOf } from '../color';
import type { DrawContext } from '../context';
import { limbPath, lerp, mirrorHalf, polyPath, smoothPath, type Pt } from '../geometry';
import { garmentFill } from '../patterns';
import { armSegment, neckHalf, sideSign, torsoShape, type Side } from './body';

// ---------------------------------------------------------------------------
// HAUTS
// ---------------------------------------------------------------------------

interface TopSpec {
  sleeve: 'aucune' | 'courte' | 'longue';
  neck: 'rond' | 'v' | 'col' | 'roule' | 'bretelles' | 'revers';
  hem: 'taille' | 'hanche' | 'cuisse' | 'genou';
  flare: number;
  belt?: boolean;
  buttons?: boolean;
  open?: boolean;
}

const TOP_SPECS: Record<Exclude<Garment['type'], never>, TopSpec | undefined> = {
  aucun: undefined,
  tshirt: { sleeve: 'courte', neck: 'rond', hem: 'hanche', flare: 1 },
  chemise: { sleeve: 'longue', neck: 'col', hem: 'hanche', flare: 1, buttons: true },
  pull: { sleeve: 'longue', neck: 'roule', hem: 'hanche', flare: 1 },
  debardeur: { sleeve: 'aucune', neck: 'bretelles', hem: 'hanche', flare: 1 },
  tunique: { sleeve: 'longue', neck: 'v', hem: 'cuisse', flare: 1.15, belt: true },
  veste: { sleeve: 'longue', neck: 'revers', hem: 'hanche', flare: 1.05, open: true, buttons: true },
  robe: { sleeve: 'courte', neck: 'rond', hem: 'genou', flare: 1.55, belt: true },
  manteau: { sleeve: 'longue', neck: 'revers', hem: 'genou', flare: 1.25, open: true, belt: true },
} as Record<string, TopSpec | undefined>;

export function topSpec(ctx: DrawContext): TopSpec | undefined {
  return TOP_SPECS[ctx.c.outfit.top.type];
}

function hemY(ctx: DrawContext, hem: TopSpec['hem']): number {
  const { L } = ctx;
  switch (hem) {
    case 'taille':
      return L.waistY + 6;
    case 'hanche':
      return L.hipY + 10;
    case 'cuisse':
      return L.hipY + (L.knee.d[1] - L.hipY) * 0.5;
    case 'genou':
      return L.knee.d[1] + 8;
  }
}

/** Le haut, sur le torse. */
export function drawTop(ctx: DrawContext): string {
  const spec = topSpec(ctx);
  if (!spec) return '';
  const { p, b, L, c } = ctx;
  const g = c.outfit.top;
  const fill = garmentFill(b, g);
  const y = hemY(ctx, spec.hem);
  const depth = spec.neck === 'v' ? 34 : spec.neck === 'revers' ? 40 : spec.neck === 'bretelles' ? 16 : spec.neck === 'roule' ? -2 : 8;
  const widen = spec.neck === 'bretelles' ? 1.25 : spec.neck === 'revers' ? 1.1 : 1.15;
  const shape = spec.neck === 'bretelles' ? tankShape(ctx, y) : torsoShape(ctx, { inflate: 2.5, hemY: y, flare: spec.flare, neckDepth: depth, neckWiden: widen });
  let svg = p.shape(shape, g.color1, { fill, material: 'tissu' });

  const trim = g.color2;
  const nh = neckHalf(ctx);
  // Col
  if (spec.neck === 'roule') {
    const d = smoothPath([[L.cx - nh * 1.2, L.shoulderY - 12], [L.cx + nh * 1.2, L.shoulderY - 12], [L.cx + nh * 1.35, L.shoulderY + 4], [L.cx - nh * 1.35, L.shoulderY + 4]], true, 0.25);
    svg += p.shape(d, g.color1, { fill, material: 'tissu' });
    svg += p.line(`M${L.cx - nh} ${L.shoulderY - 6}h${nh * 2}M${L.cx - nh * 1.1} ${L.shoulderY - 1}h${nh * 2.2}`, shadowOf(g.color1, 0.5), 1.5, { opacity: 0.6 });
  } else if (spec.neck === 'col') {
    for (const s of [-1, 1]) {
      const d = polyPath([[L.cx, L.shoulderY + 6], [L.cx + s * nh * 1.3, L.shoulderY - 6], [L.cx + s * nh * 1.5, L.shoulderY + 10], [L.cx + s * 4, L.shoulderY + 14]]);
      svg += p.shape(d, trim, { material: 'tissu', outline: 2.6, shade: 0.5 });
    }
  } else if (spec.neck === 'rond') {
    svg += p.line(`M${L.cx - nh * 1.12} ${L.shoulderY - 2}Q${L.cx} ${L.shoulderY + 14} ${L.cx + nh * 1.12} ${L.shoulderY - 2}`, trim, 4);
  } else if (spec.neck === 'v') {
    svg += p.line(`M${L.cx - nh * 1.12} ${L.shoulderY - 3}L${L.cx} ${L.shoulderY + 31}L${L.cx + nh * 1.12} ${L.shoulderY - 3}`, trim, 4);
  }
  // Ouverture (veste, manteau) : doublure et revers
  if (spec.open) {
    const bottom = y;
    const lining = polyPath([[L.cx - 5, L.shoulderY + 36], [L.cx + 5, L.shoulderY + 36], [L.cx + 4, bottom], [L.cx - 4, bottom]]);
    svg += p.flat(lining, shade(g.color2, 0.25));
    svg += p.line(`M${L.cx - 5} ${L.shoulderY + 36}L${L.cx - 4} ${bottom}M${L.cx + 5} ${L.shoulderY + 36}L${L.cx + 4} ${bottom}`, p.ink, 2.4);
    for (const s of [-1, 1]) {
      const lapel = polyPath([[L.cx + s * nh * 1.1, L.shoulderY - 4], [L.cx + s * (nh * 1.1 + 14), L.shoulderY + 14], [L.cx + s * 6, L.shoulderY + 38], [L.cx + s * 2, L.shoulderY + 30]]);
      svg += p.shape(lapel, g.color2, { material: 'tissu', outline: 2.4, shade: 0.6 });
    }
  }
  if (spec.buttons) {
    const x = spec.open ? L.cx - 10 : L.cx;
    for (let i = 0; i < 4; i++) {
      const yy = L.shoulderY + 22 + i * ((L.hipY - L.shoulderY - 16) / 4);
      svg += `<circle cx="${x}" cy="${yy}" r="2.6" fill="${trim}" stroke="${p.ink}" stroke-width="1.4"/>`;
    }
  }
  if (spec.belt) svg += drawBelt(ctx, trim, L.waistY + 4, 9);
  // Plis du tissu
  svg += p.line(
    `M${L.cx - L.waistHalf * 0.6} ${L.waistY - 12}q4 10 2 22M${L.cx + L.waistHalf * 0.55} ${L.shoulderY + 40}q-3 12 1 24`,
    shadowOf(g.color1, 0.55),
    1.8,
    { opacity: 0.45 },
  );
  if (spec.hem === 'genou' || spec.hem === 'cuisse') {
    const w = L.hipHalf * spec.flare;
    svg += p.line(`M${L.cx - w * 0.4} ${L.hipY + 14}q-3 ${(y - L.hipY) * 0.5} -6 ${y - L.hipY - 14}M${L.cx + w * 0.4} ${L.hipY + 14}q3 ${(y - L.hipY) * 0.5} 6 ${y - L.hipY - 14}`, shadowOf(g.color1, 0.55), 1.8, { opacity: 0.45 });
    svg += p.line(`M${L.cx - w - (y - L.hipY) * 0.17 * spec.flare + 4} ${y - 2}H${L.cx + w + (y - L.hipY) * 0.17 * spec.flare - 4}`, trim, 3.5, { opacity: 0.9 });
  }
  return svg;
}

function tankShape(ctx: DrawContext, y: number): string {
  const { L } = ctx;
  const half: Pt[] = [
    [L.cx, L.shoulderY + 18],
    [L.cx + L.shoulderHalf * 0.38, L.shoulderY + 6],
    [L.cx + L.shoulderHalf * 0.42, L.shoulderY - 2],
    [L.cx + L.shoulderHalf * 0.56, L.shoulderY - 2],
    [L.cx + L.shoulderHalf * 0.7, L.shoulderY + 24],
    [L.cx + L.waistHalf + 2.5, L.waistY],
    [L.cx + L.hipHalf + 2.5, y - 4],
    [L.cx + L.hipHalf + 2, y],
    [L.cx, y + 2],
  ];
  return smoothPath(mirrorHalf(half, L.cx), true, 0.2);
}

export function drawBelt(ctx: DrawContext, color: string, y: number, h: number): string {
  const { L, p } = ctx;
  const w = L.waistHalf + 4;
  const d = smoothPath([[L.cx - w, y - h / 2], [L.cx + w, y - h / 2], [L.cx + w + 1, y + h / 2], [L.cx - w - 1, y + h / 2]], true, 0.6);
  let svg = p.shape(d, shade(color, 0.35), { material: 'cuir', outline: 2.6, shade: 0.4 });
  svg += p.shape(polyPath([[L.cx - 7, y - h / 2 - 2], [L.cx + 7, y - h / 2 - 2], [L.cx + 7, y + h / 2 + 2], [L.cx - 7, y + h / 2 + 2]]), color, { material: 'metal', outline: 2.4 });
  return svg;
}

/** Manche, sur le bras (segment haut ou bas). */
export function drawSleeve(ctx: DrawContext, side: Side, seg: 'haut' | 'bas'): string {
  const spec = topSpec(ctx);
  if (!spec || spec.sleeve === 'aucune') return '';
  if (spec.sleeve === 'courte' && seg === 'bas') return '';
  const { p, b, L, c } = ctx;
  const g = c.outfit.top;
  const fill = garmentFill(b, g);
  let d: string;
  if (spec.sleeve === 'courte') {
    const a = L.shoulder[side];
    const e = L.elbow[side];
    const end: Pt = [lerp(a[0], e[0], 0.5), lerp(a[1], e[1], 0.5)];
    d = limbPath([a[0], a[1] - 4], end, L.armW + 4.5, L.armW + 5.5);
  } else {
    d = armSegment(ctx, side, seg, 3.5);
  }
  let svg = p.shape(d, g.color1, { fill, material: 'tissu' });
  if (spec.sleeve === 'longue' && seg === 'bas') {
    // poignet
    const [x, y] = L.wrist[side];
    const w = L.armW * 0.72 + 5;
    svg += p.shape(smoothPath([[x - w, y - 8], [x + w, y - 8], [x + w, y + 2], [x - w, y + 2]], true, 0.5), g.color2, { material: 'tissu', outline: 2.4, shade: 0.5 });
  }
  if (spec.sleeve === 'longue' && seg === 'haut') {
    const [x, y] = L.elbow[side];
    svg += p.line(`M${x - 6} ${y - 4}q6 5 12 0`, shadowOf(g.color1, 0.5), 1.8, { opacity: 0.6 });
  }
  return svg;
}

// ---------------------------------------------------------------------------
// BAS
// ---------------------------------------------------------------------------

type BottomKind = 'jambes' | 'jupe' | 'pagne';
interface BottomSpec {
  kind: BottomKind;
  /** Jusqu'où descendent les jambes du pantalon : 0 = haut de cuisse, 1 = genou, 2 = cheville. */
  length: number;
  width: number;
  cuffs?: boolean;
  pockets?: boolean;
  skirtLen?: number;
}

const BOTTOM_SPECS: Record<string, BottomSpec> = {
  pantalon: { kind: 'jambes', length: 2, width: 3.5 },
  short: { kind: 'jambes', length: 0.6, width: 5 },
  'jupe-courte': { kind: 'jupe', length: 0, width: 0, skirtLen: 0.55 },
  'jupe-longue': { kind: 'jupe', length: 0, width: 0, skirtLen: 1.9 },
  bouffant: { kind: 'jambes', length: 2, width: 9, cuffs: true },
  collant: { kind: 'jambes', length: 2, width: 0.8 },
  cargo: { kind: 'jambes', length: 2, width: 5, pockets: true },
  pagne: { kind: 'pagne', length: 0, width: 0 },
};

/** Partie haute du bas (au bassin) : ceinture, jupe, pagne. */
export function drawBottomHips(ctx: DrawContext): string {
  const { p, b, L, c } = ctx;
  const g = c.outfit.bottom;
  const spec = BOTTOM_SPECS[g.type]!;
  const fill = garmentFill(b, g);
  let svg = '';
  const top = L.waistY + 2;
  if (spec.kind === 'jambes' || spec.kind === 'pagne') {
    const w = L.legW + spec.width;
    const half: Pt[] = [
      [L.cx, top],
      [L.cx + L.waistHalf + 3, top],
      [L.cx + L.hipHalf + 3, L.hipY - 4],
      [L.hip.g[0] + w * 0.95, L.hipY + 14],
      [L.cx + 4, L.hipY + L.legW * 1.1],
      [L.cx, L.hipY + L.legW * 0.95],
    ];
    svg += p.shape(smoothPath(mirrorHalf(half, L.cx), true, 0.15), g.color1, { fill: spec.kind === 'pagne' ? shade(g.color2, 0.3) : fill, material: 'tissu' });
    if (spec.kind === 'jambes') svg += p.line(`M${L.cx} ${top + 6}V${L.hipY + 8}`, shadowOf(g.color1, 0.5), 1.8, { opacity: 0.55 });
  }
  if (spec.kind === 'jupe') {
    const len = (L.knee.d[1] - L.hipY) * spec.skirtLen!;
    const bottom = L.hipY + len;
    const flare = L.hipHalf + 6 + len * 0.35;
    const half: Pt[] = [[L.cx, top], [L.cx + L.waistHalf + 3, top], [L.cx + L.hipHalf + 5, L.hipY], [L.cx + flare, bottom], [L.cx + flare * 0.5, bottom + 4], [L.cx, bottom + 2]];
    svg += p.shape(smoothPath(mirrorHalf(half, L.cx), true, 0.15), g.color1, { fill, material: 'tissu' });
    // plis
    let folds = '';
    for (const k of [-0.6, -0.2, 0.2, 0.6]) folds += `M${L.cx + k * L.hipHalf} ${L.hipY + 4}L${L.cx + k * flare} ${bottom}`;
    svg += p.line(folds, shadowOf(g.color1, 0.5), 1.8, { opacity: 0.5 });
    svg += p.line(`M${L.cx - flare + 3} ${bottom - 3}Q${L.cx} ${bottom + 6} ${L.cx + flare - 3} ${bottom - 3}`, g.color2, 3.5);
  }
  if (spec.kind === 'pagne') {
    // rabat de tissu devant
    const flap = smoothPath([[L.cx - L.waistHalf * 0.55, top + 6], [L.cx + L.waistHalf * 0.55, top + 6], [L.cx + L.waistHalf * 0.5, L.knee.d[1] - 10], [L.cx, L.knee.d[1] - 2], [L.cx - L.waistHalf * 0.5, L.knee.d[1] - 10]], true, 0.2);
    svg += p.shape(flap, g.color1, { fill, material: 'tissu' });
  }
  // ceinture
  svg += p.shape(smoothPath([[L.cx - L.waistHalf - 3, top - 4], [L.cx + L.waistHalf + 3, top - 4], [L.cx + L.waistHalf + 3.5, top + 4], [L.cx - L.waistHalf - 3.5, top + 4]], true, 0.6), g.color2, { material: 'cuir', outline: 2.4, shade: 0.5 });
  return svg;
}

/** Jambe du pantalon. */
export function drawBottomLeg(ctx: DrawContext, side: Side, seg: 'haut' | 'bas'): string {
  const { p, b, L, c } = ctx;
  const g = c.outfit.bottom;
  const spec = BOTTOM_SPECS[g.type]!;
  if (spec.kind !== 'jambes') return '';
  if (seg === 'bas' && spec.length <= 1) return '';
  const fill = garmentFill(b, g);
  let d: string;
  if (seg === 'haut' && spec.length < 1) {
    const end: Pt = [lerp(L.hip[side][0], L.knee[side][0], spec.length), lerp(L.hip[side][1], L.knee[side][1], spec.length)];
    d = limbPath([L.hip[side][0], L.hip[side][1] - 6], end, L.legW + spec.width, L.legW + spec.width * 0.9);
  } else if (seg === 'haut') {
    d = limbPath([L.hip[side][0], L.hip[side][1] - 6], L.knee[side], L.legW + spec.width, L.legW * 0.85 + spec.width);
  } else {
    const k = L.knee[side];
    const a = L.ankle[side];
    d = limbPath(k, [a[0], a[1] - (spec.cuffs ? 8 : 2)], L.legW * 0.85 + spec.width, L.legW * 0.66 + spec.width * (spec.cuffs ? 1.1 : 0.85));
  }
  let svg = p.shape(d, g.color1, { fill, material: 'tissu' });
  if (spec.pockets && seg === 'haut') {
    const [x, y] = L.hip[side];
    const s = sideSign(side);
    const px = x + s * (L.legW * 0.45);
    svg += p.shape(polyPath([[px - 7, y + 22], [px + 7, y + 22], [px + 7, y + 40], [px - 7, y + 40]]), shade(g.color1, 0.1), { fill, outline: 2.2, shade: 0.4 });
    svg += p.line(`M${px - 7} ${y + 27}h14`, p.ink, 1.6);
  }
  if (spec.cuffs && seg === 'bas') {
    const [x, y] = L.ankle[side];
    const w = L.legW * 0.66 + 3;
    svg += p.shape(smoothPath([[x - w, y - 11], [x + w, y - 11], [x + w, y - 3], [x - w, y - 3]], true, 0.5), g.color2, { outline: 2.4, shade: 0.5 });
  }
  if (seg === 'haut' && spec.length >= 1) {
    const [x, y] = L.knee[side];
    svg += p.line(`M${x - 6} ${y - 6}q6 4 12 0`, shadowOf(g.color1, 0.5), 1.8, { opacity: 0.5 });
  }
  return svg;
}

// ---------------------------------------------------------------------------
// CHAUSSURES
// ---------------------------------------------------------------------------

/** Chaussure, dessinée sur le bas de jambe. `seg = 'haut'` sert aux cuissardes. */
export function drawShoe(ctx: DrawContext, side: Side, seg: 'haut' | 'bas' = 'bas'): string {
  const { p, b, L, c } = ctx;
  const g = c.outfit.shoes;
  if (g.type === 'pieds-nus') return '';
  if (seg === 'haut') {
    if (g.type !== 'cuissardes') return '';
    const k = L.knee[side];
    const h = L.hip[side];
    const top: Pt = [lerp(h[0], k[0], 0.4), lerp(h[1], k[1], 0.4)];
    return p.shape(limbPath(top, k, L.legW + 4.5, L.legW * 0.85 + 4), g.color1, { fill: garmentFill(b, g), material: 'cuir', gloss: true });
  }
  const [x, y] = L.ankle[side];
  const s = sideSign(side);
  const f = L.foot;
  const fill = garmentFill(b, g);
  const sole = shade(g.color2, 0.1);
  let svg = '';
  // tige (partie qui monte sur la jambe)
  const shaftTop: Record<string, number> = { bottes: 0.6, bottines: 0.22, cuissardes: 1, sabots: 0.05, baskets: 0.12 };
  const st = shaftTop[g.type];
  if (st) {
    const k = L.knee[side];
    const yTop = lerp(y, k[1], st);
    svg += p.shape(limbPath([lerp(x, k[0], st), yTop], [x, y], L.legW * lerp(0.66, 0.85, st) + 4, L.legW * 0.62 + 4), g.color1, { fill, material: 'cuir', gloss: g.type !== 'baskets' });
    if (g.type === 'bottes') svg += p.shape(smoothPath([[x - L.legW * 0.8 - 6, yTop - 4], [x + L.legW * 0.8 + 6, yTop - 4], [x + L.legW * 0.8 + 5, yTop + 6], [x - L.legW * 0.8 - 5, yTop + 6]], true, 0.5), g.color2, { outline: 2.4, shade: 0.5 });
  }
  // pied de la chaussure
  const toe = g.type === 'poulaines' ? 1.9 : g.type === 'sabots' ? 1.25 : 1.05;
  const height = g.type === 'sabots' ? 1.25 : 1;
  let foot: string;
  if (g.type === 'poulaines') {
    foot = smoothPath([[x - f * 0.75, y - f * 0.5], [x + f * 0.7, y - f * 0.5], [x + s * f * toe + f * 0.3 * s, y + f * 0.1], [x + s * f * (toe + 0.45), y - f * 0.55], [x + s * f * toe, y + f * 0.75], [x - f * 0.95 * s * -1 * 0 - s * f * 0.85, y + f * 0.75]], true, 0.1);
  } else {
    foot = smoothPath([[x - f * 0.8, y - f * 0.55 * height], [x + f * 0.8, y - f * 0.55 * height], [x + s * f * 0.35 + s * f * 0.75 * toe, y + f * 0.25], [x + s * f * toe, y + f * 0.8], [x - s * f * 0.85, y + f * 0.8]], true, 0.05);
  }
  if (g.type === 'sandales') {
    svg += ctx.p.shape(smoothPath([[x - f * 0.7, y - f * 0.4], [x + f * 0.7, y - f * 0.4], [x + s * f * 1.1, y + f * 0.5], [x + s * f * 0.5, y + f * 0.95], [x - s * f * 0.6, y + f * 0.7]], true, 0.05), c.face.skin, { material: 'peau' });
    svg += p.line(`M${x - f * 0.7} ${y}L${x + f * 0.7} ${y - 2}M${x - f * 0.4 + s * 5} ${y + f * 0.45}L${x + s * f * 0.9} ${y + f * 0.35}`, g.color1, 4);
    svg += p.shape(polyPath([[x - s * f * 0.9, y + f * 0.8], [x + s * f * 1.2, y + f * 0.8], [x + s * f * 1.2, y + f * 1.15], [x - s * f * 0.9, y + f * 1.15]]), sole, { outline: 2, shade: 0.3 });
    return svg;
  }
  svg += p.shape(foot, g.color1, { fill, material: g.type === 'baskets' ? 'tissu' : 'cuir', gloss: g.type === 'souliers' || g.type === 'bottes' });
  // semelle
  const soleH = g.type === 'baskets' ? 5 : g.type === 'sabots' ? 6 : 3.5;
  svg += p.shape(
    smoothPath([[x - s * f * 0.95, y + f * 0.72], [x + s * f * (toe + 0.05), y + f * 0.72], [x + s * f * (toe + 0.05), y + f * 0.72 + soleH], [x - s * f * 0.95, y + f * 0.72 + soleH]], true, 0.4),
    g.type === 'baskets' ? '#f4f1ea' : sole,
    { outline: 2.2, shade: 0.4 },
  );
  if (g.type === 'baskets') {
    svg += p.line(`M${x - f * 0.35} ${y - 2}l${s * f * 0.9} ${f * 0.4}M${x - f * 0.5} ${y + 3}l${s * f * 0.9} ${f * 0.4}`, g.color2, 3);
  }
  if (g.type === 'souliers') svg += `<circle cx="${x + s * f * 0.2}" cy="${y - 1}" r="2.6" fill="${g.color2}" stroke="${p.ink}" stroke-width="1.4"/>`;
  if (g.type === 'bottines') svg += p.line(`M${x - 4} ${y - 8}l8 3M${x - 4} ${y - 3}l8 3`, g.color2, 2);
  return svg;
}

// ---------------------------------------------------------------------------
// CAPES
// ---------------------------------------------------------------------------

function capeLength(ctx: DrawContext): number {
  const { L } = ctx;
  switch (ctx.c.outfit.cape.type) {
    case 'courte':
      return L.hipY + 6;
    case 'pelerine':
      return L.shoulderY + 48;
    case 'echarpe':
    case 'aucune':
      return 0;
    default:
      return L.ground - 18;
  }
}

/** Partie de la cape qui pend dans le dos (derrière le corps). */
export function drawCapeBack(ctx: DrawContext): string {
  const { p, b, L, c } = ctx;
  const g = c.outfit.cape;
  if (g.type === 'aucune' || g.type === 'echarpe') return '';
  const fill = garmentFill(b, g, 1.2);
  const bottom = capeLength(ctx);
  const topW = L.shoulderHalf + 6;
  const botW = L.shoulderHalf + 10 + (bottom - L.shoulderY) * 0.32;
  const pts: Pt[] = [[L.cx - topW, L.shoulderY + 4], [L.cx + topW, L.shoulderY + 4]];
  if (g.type === 'dechiree') {
    pts.push([L.cx + botW, bottom - 30]);
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const x = L.cx + botW - (2 * botW * i) / n;
      pts.push([x, bottom - (i % 2 ? 34 : 0) - (i === 3 ? 18 : 0)]);
    }
    pts.push([L.cx - botW, bottom - 30]);
  } else {
    pts.push([L.cx + botW, bottom - 6], [L.cx + botW * 0.5, bottom + 4], [L.cx, bottom + 2], [L.cx - botW * 0.5, bottom + 4], [L.cx - botW, bottom - 6]);
  }
  const d = g.type === 'dechiree' ? polyPath(pts) : smoothPath(pts, true, 0.2);
  let svg = p.shape(d, g.color1, { fill, material: 'tissu', shade: 1.2 });
  // doublure visible sur les bords
  svg += p.line(`M${L.cx - topW + 2} ${L.shoulderY + 10}L${L.cx - botW + 4} ${bottom - 10}M${L.cx + topW - 2} ${L.shoulderY + 10}L${L.cx + botW - 4} ${bottom - 10}`, g.color2, 4, { opacity: 0.9 });
  // grands plis
  svg += p.line(`M${L.cx - botW * 0.45} ${L.hipY}L${L.cx - botW * 0.55} ${bottom - 10}M${L.cx + botW * 0.45} ${L.hipY}L${L.cx + botW * 0.55} ${bottom - 10}`, shadowOf(g.color1, 0.55), 2.4, { opacity: 0.5 });
  if (g.type === 'royale') {
    svg += p.line(polyPath([[L.cx - botW, bottom - 6], [L.cx, bottom + 2], [L.cx + botW, bottom - 6]], false), '#f8f4ea', 10);
    for (let i = 0; i < 6; i++) svg += `<circle cx="${L.cx - botW * 0.8 + i * botW * 0.32}" cy="${bottom - 4}" r="1.8" fill="${p.ink}"/>`;
  }
  if (g.type === 'etendard') {
    const [x, y] = [L.cx, (L.hipY + bottom) / 2];
    svg += p.shape(polyPath([[x, y - 24], [x + 20, y - 8], [x + 12, y + 20], [x - 12, y + 20], [x - 20, y - 8]]), g.color2, { outline: 2.6, material: 'tissu' });
  }
  return svg;
}

/** Partie de la cape visible devant : col, fermoir, écharpe. */
export function drawCapeFront(ctx: DrawContext): string {
  const { p, L, c } = ctx;
  const g = c.outfit.cape;
  if (g.type === 'aucune') return '';
  const nh = neckHalf(ctx);
  let svg = '';
  if (g.type === 'echarpe') {
    const wrap = smoothPath([[L.cx - nh * 1.6, L.shoulderY - 10], [L.cx + nh * 1.6, L.shoulderY - 10], [L.cx + nh * 1.8, L.shoulderY + 6], [L.cx - nh * 1.8, L.shoulderY + 6]], true, 0.35);
    const end = smoothPath([[L.cx + nh * 0.6, L.shoulderY], [L.cx + nh * 1.5, L.shoulderY + 2], [L.cx + nh * 1.7, L.shoulderY + 58], [L.cx + nh * 0.9, L.shoulderY + 60]], true, 0.2);
    const fill = garmentFill(ctx.b, g);
    svg += p.shape(end, g.color1, { fill, material: 'tissu' });
    svg += p.shape(wrap, g.color1, { fill, material: 'tissu' });
    svg += p.line(`M${L.cx + nh * 0.95} ${L.shoulderY + 56}l0 8M${L.cx + nh * 1.25} ${L.shoulderY + 56}l0 8M${L.cx + nh * 1.55} ${L.shoulderY + 55}l0 8`, g.color2, 2.4);
    return svg;
  }
  if (g.type === 'pelerine') {
    const fill = garmentFill(ctx.b, g);
    const half: Pt[] = [[L.cx, L.shoulderY + 20], [L.cx + nh * 1.1, L.shoulderY - 4], [L.cx + L.shoulderHalf + 10, L.shoulderY + 10], [L.cx + L.shoulderHalf + 14, L.shoulderY + 44], [L.cx + L.shoulderHalf * 0.5, L.shoulderY + 50], [L.cx, L.shoulderY + 46]];
    svg += p.shape(smoothPath(mirrorHalf(half, L.cx), true, 0.2), g.color1, { fill, material: 'tissu' });
  }
  if (g.type === 'col-haut' || g.type === 'royale') {
    for (const s of [-1, 1]) {
      const collar = smoothPath([[L.cx + s * nh * 1.1, L.shoulderY - 2], [L.cx + s * nh * 2.6, L.shoulderY - 36], [L.cx + s * nh * 3.2, L.shoulderY - 20], [L.cx + s * nh * 2.2, L.shoulderY + 6]], true, 0.15);
      svg += p.shape(collar, g.type === 'royale' ? '#f8f4ea' : g.color2, { material: 'tissu', outline: 2.8 });
    }
  }
  // attaches sur les épaules et fermoir
  svg += p.line(`M${L.cx - L.shoulderHalf + 2} ${L.shoulderY + 4}Q${L.cx} ${L.shoulderY + 18} ${L.cx + L.shoulderHalf - 2} ${L.shoulderY + 4}`, shade(g.color2, 0.2), 3.2);
  svg += p.shape(smoothPath([[L.cx - 7, L.shoulderY + 6], [L.cx + 7, L.shoulderY + 6], [L.cx + 7, L.shoulderY + 18], [L.cx - 7, L.shoulderY + 18]], true, 0.9), g.color2, { material: 'metal', outline: 2.4 });
  return svg;
}

// ---------------------------------------------------------------------------
// ARMURES
// ---------------------------------------------------------------------------

const has = (ctx: DrawContext, ...types: string[]) => types.includes(ctx.c.outfit.armor.type);

export function drawArmorTorso(ctx: DrawContext): string {
  const { p, L, c, b } = ctx;
  const g = c.outfit.armor;
  let svg = '';
  if (has(ctx, 'mailles')) {
    const id = b.uid('mail');
    b.addDef(`<pattern id="${id}" width="7" height="6" patternUnits="userSpaceOnUse"><rect width="7" height="6" fill="${g.color1}"/><path d="M0 3a3.5 3 0 0 1 7 0M-3.5 6a3.5 3 0 0 1 7 0M3.5 6a3.5 3 0 0 1 7 0" fill="none" stroke="${shade(g.color1, 0.45)}" stroke-width="1.2"/></pattern>`);
    svg += p.shape(torsoShape(ctx, { inflate: 4, hemY: L.hipY + 26, flare: 1.08, neckDepth: 10, neckWiden: 1.2 }), g.color1, { fill: `url(#${id})`, material: 'metal', shade: 0.8 });
  }
  if (has(ctx, 'plastron', 'complete')) {
    const half: Pt[] = [[L.cx, L.shoulderY + 6], [L.cx + neckHalf(ctx) * 1.3, L.shoulderY + 2], [L.cx + L.shoulderHalf * 0.82, L.shoulderY + 8], [L.cx + L.shoulderHalf * 0.85, L.shoulderY + 34], [L.cx + L.waistHalf + 5, L.waistY + 2], [L.cx + L.waistHalf * 0.6, L.waistY + 14], [L.cx, L.waistY + 18]];
    svg += p.shape(smoothPath(mirrorHalf(half, L.cx), true, 0.15), g.color1, { material: 'metal' });
    svg += p.line(`M${L.cx} ${L.shoulderY + 10}V${L.waistY + 12}`, lightOf(g.color1, 0.6), 2.4, { opacity: 0.8 });
    svg += p.line(`M${L.cx - L.shoulderHalf * 0.6} ${L.shoulderY + 14}q${L.shoulderHalf * 0.6} 12 ${L.shoulderHalf * 1.2} 0`, g.color2, 3);
  }
  if (has(ctx, 'cuir')) {
    const half: Pt[] = [[L.cx, L.shoulderY + 30], [L.cx + neckHalf(ctx) * 1.3, L.shoulderY], [L.cx + L.shoulderHalf * 0.75, L.shoulderY + 2], [L.cx + L.shoulderHalf * 0.82, L.shoulderY + 34], [L.cx + L.waistHalf + 4, L.waistY + 4], [L.cx + L.waistHalf * 0.4, L.waistY + 10], [L.cx, L.waistY + 10]];
    svg += p.shape(smoothPath(mirrorHalf(half, L.cx), true, 0.15), shade(g.color1, 0.1), { material: 'cuir', gloss: true });
    svg += p.line(`M${L.cx - L.shoulderHalf * 0.7} ${L.shoulderY + 8}L${L.cx + L.waistHalf} ${L.waistY - 4}`, g.color2, 5);
    svg += p.line(`M${L.cx - L.shoulderHalf * 0.7} ${L.shoulderY + 8}L${L.cx + L.waistHalf} ${L.waistY - 4}`, p.ink, 1.2, { opacity: 0.6 });
  }
  if (has(ctx, 'ceinturon', 'complete', 'cuir')) svg += drawBelt(ctx, g.color2, L.waistY + 8, 12);
  return svg;
}

export function drawArmorShoulder(ctx: DrawContext, side: Side): string {
  if (!has(ctx, 'epaulieres', 'complete')) return '';
  const { p, L, c } = ctx;
  const g = c.outfit.armor;
  const [x, y] = L.shoulder[side];
  const s = sideSign(side);
  const w = L.armW + 10;
  let svg = '';
  for (let i = 2; i >= 0; i--) {
    const yy = y - 6 + i * 9;
    const d = smoothPath([[x - s * w * 0.6, yy - 6], [x + s * w * 0.5, yy - 10], [x + s * w * 1.05, yy + 4], [x + s * w * 0.9, yy + 12], [x - s * w * 0.7, yy + 8]], true, 0.2);
    svg += p.shape(d, i === 0 ? g.color1 : shade(g.color1, 0.08), { material: 'metal' });
  }
  svg += `<circle cx="${x}" cy="${y - 4}" r="2.8" fill="${g.color2}" stroke="${p.ink}" stroke-width="1.4"/>`;
  return svg;
}

export function drawArmorForearm(ctx: DrawContext, side: Side): string {
  if (!has(ctx, 'brassards', 'complete')) return '';
  const { p, L, c } = ctx;
  const g = c.outfit.armor;
  const e = L.elbow[side];
  const w = L.wrist[side];
  const a: Pt = [lerp(e[0], w[0], 0.25), lerp(e[1], w[1], 0.25)];
  let svg = p.shape(limbPath(a, [w[0], w[1] - 4], L.armW * 0.9 + 6, L.armW * 0.75 + 6), g.color1, { material: 'metal' });
  svg += p.line(`M${a[0] - L.armW} ${a[1] + 8}h${L.armW * 2}`, g.color2, 3);
  return svg;
}

export function drawArmorShin(ctx: DrawContext, side: Side): string {
  if (!has(ctx, 'jambieres', 'complete')) return '';
  const { p, L, c } = ctx;
  const g = c.outfit.armor;
  const k = L.knee[side];
  const a = L.ankle[side];
  let svg = p.shape(limbPath([k[0], k[1] - 4], [a[0], a[1] - 10], L.legW * 0.85 + 6, L.legW * 0.65 + 6), g.color1, { material: 'metal' });
  // genouillère
  svg += p.shape(smoothPath([[k[0] - 12, k[1] - 8], [k[0], k[1] - 14], [k[0] + 12, k[1] - 8], [k[0] + 10, k[1] + 6], [k[0], k[1] + 10], [k[0] - 10, k[1] + 6]], true, 0.1), mix(g.color1, g.color2, 0.4), { material: 'metal' });
  return svg;
}
