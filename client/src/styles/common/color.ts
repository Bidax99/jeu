// Petits outils pour manipuler les couleurs (#rrggbb).

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  const c = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mélange deux couleurs : t = 0 donne a, t = 1 donne b. */
export function mix(a: string, b: string, t: number): string {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex([0, 1, 2].map((i) => ca[i]! + (cb[i]! - ca[i]!) * t) as [number, number, number]);
}

/** Assombrit (amount > 0) ou éclaircit (amount < 0) une couleur. */
export function shade(color: string, amount: number): string {
  return amount >= 0 ? mix(color, '#000000', amount) : mix(color, '#ffffff', -amount);
}

/**
 * Ombre « artistique » : au lieu de simplement noircir, on tire vers un violet froid.
 * Ça donne des ombres beaucoup plus vivantes, comme en illustration.
 */
export function shadowOf(color: string, amount = 0.28): string {
  return mix(color, '#2b1640', amount);
}

/** Lumière chaude : on tire vers un jaune très pâle. */
export function lightOf(color: string, amount = 0.3): string {
  return mix(color, '#fff6dc', amount);
}

/** Luminosité perçue entre 0 (noir) et 1 (blanc). */
export function luminance(color: string): number {
  const [r, g, b] = toRgb(color);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Saturation approximative entre 0 (gris) et 1 (couleur pure). */
export function saturation(color: string): number {
  const c = toRgb(color);
  const max = Math.max(...c);
  const min = Math.min(...c);
  return max === 0 ? 0 : (max - min) / max;
}
