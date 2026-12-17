// Les poses de base et l'effet des expressions sur les sourcils.
// Convention : une rotation positive écarte le membre vers l'extérieur
// (et, pour les sourcils, abaisse leur bout intérieur, comme quand on fronce).
import type { CharacterData, ExpressionId } from './character.js';
import type { Pose } from './rig.js';

export const POSE_DATA: Record<CharacterData['scene']['pose'], Pose> = {
  droite: {
    'bras-d-haut': { r: 7 },
    'bras-d-bas': { r: -5 },
    'bras-g-haut': { r: 7 },
    'bras-g-bas': { r: -5 },
  },
  heroique: {
    corps: { y: 0 },
    torse: { r: -2 },
    tete: { r: -5 },
    // Bras droit levé avec l'objet, bras gauche poing sur la hanche.
    'bras-d-haut': { r: 150 },
    'bras-d-bas': { r: -18 },
    'main-d': { r: -6 },
    'bras-g-haut': { r: 38 },
    'bras-g-bas': { r: -78 },
    'main-g': { r: -10 },
    'jambe-d-haut': { r: 9 },
    'jambe-d-bas': { r: -7 },
    'jambe-g-haut': { r: 7 },
    'jambe-g-bas': { r: -5 },
  },
  decontractee: {
    bassin: { r: 3 },
    torse: { r: -4 },
    tete: { r: 7 },
    'bras-d-haut': { r: 14 },
    'bras-d-bas': { r: -78 },
    'main-d': { r: -10 },
    'bras-g-haut': { r: 3 },
    'bras-g-bas': { r: 2 },
    'jambe-d-haut': { r: 4 },
    'jambe-d-bas': { r: -1 },
    'jambe-g-haut': { r: -5 },
    'jambe-g-bas': { r: 6 },
  },
};

/** Mouvement des sourcils (et de la bouche) selon l'expression. */
export const EXPRESSION_POSE: Record<ExpressionId, Pose> = {
  neutre: {},
  sourire: { 'sourcil-d': { y: -2 }, 'sourcil-g': { y: -2 } },
  colere: { 'sourcil-d': { r: 17, y: 3 }, 'sourcil-g': { r: 17, y: 3 } },
  surprise: { 'sourcil-d': { r: -5, y: -9 }, 'sourcil-g': { r: -5, y: -9 } },
  rire: { 'sourcil-d': { y: -5, r: -4 }, 'sourcil-g': { y: -5, r: -4 } },
  triste: { 'sourcil-d': { r: -15, y: -2 }, 'sourcil-g': { r: -15, y: -2 } },
  moqueur: { 'sourcil-d': { r: -8, y: -7 }, 'sourcil-g': { r: 10, y: 1 } },
};

/** Additionne deux poses (les rotations et décalages s'ajoutent, les échelles se multiplient). */
export function addPoses(a: Pose, b: Pose): Pose {
  const out: Pose = { ...a };
  for (const [part, t] of Object.entries(b) as [keyof Pose, NonNullable<Pose[keyof Pose]>][]) {
    const base = out[part] ?? {};
    out[part] = {
      x: (base.x ?? 0) + (t.x ?? 0),
      y: (base.y ?? 0) + (t.y ?? 0),
      r: (base.r ?? 0) + (t.r ?? 0),
      s: (base.s ?? 1) * (t.s ?? 1),
      sy: (base.sy ?? 1) * (t.sy ?? 1),
    };
  }
  return out;
}

/** Mélange deux poses : w = 0 donne a, w = 1 donne b (seulement pour les parties de `parts`). */
export function blendPoses(a: Pose, b: Pose, w: number, parts: readonly (keyof Pose)[]): Pose {
  const out: Pose = { ...a };
  const mixv = (x: number | undefined, y: number | undefined, neutral: number) => (x ?? neutral) + ((y ?? neutral) - (x ?? neutral)) * w;
  for (const part of parts) {
    const ta = a[part] ?? {};
    const tb = b[part] ?? {};
    out[part] = {
      x: mixv(ta.x, tb.x, 0),
      y: mixv(ta.y, tb.y, 0),
      r: mixv(ta.r, tb.r, 0),
      s: mixv(ta.s, tb.s, 1),
      sy: mixv(ta.sy, tb.sy, 1),
    };
  }
  return out;
}
