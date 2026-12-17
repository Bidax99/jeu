// Accessoires (chapeaux, lunettes, bijoux, objets en main) et options fantastiques
// (ailes, queue, cornes).
import { lightOf, mix, shade, shadowOf } from '../color';
import type { DrawContext } from '../context';
import { ellipsePath, lerp, mirrorHalf, polyPath, smoothPath, type Pt } from '../geometry';
import { handCenter, neckHalf } from './body';
import { starPath } from './face';

// ---------------------------------------------------------------------------
// Couvre-chefs
// ---------------------------------------------------------------------------

/** Partie arrière du couvre-chef (capuche), derrière la tête. */
export function drawHeadwearBack(ctx: DrawContext): string {
  const { c, p, U } = ctx;
  if (c.accessories.head !== 'capuche') return '';
  const d = smoothPath([U(-1.3, 0.9), U(-1.35, -0.3), U(-0.8, -1.25), U(0, -1.42), U(0.8, -1.25), U(1.35, -0.3), U(1.3, 0.9), U(0.6, 1.25), U(-0.6, 1.25)], true, 0.1);
  return p.shape(d, shade(c.accessories.headColor, 0.25), { material: 'tissu' });
}

export function drawHeadwear(ctx: DrawContext): string {
  const { c, p, U, L } = ctx;
  const col = c.accessories.headColor;
  const gold = c.accessories.jewelryColor;
  const rx = L.head.rx;
  switch (c.accessories.head) {
    case 'aucun':
      return '';
    case 'chapeau-pointu': {
      const brim = smoothPath([U(-1.65, -0.62), U(-0.6, -0.92), U(0.6, -0.92), U(1.65, -0.62), U(0.6, -0.44), U(-0.6, -0.44)], true, 0.1);
      const cone = smoothPath([U(-0.9, -0.66), U(-0.35, -1.5), U(0.25, -2.3), U(0.85, -2.05), U(0.45, -1.75), U(0.55, -1.2), U(0.9, -0.66)], true, 0.15);
      let svg = p.shape(cone, col, { material: 'tissu' });
      svg += p.shape(smoothPath([U(-0.88, -0.86), U(0.88, -0.86), U(0.9, -0.66), U(-0.9, -0.66)], true, 0.2), c.accessories.jewelryColor, { outline: 2.4 });
      svg += p.shape(brim, col, { material: 'tissu' });
      const [sx, sy] = U(0.15, -1.25);
      svg += `<path d="${starPath(sx, sy, 7, 3, 5)}" fill="${gold}" stroke="${p.ink}" stroke-width="1.6"/>`;
      return svg;
    }
    case 'casque': {
      const dome = smoothPath([U(-1.12, 0.15), U(-1.15, -0.6), U(-0.6, -1.22), U(0, -1.3), U(0.6, -1.22), U(1.15, -0.6), U(1.12, 0.15), U(0.92, 0.15), U(0.86, -0.42), U(0, -0.52), U(-0.86, -0.42), U(-0.92, 0.15)], true, 0.08);
      let svg = p.shape(dome, col, { material: 'metal' });
      svg += p.shape(polyPath([U(-0.1, -0.52), U(0.1, -0.52), U(0.07, 0.12), U(0, 0.2), U(-0.07, 0.12)]), col, { material: 'metal', outline: 2.4 });
      // crête
      svg += p.shape(smoothPath([U(-0.1, -1.28), U(0.1, -1.28), U(0.45, -1.75), U(0, -1.62), U(-0.5, -1.8)], true, 0.2), gold, { material: 'tissu', outline: 2.6 });
      svg += p.line(smoothPath([U(-1.0, -0.3), U(0, -0.42), U(1.0, -0.3)], false), lightOf(col, 0.6), 2.2, { opacity: 0.8 });
      return svg;
    }
    case 'couronne': {
      const pts = [U(-0.72, -0.78), U(-0.8, -1.32), U(-0.45, -1.06), U(-0.22, -1.45), U(0, -1.12), U(0.22, -1.45), U(0.45, -1.06), U(0.8, -1.32), U(0.72, -0.78)];
      let svg = p.shape(polyPath(pts), gold, { material: 'metal' });
      for (const u of [-0.45, 0, 0.45]) {
        const [x, y] = U(u, -0.9);
        svg += `<circle cx="${x}" cy="${y}" r="4" fill="${u === 0 ? '#e84b6a' : '#5ab3e8'}" stroke="${p.ink}" stroke-width="1.6"/><circle cx="${x - 1.3}" cy="${y - 1.3}" r="1.2" fill="#fff"/>`;
      }
      return svg;
    }
    case 'bandeau': {
      const d = smoothPath([U(-1.02, -0.5), U(0, -0.72), U(1.02, -0.5), U(1.02, -0.32), U(0, -0.52), U(-1.02, -0.32)], true, 0.2);
      let svg = p.shape(d, col, { material: 'tissu', outline: 3 });
      const [x, y] = U(1.0, -0.42);
      svg += p.shape(smoothPath([[x, y], [x + 18, y + 10], [x + 22, y + 30], [x + 8, y + 12]], true, 0.2), col, { material: 'tissu', outline: 2.6 });
      return svg;
    }
    case 'beret': {
      const d = smoothPath([U(-1.25, -0.55), U(-0.9, -1.25), U(0.2, -1.42), U(1.1, -1.1), U(1.15, -0.62), U(0.4, -0.5)], true, 0.05);
      let svg = p.shape(d, col, { material: 'tissu' });
      const [x, y] = U(0.05, -1.4);
      svg += p.line(`M${x} ${y}l2 -7`, p.ink, 3);
      return svg;
    }
    case 'haut-de-forme': {
      let svg = p.shape(smoothPath([U(-0.7, -0.78), U(-0.72, -1.9), U(0.72, -1.9), U(0.7, -0.78)], true, 0.3), col, { material: 'tissu', gloss: true });
      svg += p.shape(smoothPath([U(-0.71, -1.0), U(0.71, -1.0), U(0.71, -0.8), U(-0.71, -0.8)], true, 0.3), c.accessories.jewelryColor, { outline: 2.4 });
      svg += p.shape(smoothPath([U(-1.25, -0.74), U(0, -0.88), U(1.25, -0.74), U(0, -0.6)], true, 0.1), col, { material: 'tissu' });
      return svg;
    }
    case 'aviateur': {
      const cap = smoothPath([U(-1.1, 0.35), U(-1.14, -0.55), U(-0.6, -1.18), U(0, -1.24), U(0.6, -1.18), U(1.14, -0.55), U(1.1, 0.35), U(0.94, 0.35), U(0.9, -0.42), U(0, -0.58), U(-0.9, -0.42), U(-0.94, 0.35)], true, 0.1);
      let svg = p.shape(cap, shade(col, 0.15), { material: 'cuir', gloss: true });
      svg += p.line(smoothPath([U(0, -1.22), U(0, -0.58)], false), shadowOf(col, 0.5), 2);
      // lunettes relevées sur le front
      for (const s of [-1, 1]) {
        const [x, y] = U(s * 0.38, -0.66);
        svg += `<circle cx="${x}" cy="${y}" r="${rx * 0.22}" fill="${shade(gold, 0.2)}" stroke="${p.ink}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${rx * 0.15}" fill="#8fd6ff" stroke="${p.ink}" stroke-width="1.6"/><circle cx="${x - 3}" cy="${y - 3}" r="2" fill="#fff"/>`;
      }
      return svg;
    }
    case 'capuche': {
      const rim = smoothPath([U(-1.2, 0.85), U(-1.25, -0.4), U(-0.75, -1.18), U(0, -1.32), U(0.75, -1.18), U(1.25, -0.4), U(1.2, 0.85), U(0.95, 0.75), U(0.98, -0.3), U(0.6, -0.9), U(0, -1.02), U(-0.6, -0.9), U(-0.98, -0.3), U(-0.95, 0.75)], true, 0.1);
      return p.shape(rim, col, { material: 'tissu' });
    }
  }
}

/** Les couvre-chefs qui cachent la frange. */
export function hidesHairFront(ctx: DrawContext): boolean {
  return ['casque', 'capuche', 'aviateur'].includes(ctx.c.accessories.head);
}

// ---------------------------------------------------------------------------
// Lunettes et masques
// ---------------------------------------------------------------------------

export function drawGlasses(ctx: DrawContext): string {
  const { c, p, U, L, f } = ctx;
  const type = c.accessories.glasses;
  if (type === 'aucunes') return '';
  const spacing = lerp(0.3, 0.47, c.face.eyes.spacing);
  const r = L.head.rx * 0.24 * lerp(0.9, 1.15, c.face.eyes.size) * Math.min(1.2, f.eyeScale);
  const [lx, ly] = U(-spacing, f.eyeLevel);
  const [rxx, ry] = U(spacing, f.eyeLevel);
  const frame = shade(c.accessories.jewelryColor, 0.35);
  const ink = p.ink;
  switch (type) {
    case 'rondes':
    case 'soleil': {
      const lens = type === 'soleil' ? `fill="${p.ink}" fill-opacity="0.82"` : `fill="#dff4ff" fill-opacity="0.25"`;
      let svg = `<circle cx="${lx}" cy="${ly}" r="${r}" ${lens} stroke="${frame}" stroke-width="3.2"/><circle cx="${rxx}" cy="${ry}" r="${r}" ${lens} stroke="${frame}" stroke-width="3.2"/>`;
      svg += p.line(`M${lx + r} ${ly - 2}Q${L.cx} ${ly - 8} ${rxx - r} ${ry - 2}M${lx - r} ${ly}L${U(-1, f.eyeLevel - 0.06)[0]} ${ly - 4}M${rxx + r} ${ry}L${U(1, f.eyeLevel - 0.06)[0]} ${ry - 4}`, frame, 2.6);
      svg += `<path d="M${lx - r * 0.5} ${ly - r * 0.3}l${r * 0.4} ${-r * 0.35}M${rxx - r * 0.5} ${ry - r * 0.3}l${r * 0.4} ${-r * 0.35}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>`;
      return svg;
    }
    case 'carrees': {
      const rect = (x: number, y: number) => `<rect x="${x - r * 1.1}" y="${y - r * 0.8}" width="${r * 2.2}" height="${r * 1.6}" rx="4" fill="#dff4ff" fill-opacity="0.25" stroke="${frame}" stroke-width="3.6"/>`;
      return rect(lx, ly) + rect(rxx, ry) + p.line(`M${lx + r * 1.1} ${ly - 3}H${rxx - r * 1.1}`, frame, 3);
    }
    case 'monocle':
      return `<circle cx="${rxx}" cy="${ry}" r="${r}" fill="#dff4ff" fill-opacity="0.25" stroke="${c.accessories.jewelryColor}" stroke-width="3"/>` + p.line(`M${rxx + r * 0.7} ${ry + r * 0.7}q10 30 -4 70`, c.accessories.jewelryColor, 1.6);
    case 'cache-oeil':
      return (
        p.line(`M${U(-1, -0.4)[0]} ${U(-1, -0.4)[1]}L${U(1, 0.2)[0]} ${U(1, 0.2)[1]}`, ink, 3) +
        p.shape(smoothPath([[lx - r, ly - r * 0.7], [lx + r, ly - r * 0.9], [lx + r * 0.9, ly + r * 0.6], [lx, ly + r * 1.05], [lx - r * 0.9, ly + r * 0.5]], true, 0.1), '#2a2230', { outline: 2.4, shade: 0.4 })
      );
    case 'masque': {
      const d = smoothPath([U(-0.95, f.eyeLevel - 0.18), U(-0.5, f.eyeLevel - 0.3), U(0, f.eyeLevel - 0.18), U(0.5, f.eyeLevel - 0.3), U(0.95, f.eyeLevel - 0.18), U(0.85, f.eyeLevel + 0.2), U(0.4, f.eyeLevel + 0.28), U(0, f.eyeLevel + 0.12), U(-0.4, f.eyeLevel + 0.28), U(-0.85, f.eyeLevel + 0.2)], true, 0.05);
      const mask = ctx.b.offsetMask(`${ellipsePath(lx, ly, r * 0.8, r * 0.62)}${ellipsePath(rxx, ry, r * 0.8, r * 0.62)}`, 0, 0);
      return `<g mask="${mask}">${p.shape(d, c.accessories.headColor, { material: 'tissu', outline: 2.6 })}</g>` + `<path d="${ellipsePath(lx, ly, r * 0.8, r * 0.62)}${ellipsePath(rxx, ry, r * 0.8, r * 0.62)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    }
    case 'lunettes-pilote': {
      const lens = (x: number, y: number) =>
        `<ellipse cx="${x}" cy="${y}" rx="${r * 1.15}" ry="${r * 0.95}" fill="${shade(c.accessories.jewelryColor, 0.2)}" stroke="${ink}" stroke-width="2.6"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.85}" ry="${r * 0.68}" fill="#ffb347" fill-opacity="0.7" stroke="${ink}" stroke-width="1.6"/><path d="M${x - r * 0.4} ${y - r * 0.2}l${r * 0.3} ${-r * 0.3}" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
      return p.line(`M${U(-1.02, f.eyeLevel)[0]} ${ly}H${U(1.02, f.eyeLevel)[0]}`, '#4a3a30', 5) + lens(lx, ly) + lens(rxx, ry);
    }
  }
  return '';
}

// ---------------------------------------------------------------------------
// Bijoux
// ---------------------------------------------------------------------------

/** Colliers et amulettes (sur le torse). */
export function drawNeckJewelry(ctx: DrawContext): string {
  const { c, p, L } = ctx;
  const j = c.accessories.jewelry;
  const col = c.accessories.jewelryColor;
  const nh = neckHalf(ctx);
  const y = L.shoulderY;
  switch (j) {
    case 'collier':
      return p.line(`M${L.cx - nh * 1.2} ${y - 2}Q${L.cx} ${y + 26} ${L.cx + nh * 1.2} ${y - 2}`, col, 2.4) + `<path d="${starPath(L.cx, y + 16, 5, 2.4, 4)}" fill="${col}" stroke="${p.ink}" stroke-width="1.2"/>`;
    case 'amulette': {
      let svg = p.line(`M${L.cx - nh * 1.2} ${y - 2}Q${L.cx} ${y + 30} ${L.cx + nh * 1.2} ${y - 2}`, shade(col, 0.3), 2.2);
      svg += p.shape(ellipsePath(L.cx, y + 26, 9, 10), col, { material: 'metal', outline: 2.4 });
      svg += `<circle cx="${L.cx}" cy="${y + 26}" r="4.6" fill="#4fd1a5" stroke="${p.ink}" stroke-width="1.4"/><circle cx="${L.cx - 1.5}" cy="${y + 24.5}" r="1.4" fill="#fff"/>`;
      return svg;
    }
    case 'perles': {
      let svg = '';
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = lerp(L.cx - nh * 1.25, L.cx + nh * 1.25, t);
        const yy = y - 2 + Math.sin(t * Math.PI) * 18;
        svg += `<circle cx="${x}" cy="${yy}" r="3.2" fill="${mix(col, '#ffffff', 0.6)}" stroke="${p.ink}" stroke-width="1"/>`;
      }
      return svg;
    }
    default:
      return '';
  }
}

/** Boucles d'oreilles (sur la tête). */
export function drawEarrings(ctx: DrawContext): string {
  const { c, p, U } = ctx;
  if (c.accessories.jewelry !== 'boucles' || c.face.ears === 'animales') return '';
  let svg = '';
  for (const s of [-1, 1]) {
    const [x, y] = U(s * 1.05, 0.38);
    svg += `<circle cx="${x}" cy="${y + 6}" r="5" fill="none" stroke="${c.accessories.jewelryColor}" stroke-width="2.6"/><circle cx="${x}" cy="${y + 12}" r="2.8" fill="${c.accessories.jewelryColor}" stroke="${p.ink}" stroke-width="1.2"/>`;
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Objet en main (main droite du personnage, à gauche de l'écran)
// L'objet est dessiné autour du poing ; « vers le bas » = dans le prolongement du bras.
// ---------------------------------------------------------------------------

export function drawItem(ctx: DrawContext): string {
  const { c, p } = ctx;
  const item = c.accessories.item;
  if (item === 'aucun') return '';
  const [x, y] = handCenter(ctx, 'd');
  const col = c.accessories.itemColor;
  const wood = '#8a5a34';
  const gold = c.accessories.jewelryColor;
  switch (item) {
    case 'epee': {
      let svg = p.shape(polyPath([[x - 5, y + 14], [x + 5, y + 14], [x + 5, y + 104], [x, y + 118], [x - 5, y + 104]]), col, { material: 'metal' });
      svg += p.line(`M${x} ${y + 18}V${y + 104}`, shade(col, 0.3), 1.6);
      svg += p.shape(smoothPath([[x - 18, y + 8], [x + 18, y + 8], [x + 20, y + 15], [x - 20, y + 15]], true, 0.4), gold, { material: 'metal', outline: 2.6 });
      svg += p.shape(polyPath([[x - 3.5, y - 18], [x + 3.5, y - 18], [x + 3.5, y + 8], [x - 3.5, y + 8]]), '#5a3a2a', { outline: 2.4 });
      svg += `<circle cx="${x}" cy="${y - 21}" r="5" fill="${gold}" stroke="${p.ink}" stroke-width="2"/>`;
      return svg;
    }
    case 'baton': {
      // Le bâton est tenu un peu à l'écart du corps, orbe vers le haut.
      const sx = x - 6;
      let svg = p.shape(smoothPath([[sx - 3.5, y - 104], [sx + 3.5, y - 104], [sx + 4, y + 92], [sx - 4, y + 92]], true, 0.8), wood, { material: 'cuir' });
      svg += p.line(`M${sx - 5} ${y - 98}q-12 -12 -3 -30M${sx + 5} ${y - 98}q12 -12 3 -30`, p.ink, 7);
      svg += p.line(`M${sx - 5} ${y - 98}q-12 -12 -3 -30M${sx + 5} ${y - 98}q12 -12 3 -30`, wood, 4);
      const orb = ctx.b.radial([[0, '#ffffff'], [0.35, lightOf(col, 0.3)], [1, col]], 0.38, 0.35, 0.65);
      svg += `<circle cx="${sx}" cy="${y - 122}" r="26" fill="${col}" opacity="0.25"/>`;
      svg += `<circle cx="${sx}" cy="${y - 122}" r="15" fill="${orb}" stroke="${p.ink}" stroke-width="2.8"/>`;
      return svg;
    }
    case 'arc': {
      let svg = p.line(`M${x + 4} ${y - 80}Q${x + 60} ${y} ${x + 4} ${y + 80}`, p.ink, 9);
      svg += p.line(`M${x + 4} ${y - 80}Q${x + 60} ${y} ${x + 4} ${y + 80}`, wood, 5.5);
      svg += p.line(`M${x + 4} ${y - 80}L${x + 4} ${y + 80}`, '#f0e8d8', 1.4);
      return svg;
    }
    case 'bouclier': {
      const d = smoothPath([[x - 34, y - 36], [x, y - 44], [x + 34, y - 36], [x + 32, y + 12], [x, y + 46], [x - 32, y + 12]], true, 0.12);
      let svg = p.shape(d, col, { material: 'metal' });
      const inner = smoothPath([[x - 24, y - 26], [x, y - 32], [x + 24, y - 26], [x + 22, y + 8], [x, y + 33], [x - 22, y + 8]], true, 0.12);
      svg += p.shape(inner, gold, { outline: 2.2, shade: 0.6 });
      svg += `<path d="${starPath(x, y - 2, 13, 6, 4)}" fill="${col}" stroke="${p.ink}" stroke-width="2"/>`;
      return svg;
    }
    case 'livre': {
      let svg = p.shape(smoothPath([[x - 6, y - 30], [x + 34, y - 26], [x + 34, y + 26], [x - 6, y + 22]], true, 0.1), col, { material: 'cuir' });
      svg += p.line(`M${x + 30} ${y - 24}V${y + 24}`, '#f4ecd8', 4);
      svg += `<path d="${starPath(x + 14, y - 2, 8, 3.5, 6)}" fill="${gold}" stroke="${p.ink}" stroke-width="1.4"/>`;
      return svg;
    }
    case 'lanterne': {
      let svg = p.line(`M${x} ${y + 6}V${y + 24}`, p.ink, 2.4);
      const glow = ctx.b.radial([[0, '#fff3b0', 0.9], [1, '#ffb347', 0]]);
      svg += `<circle cx="${x}" cy="${y + 48}" r="40" fill="${glow}"/>`;
      svg += p.shape(polyPath([[x - 12, y + 26], [x + 12, y + 26], [x + 15, y + 66], [x - 15, y + 66]]), '#fff1a8', { outline: 3, shade: 0.3 });
      svg += p.line(`M${x - 13} ${y + 26}H${x + 13}M${x - 15} ${y + 66}H${x + 15}M${x} ${y + 26}V${y + 66}`, col, 4);
      svg += `<ellipse cx="${x}" cy="${y + 48}" rx="4" ry="7" fill="#ff8a3d"/>`;
      return svg;
    }
    case 'potion': {
      const liquid = col;
      let svg = p.shape(smoothPath([[x - 5, y - 28], [x + 5, y - 28], [x + 5, y - 16], [x + 15, y - 4], [x + 13, y + 12], [x, y + 16], [x - 13, y + 12], [x - 15, y - 4], [x - 5, y - 16]], true, 0.1), '#d8f0ff', { outline: 2.8, shade: 0.4 });
      svg += `<path d="M${x - 14} ${y - 2}Q${x} ${y + 4} ${x + 14} ${y - 2}L${x + 12} ${y + 11}Q${x} ${y + 18} ${x - 12} ${y + 11}Z" fill="${liquid}"/>`;
      svg += `<rect x="${x - 6}" y="${y - 34}" width="12" height="8" rx="2" fill="#9a6a44" stroke="${p.ink}" stroke-width="2"/>`;
      svg += `<circle cx="${x - 5}" cy="${y - 6}" r="2.4" fill="#fff" opacity="0.9"/>`;
      return svg;
    }
    case 'hache': {
      let svg = p.shape(smoothPath([[x - 3.5, y - 22], [x + 3.5, y - 22], [x + 4, y + 96], [x - 4, y + 96]], true, 0.8), wood, { material: 'cuir' });
      svg += p.shape(smoothPath([[x - 2, y + 62], [x - 36, y + 50], [x - 44, y + 78], [x - 34, y + 104], [x - 2, y + 92]], true, 0.15), col, { material: 'metal' });
      return svg;
    }
    case 'pistolet-laser': {
      let svg = p.shape(smoothPath([[x - 8, y - 6], [x + 10, y - 6], [x + 10, y + 20], [x - 4, y + 20]], true, 0.3), shade(col, 0.2), { material: 'metal' });
      svg += p.shape(smoothPath([[x - 12, y + 14], [x + 14, y + 14], [x + 16, y + 30], [x + 4, y + 62], [x - 10, y + 62], [x - 12, y + 30]], true, 0.2), col, { material: 'metal' });
      svg += `<circle cx="${x - 3}" cy="${y + 64}" r="6" fill="#7ff0ff" stroke="${p.ink}" stroke-width="2.4"/>`;
      svg += p.line(`M${x - 8} ${y + 34}h20M${x - 8} ${y + 42}h18`, gold, 2.4);
      return svg;
    }
  }
  return '';
}

// ---------------------------------------------------------------------------
// Options fantastiques
// ---------------------------------------------------------------------------

export function drawWing(ctx: DrawContext, side: 'd' | 'g'): string {
  const { c, p, L } = ctx;
  const type = c.body.wings;
  if (type === 'aucunes') return '';
  const s = side === 'd' ? -1 : 1;
  const [ox, oy] = L.pivots[side === 'd' ? 'aile-d' : 'aile-g']!;
  const col = c.body.fantasyColor;
  const P = (u: number, v: number): Pt => [ox + s * u, oy + v];
  let svg = '';
  switch (type) {
    case 'plumes': {
      for (let i = 4; i >= 0; i--) {
        const len = 70 + i * 22;
        const ang = -0.9 + i * 0.32;
        const tip = P(Math.cos(ang) * len + 20, Math.sin(ang) * len - 20);
        const d = smoothPath([P(0, 0), P(Math.cos(ang - 0.18) * len * 0.6 + 14, Math.sin(ang - 0.18) * len * 0.6 - 16), tip, P(Math.cos(ang + 0.2) * len * 0.6 + 10, Math.sin(ang + 0.2) * len * 0.6 - 6)], true, 0.1);
        svg += p.shape(d, i % 2 ? col : lightOf(col, 0.25), { material: 'tissu' });
      }
      return svg;
    }
    case 'membrane':
    case 'dragon': {
      const top = P(140, -90);
      const d = polyPath([P(0, 0), P(60, -60), top, P(150, -20), P(120, 6), P(130, 50), P(92, 34), P(84, 80), P(52, 44), P(20, 40)]);
      svg += p.shape(d, type === 'dragon' ? shade(col, 0.1) : col, { material: 'cuir', shade: 1.2 });
      svg += p.line(polyPath([P(8, 4), P(60, -60), top], false) + `M${P(60, -60)[0]} ${P(60, -60)[1]}L${P(120, 6)[0]} ${P(120, 6)[1]}M${P(60, -60)[0]} ${P(60, -60)[1]}L${P(92, 34)[0]} ${P(92, 34)[1]}M${P(60, -60)[0]} ${P(60, -60)[1]}L${P(52, 44)[0]} ${P(52, 44)[1]}`, shade(col, 0.5), 3.2);
      if (type === 'dragon') svg += `<path d="M${top[0]} ${top[1]}l${s * 10} -12l${-s * 2} 14z" fill="${lightOf(col, 0.6)}" stroke="${p.ink}" stroke-width="2"/>`;
      return svg;
    }
    case 'fee': {
      const big = smoothPath([P(0, 0), P(50, -90), P(110, -110), P(120, -60), P(40, -4)], true, 0.05);
      const small = smoothPath([P(0, 6), P(80, 20), P(90, 60), P(50, 66), P(10, 20)], true, 0.05);
      const fill = ctx.b.linear([[0, lightOf(col, 0.7), 0.85], [1, col, 0.55]], 0, 0, 1, 1);
      svg += p.shape(small, col, { fill, outline: 2.4, shade: 0.3, gloss: true });
      svg += p.shape(big, col, { fill, outline: 2.4, shade: 0.3, gloss: true });
      svg += p.line(smoothPath([P(6, -2), P(60, -60), P(100, -90)], false), lightOf(col, 0.5), 1.6);
      return svg;
    }
  }
  return '';
}

export function drawTail(ctx: DrawContext): string {
  const { c, p, L } = ctx;
  const type = c.body.tail;
  if (type === 'aucune') return '';
  const [x, y] = L.pivots.queue!;
  const col = type === 'chat' || type === 'renard' ? c.hair.color1 : c.body.fantasyColor;
  switch (type) {
    case 'chat':
      return p.shape(smoothPath([[x - 6, y], [x + 50, y + 30], [x + 70, y - 30], [x + 84, y - 70], [x + 96, y - 64], [x + 82, y - 20], [x + 60, y + 44], [x - 4, y + 14]], true, 0.05), col, { material: 'cheveux' });
    case 'renard': {
      let svg = p.shape(smoothPath([[x - 6, y], [x + 40, y + 10], [x + 90, y - 40], [x + 118, y - 52], [x + 106, y - 12], [x + 74, y + 40], [x + 20, y + 30]], true, 0.05), col, { material: 'cheveux' });
      svg += p.shape(smoothPath([[x + 96, y - 42], [x + 118, y - 52], [x + 110, y - 24]], true, 0.1), '#fbf6ee', { outline: 2.4, shade: 0.4 });
      return svg;
    }
    case 'dragon': {
      let svg = p.shape(smoothPath([[x - 8, y - 4], [x + 40, y + 30], [x + 100, y + 60], [x + 130, y + 44], [x + 100, y + 74], [x + 34, y + 46], [x - 4, y + 16]], true, 0.05), col, { material: 'cuir' });
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const px = lerp(x, x + 120, t);
        const py = lerp(y, y + 52, t) + Math.sin(t * Math.PI) * 10;
        svg += `<path d="M${px - 6} ${py}l6 -12l6 12z" fill="${lightOf(col, 0.4)}" stroke="${p.ink}" stroke-width="2"/>`;
      }
      return svg;
    }
    case 'diable': {
      let svg = p.line(`M${x} ${y + 4}C${x + 60} ${y + 50} ${x + 40} ${y - 30} ${x + 92} ${y - 30}`, p.ink, 8);
      svg += p.line(`M${x} ${y + 4}C${x + 60} ${y + 50} ${x + 40} ${y - 30} ${x + 92} ${y - 30}`, col, 4.5);
      svg += p.shape(polyPath([[x + 86, y - 32], [x + 110, y - 46], [x + 104, y - 22]]), col, { outline: 2.6 });
      return svg;
    }
  }
  return '';
}

export function drawHorns(ctx: DrawContext): string {
  const { c, p, U } = ctx;
  const type = c.body.horns;
  if (type === 'aucunes') return '';
  const col = c.body.fantasyColor;
  const horn = mix(col, '#f4ead8', 0.45);
  let svg = '';
  if (type === 'licorne') {
    const d = polyPath([U(-0.13, -0.86), U(0.04, -1.95), U(0.13, -0.86)]);
    svg += p.shape(d, horn, { material: 'metal', shade: 0.6 });
    svg += p.line(`M${U(-0.1, -1.05)[0]} ${U(-0.1, -1.05)[1]}L${U(0.1, -1.2)[0]} ${U(0.1, -1.2)[1]}M${U(-0.07, -1.35)[0]} ${U(-0.07, -1.35)[1]}L${U(0.08, -1.48)[0]} ${U(0.08, -1.48)[1]}`, shade(horn, 0.4), 2);
    return svg;
  }
  for (const s of [-1, 1]) {
    let d = '';
    switch (type) {
      case 'petites':
        d = smoothPath([U(s * 0.35, -0.82), U(s * 0.52, -1.22), U(s * 0.62, -0.8)], true, 0.3);
        break;
      case 'demon':
        d = smoothPath([U(s * 0.4, -0.78), U(s * 0.6, -1.25), U(s * 1.0, -1.65), U(s * 0.82, -1.2), U(s * 0.72, -0.82)], true, 0.15);
        break;
      case 'belier':
        d = smoothPath([U(s * 0.55, -0.85), U(s * 1.05, -1.15), U(s * 1.42, -0.7), U(s * 1.3, -0.1), U(s * 1.0, -0.12), U(s * 1.12, -0.6), U(s * 0.95, -0.82), U(s * 0.82, -0.6)], true, 0.1);
        break;
      case 'bois':
        svg += p.line(smoothPath([U(s * 0.4, -0.85), U(s * 0.55, -1.4), U(s * 0.9, -1.8)], false) + `M${U(s * 0.52, -1.25)[0]} ${U(s * 0.52, -1.25)[1]}L${U(s * 0.95, -1.35)[0]} ${U(s * 0.95, -1.35)[1]}M${U(s * 0.6, -1.55)[0]} ${U(s * 0.6, -1.55)[1]}L${U(s * 0.5, -1.9)[0]} ${U(s * 0.5, -1.9)[1]}`, p.ink, 9);
        svg += p.line(smoothPath([U(s * 0.4, -0.85), U(s * 0.55, -1.4), U(s * 0.9, -1.8)], false) + `M${U(s * 0.52, -1.25)[0]} ${U(s * 0.52, -1.25)[1]}L${U(s * 0.95, -1.35)[0]} ${U(s * 0.95, -1.35)[1]}M${U(s * 0.6, -1.55)[0]} ${U(s * 0.6, -1.55)[1]}L${U(s * 0.5, -1.9)[0]} ${U(s * 0.5, -1.9)[1]}`, horn, 5);
        continue;
    }
    svg += p.shape(d, horn, { material: 'metal', shade: 0.8 });
  }
  return svg;
}

export { mirrorHalf };
