// Chargement du modèle humain 3D (MakeHuman / MPFB, CC0) et calcul de sa morphologie.
//
// Le fichier humain.bin contient le maillage de base, les « cibles » (déplacements des
// sommets pour rendre le corps plus musclé, le nez plus long…) et les poids des os.
// Pour un personnage, on additionne les cibles avec les bons poids (sur le processeur),
// puis on recalcule les normales et la position des articulations : le squelette suit
// toujours la morphologie.
import type { CharacterData } from '@atelier/shared';

interface BufferInfo {
  offset: number;
  length: number;
  type: 'float32' | 'uint32' | 'uint8' | 'int16';
  step?: number;
}

interface Manifest {
  vertexCount: number;
  renderVertexCount: number;
  pieces: string[];
  bones: { name: string; parent: number; head: number[]; tail: number[] }[];
  macro: string[];
  face: string[];
  expr: string[];
  groups: Record<string, number[]>;
  buffers: Record<string, BufferInfo>;
}

export interface SparseTarget {
  idx: Uint32Array;
  d: Float32Array; // 3 valeurs par indice
}

export interface HumanModel {
  manifest: Manifest;
  base: Float32Array;
  tris: Uint32Array;
  renderOrig: Uint32Array;
  uv: Float32Array;
  pieces: Record<string, Uint32Array>;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  macro: Record<string, SparseTarget>;
  face: Record<string, SparseTarget>;
  expr: Record<string, SparseTarget>;
}

let loading: Promise<HumanModel> | null = null;

/** Charge le modèle une seule fois (les appels suivants réutilisent le même). */
export function loadHumanModel(baseUrl = '/modeles/humain/'): Promise<HumanModel> {
  loading ??= (async () => {
    const [manifest, bin] = await Promise.all([
      fetch(baseUrl + 'humain.json').then((r) => r.json() as Promise<Manifest>),
      fetch(baseUrl + 'humain.bin').then((r) => r.arrayBuffer()),
    ]);
    const get = (name: string) => {
      const b = manifest.buffers[name];
      if (!b) throw new Error('Tampon manquant : ' + name);
      switch (b.type) {
        case 'float32':
          return new Float32Array(bin, b.offset, b.length);
        case 'uint32':
          return new Uint32Array(bin, b.offset, b.length);
        case 'uint8':
          return new Uint8Array(bin, b.offset, b.length);
        case 'int16': {
          const raw = new Int16Array(bin, b.offset, b.length);
          const out = new Float32Array(raw.length);
          const step = b.step ?? 1;
          for (let i = 0; i < raw.length; i++) out[i] = raw[i] * step;
          return out;
        }
      }
    };
    const sparse = (prefix: string, names: string[]) => {
      const out: Record<string, SparseTarget> = {};
      for (const n of names) {
        out[n] = { idx: get(`${prefix}:${n}:idx`) as Uint32Array, d: get(`${prefix}:${n}:d`) as Float32Array };
      }
      return out;
    };
    const pieces: Record<string, Uint32Array> = {};
    for (const p of manifest.pieces) pieces[p] = get('piece:' + p) as Uint32Array;
    return {
      manifest,
      base: get('position') as Float32Array,
      tris: get('tris') as Uint32Array,
      renderOrig: get('renderOrig') as Uint32Array,
      uv: get('uv') as Float32Array,
      pieces,
      skinIndex: get('skinIndex') as Uint8Array,
      skinWeight: get('skinWeight') as Float32Array,
      macro: sparse('macro', manifest.macro),
      face: sparse('face', manifest.face),
      expr: sparse('expr', manifest.expr),
    };
  })();
  return loading;
}

function addTarget(out: Float32Array, t: SparseTarget | undefined, w: number) {
  if (!t || Math.abs(w) < 1e-4) return;
  const { idx, d } = t;
  for (let i = 0; i < idx.length; i++) {
    const o = idx[i] * 3;
    out[o] += d[i * 3] * w;
    out[o + 1] += d[i * 3 + 1] * w;
    out[o + 2] += d[i * 3 + 2] * w;
  }
}

/** Poids des deux bornes d'un curseur à 3 crans (min, moyen, max). */
function threeStops(v: number): [number, number, number] {
  return v < 0.5 ? [1 - v * 2, v * 2, 0] : [0, 2 - v * 2, v * 2 - 1];
}

/** Silhouette : 0 = féminine, 1 = masculine. */
export function genderOf(c: CharacterData): number {
  return c.body.gender ?? 0.5;
}

/** Poids de chaque cible de visage selon les réglages de l'éditeur. */
export function faceWeights(c: CharacterData): Record<string, number> {
  const w: Record<string, number> = {};
  const add = (k: string, v: number) => (w[k] = (w[k] ?? 0) + v);
  const f = c.face;
  // Base « héros de jeu » : un visage un peu idéalisé (traits fins, grands yeux, nez droit)
  // avant les choix du joueur, plus marqué pour une silhouette féminine.
  const fem = 1 - genderOf(c);
  add('tete-etroite', 0.2);
  add('machoire-fine', 0.15 + 0.35 * fem);
  add('menton-pointu', 0.1 + 0.25 * fem);
  add('pommettes', 0.3);
  add('yeux-grands', 0.45 + 0.25 * fem);
  add('yeux-releves', 0.15);
  add('nez-fin', 0.4);
  add('nez-petit', 0.1 + 0.3 * fem);
  add('bouche-petite', 0.4);
  add('levres-fines', 0.3);
  add('arc-cupidon', 0.35);
  switch (f.shape) {
    case 'ovale':
      add('tete-ovale', 0.6);
      break;
    case 'rond':
      add('tete-ronde', 0.8);
      add('joues-rondes', 0.4);
      break;
    case 'carre':
      add('tete-carree', 0.8);
      add('machoire-large', 0.3);
      break;
    case 'coeur':
      add('tete-coeur', 0.8);
      add('menton-pointu', 0.4);
      add('pommettes', 0.4);
      break;
    case 'long':
      add('tete-longue', 0.6);
      add('tete-etroite', 0.4);
      break;
  }
  // Mâchoire : 0,5 = neutre.
  if (f.jaw > 0.5) {
    add('machoire-large', (f.jaw - 0.5) * 1.6);
    add('menton-fort', (f.jaw - 0.5) * 0.8);
  } else add('machoire-fine', (0.5 - f.jaw) * 1.6);

  // Yeux.
  const e = f.eyes;
  if (e.size > 0.5) add('yeux-grands', (e.size - 0.5) * 1.6);
  else add('yeux-petits', (0.5 - e.size) * 1.4);
  if (e.spacing > 0.5) add('yeux-ecartes', (e.spacing - 0.5) * 1.4);
  else add('yeux-rapproches', (0.5 - e.spacing) * 1.4);
  switch (e.shape) {
    case 'rond':
      add('yeux-ronds', 0.8);
      break;
    case 'tombant':
      add('yeux-tombants', 0.9);
      break;
    case 'percant':
      add('yeux-releves', 0.7);
      add('yeux-plisses', 0.4);
      break;
    case 'endormi':
      add('yeux-paupiere', 0.8);
      add('yeux-plisses', 0.3);
      break;
  }

  // Nez.
  const n = f.nose;
  if (n.size > 0.5) add('nez-grand', (n.size - 0.5) * 1.6);
  else add('nez-petit', (0.5 - n.size) * 1.4);
  switch (n.shape) {
    case 'bouton':
      add('nez-bouton', 0.8);
      break;
    case 'aquilin':
      add('nez-bosse', 0.9);
      break;
    case 'large':
      add('nez-large', 0.8);
      break;
    case 'pointu':
      add('nez-pointu', 0.8);
      add('nez-fin', 0.4);
      break;
    case 'retrousse':
      add('nez-retrousse', 0.8);
      break;
  }

  // Bouche.
  const m = f.mouth;
  switch (m.shape) {
    case 'petite':
      add('bouche-petite', 0.7);
      break;
    case 'large':
      add('bouche-large', 0.7);
      break;
    case 'pleine':
      add('levres-pleines', 0.6);
      add('arc-cupidon', 0.5);
      break;
  }
  if (m.lips > 0.5) add('levres-pleines', (m.lips - 0.5) * 1.4);
  else add('levres-fines', (0.5 - m.lips) * 1.2);

  if (f.ears === 'elfiques') {
    add('oreilles-pointues', 1);
    add('oreilles-grandes', 0.3);
  }
  return w;
}

/** Calcule les positions (sommets d'origine) d'un personnage, en mètres. */
export function morphPositions(model: HumanModel, c: CharacterData): Float32Array {
  const out = new Float32Array(model.base);
  const gender = genderOf(c);
  const muscle = threeStops(c.body.build);
  const weight = threeStops(c.body.shape);
  // Taille : 0,5 = moyenne. On utilise les cibles « grand » / « petit » de MakeHuman.
  const tall = Math.max(0, c.body.height - 0.5) * 2;
  const short = Math.max(0, 0.5 - c.body.height) * 2;
  const G = ['female', 'male'];
  const M = ['minmuscle', 'averagemuscle', 'maxmuscle'];
  const W = ['minweight', 'averageweight', 'maxweight'];
  for (let g = 0; g < 2; g++) {
    const wg = g === 0 ? 1 - gender : gender;
    for (let m = 0; m < 3; m++) {
      for (let k = 0; k < 3; k++) {
        const ww = wg * muscle[m] * weight[k];
        if (ww < 1e-4) continue;
        const key = `${G[g]}-${M[m]}-${W[k]}`;
        addTarget(out, model.macro[key], ww);
        addTarget(out, model.macro[key + '-grand'], ww * tall);
        addTarget(out, model.macro[key + '-petit'], ww * short);
      }
    }
  }
  for (const [k, v] of Object.entries(faceWeights(c))) addTarget(out, model.face[k], v);
  return out;
}

/** Moyenne des positions d'une liste de sommets. */
export function centroid(pos: Float32Array, verts: number[]): [number, number, number] {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const v of verts) {
    x += pos[v * 3];
    y += pos[v * 3 + 1];
    z += pos[v * 3 + 2];
  }
  const n = verts.length || 1;
  return [x / n, y / n, z / n];
}

/** Normales lisses, calculées sur les sommets d'origine (sans coutures UV). */
export function computeNormals(model: HumanModel, pos: Float32Array): Float32Array {
  const n = new Float32Array(pos.length);
  const t = model.tris;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3;
    const b = t[i + 1] * 3;
    const c = t[i + 2] * 3;
    const e1x = pos[b] - pos[a];
    const e1y = pos[b + 1] - pos[a + 1];
    const e1z = pos[b + 2] - pos[a + 2];
    const e2x = pos[c] - pos[a];
    const e2y = pos[c + 1] - pos[a + 1];
    const e2z = pos[c + 2] - pos[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const o of [a, b, c]) {
      n[o] += nx;
      n[o + 1] += ny;
      n[o + 2] += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
  }
  return n;
}

/** Recopie un tableau « par sommet d'origine » vers les sommets de rendu. */
export function toRender(model: HumanModel, src: Float32Array, size = 3): Float32Array {
  const ro = model.renderOrig;
  const out = new Float32Array(ro.length * size);
  for (let i = 0; i < ro.length; i++) {
    for (let k = 0; k < size; k++) out[i * size + k] = src[ro[i] * size + k];
  }
  return out;
}
