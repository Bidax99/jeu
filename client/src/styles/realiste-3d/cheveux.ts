// Cheveux, sourcils, cils, barbe et moustache en « mèches » 3D.
//
// Comme dans les jeux vidéo, une chevelure est faite de centaines de bandes fines
// (« hair cards ») texturées de cheveux. Chaque mèche pousse depuis le cuir chevelu,
// tombe avec la gravité, ondule ou boucle selon la coiffure, et contourne la tête et
// les épaules (petite simulation au moment de la création du personnage).
import * as THREE from 'three';
import type { CharacterData } from '@atelier/shared';
import { rng } from './materiaux';
import { centroid } from './modele';
import type { BuildContext } from './personnage';

// ---------------------------------------------------------------------------
// Texture de mèche (générée une fois)
// ---------------------------------------------------------------------------

let strandTex: THREE.Texture | null = null;
/** 4 variantes de mèche côte à côte ; alpha = présence de cheveux, rouge = brillance. */
function strandTexture(): THREE.Texture {
  if (strandTex) return strandTex;
  const W = 512;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  const r = rng(42);
  const col = W / 4;
  for (let v = 0; v < 4; v++) {
    const n = 70 + v * 12;
    for (let i = 0; i < n; i++) {
      // Plus dense au centre de la mèche, plus clairsemé sur les bords.
      const t = (r() + r() + r()) / 3;
      const x0 = v * col + 4 + t * (col - 8);
      const len = H * (0.72 + r() * 0.28);
      const shade = 150 + r() * 105;
      const a = 0.55 + r() * 0.45;
      g.lineWidth = 0.9 + r() * 1.6;
      const wav = (r() - 0.5) * 6;
      const grad = g.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, `rgba(${shade},${shade},${shade},${a})`);
      grad.addColorStop(0.8, `rgba(${shade},${shade},${shade},${a})`);
      grad.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
      g.strokeStyle = grad;
      g.beginPath();
      g.moveTo(x0, 0);
      g.bezierCurveTo(x0 + wav, len * 0.33, x0 - wav, len * 0.66, x0 + wav * 0.5, len);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  strandTex = tex;
  return tex;
}

function hairMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: strandTexture(),
    vertexColors: true,
    alphaTest: 0.32,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.55,
    metalness: 0,
    specularIntensity: 0.4,
    specularColor: new THREE.Color('#ffe8d0'),
    anisotropy: 0.55,
    sheen: 0.12,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#fff2e0'),
  });
}

// ---------------------------------------------------------------------------
// Collision : on repousse les points hors du corps (grille de voisinage)
// ---------------------------------------------------------------------------

export class Collider {
  private cells = new Map<string, number[]>();
  constructor(
    private pos: Float32Array,
    private nrm: Float32Array,
    verts: number[],
    private size = 0.03,
  ) {
    for (const v of verts) {
      const k = this.key(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      let list = this.cells.get(k);
      if (!list) this.cells.set(k, (list = []));
      list.push(v);
    }
  }
  private key(x: number, y: number, z: number) {
    return `${Math.floor(x / this.size)},${Math.floor(y / this.size)},${Math.floor(z / this.size)}`;
  }
  /** Pousse p hors de la surface (à au moins `margin`). Renvoie vrai si poussé. */
  push(p: THREE.Vector3, margin: number): boolean {
    const cx = Math.floor(p.x / this.size);
    const cy = Math.floor(p.y / this.size);
    const cz = Math.floor(p.z / this.size);
    let best = -1;
    let bd = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const list = this.cells.get(`${cx + i},${cy + j},${cz + k}`);
          if (!list) continue;
          for (const v of list) {
            const dx = p.x - this.pos[v * 3];
            const dy = p.y - this.pos[v * 3 + 1];
            const dz = p.z - this.pos[v * 3 + 2];
            const d = dx * dx + dy * dy + dz * dz;
            if (d < bd) {
              bd = d;
              best = v;
            }
          }
        }
    if (best < 0) return false;
    const n = new THREE.Vector3(this.nrm[best * 3], this.nrm[best * 3 + 1], this.nrm[best * 3 + 2]);
    const s = new THREE.Vector3(this.pos[best * 3], this.pos[best * 3 + 1], this.pos[best * 3 + 2]);
    const depth = p.clone().sub(s).dot(n);
    if (depth < margin) {
      p.addScaledVector(n, margin - depth);
      return true;
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// Repère de la tête
// ---------------------------------------------------------------------------

interface Head {
  center: THREE.Vector3;
  eyeL: THREE.Vector3;
  eyeR: THREE.Vector3;
  eyeMid: THREE.Vector3;
  ipd: number;
  top: number;
  chinY: number;
  neckY: number;
  shoulderY: number;
}

function headFrame(ctx: BuildContext): Head {
  const m = ctx.model.manifest;
  const eyeL = new THREE.Vector3(...centroid(ctx.pos, m.groups['helper-l-eye']));
  const eyeR = new THREE.Vector3(...centroid(ctx.pos, m.groups['helper-r-eye']));
  const eyeMid = eyeL.clone().add(eyeR).multiplyScalar(0.5);
  let top = -Infinity;
  for (let i = 0; i < 13380; i++) top = Math.max(top, ctx.pos[i * 3 + 1]);
  const neck = m.bones[ctx.boneIndex['neck_01']];
  const neckY = centroid(ctx.pos, neck.head)[1];
  const clav = m.bones[ctx.boneIndex['upperarm_l']];
  const shoulderY = centroid(ctx.pos, clav.head)[1];
  return {
    center: new THREE.Vector3(0, eyeMid.y + 0.01, eyeMid.z - 0.075),
    eyeL,
    eyeR,
    eyeMid,
    ipd: eyeL.distanceTo(eyeR),
    top,
    chinY: eyeMid.y - 0.115,
    neckY,
    shoulderY,
  };
}

/** Hauteur de la limite des cheveux selon l'angle autour de la tête (0 = devant). */
function hairlineY(h: Head, p: THREE.Vector3): number {
  const az = Math.atan2(p.x - h.center.x, p.z - h.center.z); // 0 devant, ±π derrière
  const a = Math.abs(az) / Math.PI; // 0 devant … 1 derrière
  // Front haut, tempes, au-dessus des oreilles, puis nuque basse.
  const pts: [number, number][] = [
    [0, 0.058],
    [0.18, 0.05],
    [0.3, 0.03],
    [0.42, 0.012],
    [0.55, 0.0],
    [0.7, -0.045],
    [1, -0.085],
  ];
  let y = pts[pts.length - 1][1];
  for (let i = 0; i < pts.length - 1; i++) {
    if (a <= pts[i + 1][0]) {
      const t = (a - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      break;
    }
  }
  return h.eyeMid.y + y;
}

function isEar(h: Head, p: THREE.Vector3): boolean {
  const side = Math.abs(p.x - h.center.x);
  return side > 0.062 && p.y < h.eyeMid.y + 0.03 && p.y > h.eyeMid.y - 0.06 && p.z < h.eyeMid.z - 0.03 && p.z > h.eyeMid.z - 0.13;
}

// ---------------------------------------------------------------------------
// Échantillonnage de la surface
// ---------------------------------------------------------------------------

interface Root {
  p: THREE.Vector3;
  n: THREE.Vector3;
}

/** Tire `count` points au hasard (proportionnellement à l'aire) sur les triangles retenus. */
function sampleSurface(
  ctx: BuildContext,
  keep: (p: THREE.Vector3, n: THREE.Vector3) => number,
  count: number,
  seed: number,
): Root[] {
  const { pos, normals, model } = ctx;
  const tris = model.pieces['corps'];
  const ro = model.renderOrig;
  const cand: { a: number; b: number; c: number; area: number; w: number }[] = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const N = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const a = ro[tris[i]];
    const b = ro[tris[i + 1]];
    const c = ro[tris[i + 2]];
    A.fromArray(pos, a * 3);
    B.fromArray(pos, b * 3);
    C.fromArray(pos, c * 3);
    const mid = A.clone().add(B).add(C).divideScalar(3);
    N.fromArray(normals, a * 3);
    const w = keep(mid, N);
    if (w <= 0) continue;
    const area = B.clone().sub(A).cross(C.clone().sub(A)).length() / 2;
    cand.push({ a, b, c, area, w });
    total += area * w;
  }
  const r = rng(seed);
  const out: Root[] = [];
  if (!cand.length) return out;
  const cum: number[] = [];
  let acc = 0;
  for (const t of cand) cum.push((acc += t.area * t.w));
  for (let i = 0; i < count; i++) {
    const x = r() * total;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const t = cand[lo];
    let u = r();
    let v = r();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w0 = 1 - u - v;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (const [vi, wt] of [
      [t.a, w0],
      [t.b, u],
      [t.c, v],
    ] as const) {
      p.x += pos[vi * 3] * wt;
      p.y += pos[vi * 3 + 1] * wt;
      p.z += pos[vi * 3 + 2] * wt;
      n.x += normals[vi * 3] * wt;
      n.y += normals[vi * 3 + 1] * wt;
      n.z += normals[vi * 3 + 2] * wt;
    }
    out.push({ p, n: n.normalize() });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Croissance des mèches et fabrication des bandes
// ---------------------------------------------------------------------------

interface Groom {
  count: number;
  /** Longueur (m) selon la racine. */
  length: (root: Root, r: () => number) => number;
  /** Direction de départ. */
  dir: (root: Root, r: () => number) => THREE.Vector3;
  gravity: number;
  /** Ondulation : amplitude (m) et nombre d'ondes sur la longueur. */
  wave?: [number, number];
  /** Boucles : rayon (m) et nombre de tours. */
  curl?: [number, number];
  /** Point vers lequel les mèches sont tirées (queue de cheval, chignon…). */
  attract?: (root: Root) => { point: THREE.Vector3; strength: number } | null;
  width: number;
  /** Écart minimal au corps (m). */
  lift: number;
  segments: number;
  /** Bord des bandes orienté selon la surface (cheveux couchés) ou tourné au hasard. */
  flat?: boolean;
}

interface Strands {
  tangents: number[];
  positions: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
  heights: number[];
}

function newStrands(): Strands {
  return { positions: [], tangents: [], uvs: [], colors: [], indices: [], heights: [] };
}

function grow(
  out: Strands,
  roots: Root[],
  groom: Groom,
  head: Head,
  collider: Collider | null,
  c1: THREE.Color,
  c2: THREE.Color,
  seed: number,
) {
  const r = rng(seed);
  for (const root of roots) {
    const L = groom.length(root, r);
    if (L <= 0.001) continue;
    const K = groom.segments;
    const step = L / K;
    const pts: THREE.Vector3[] = [root.p.clone().addScaledVector(root.n, groom.lift * 0.5)];
    // Direction de départ couchée sur la surface (+ un peu de « décollement »).
    let dir = groom.dir(root, r).normalize();
    if (groom.flat !== false) {
      dir.addScaledVector(root.n, -dir.dot(root.n)).addScaledVector(root.n, 0.18);
      if (dir.lengthSq() < 1e-6) dir.set(0, -1, 0);
      dir.normalize();
    }
    const phase = r() * Math.PI * 2;
    const side0 = new THREE.Vector3().crossVectors(dir, root.n).normalize();
    const down = new THREE.Vector3(0, -1, 0);
    for (let k = 1; k <= K; k++) {
      const prev = pts[k - 1];
      dir = dir.clone().addScaledVector(down, groom.gravity * Math.min(1, k / 3));
      const at = groom.attract?.(root);
      if (at) {
        const to = at.point.clone().sub(prev);
        if (to.length() > 0.01) dir.addScaledVector(to.normalize(), at.strength);
      }
      dir.normalize();
      const p = prev.clone().addScaledVector(dir, step);
      if (groom.wave) {
        const [amp, n] = groom.wave;
        const s = Math.sin(phase + (k / K) * n * Math.PI * 2) - Math.sin(phase + ((k - 1) / K) * n * Math.PI * 2);
        p.addScaledVector(side0, amp * s);
      }
      if (groom.curl) {
        const [rad, turns] = groom.curl;
        const a0 = phase + ((k - 1) / K) * turns * Math.PI * 2;
        const a1 = phase + (k / K) * turns * Math.PI * 2;
        const ax = side0;
        const ay = new THREE.Vector3().crossVectors(dir, side0).normalize();
        p.addScaledVector(ax, rad * (Math.cos(a1) - Math.cos(a0)));
        p.addScaledVector(ay, rad * (Math.sin(a1) - Math.sin(a0)));
      }
      if (collider) {
        const margin = groom.lift * (0.6 + 0.4 * (k / K)) + 0.002;
        collider.push(p, margin);
      }
      dir = p.clone().sub(prev).normalize();
      pts.push(p);
    }
    // Bande : largeur perpendiculaire à la mèche, couchée sur la tête.
    const base = out.positions.length / 3;
    const variant = Math.floor(r() * 4);
    const w = groom.width * (0.7 + r() * 0.6);
    const tint = 0.85 + r() * 0.3;
    const twist = groom.flat === false ? r() * Math.PI : 0;
    for (let k = 0; k <= K; k++) {
      const p = pts[k];
      const t = k === 0 ? pts[1].clone().sub(pts[0]) : p.clone().sub(pts[k - 1]);
      t.normalize();
      const out1 = p.clone().sub(head.center).normalize();
      let side = new THREE.Vector3().crossVectors(t, out1);
      if (side.lengthSq() < 1e-6) side = side0.clone();
      side.normalize();
      if (twist) side.applyAxisAngle(t, twist);
      const ww = w * (1 - 0.55 * (k / K) ** 1.5) * 0.5;
      for (const s of [-1, 1]) {
        out.positions.push(p.x + side.x * ww * s, p.y + side.y * ww * s, p.z + side.z * ww * s);
        out.tangents.push(t.x, t.y, t.z, 1);
        out.uvs.push((variant + (s < 0 ? 0.02 : 0.98)) / 4, 1 - k / K);
        const col = c1.clone().lerp(c2, Math.min(1, (k / K) * 1.2)).multiplyScalar(tint * (0.55 + 0.45 * Math.min(1, k / 2)));
        out.colors.push(col.r, col.g, col.b);
        out.heights.push(p.y);
      }
      if (k > 0) {
        const a = base + (k - 1) * 2;
        out.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
}

/** Crée le maillage des mèches, attaché à la tête (et au haut du dos pour les longueurs). */
function strandsMesh(ctx: BuildContext, s: Strands, head: Head, mat: THREE.Material): THREE.SkinnedMesh | null {
  if (!s.indices.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.colors, 3));
  // Tangente = sens de la mèche : le reflet « anisotrope » s'étire en travers, comme sur de vrais cheveux.
  g.setAttribute('tangent', new THREE.Float32BufferAttribute(s.tangents, 4));
  g.setIndex(s.indices);
  g.computeVertexNormals();
  // Une normale invalide (bande dégénérée) ferait un pixel « infini » qui éblouit tout.
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) {
    const x = nrm.getX(i);
    const y = nrm.getY(i);
    const z = nrm.getZ(i);
    if (!Number.isFinite(x + y + z) || x * x + y * y + z * z < 0.5) nrm.setXYZ(i, 0, 0, 1);
  }
  const n = s.heights.length;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const hb = ctx.boneIndex['head'];
  const sb = ctx.boneIndex['spine_03'];
  for (let i = 0; i < n; i++) {
    // Sous la nuque, la mèche suit peu à peu le haut du dos.
    const t = THREE.MathUtils.clamp((head.neckY - s.heights[i]) / 0.15, 0, 0.85);
    si[i * 4] = hb;
    si[i * 4 + 1] = sb;
    sw[i * 4] = 1 - t;
    sw[i * 4 + 1] = t;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.bind(ctx.skeleton, new THREE.Matrix4());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  ctx.skeleton.bones[0].parent?.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Coiffures
// ---------------------------------------------------------------------------

type HairStyle = CharacterData['hair']['style'];

function scalpGroom(style: HairStyle, head: Head): Groom | Groom[] | null {
  const back = new THREE.Vector3(0, head.eyeMid.y + 0.03, head.center.z - 0.2);
  // Direction « peignée » : vers l'arrière et vers le bas, en suivant la tête.
  const combed = (root: Root, sideBias = 0, backBias = 0.6) => {
    const out = root.p.clone().sub(head.center).normalize();
    const d = new THREE.Vector3(sideBias, -0.2, -backBias).add(out.multiplyScalar(0.35));
    // Sur les côtés, la mèche descend.
    d.y -= Math.abs(root.p.x - head.center.x) * 6;
    return d;
  };
  // Raie au milieu : les mèches partent vers leur côté puis tombent.
  const parted = (root: Root, partX = 0) => {
    const dx = root.p.x - (head.center.x + partX);
    const front = root.p.z > head.eyeMid.z - 0.035;
    // Devant, les mèches partent sur le côté et vers l'arrière pour dégager le visage.
    return new THREE.Vector3(Math.sign(dx || 1) * (front ? 1 : 0.6), front ? 0.15 : -0.2, front ? -0.45 : -0.25);
  };
  const len = (a: number, b: number) => (_root: Root, r: () => number) => a + (b - a) * r();
  // Les mèches de devant sont plus courtes pour ne pas cacher le visage.
  const frontShort = (L: number, faceClear = true) => (root: Root, r: () => number) => {
    const front = root.p.z > head.eyeMid.z - 0.04 && Math.abs(root.p.x) < head.ipd;
    return (front && faceClear ? L * 0.45 : L) * (0.85 + r() * 0.3);
  };
  switch (style) {
    case 'chauve':
      return null;
    case 'courte':
      return { count: 2600, length: len(0.03, 0.05), dir: (r) => combed(r, 0, 0.7), gravity: 0.04, width: 0.012, lift: 0.004, segments: 4 };
    case 'herissee':
      return {
        count: 1700,
        length: len(0.045, 0.075),
        dir: (root, r) => root.p.clone().sub(head.center).normalize().add(new THREE.Vector3((r() - 0.5) * 0.4, 0.5, -0.2)),
        gravity: -0.02,
        width: 0.012,
        lift: 0.004,
        segments: 4,
        flat: false,
      };
    case 'raie':
      return { count: 3600, length: frontShort(0.1, false), dir: (r) => parted(r, 0.035), gravity: 0.12, width: 0.011, lift: 0.005, segments: 7 };
    case 'carre':
      return { count: 4200, length: frontShort(0.19, false), dir: (r) => parted(r), gravity: 0.3, width: 0.011, lift: 0.006, segments: 10 };
    case 'mi-longue':
      return { count: 4200, length: frontShort(0.3, false), dir: (r) => parted(r), gravity: 0.35, width: 0.011, lift: 0.006, segments: 12 };
    case 'longue':
      return { count: 4400, length: frontShort(0.5, false), dir: (r) => parted(r), gravity: 0.35, width: 0.011, lift: 0.006, segments: 16 };
    case 'ondulee':
      return {
        count: 4200, length: frontShort(0.4, false), dir: (r) => parted(r), gravity: 0.3, width: 0.012, lift: 0.007, segments: 18,
        wave: [0.012, 3],
      };
    case 'bouclee':
      return {
        count: 3000, length: frontShort(0.2, false), dir: (r) => r.p.clone().sub(head.center).normalize().add(new THREE.Vector3(0, -0.4, 0)),
        gravity: 0.12, width: 0.014, lift: 0.012, segments: 16, curl: [0.012, 4], flat: false,
      };
    case 'chignon':
    case 'queue-de-cheval':
    case 'nattes': {
      const tie = style === 'chignon' ? new THREE.Vector3(0, head.top - 0.03, head.center.z - 0.09) : back;
      return {
        count: 2600,
        length: (root) => root.p.distanceTo(tie) * 1.05,
        dir: (root) => tie.clone().sub(root.p).normalize(),
        gravity: 0,
        attract: () => ({ point: tie, strength: 0.9 }),
        width: 0.014,
        lift: 0.004,
        segments: 8,
      };
    }
    case 'crete':
      return {
        count: 1400,
        length: len(0.07, 0.11),
        dir: (root) => root.p.clone().sub(head.center).normalize().add(new THREE.Vector3(0, 0.6, -0.15)),
        gravity: 0.01,
        width: 0.014,
        lift: 0.004,
        segments: 6,
        flat: false,
      };
  }
}

/** Queue de cheval, chignon, nattes : la partie au-delà de l'attache. */
function extraVolumes(style: HairStyle, head: Head): { roots: Root[]; groom: Groom }[] {
  const out: { roots: Root[]; groom: Groom }[] = [];
  const ring = (center: THREE.Vector3, radius: number, n: number, normal: THREE.Vector3, seed: number): Root[] => {
    const r = rng(seed);
    const roots: Root[] = [];
    const a = new THREE.Vector3(1, 0, 0);
    const b = new THREE.Vector3().crossVectors(normal, a).normalize();
    for (let i = 0; i < n; i++) {
      const t = r() * Math.PI * 2;
      const rr = Math.sqrt(r()) * radius;
      const p = center.clone().addScaledVector(a, Math.cos(t) * rr).addScaledVector(b, Math.sin(t) * rr);
      roots.push({ p, n: normal.clone() });
    }
    return roots;
  };
  if (style === 'queue-de-cheval') {
    const tie = new THREE.Vector3(0, head.eyeMid.y + 0.03, head.center.z - 0.2);
    out.push({
      roots: ring(tie, 0.018, 700, new THREE.Vector3(0, 0, -1), 5),
      groom: {
        count: 0,
        length: (_r, r) => 0.3 + r() * 0.12,
        dir: (_r, r) => new THREE.Vector3((r() - 0.5) * 0.4, 0.2, -1),
        gravity: 0.3,
        width: 0.016,
        lift: 0.006,
        segments: 14,
        wave: [0.004, 2],
        flat: false,
      },
    });
  }
  if (style === 'chignon') {
    const c = new THREE.Vector3(0, head.top - 0.025, head.center.z - 0.12);
    out.push({
      roots: ring(c, 0.01, 600, new THREE.Vector3(0, 0.3, -1).normalize(), 6),
      groom: {
        count: 0,
        length: () => 0.16,
        dir: (_r, r) => new THREE.Vector3(Math.cos(r() * 6.28), Math.sin(r() * 6.28), 0),
        gravity: 0,
        curl: [0.035, 1],
        width: 0.018,
        lift: 0.004,
        segments: 14,
        flat: false,
      },
    });
  }
  if (style === 'nattes') {
    for (const sx of [-1, 1]) {
      const tie = new THREE.Vector3(sx * 0.065, head.eyeMid.y - 0.05, head.center.z - 0.07);
      out.push({
        roots: ring(tie, 0.012, 500, new THREE.Vector3(sx * 0.5, -1, 0).normalize(), 7 + sx),
        groom: {
          count: 0,
          length: () => 0.34,
          dir: () => new THREE.Vector3(sx * 0.15, -1, 0.25),
          gravity: 0.2,
          curl: [0.01, 7],
          width: 0.014,
          lift: 0.008,
          segments: 22,
          flat: false,
        },
      });
    }
  }
  return out;
}

/** Ligne centrale d'un sourcil (t = 0 côté nez, 1 côté tempe). sx = +1 œil gauche. */
export function browCurve(eye: THREE.Vector3, sx: number, shape: CharacterData['face']['brows']['shape'], t: number) {
  const arch = shape === 'arque' ? 0.007 : shape === 'fin' ? 0.004 : shape === 'fronce' ? -0.001 : 0.003;
  const tilt = shape === 'fronce' ? -0.006 : 0;
  return new THREE.Vector3(
    eye.x + sx * (-0.014 + t * 0.04),
    eye.y + 0.017 + Math.sin(t * Math.PI * 0.9) * arch + tilt * (1 - t) - t * 0.004,
    0,
  );
}

/** Épaisseur (demi-largeur, m) d'un sourcil. */
export function browWidth(c: CharacterData) {
  const thick = 0.004 + c.face.brows.thickness * 0.006;
  const shape = c.face.brows.shape;
  return shape === 'fin' ? thick * 0.6 : shape === 'broussailleux' ? thick * 1.5 : thick;
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

export function buildHair(ctx: BuildContext): void {
  const { c } = ctx;
  const head = headFrame(ctx);
  // Collision avec le corps (tête, cou, épaules, dos), sommets du corps seulement.
  const bodyVerts: number[] = [];
  for (let i = 0; i < 13380; i++) if (ctx.pos[i * 3 + 1] > head.shoulderY - 0.45) bodyVerts.push(i);
  const collider = new Collider(ctx.pos, ctx.normals, bodyVerts, 0.025);
  const c1 = new THREE.Color(c.hair.color1);
  const c2 = new THREE.Color(c.hair.color2);

  // --- Chevelure ---
  const style = c.hair.style;
  const grooms = scalpGroom(style, head);
  const hair = newStrands();
  if (grooms) {
    const onScalp = (p: THREE.Vector3, n: THREE.Vector3) => {
      if (p.y < hairlineY(head, p) || isEar(head, p) || n.y < -0.5) return 0;
      if (style === 'crete' && Math.abs(p.x - head.center.x) > 0.022) return 0;
      // Plus de mèches près de la limite des cheveux : elle paraît plus naturelle.
      return p.y < hairlineY(head, p) + 0.02 ? 2.5 : 1;
    };
    for (const g of Array.isArray(grooms) ? grooms : [grooms]) {
      const roots = sampleSurface(ctx, onScalp, g.count, 101);
      grow(hair, roots, g, head, collider, c1, c2, 202);
    }
    // Calotte : le cuir chevelu prend la couleur des cheveux (pas de peau visible entre
    // les mèches), avec un bord « pointillé » pour une limite des cheveux naturelle.
    const tris = ctx.model.pieces['corps'];
    const ro = ctx.model.renderOrig;
    const P = new THREE.Vector3();
    const Nn = new THREE.Vector3();
    const near = (v: number) => {
      P.fromArray(ctx.pos, v * 3);
      Nn.fromArray(ctx.normals, v * 3);
      return P.y > hairlineY(head, P) - 0.02 && !isEar(head, P) && Nn.y > -0.5;
    };
    const scalpTris: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      if (near(ro[tris[i]]) || near(ro[tris[i + 1]]) || near(ro[tris[i + 2]])) scalpTris.push(tris[i], tris[i + 1], tris[i + 2]);
    }
    const cap = ctx.skinned(
      new Uint32Array(scalpTris),
      new THREE.MeshStandardMaterial({ color: c1.clone().multiplyScalar(0.5), roughness: 0.9 }),
      {
        offset: 0.0008,
        cut: {
          value: (v) => {
            P.fromArray(ctx.pos, v * 3);
            const crest = style === 'crete' ? Math.max(0, Math.abs(P.x - head.center.x) - 0.022) : 0;
            return hairlineY(head, P) - P.y + crest + (isEar(head, P) ? 1 : 0);
          },
          max: 0.004,
          fuzz: 0.008,
        },
      },
    );
    cap.castShadow = false;
  }
  for (const extra of extraVolumes(style, head)) grow(hair, extra.roots, extra.groom, head, collider, c1, c2, 303);
  strandsMesh(ctx, hair, head, hairMaterial());

  // --- Sourcils ---
  const brows = newStrands();
  const browCol = new THREE.Color(c.face.brows.color);
  for (const sx of [-1, 1]) {
    const eye = sx > 0 ? head.eyeL : head.eyeR;
    const shape = c.face.brows.shape;
    const width = browWidth(c);
    // Courbe du sourcil : de l'intérieur (près du nez) vers l'extérieur.
    const curve = (t: number) => browCurve(eye, sx, shape, t);
    const inBrow = (p: THREE.Vector3, n: THREE.Vector3) => {
      if (n.z < 0.2 || p.z < eye.z - 0.03) return 0;
      if (Math.sign(p.x - head.center.x) !== sx) return 0;
      let best = 1;
      for (let i = 0; i <= 20; i++) {
        const q = curve(i / 20);
        const taper = 1 - 0.6 * (i / 20);
        best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y) / (width * taper));
      }
      return best < 1 ? 1 : 0;
    };
    const roots = sampleSurface(ctx, inBrow, 40 + Math.round(c.face.brows.thickness * 50), 11 + sx);
    grow(
      brows,
      roots,
      {
        count: 0,
        length: (_r, r) => 0.007 + r() * 0.004 + (shape === 'broussailleux' ? 0.005 : 0),
        dir: (root, r) => {
          const t = Math.abs(root.p.x - (eye.x - sx * 0.014)) / 0.04;
          // Les poils pointent vers le haut à l'intérieur, vers l'extérieur ensuite.
          return new THREE.Vector3(sx * (0.3 + t), 0.9 - t * 0.7, 0.15).add(new THREE.Vector3((r() - 0.5) * 0.3, 0, 0));
        },
        gravity: 0,
        width: 0.0007,
        lift: 0.0007,
        segments: 3,
        flat: true,
      },
      head,
      collider,
      browCol,
      browCol,
      21 + sx,
    );
  }
  const browMat = hairMaterial();
  browMat.anisotropy = 0.3;
  strandsMesh(ctx, brows, head, browMat);

  // --- Cils ---
  if (c.face.eyes.lashes !== 'aucuns') {
    const lashes = newStrands();
    const long = c.face.eyes.lashes === 'longs';
    const black = new THREE.Color('#1a120c');
    for (const sx of [-1, 1]) {
      const eye = sx > 0 ? head.eyeL : head.eyeR;
      const roots: Root[] = [];
      const n = long ? 40 : 28;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        // Arc de la paupière supérieure, du coin intérieur au coin extérieur.
        const a = Math.PI * (0.95 - t * 0.9);
        const p = new THREE.Vector3(
          eye.x + sx * Math.cos(a) * -0.0135 * -1,
          eye.y + Math.sin(a) * 0.0058 + 0.0005,
          eye.z + 0.0112 - Math.abs(Math.cos(a)) * 0.004,
        );
        p.x = eye.x - sx * Math.cos(a) * 0.0135;
        roots.push({ p, n: new THREE.Vector3(0, 0.3, 1).normalize() });
      }
      grow(
        lashes,
        roots,
        {
          count: 0,
          length: (root) => (long ? 0.011 : 0.0075) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, Math.abs(root.p.x - eye.x + sx * 0.0135) / 0.027))),
          dir: (root) => new THREE.Vector3(sx * (root.p.x - eye.x) * 20 * sx * 0, 0.25, 1).add(new THREE.Vector3((root.p.x - eye.x) * 25, 0, 0)),
          gravity: -0.35,
          width: 0.0008,
          lift: 0,
          segments: 4,
          flat: false,
        },
        head,
        null,
        black,
        black,
        31 + sx,
      );
    }
    const lm = hairMaterial();
    lm.anisotropy = 0;
    lm.alphaTest = 0.2;
    const mesh = strandsMesh(ctx, lashes, head, lm);
    if (mesh) mesh.castShadow = false;
  }

  // --- Barbe et moustache ---
  const facial = newStrands();
  const beard = c.hair.beard;
  const must = c.hair.mustache;
  const fc1 = c1.clone();
  const fc2 = c1.clone().lerp(c2, 0.3);
  const mouth = new THREE.Vector3(head.eyeMid.x, head.eyeMid.y - 0.075, head.eyeMid.z + 0.005);
  if (beard !== 'aucune') {
    const inBeard = (p: THREE.Vector3, n: THREE.Vector3) => {
      const dx = Math.abs(p.x - head.center.x);
      if (p.y > head.eyeMid.y - 0.045 || p.y < head.chinY - 0.045) return 0;
      if (p.z < head.center.z - 0.02) return 0;
      // Pas sur les lèvres.
      if (Math.hypot((p.x - mouth.x) / 0.03, (p.y - mouth.y) / 0.013) < 1 && p.z > mouth.z - 0.02) return 0;
      if (beard === 'bouc') return dx < 0.022 && p.y < mouth.y - 0.012 ? 1 : 0;
      if (beard === 'collier') return p.y < head.chinY + 0.025 + dx * 0.25 && n.y < 0.6 ? 1 : 0;
      // Joues : sous la pommette.
      if (dx > 0.03 && p.y > head.eyeMid.y - 0.045 - (0.075 - dx) * 0.2) return 0;
      return 1;
    };
    const long = beard === 'longue';
    const roots = sampleSurface(ctx, inBeard, long ? 1400 : 1600, 51);
    grow(
      facial,
      roots,
      {
        count: 0,
        length: (_r, r) => (long ? 0.06 + r() * 0.04 : 0.008 + r() * 0.005),
        dir: (root) => new THREE.Vector3(0, -1, 0.25).add(root.n.clone().multiplyScalar(0.3)),
        gravity: long ? 0.2 : 0.05,
        width: long ? 0.012 : 0.006,
        lift: long ? 0.004 : 0.0012,
        segments: long ? 8 : 3,
        wave: long ? [0.003, 2] : undefined,
      },
      head,
      collider,
      fc1,
      fc2,
      52,
    );
  }
  if (must !== 'aucune') {
    const inMust = (p: THREE.Vector3, n: THREE.Vector3) => {
      const dx = Math.abs(p.x - head.center.x);
      return p.y > mouth.y + 0.007 && p.y < mouth.y + 0.02 && dx < (must === 'fine' ? 0.022 : 0.028) && n.z > 0.3 ? 1 : 0;
    };
    const roots = sampleSurface(ctx, inMust, must === 'fine' ? 300 : 600, 61);
    grow(
      facial,
      roots,
      {
        count: 0,
        length: (root) => (must === 'guidon' ? 0.02 + Math.abs(root.p.x - head.center.x) * 0.6 : 0.012),
        dir: (root) => new THREE.Vector3(Math.sign(root.p.x - head.center.x || 1) * 0.7, -0.8, 0.4),
        gravity: must === 'guidon' ? -0.25 : 0.1,
        width: 0.006,
        lift: 0.0015,
        segments: must === 'guidon' ? 8 : 3,
      },
      head,
      collider,
      fc1,
      fc2,
      62,
    );
  }
  strandsMesh(ctx, facial, head, hairMaterial());
}
