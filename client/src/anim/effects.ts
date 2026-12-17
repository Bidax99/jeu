// Petits effets décoratifs des emotes : cœurs, étoiles, gouttes, symbole de colère, notes...
// Ils apparaissent autour de la tête, montent et s'effacent.
import type { EffectKey, RigPart } from '@atelier/shared';

export interface LiveEffect {
  /** Met à jour l'effet ; renvoie false quand il est terminé (et retiré). */
  update(now: number): boolean;
}

const INK = '#2b1b33';

const SHAPES: Record<EffectKey['effect'], (i: number) => string> = {
  coeurs: () => `<path d="M0 6C-10 -2 -8 -12 0 -6C8 -12 10 -2 0 6Z" fill="#ff5e7a" stroke="${INK}" stroke-width="2"/>`,
  etoiles: () => `<path d="M0 -10L3 -3L10 -2L5 3L6 10L0 6L-6 10L-5 3L-10 -2L-3 -3Z" fill="#ffd84a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
  gouttes: () => `<path d="M0 -10C4 -3 7 1 7 4A7 7 0 0 1 -7 4C-7 1 -4 -3 0 -10Z" fill="#7cc6ff" stroke="${INK}" stroke-width="2"/>`,
  sueur: () => `<path d="M0 -8C3 -2 5 1 5 3A5 5 0 0 1 -5 3C-5 1 -3 -2 0 -8Z" fill="#bfe6ff" stroke="${INK}" stroke-width="1.6"/>`,
  colere: () =>
    `<g stroke="#e2364c" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M-9 -3Q-3 -3 -3 -9M3 -9Q3 -3 9 -3M9 3Q3 3 3 9M-3 9Q-3 3 -9 3"/></g>`,
  notes: (i) =>
    i % 2
      ? `<g fill="${INK}"><ellipse cx="-3" cy="6" rx="4" ry="3"/><rect x="0" y="-10" width="2" height="16"/><path d="M2 -10q6 2 6 8q-2 -4 -6 -4z"/></g>`
      : `<g fill="${INK}"><ellipse cx="-6" cy="6" rx="4" ry="3"/><ellipse cx="6" cy="4" rx="4" ry="3"/><path d="M-4 -8h12v2h-12z"/><rect x="-4" y="-8" width="2" height="14"/><rect x="8" y="-8" width="2" height="12"/></g>`,
  eclats: () => `<path d="M0 -12L2 -2L12 0L2 2L0 12L-2 2L-12 0L-2 -2Z" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`,
};

/** Crée un effet : plusieurs petits éléments qui partent du haut de la tête. */
export function spawnEffect(
  layer: SVGGElement,
  effect: EffectKey['effect'],
  pivots: Partial<Record<RigPart, [number, number]>>,
  duration: number,
  start: number,
): LiveEffect {
  const [hx, hy] = pivots.tete ?? [200, 200];
  // La tête mesure environ 140 px de haut au-dessus de son pivot (le bas du cou).
  const count = effect === 'colere' ? 1 : effect === 'sueur' ? 2 : 4;
  const items: { el: SVGGElement; x: number; y: number; dx: number; dy: number; delay: number }[] = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    el.innerHTML = SHAPES[effect](i);
    layer.appendChild(el);
    let x: number;
    let y: number;
    let dx: number;
    let dy: number;
    if (effect === 'colere') {
      [x, y, dx, dy] = [hx + 48, hy - 130, 0, 0];
    } else if (effect === 'gouttes') {
      // larmes qui tombent des yeux
      [x, y, dx, dy] = [hx + (i % 2 ? 30 : -30), hy - 60, (i % 2 ? 1 : -1) * 10, 50];
    } else if (effect === 'sueur') {
      [x, y, dx, dy] = [hx + 60 - i * 8, hy - 110 + i * 14, 6, 20];
    } else {
      const a = -Math.PI / 2 + (i - (count - 1) / 2) * 0.55;
      [x, y, dx, dy] = [hx + Math.cos(a) * 70, hy - 90 + Math.sin(a) * 50, Math.cos(a) * 30, -50];
    }
    items.push({ el, x, y, dx, dy, delay: i * 0.12 });
  }
  return {
    update(now: number) {
      const t = (now - start) / Math.max(200, duration);
      if (t >= 1) {
        for (const it of items) it.el.remove();
        return false;
      }
      for (const it of items) {
        const k = Math.max(0, Math.min(1, (t - it.delay) / (1 - it.delay)));
        const scale = effect === 'colere' ? 1 + Math.sin(k * Math.PI * 6) * 0.15 : Math.min(1, k * 4);
        const alpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
        it.el.setAttribute('transform', `translate(${it.x + it.dx * k} ${it.y + it.dy * k}) scale(${k === 0 ? 0 : scale})`);
        it.el.setAttribute('opacity', String(alpha));
      }
      return true;
    },
  };
}
