// Le corps nu : cou, torse, bras, mains, jambes, pieds.
// Les membres sont dessinés « au repos » (bras le long du corps) :
// c'est le squelette (rig) qui les fait bouger ensuite.
import { shadowOf } from '../color';
import type { DrawContext } from '../context';
import { limbPath, smoothPath, mirrorHalf, type Pt } from '../geometry';

export type Side = 'd' | 'g';
/** d = à gauche de l'écran (côté droit du personnage), g = à droite de l'écran. */
export const sideSign = (s: Side) => (s === 'd' ? -1 : 1);

/** Demi-largeur du cou. */
export const neckHalf = (ctx: DrawContext) => ctx.L.head.rx * 0.3 * (0.9 + ctx.c.body.build * 0.25);

/**
 * Silhouette du torse (vêtement ou peau) : `inflate` l'élargit (vêtement par-dessus),
 * `hemY` est le bas, `flare` l'évasement du bas, `neckDepth` la profondeur du col.
 */
export function torsoShape(ctx: DrawContext, opts: { inflate?: number; hemY?: number; flare?: number; neckDepth?: number; neckWiden?: number } = {}): string {
  const { L } = ctx;
  const inf = opts.inflate ?? 0;
  const hemY = opts.hemY ?? L.hipY + 4;
  const nh = neckHalf(ctx) * (opts.neckWiden ?? 1);
  const depth = opts.neckDepth ?? 4;
  const hemHalf = hemY > L.hipY + 2 ? (L.hipHalf + inf) * (opts.flare ?? 1) + (hemY - L.hipY) * 0.18 * (opts.flare ?? 1) : L.waistHalf + inf + (hemY - L.waistY) / (L.hipY - L.waistY) * (L.hipHalf - L.waistHalf);
  const half: Pt[] = [
    [L.cx, L.shoulderY - 3 + depth],
    [L.cx + nh * 0.75, L.shoulderY - 3 + depth * 0.7],
    [L.cx + nh, L.shoulderY - 4],
    [L.cx + L.shoulderHalf * 0.72, L.shoulderY - 1 - inf * 0.4],
    [L.cx + L.shoulderHalf + inf, L.shoulderY + 10],
    [L.cx + L.shoulderHalf * 0.93 + inf, L.shoulderY + 32],
    [L.cx + L.waistHalf + inf, L.waistY],
  ];
  if (hemY > L.waistY + 8) half.push([L.cx + L.hipHalf + inf, Math.min(L.hipY, hemY - 4)]);
  half.push([L.cx + hemHalf, hemY], [L.cx + hemHalf * 0.5, hemY + 2], [L.cx, hemY + 2]);
  return smoothPath(mirrorHalf(half, L.cx), true, 0.12);
}

export function drawNeck(ctx: DrawContext): string {
  const { L, p, c } = ctx;
  const nh = neckHalf(ctx);
  const d = smoothPath(
    [
      [L.cx - nh, L.neckTop - 10],
      [L.cx + nh, L.neckTop - 10],
      [L.cx + nh * 1.05, L.shoulderY + 2],
      [L.cx + nh * 1.3, L.shoulderY + 8],
      [L.cx - nh * 1.3, L.shoulderY + 8],
      [L.cx - nh * 1.05, L.shoulderY + 2],
    ],
    true,
    0.3,
  );
  let svg = p.shape(d, c.face.skin, { material: 'peau' });
  // ombre portée du menton
  svg += `<ellipse cx="${L.cx}" cy="${L.neckTop - 2}" rx="${nh * 1.05}" ry="${nh * 0.45}" fill="${shadowOf(c.face.skin, 0.6)}" opacity="0.45"/>`;
  return svg;
}

export function drawTorsoSkin(ctx: DrawContext): string {
  const { p, c, L } = ctx;
  let svg = p.shape(torsoShape(ctx, { hemY: L.hipY + 6 }), c.face.skin, { material: 'peau' });
  // nombril et pectoraux, très discrets
  svg += p.line(`M${L.cx - 2} ${L.waistY + 6}q2 3 4 0`, shadowOf(c.face.skin, 0.5), 2, { opacity: 0.7 });
  svg += p.line(`M${L.cx - L.shoulderHalf * 0.55} ${L.shoulderY + 30}q${L.shoulderHalf * 0.3} 8 ${L.shoulderHalf * 0.5} 0M${L.cx + L.shoulderHalf * 0.55} ${L.shoulderY + 30}q${-L.shoulderHalf * 0.3} 8 ${-L.shoulderHalf * 0.5} 0`, shadowOf(c.face.skin, 0.4), 2, { opacity: 0.4 });
  return svg;
}

/** Bras (segment haut ou bas) en peau. */
export function armSegment(ctx: DrawContext, side: Side, seg: 'haut' | 'bas', inflate = 0): string {
  const { L } = ctx;
  const w = L.armW + inflate;
  return seg === 'haut' ? limbPath(L.shoulder[side], L.elbow[side], w * 1.05, w * 0.88) : limbPath(L.elbow[side], L.wrist[side], w * 0.88, w * 0.72);
}

export function legSegment(ctx: DrawContext, side: Side, seg: 'haut' | 'bas', inflate = 0): string {
  const { L } = ctx;
  const w = L.legW + inflate;
  return seg === 'haut' ? limbPath(L.hip[side], L.knee[side], w, w * 0.82) : limbPath(L.knee[side], L.ankle[side], w * 0.82, w * 0.62);
}

export function drawArmSkin(ctx: DrawContext, side: Side, seg: 'haut' | 'bas'): string {
  return ctx.p.shape(armSegment(ctx, side, seg), ctx.c.face.skin, { material: 'peau' });
}

export function drawLegSkin(ctx: DrawContext, side: Side, seg: 'haut' | 'bas'): string {
  return ctx.p.shape(legSegment(ctx, side, seg), ctx.c.face.skin, { material: 'peau' });
}

/** Centre du poing. */
export function handCenter(ctx: DrawContext, side: Side): Pt {
  const [x, y] = ctx.L.wrist[side];
  return [x, y + ctx.L.hand * 0.7];
}

/** Main en poing (pratique pour tenir un objet), avec le pouce. */
export function drawHand(ctx: DrawContext, side: Side): string {
  const { p, c, L } = ctx;
  const [x, y] = handCenter(ctx, side);
  const h = L.hand;
  const s = sideSign(side);
  const fist = smoothPath(
    [
      [x - h * 0.8, y - h * 0.75],
      [x + h * 0.8, y - h * 0.75],
      [x + h * 0.95, y + h * 0.2],
      [x + h * 0.6, y + h * 0.95],
      [x - h * 0.6, y + h * 0.95],
      [x - h * 0.95, y + h * 0.2],
    ],
    true,
    0.05,
  );
  let svg = p.shape(fist, c.face.skin, { material: 'peau' });
  // doigts repliés
  svg += p.line(`M${x - h * 0.55} ${y + h * 0.15}v${h * 0.5}M${x} ${y + h * 0.2}v${h * 0.55}M${x + h * 0.55} ${y + h * 0.15}v${h * 0.5}`, shadowOf(c.face.skin, 0.55), 1.8, { opacity: 0.8 });
  // pouce, côté intérieur (vers le corps)
  const thumb = smoothPath([[x - s * h * 0.2, y - h * 0.35], [x - s * h * 1.15, y - h * 0.2], [x - s * h * 1.1, y + h * 0.35], [x - s * h * 0.3, y + h * 0.25]], true, 0.1);
  svg += p.shape(thumb, c.face.skin, { material: 'peau', shade: 0.6 });
  return svg;
}

/** Pied nu. */
export function drawFoot(ctx: DrawContext, side: Side): string {
  const { p, c, L } = ctx;
  const [x, y] = L.ankle[side];
  const s = sideSign(side);
  const f = L.foot;
  const d = smoothPath([[x - f * 0.7, y - f * 0.4], [x + f * 0.7, y - f * 0.4], [x + s * f * 0.4 + f * 0.9, y + f * 0.5], [x + s * f * 0.5, y + f * 0.95], [x - f * 0.9 + s * f * 0.4, y + f * 0.7]], true, 0.05);
  let svg = p.shape(d, c.face.skin, { material: 'peau' });
  svg += p.line(`M${x + s * f * 0.7} ${y + f * 0.55}v3M${x + s * f * 0.25} ${y + f * 0.65}v3`, shadowOf(c.face.skin, 0.5), 1.6);
  return svg;
}
