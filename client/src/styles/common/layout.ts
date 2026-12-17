// Mesures du corps : à partir des curseurs (taille, carrure, morphologie) et des
// proportions propres à chaque style, on calcule la position des articulations.
// Tous les packs de style partagent ce calcul, chacun avec ses propres proportions
// (une grosse tête en Cartoon, des proportions réalistes en Semi-réaliste...).
import type { CharacterData, RigPart } from '@atelier/shared';
import { lerp, type Pt } from './geometry';

export interface Proportions {
  /** Demi-largeur et demi-hauteur de la tête. */
  headRx: number;
  headRy: number;
  neck: number;
  torso: [number, number]; // [petite taille, grande taille]
  legUpper: [number, number];
  legLower: [number, number];
  armUpper: [number, number];
  armLower: [number, number];
  shoulderHalf: [number, number]; // [carrure fine, carrure large]
  /** Épaisseur des bras et des jambes (rayon). */
  armW: [number, number];
  legW: [number, number];
  hand: number;
  foot: number;
}

export interface Layout {
  cx: number;
  ground: number;
  head: { cx: number; cy: number; rx: number; ry: number };
  neckTop: number;
  shoulderY: number;
  waistY: number;
  hipY: number;
  shoulderHalf: number;
  waistHalf: number;
  hipHalf: number;
  armW: number;
  legW: number;
  hand: number;
  foot: number;
  /** Articulations, côté droit (d) et gauche (g) du personnage. */
  shoulder: { d: Pt; g: Pt };
  elbow: { d: Pt; g: Pt };
  wrist: { d: Pt; g: Pt };
  hip: { d: Pt; g: Pt };
  knee: { d: Pt; g: Pt };
  ankle: { d: Pt; g: Pt };
  pivots: Partial<Record<RigPart, Pt>>;
}

/** Largeur et hauteur du visage selon sa forme. */
const FACE_SCALE: Record<CharacterData['face']['shape'], [number, number]> = {
  ovale: [1, 1],
  rond: [1.06, 0.95],
  carre: [1.03, 0.98],
  coeur: [1.02, 0.98],
  long: [0.92, 1.08],
};

export function computeLayout(c: CharacterData, P: Proportions): Layout {
  const { height: h, build: b, shape: s } = c.body;
  const cx = 200;
  const ground = 540;
  const foot = P.foot;

  const legUpper = lerp(P.legUpper[0], P.legUpper[1], h);
  const legLower = lerp(P.legLower[0], P.legLower[1], h);
  const torso = lerp(P.torso[0], P.torso[1], h);
  const armUpper = lerp(P.armUpper[0], P.armUpper[1], h);
  const armLower = lerp(P.armLower[0], P.armLower[1], h);

  const ankleY = ground - foot * 0.9;
  const kneeY = ankleY - legLower;
  const hipY = kneeY - legUpper;
  const shoulderY = hipY - torso;
  const waistY = shoulderY + torso * 0.62;
  const neckTop = shoulderY - P.neck;

  const [fsx, fsy] = FACE_SCALE[c.face.shape];
  const rx = P.headRx * fsx;
  const ry = P.headRy * fsy;
  const head = { cx, cy: neckTop - ry * 0.74, rx, ry };

  // Carrure (build) : surtout les épaules. Morphologie (shape) : surtout la taille et les hanches.
  const shoulderHalf = lerp(P.shoulderHalf[0], P.shoulderHalf[1], b) + s * 4;
  const waistHalf = lerp(shoulderHalf * 0.62, shoulderHalf * 0.98, s);
  const hipHalf = lerp(shoulderHalf * 0.72, shoulderHalf * 1.02, s * 0.7 + b * 0.3);
  const armW = lerp(P.armW[0], P.armW[1], b * 0.7 + s * 0.3);
  const legW = lerp(P.legW[0], P.legW[1], b * 0.4 + s * 0.6);

  const sh = (side: 1 | -1): Pt => [cx + side * (shoulderHalf - armW * 0.55), shoulderY + armW * 0.9];
  const shoulderD = sh(-1);
  const shoulderG = sh(1);
  // Bras au repos : légèrement écartés du corps.
  const elbowD: Pt = [shoulderD[0] - 3, shoulderD[1] + armUpper];
  const elbowG: Pt = [shoulderG[0] + 3, shoulderG[1] + armUpper];
  const wristD: Pt = [elbowD[0] - 1, elbowD[1] + armLower];
  const wristG: Pt = [elbowG[0] + 1, elbowG[1] + armLower];

  const hipSpread = Math.max(hipHalf - legW * 0.95, legW * 0.6);
  const hipD: Pt = [cx - hipSpread, hipY];
  const hipG: Pt = [cx + hipSpread, hipY];
  const kneeD: Pt = [hipD[0] - 1, kneeY];
  const kneeG: Pt = [hipG[0] + 1, kneeY];
  const ankleD: Pt = [kneeD[0], ankleY];
  const ankleG: Pt = [kneeG[0], ankleY];

  const pivots: Partial<Record<RigPart, Pt>> = {
    corps: [cx, ground],
    bassin: [cx, hipY],
    torse: [cx, waistY + 10],
    cou: [cx, shoulderY + 2],
    tete: [cx, neckTop + 4],
    'sourcil-d': [cx - rx * 0.36, head.cy - ry * 0.05],
    'sourcil-g': [cx + rx * 0.36, head.cy - ry * 0.05],
    bouche: [cx, head.cy + ry * 0.45],
    'bras-d-haut': shoulderD,
    'bras-d-bas': elbowD,
    'main-d': wristD,
    'bras-g-haut': shoulderG,
    'bras-g-bas': elbowG,
    'main-g': wristG,
    'jambe-d-haut': hipD,
    'jambe-d-bas': kneeD,
    'jambe-g-haut': hipG,
    'jambe-g-bas': kneeG,
    'aile-d': [cx - shoulderHalf * 0.4, shoulderY + 20],
    'aile-g': [cx + shoulderHalf * 0.4, shoulderY + 20],
    queue: [cx, hipY + 6],
    cape: [cx, shoulderY],
    objet: [wristD[0], wristD[1] + P.hand * lerp(0.92, 1.1, b) * 0.7],
  };

  return {
    cx,
    ground,
    head,
    neckTop,
    shoulderY,
    waistY,
    hipY,
    shoulderHalf,
    waistHalf,
    hipHalf,
    armW,
    legW,
    hand: P.hand * lerp(0.92, 1.1, b),
    foot,
    shoulder: { d: shoulderD, g: shoulderG },
    elbow: { d: elbowD, g: elbowG },
    wrist: { d: wristD, g: wristG },
    hip: { d: hipD, g: hipG },
    knee: { d: kneeD, g: kneeG },
    ankle: { d: ankleD, g: ankleG },
    pivots,
  };
}
