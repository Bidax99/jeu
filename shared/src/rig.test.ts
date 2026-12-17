// Tests du squelette : les enfants suivent leurs parents.
import { describe, expect, it } from 'vitest';
import { computeWorldMatrices } from './rig.js';

const apply = (m: number[], x: number, y: number) => [m[0]! * x + m[2]! * y + m[4]!, m[1]! * x + m[3]! * y + m[5]!];

describe('computeWorldMatrices', () => {
  it('fait tourner la main avec le bras', () => {
    const pivots = { 'bras-d-haut': [100, 100] as [number, number], 'bras-d-bas': [100, 150] as [number, number] };
    const world = computeWorldMatrices(pivots, { 'bras-d-haut': { r: 90 } });
    // Le coude (100, 150) tourne de 90° autour de l'épaule (100, 100) : il passe à (50, 100).
    const [x, y] = apply(world['bras-d-bas'], 100, 150);
    expect(x).toBeCloseTo(50);
    expect(y).toBeCloseTo(100);
  });
  it('inverse les rotations du côté gauche (symétrie)', () => {
    const pivots = { 'bras-g-haut': [300, 100] as [number, number] };
    const world = computeWorldMatrices(pivots, { 'bras-g-haut': { r: 90 } });
    const [x] = apply(world['bras-g-haut'], 300, 150);
    expect(x).toBeCloseTo(350); // le bras gauche s'écarte vers la droite de l'écran
  });
});
