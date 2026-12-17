// Le « squelette » du personnage : la liste des parties articulées et leurs parents.
//
// Chaque pack de style dessine ses formes dans des groupes SVG marqués data-part="...".
// Une partie suit les mouvements de son parent (la main suit l'avant-bras, qui suit le bras...).
// Le moteur d'animation, commun à tous les styles, ne connaît que cette liste :
// il calcule la transformation de chaque partie et l'applique aux groupes.
// En phase 2 (3D), ces mêmes noms correspondront aux os du modèle.

export const RIG_PARTS = {
  corps: null, // racine : déplace tout le personnage (sauts, révérences...)
  bassin: 'corps',
  torse: 'bassin',
  cou: 'torse',
  tete: 'cou',
  'sourcil-g': 'tete',
  'sourcil-d': 'tete',
  bouche: 'tete',
  'bras-d-haut': 'torse',
  'bras-d-bas': 'bras-d-haut',
  'main-d': 'bras-d-bas',
  'bras-g-haut': 'torse',
  'bras-g-bas': 'bras-g-haut',
  'main-g': 'bras-g-bas',
  'jambe-d-haut': 'bassin',
  'jambe-d-bas': 'jambe-d-haut',
  'jambe-g-haut': 'bassin',
  'jambe-g-bas': 'jambe-g-haut',
  'aile-d': 'torse',
  'aile-g': 'torse',
  queue: 'bassin',
  cape: 'torse',
  // Objet tenu en main qui reste toujours droit (bâton, lanterne, bouclier...).
  objet: 'main-d',
} as const satisfies Record<string, string | null>;

export type RigPart = keyof typeof RIG_PARTS;

/** Parties qui suivent la position de leur parent, mais pas sa rotation (elles restent verticales). */
export const UPRIGHT_PARTS: ReadonlySet<RigPart> = new Set<RigPart>(['objet']);
export const RIG_PART_IDS = Object.keys(RIG_PARTS) as RigPart[];

/**
 * Côté « gauche » = gauche DU PERSONNAGE, donc à droite de l'écran quand il nous fait face.
 * Pour ces parties, le moteur inverse le sens des rotations : ainsi, dans les animations,
 * une rotation positive écarte toujours le membre vers l'extérieur, quel que soit le côté.
 */
export function isMirroredPart(part: RigPart): boolean {
  return part.includes('-g');
}

/** Position d'une partie : décalage, rotation (degrés) et échelle autour de son pivot. */
export interface PartTransform {
  x?: number;
  y?: number;
  r?: number;
  s?: number;
  /** Échelle verticale seule (respiration, écrasement). */
  sy?: number;
}

/** Une pose = la position de repos de chaque partie. */
export type Pose = Partial<Record<RigPart, PartTransform>>;

/** Matrice 2D [a, b, c, d, e, f], comme en SVG. */
export type Matrix = [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Matrice locale d'une partie : on tourne et on met à l'échelle autour du pivot (px, py). */
export function localMatrix(t: PartTransform, px: number, py: number, mirrored: boolean): Matrix {
  const angle = (((mirrored ? -1 : 1) * (t.r ?? 0)) * Math.PI) / 180;
  const s = t.s ?? 1;
  const sy = s * (t.sy ?? 1);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // T(pivot + décalage) · R · S · T(-pivot)
  const a = cos * s;
  const b = sin * s;
  const c = -sin * sy;
  const d = cos * sy;
  const dx = (mirrored ? -1 : 1) * (t.x ?? 0);
  const e = px + dx - (a * px + c * py);
  const f = py + (t.y ?? 0) - (b * px + d * py);
  return [a, b, c, d, e, f];
}

/**
 * Calcule la matrice finale de chaque partie (en composant avec ses parents).
 * `pivots` vient du pack de style, `pose` des données d'animation.
 */
export function computeWorldMatrices(
  pivots: Partial<Record<RigPart, [number, number]>>,
  pose: Pose,
): Record<RigPart, Matrix> {
  const result = {} as Record<RigPart, Matrix>;
  const visit = (part: RigPart): Matrix => {
    if (result[part]) return result[part];
    const parent = RIG_PARTS[part];
    const parentMatrix = parent ? visit(parent) : IDENTITY;
    const [px, py] = pivots[part] ?? [0, 0];
    const local = localMatrix(pose[part] ?? {}, px, py, isMirroredPart(part));
    if (UPRIGHT_PARTS.has(part)) {
      // On ne garde que le déplacement du pivot : la partie reste droite.
      const wx = parentMatrix[0] * px + parentMatrix[2] * py + parentMatrix[4];
      const wy = parentMatrix[1] * px + parentMatrix[3] * py + parentMatrix[5];
      result[part] = multiply([1, 0, 0, 1, wx - px, wy - py], local);
    } else {
      result[part] = multiply(parentMatrix, local);
    }
    return result[part];
  };
  for (const part of RIG_PART_IDS) visit(part);
  return result;
}

export function matrixToSvg(m: Matrix): string {
  return `matrix(${m.map((v) => Math.round(v * 1000) / 1000).join(' ')})`;
}
