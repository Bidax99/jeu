// Pose et expressions du personnage 3D, pilotées par les MÊMES données que le rendu 2D :
// une pose = des rotations (en degrés, dans le plan de l'écran) par partie du squelette.
// Chaque partie 2D est reliée à un os 3D ; une rotation 2D devient une rotation de l'os
// autour de l'axe de la caméra. Les 12 emotes existantes marchent donc sans changement.
import * as THREE from 'three';
import { isMirroredPart, type EyeState, type ExpressionId, type Pose, type RigPart } from '@atelier/shared';
import type { Character3D } from './personnage';

/** Partie 2D → os 3D (le côté « d » du personnage est à sa droite, donc à gauche de l'écran). */
const PART_BONE: Partial<Record<RigPart, string>> = {
  corps: 'Root',
  bassin: 'pelvis',
  torse: 'spine_02',
  cou: 'neck_01',
  tete: 'head',
  'bras-d-haut': 'upperarm_r',
  'bras-d-bas': 'lowerarm_r',
  'main-d': 'hand_r',
  'bras-g-haut': 'upperarm_l',
  'bras-g-bas': 'lowerarm_l',
  'main-g': 'hand_l',
  'jambe-d-haut': 'thigh_r',
  'jambe-d-bas': 'calf_r',
  'jambe-g-haut': 'thigh_l',
  'jambe-g-bas': 'calf_l',
};

/** 1 unité du dessin 2D ≈ 3,6 mm. */
const UNIT = 0.0036;

const Z = new THREE.Vector3(0, 0, 1);

export class Poser {
  private bones: THREE.Bone[];
  private parentIndex: number[];
  private restPos: THREE.Vector3[];
  /** Orientation « au repos » voulue (bras le long du corps) dans le repère du monde. */
  private restWorld: THREE.Quaternion[];
  private boneOf = new Map<string, number>();
  private exprIndex: Record<string, number>;
  private faceMeshes: THREE.Mesh[];

  constructor(private ch: Character3D) {
    this.bones = ch.skeleton.bones;
    this.bones.forEach((b, i) => this.boneOf.set(b.name, i));
    this.parentIndex = this.bones.map((b) => this.bones.indexOf(b.parent as THREE.Bone));
    this.restPos = this.bones.map((b) => b.position.clone());
    this.exprIndex = ch.exprIndex;
    this.faceMeshes = ch.faceMeshes;
    // Le modèle est en « pose A » (bras à 45°). On calcule la rotation qui ramène
    // chaque bras le long du corps, coude légèrement plié.
    this.restWorld = this.bones.map(() => new THREE.Quaternion());
    const world = (name: string) => new THREE.Vector3().setFromMatrixPosition(ch.bones[name].matrixWorld);
    for (const side of ['l', 'r'] as const) {
      const s = side === 'l' ? 1 : -1;
      const sh = world(`upperarm_${side}`);
      const el = world(`lowerarm_${side}`);
      const wr = world(`hand_${side}`);
      const upDir = el.clone().sub(sh).normalize();
      const upTarget = new THREE.Vector3(s * 0.12, -1, 0.02).normalize();
      const qUp = new THREE.Quaternion().setFromUnitVectors(upDir, upTarget);
      this.restWorld[this.boneOf.get(`upperarm_${side}`)!] = qUp;
      const loDir = wr.clone().sub(el).normalize().applyQuaternion(qUp);
      const loTarget = new THREE.Vector3(s * 0.05, -1, 0.16).normalize();
      const qLo = new THREE.Quaternion().setFromUnitVectors(loDir, loTarget).multiply(qUp);
      for (const b of [`lowerarm_${side}`, `hand_${side}`]) this.restWorld[this.boneOf.get(b)!] = qLo;
      // Les doigts suivent la main.
      for (const [name, i] of this.boneOf) {
        if (name.endsWith(`_${side}`) && /^(thumb|index|middle|ring|pinky)/.test(name)) this.restWorld[i] = qLo;
      }
    }
  }

  /** Applique une pose 2D (rotations en degrés, décalages en unités du dessin). */
  apply(pose: Pose) {
    const n = this.bones.length;
    const angle = new Float32Array(n);
    const scale = new Float32Array(n).fill(1);
    const offset: (THREE.Vector3 | null)[] = new Array(n).fill(null);
    for (const [part, t] of Object.entries(pose) as [RigPart, NonNullable<Pose[RigPart]>][]) {
      const bone = PART_BONE[part];
      if (!bone || !t) continue;
      const i = this.boneOf.get(bone);
      if (i === undefined) continue;
      const mirrored = isMirroredPart(part);
      const r = THREE.MathUtils.degToRad(t.r ?? 0);
      angle[i] += mirrored ? r : -r;
      if (t.s !== undefined && t.s !== 1) scale[i] *= t.s;
      if (t.x || t.y) offset[i] = new THREE.Vector3((mirrored ? -1 : 1) * (t.x ?? 0) * UNIT, -(t.y ?? 0) * UNIT, 0);
    }
    // Orientation dans le monde = rotation 2D cumulée × orientation de repos.
    const worldQ: THREE.Quaternion[] = [];
    const acc = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = this.parentIndex[i];
      acc[i] = (p >= 0 ? acc[p] : 0) + angle[i];
      const q = new THREE.Quaternion().setFromAxisAngle(Z, acc[i]).multiply(this.restWorld[i]);
      worldQ.push(q);
      const local = p >= 0 ? worldQ[p].clone().invert().multiply(q) : q;
      const b = this.bones[i];
      b.quaternion.copy(local);
      b.scale.setScalar(scale[i]);
      b.position.copy(this.restPos[i]);
      if (offset[i]) {
        // Le décalage est exprimé dans le repère du parent.
        const o = offset[i]!.clone();
        if (p >= 0) o.applyQuaternion(worldQ[p].clone().invert());
        b.position.add(o);
      }
    }
  }

  /** Règle les morph targets d'expression (bouche et yeux). */
  setExpression(mouth: ExpressionId, eyes: EyeState = 'ouverts', blink = 0) {
    const w: Record<string, number> = {};
    const add = (k: string, v: number) => (w[k] = (w[k] ?? 0) + v);
    const both = (base: string, v: number) => {
      add(base.replace('*', 'left'), v);
      add(base.replace('*', 'right'), v);
    };
    switch (mouth) {
      case 'sourire':
        add('mouth-corner-puller', 0.75);
        add('mouth-elevation', 0.15);
        both('eye-*-slit', 0.2);
        break;
      case 'rire':
        add('mouth-corner-puller', 0.9);
        add('mouth-open', 0.45);
        add('mouth-parling', 0.3);
        both('eye-*-slit', 0.45);
        both('eyebrows-*-up', 0.2);
        break;
      case 'colere':
        both('eyebrows-*-down', 0.9);
        add('nose-compression', 0.4);
        add('mouth-depression-retraction', 0.35);
        add('mouth-compression', 0.4);
        both('eye-*-slit', 0.3);
        break;
      case 'surprise':
        both('eyebrows-*-up', 0.9);
        both('eye-*-opened-up', 0.6);
        add('mouth-open', 0.55);
        break;
      case 'triste':
        both('eyebrows-*-inner-up', 0.9);
        add('mouth-depression', 0.7);
        add('mouth-pursing', 0.15);
        break;
      case 'moqueur':
        add('mouth-corner-puller', 0.35);
        add('mouth-upward-retraction', 0.3);
        add('eyebrows-left-up', 0.7);
        add('eye-right-slit', 0.35);
        break;
    }
    if (eyes === 'fermes') both('eye-*-closure', 1);
    else if (eyes === 'joie') {
      both('eye-*-closure', 0.75);
      both('eye-*-slit', 0.3);
    } else if (eyes === 'clin') add('eye-right-closure', 1);
    if (blink > 0) both('eye-*-closure', blink);
    for (const mesh of this.faceMeshes) {
      const infl = mesh.morphTargetInfluences;
      if (!infl) continue;
      infl.fill(0);
      for (const [k, v] of Object.entries(w)) {
        const i = this.exprIndex[k];
        if (i !== undefined) infl[i] = Math.min(1, v);
      }
    }
  }
}
