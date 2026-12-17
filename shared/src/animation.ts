// Format des animations (emotes, poses, défilé), décrit par des données JSON.
// Le même fichier d'animation fonctionne dans tous les styles, car il ne parle
// que des parties du squelette (voir rig.ts) et des expressions du visage.
import type { ExpressionId } from './character.js';
import type { PartTransform, RigPart } from './rig.js';

/** Une étape clé : à l'instant t (entre 0 et 1), la partie est dans cette position. */
export interface Keyframe extends PartTransform {
  t: number;
  /** Courbe d'accélération pour arriver à cette étape. */
  ease?: 'lineaire' | 'douce' | 'rebond' | 'elastique';
}

export type EyeState = 'ouverts' | 'fermes' | 'joie' | 'clin';

/** Changement d'expression à l'instant t. */
export interface ExpressionKey {
  t: number;
  mouth?: ExpressionId;
  eyes?: EyeState;
}

/** Petit effet décoratif autour du personnage (cœurs, étoiles...). */
export interface EffectKey {
  t: number;
  effect: 'coeurs' | 'etoiles' | 'gouttes' | 'colere' | 'notes' | 'eclats' | 'sueur';
  /** Durée en fraction de l'animation. */
  length: number;
}

export interface AnimationData {
  id: string;
  name: string;
  /** Durée totale en millisecondes. */
  duration: number;
  loop?: boolean;
  /** Pour chaque partie, ses étapes clés (ajoutées à la pose de base). */
  tracks: Partial<Record<RigPart, Keyframe[]>>;
  expressions?: ExpressionKey[];
  effects?: EffectKey[];
}

// ---------------------------------------------------------------------------
// Lecture d'une animation à un instant donné (fonction « pure », sans DOM :
// elle sert au rendu SVG aujourd'hui, et servira au rendu 3D demain).
// ---------------------------------------------------------------------------

const EASINGS: Record<NonNullable<Keyframe['ease']>, (t: number) => number> = {
  lineaire: (t) => t,
  douce: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  rebond: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  elastique: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

const PROPS = ['x', 'y', 'r', 's', 'sy'] as const;
const NEUTRAL: Record<(typeof PROPS)[number], number> = { x: 0, y: 0, r: 0, s: 1, sy: 1 };

/** Valeur d'une piste à l'instant t (0 à 1). Avant la 1re étape et après la dernière, on revient au neutre. */
export function sampleTrack(keys: Keyframe[], t: number): PartTransform {
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  // Étapes implicites : position neutre au début et à la fin.
  if (first && first.t > 0) sorted.unshift({ t: 0 });
  if (last && last.t < 1) sorted.push({ t: 1, ease: 'douce' });
  let i = 0;
  while (i < sorted.length - 2 && sorted[i + 1]!.t <= t) i++;
  const a = sorted[i]!;
  const b = sorted[Math.min(i + 1, sorted.length - 1)]!;
  const span = b.t - a.t;
  const raw = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 1;
  const k = EASINGS[b.ease ?? 'douce'](raw);
  const out: PartTransform = {};
  for (const prop of PROPS) {
    const va = a[prop] ?? NEUTRAL[prop];
    const vb = b[prop] ?? NEUTRAL[prop];
    out[prop] = va + (vb - va) * k;
  }
  return out;
}

export interface AnimationSample {
  pose: Partial<Record<RigPart, PartTransform>>;
  mouth?: ExpressionId;
  eyes?: EyeState;
}

/** Position de toutes les parties, expression et yeux à l'instant t (0 à 1). */
export function sampleAnimation(anim: AnimationData, t: number): AnimationSample {
  const pose: AnimationSample['pose'] = {};
  for (const [part, keys] of Object.entries(anim.tracks) as [RigPart, Keyframe[]][]) {
    if (keys.length) pose[part] = sampleTrack(keys, t);
  }
  const sample: AnimationSample = { pose };
  for (const key of [...(anim.expressions ?? [])].sort((a, b) => a.t - b.t)) {
    if (key.t > t) break;
    if (key.mouth) sample.mouth = key.mouth;
    if (key.eyes) sample.eyes = key.eyes;
  }
  return sample;
}
