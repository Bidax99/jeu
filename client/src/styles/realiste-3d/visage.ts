// Détails du visage : sourcils dessinés poil par poil, cils en « cartes » qui suivent
// les paupières (et donc les clignements), cornée brillante et ombrage de l'œil.
import * as THREE from "three";
import type { CharacterData } from "@atelier/shared";
import { rng } from "./materiaux";
import type { BuildContext } from "./personnage";

// ---------------------------------------------------------------------------
// Sourcils : une texture dessinée par le code, posée sur la peau
// ---------------------------------------------------------------------------

/** Zone couverte par la texture d'un sourcil, autour du centre de l'œil (en mètres). */
export const BROW_BOX = { u0: -0.02, u1: 0.034, v0: 0.002, v1: 0.036 };

/**
 * Dessine un sourcil (côté gauche du personnage ; l'autre est le miroir).
 * Des centaines de poils fins, courts et courbés suivent le sens naturel de la pousse :
 * vers le haut près du nez, puis couchés vers la tempe.
 */
export function browTexture(c: CharacterData): THREE.Texture {
  const W = 1024;
  const H = Math.round(
    (W * (BROW_BOX.v1 - BROW_BOX.v0)) / (BROW_BOX.u1 - BROW_BOX.u0),
  );
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, W, H);
  const px = W / (BROW_BOX.u1 - BROW_BOX.u0); // pixels par mètre
  const toX = (u: number) => (u - BROW_BOX.u0) * px;
  const toY = (v: number) => H - (v - BROW_BOX.v0) * px;
  const shape = c.face.brows.shape;
  const arch =
    shape === "arque"
      ? 0.007
      : shape === "fin"
        ? 0.004
        : shape === "fronce"
          ? -0.001
          : 0.003;
  const tilt = shape === "fronce" ? -0.006 : 0;
  const center = (t: number) => ({
    u: -0.014 + t * 0.04,
    v: 0.017 + Math.sin(t * Math.PI * 0.9) * arch + tilt * (1 - t) - t * 0.004,
  });
  const thick =
    (0.004 + c.face.brows.thickness * 0.006) *
    (shape === "fin" ? 0.6 : shape === "broussailleux" ? 1.4 : 1);
  const r = rng(77);
  const count = Math.round(
    (900 + c.face.brows.thickness * 1400) * (shape === "fin" ? 0.6 : 1),
  );
  const col = new THREE.Color(c.face.brows.color);
  for (let i = 0; i < count; i++) {
    // Plus de poils au milieu, la queue du sourcil s'affine.
    const t = Math.pow(r(), 0.85);
    const ct = center(t);
    const ct2 = center(Math.min(1, t + 0.02));
    const half = thick * (1 - 0.65 * t) * (t < 0.08 ? 0.6 + t * 5 : 1);
    const across = (r() + r() - 1) * half;
    const u = ct.u;
    const v = ct.v + across;
    // Direction : vers le haut au début, puis le long du sourcil, légèrement relevée.
    const tang = Math.atan2(ct2.v - ct.v, ct2.u - ct.u);
    const startAngle = Math.PI / 2 - 0.25;
    const k = Math.min(1, t / 0.25);
    let a = startAngle * (1 - k) + (tang + 0.18 - (across / half) * 0.12) * k;
    a += (r() - 0.5) * 0.35;
    const len = (0.004 + r() * 0.0035) * (shape === "broussailleux" ? 1.3 : 1);
    const curl = (r() - 0.3) * 0.5;
    const x0 = toX(u);
    const y0 = toY(v);
    const x1 = x0 + Math.cos(a) * len * px;
    const y1 = y0 - Math.sin(a) * len * px;
    const cx = (x0 + x1) / 2 - Math.sin(a) * len * px * curl * 0.3;
    const cy = (y0 + y1) / 2 - Math.cos(a) * len * px * curl * 0.3;
    const shade = 0.55 + r() * 0.6;
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    const rgb = `${Math.round(Math.min(1, col.r * shade) * 255)},${Math.round(Math.min(1, col.g * shade) * 255)},${Math.round(Math.min(1, col.b * shade) * 255)}`;
    grad.addColorStop(0, `rgba(${rgb},${0.55 + r() * 0.35})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.strokeStyle = grad;
    g.lineWidth = 1.2 + r() * 1.3;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ---------------------------------------------------------------------------
// Cils
// ---------------------------------------------------------------------------

let lashTex: THREE.Texture | null = null;
/** Petites touffes de cils fins et effilés, courbés vers le haut (4 variantes). */
function lashTexture(): THREE.Texture {
  if (lashTex) return lashTex;
  const W = 512;
  const H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const r = rng(5);
  const col = W / 4;
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 3; i++) {
      const x0 = k * col + 6 + r() * (col - 12);
      const lean = (r() - 0.5) * 14;
      const len = H * (0.7 + r() * 0.3);
      // Chaque cil : un trait qui s'affine, courbé vers l'arrière au bout.
      for (let s = 0; s < 3; s++) {
        g.strokeStyle = `rgba(22,15,11,${0.85 - s * 0.25})`;
        g.lineWidth = 4.5 - s * 1.4;
        g.beginPath();
        g.moveTo(x0, H);
        g.quadraticCurveTo(
          x0 + lean * 0.3,
          H - len * 0.6,
          x0 + lean,
          H - len * (1 - s * 0.12),
        );
        g.stroke();
      }
    }
  }
  lashTex = new THREE.CanvasTexture(cv);
  lashTex.colorSpace = THREE.SRGBColorSpace;
  lashTex.anisotropy = 8;
  return lashTex;
}

/**
 * Cils : on retrouve le bord des paupières (les sommets de la peau qui touchent le globe
 * oculaire), puis on y pose des cartes de cils. Chaque sommet des cils reçoit les
 * déplacements d'expression de la paupière : les cils suivent les clignements.
 */
export function buildLashes(
  ctx: BuildContext,
  eyes: { center: THREE.Vector3; radius: number; side: 1 | -1 }[],
) {
  const kind = ctx.c.face.eyes.lashes;
  if (kind === "aucuns") return;
  const long = kind === "longs";
  const { pos, model } = ctx;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const rootOf: number[] = []; // sommet de peau qui porte chaque sommet de cil
  const r = rng(13);
  // Guides : MakeHuman fournit, pour chaque paupière, une bande « cils » bien placée au ras
  // du bord. On en tire, colonne par colonne, la racine (côté œil) et la direction des cils.
  const ro = model.renderOrig;
  const tris = model.pieces['cils'];
  const parent = new Map<number, number>();
  const find = (v: number): number => {
    let p = parent.get(v) ?? v;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p) ?? p;
    parent.set(v, p);
    return p;
  };
  for (let i = 0; i < tris.length; i += 3) {
    const a = find(ro[tris[i]]);
    for (let k = 1; k < 3; k++) {
      const b = find(ro[tris[i + k]]);
      if (a !== b) parent.set(b, a);
    }
  }
  const strips = new Map<number, Set<number>>();
  for (let i = 0; i < tris.length; i++) {
    const v = ro[tris[i]];
    const root = find(v);
    if (!strips.has(root)) strips.set(root, new Set());
    strips.get(root)!.add(v);
  }
  const P = (v: number) => new THREE.Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
  for (const verts of strips.values()) {
    const vs = [...verts];
    const mean = vs.reduce((m, v) => m.add(P(v)), new THREE.Vector3()).multiplyScalar(1 / vs.length);
    const eye = eyes.reduce((e, q) => (q.center.distanceTo(mean) < e.center.distanceTo(mean) ? q : e));
    // Le bas de la bande des cils du haut reste au-dessus du centre de l'œil.
    const upper = mean.y > eye.center.y - eye.radius * 0.1;
    // Colonnes de gauche à droite : racine = sommet le plus proche du globe, pointe = le plus loin.
    const xs = vs.map((v) => pos[v * 3]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const COLS = 12;
    const cols: { root: THREE.Vector3; tip: THREE.Vector3; v: number; dr: number; dt: number }[] = [];
    for (const v of vs) {
      const c = Math.min(COLS - 1, Math.floor(((pos[v * 3] - x0) / (x1 - x0 + 1e-9)) * COLS));
      const d = P(v).distanceTo(eye.center);
      const e = (cols[c] ??= { root: P(v), tip: P(v), v, dr: d, dt: d });
      if (d < e.dr) Object.assign(e, { root: P(v), v, dr: d });
      if (d > e.dt) Object.assign(e, { tip: P(v), dt: d });
    }
    const guide = cols.filter(Boolean).sort((p, q) => (p.root.x - q.root.x) * eye.side);
    if (guide.length < 3) continue;
    // Deux passes : les vrais cils, puis (en haut) une rangée serrée de petits cils qui
    // dessine la ligne sombre au ras de la paupière.
    for (const pass of [0, 1]) {
      if (pass === 1 && !upper) continue;
      const count = pass === 1 ? 70 : upper ? (long ? 80 : 62) : long ? 20 : 15;
      for (let i = 0; i < count; i++) {
        const f = ((i + 0.2 + r() * 0.6) / count) * (guide.length - 1);
        const ga = guide[Math.floor(f)];
        const gb = guide[Math.min(guide.length - 1, Math.floor(f) + 1)];
        const t0 = f - Math.floor(f);
        const root = ga.root.clone().lerp(gb.root, t0);
        const tip = ga.tip.clone().lerp(gb.tip, t0);
        const tangent = gb.root.clone().sub(ga.root).normalize();
        const dir = tip.clone().sub(root).normalize();
        // Racine enfoncée un peu dans la paupière, au ras de l'œil.
        root.addScaledVector(dir, upper ? -0.0007 : -0.0009);
        root.y += upper ? -0.0004 : 0.0002;
        // Un peu de désordre naturel dans la direction.
        dir.addScaledVector(tangent, (r() - 0.5) * 0.35).normalize();
        // Plus longs au milieu de l'œil (et vers l'extérieur), plus courts aux coins.
        const u = (i + 0.5) / count;
        const mid = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), 0.6);
        const len =
          (pass === 1 ? 0.0018 : upper ? (long ? 0.0105 : 0.0082) : long ? 0.0038 : 0.0028) *
          (0.35 + 0.65 * mid) *
          (0.8 + r() * 0.4);
        const w = pass === 1 ? 0.0022 : upper ? 0.003 : 0.002;
        const variant = Math.floor(r() * 4);
        const base = positions.length / 3;
        const rootV = t0 < 0.5 ? ga.v : gb.v;
        // Carte courbée en 3 rangées : la pointe se recourbe (vers le haut en haut, vers le bas en bas).
        for (let k = 0; k <= 2; k++) {
          const t = k / 2;
          const bend = new THREE.Vector3(0, upper ? 1 : -1, 0).multiplyScalar(len * 0.45 * t * t);
          const c = root.clone().addScaledVector(dir, len * t).add(bend);
          for (const s of [-1, 1]) {
            const q = c.clone().addScaledVector(tangent, (w / 2) * s);
            positions.push(q.x, q.y, q.z);
            uvs.push((variant + (s < 0 ? 0.03 : 0.97)) / 4, t);
            rootOf.push(rootV);
          }
          if (k > 0) {
            const a0 = base + (k - 1) * 2;
            index.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2);
          }
        }
      }
    }
  }
  if (!index.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const n = rootOf.length;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) {
      si[i * 4 + k] = model.skinIndex[rootOf[i] * 4 + k];
      sw[i * 4 + k] = model.skinWeight[rootOf[i] * 4 + k];
    }
  }
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  // Expressions : chaque sommet bouge comme le bord de paupière qui le porte.
  const morphs: THREE.BufferAttribute[] = [];
  for (const name of model.manifest.expr) {
    const t = model.expr[name];
    const dense = new Map<number, number>();
    for (let j = 0; j < t.idx.length; j++) dense.set(t.idx[j], j);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const j = dense.get(rootOf[i]);
      if (j === undefined) continue;
      arr[i * 3] = t.d[j * 3];
      arr[i * 3 + 1] = t.d[j * 3 + 1];
      arr[i * 3 + 2] = t.d[j * 3 + 2];
    }
    morphs.push(new THREE.BufferAttribute(arr, 3));
  }
  geo.morphAttributes.position = morphs;
  geo.morphTargetsRelative = true;
  const mat = new THREE.MeshStandardMaterial({
    map: lashTexture(),
    alphaTest: 0.12,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
    color: "#ffffff",
  });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(ctx.skeleton, new THREE.Matrix4());
  mesh.updateMorphTargets();
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.name = "cils";
  ctx.root().add(mesh);
  ctx.addFaceMesh(mesh);
}

// ---------------------------------------------------------------------------
// Œil : ombre de la paupière, coins rosés, cornée brillante
// ---------------------------------------------------------------------------

/** Ajoute au matériau de l'œil l'ombre portée par la paupière et les coins humides. */
export function shadeEyeball(m: THREE.MeshPhysicalMaterial, radius: number) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uEyeR = { value: radius };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vEyeLocal;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvEyeLocal = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vEyeLocal;\nuniform float uEyeR;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 el = vEyeLocal / uEyeR;
        // La paupière du haut fait de l'ombre sur le haut du globe.
        float lid = smoothstep(-0.12, 0.42, el.y);
        diffuseColor.rgb *= mix(1.0, 0.42, lid);
        // Coins de l'œil : plus sombres et rosés (caroncule, humidité).
        float corner = smoothstep(0.4, 0.85, abs(el.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.85, 0.6, 0.58), corner);
        // Le bas du globe est un peu plus sombre aussi (paupière inférieure).
        diffuseColor.rgb *= mix(1.0, 0.8, smoothstep(-0.1, -0.45, el.y));`,
      );
  };
  m.customProgramCacheKey = () => "oeil-v3";
}

/** Cornée : une coque transparente qui ne fait que refléter la lumière (reflets humides). */
export function corneaMesh(radius: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(
    radius * 1.015,
    48,
    32,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.55,
  );
  geo.rotateX(Math.PI / 2); // calotte tournée vers l'avant
  // Bombement de la cornée au-dessus de l'iris.
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const rr = Math.hypot(p.getX(i), p.getY(i)) / radius;
    if (rr < 0.42) p.setZ(i, z + radius * 0.07 * (1 - (rr / 0.42) ** 2));
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: "#000000",
    roughness: 0.03,
    metalness: 0,
    specularIntensity: 1,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}
