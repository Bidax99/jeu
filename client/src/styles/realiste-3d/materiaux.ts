// Matériaux du style 3D : peau, yeux, cheveux, tissus, métal.
//
// Tout est « physique » (PBR) : la couleur, la rugosité et la brillance réagissent à la
// lumière comme dans la réalité. Les textures de détail (pores, fibres, tissage) sont
// fabriquées par le code au premier usage : aucune image à télécharger.
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Petites textures générées
// ---------------------------------------------------------------------------

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

/** Bruit pseudo-aléatoire reproductible. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Convertit une carte de hauteur (0..1, carrée et répétable) en carte de normales. */
function heightToNormal(h: Float32Array, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (xx: number, yy: number) => h[((yy + size) % size) * size + ((xx + size) % size)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const o = (y * size + x) * 4;
      data[o] = ((-dx / l) * 0.5 + 0.5) * 255;
      data[o + 1] = ((-dy / l) * 0.5 + 0.5) * 255;
      data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Petits creux répartis au hasard : les pores de la peau. */
function poreHeights(size: number): Float32Array {
  const h = new Float32Array(size * size).fill(1);
  const r = rng(7);
  const count = size * size * 0.035;
  for (let i = 0; i < count; i++) {
    const cx = r() * size;
    const cy = r() * size;
    const rad = 0.8 + r() * 1.6;
    const depth = 0.25 + r() * 0.5;
    for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) {
      for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
        const d = Math.hypot(x - cx, y - cy) / rad;
        if (d >= 1) continue;
        const o = ((y + size) % size) * size + ((x + size) % size);
        h[o] = Math.min(h[o], 1 - depth * (1 - d * d));
      }
    }
  }
  // Fines rides croisées (micro-relief).
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const a = Math.sin(((x + y) / size) * Math.PI * 2 * 48) * Math.sin(((x - y) / size) * Math.PI * 2 * 41);
      h[y * size + x] += a * 0.06 + (r() - 0.5) * 0.08;
    }
  }
  return h;
}

let poreTex: THREE.Texture | null = null;
export function poreNormalMap(): THREE.Texture {
  poreTex ??= heightToNormal(poreHeights(512), 512, 2.2);
  return poreTex;
}

let weaveTex: THREE.Texture | null = null;
/** Tissage serré (toile) pour les vêtements. */
export function weaveNormalMap(): THREE.Texture {
  if (!weaveTex) {
    const size = 256;
    const h = new Float32Array(size * size);
    const r = rng(3);
    const n = 32; // fils par tuile
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * n;
        const v = (y / size) * n;
        const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
        const fu = Math.sin((u % 1) * Math.PI);
        const fv = Math.sin((v % 1) * Math.PI);
        h[y * size + x] = (over ? fu * 0.6 + fv * 0.4 : fv * 0.6 + fu * 0.4) + (r() - 0.5) * 0.15;
      }
    }
    weaveTex = heightToNormal(h, size, 3);
  }
  return weaveTex;
}

let leatherTex: THREE.Texture | null = null;
export function leatherNormalMap(): THREE.Texture {
  if (!leatherTex) {
    const size = 256;
    const h = new Float32Array(size * size);
    const r = rng(11);
    // Cellules irrégulières (grain du cuir).
    const pts = Array.from({ length: 220 }, () => [r() * size, r() * size]);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let d1 = 1e9;
        let d2 = 1e9;
        for (const [px, py] of pts) {
          let dx = Math.abs(x - px);
          let dy = Math.abs(y - py);
          dx = Math.min(dx, size - dx);
          dy = Math.min(dy, size - dy);
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        h[y * size + x] = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / 6);
      }
    }
    leatherTex = heightToNormal(h, size, 1.5);
  }
  return leatherTex;
}

let brushedTex: THREE.Texture | null = null;
/** Métal brossé : fines rayures. */
export function brushedNormalMap(): THREE.Texture {
  if (!brushedTex) {
    const size = 256;
    const h = new Float32Array(size * size);
    const r = rng(5);
    const rows = Array.from({ length: size }, () => r());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = rows[y] * 0.6 + r() * 0.05;
    brushedTex = heightToNormal(h, size, 0.8);
  }
  return brushedTex;
}

// ---------------------------------------------------------------------------
// Peau
// ---------------------------------------------------------------------------

export interface SkinOptions {
  skin: string;
  lips: string;
  freckles: boolean;
  makeup: 'aucun' | 'joues' | 'eyeliner' | 'guerre';
  makeupColor: string;
  brows: string;
  masks: THREE.Texture | null;
}

/**
 * Peau : base physique + diffusion sous la surface simulée (la lumière « bave » en rouge
 * dans les zones d'ombre, comme sur une vraie peau), pores, lèvres et ongles.
 */
let skinCount = 0;
export function skinMaterial(o: SkinOptions): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.skin),
    roughness: 0.52,
    specularIntensity: 0.55,
    specularColor: new THREE.Color(1, 1, 1),
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(o.skin).lerp(new THREE.Color('#ffffff'), 0.5),
    normalMap: poreNormalMap(),
    normalScale: new THREE.Vector2(0.18, 0.18),
  });
  const uniforms = {
    uMasks: { value: o.masks },
    uLips: { value: new THREE.Color(o.lips) },
    uMakeup: { value: new THREE.Color(o.makeupColor) },
    uBrow: { value: new THREE.Color(o.brows) },
    uMakeupMode: { value: ['aucun', 'joues', 'eyeliner', 'guerre'].indexOf(o.makeup) },
    uFreckles: { value: o.freckles ? 1 : 0 },
    uPoreRepeat: { value: 38 },
  };
  m.userData.uniforms = uniforms;
  // Clé unique : chaque peau garde ses propres réglages (uniforms).
  const key = 'peau-' + ++skinCount;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.defines = { ...shader.defines, SKIN_SSS: '' };
    // La « région » du sommet (x : joues/rougeur, y : visage, z : réservé) arrive par la couleur.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSkinUv;\nattribute vec4 skinRegion;\nvarying vec4 vRegion;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSkinUv = uv;\nvRegion = skinRegion;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vSkinUv;
        varying vec4 vRegion;
        uniform vec3 uBrow;
        uniform sampler2D uMasks;
        uniform vec3 uLips;
        uniform vec3 uMakeup;
        uniform int uMakeupMode;
        uniform float uFreckles;
        uniform float uPoreRepeat;
        float skinHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float skinNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(skinHash(i), skinHash(i + vec2(1, 0)), f.x), mix(skinHash(i + vec2(0, 1)), skinHash(i + vec2(1, 1)), f.x), f.y);
        }
        float skinLipsMask = 0.0;
        float skinNailMask = 0.0;
        float skinLidMask = 0.0;`,
      )
      // Pores répétés finement sur toute la peau.
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 mapN = texture2D( normalMap, vSkinUv * uPoreRepeat ).xyz * 2.0 - 1.0;
          mapN.xy *= normalScale * (1.0 - skinLipsMask * 0.6);
          normal = normalize( tbn * mapN );
        #endif`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 skinM = texture2D(uMasks, vSkinUv).rgb;
        skinLipsMask = smoothstep(0.05, 0.6, skinM.r);
        skinNailMask = smoothstep(0.1, 0.6, skinM.g);
        skinLidMask = smoothstep(0.1, 0.7, skinM.b);
        float faceArea = vRegion.g;
        // Variation douce du teint (taches, veines) à grande échelle.
        float blotch = skinNoise(vSkinUv * 90.0) * 0.6 + skinNoise(vSkinUv * 260.0) * 0.4;
        diffuseColor.rgb *= mix(0.94, 1.05, blotch);
        // Rougeur des joues, du nez, des oreilles, des articulations.
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.82, 0.80), vRegion.r);
        // Taches de rousseur.
        if (uFreckles > 0.5) {
          float fr = smoothstep(0.78, 0.92, skinNoise(vSkinUv * 1400.0)) * smoothstep(0.25, 0.7, faceArea);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.55, 0.42), fr * 0.7);
        }
        // Maquillage.
        if (uMakeupMode == 1) diffuseColor.rgb = mix(diffuseColor.rgb, uMakeup, vRegion.b * 0.45);
        if (uMakeupMode == 2) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03), skinLidMask * 0.85);
        if (uMakeupMode == 3) diffuseColor.rgb = mix(diffuseColor.rgb, uMakeup, smoothstep(0.45, 0.55, vRegion.b) * 0.9);
        // Sourcils : un léger dégradé de couleur sous les poils.
        float browM = smoothstep(0.0, 0.6, vRegion.a) * (0.55 + 0.45 * skinNoise(vSkinUv * 2200.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, uBrow * 0.8, browM * 0.75);
        // Lèvres et ongles.
        diffuseColor.rgb = mix(diffuseColor.rgb, uLips * mix(0.85, 1.0, blotch), skinLipsMask * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.95) + 0.08, skinNailMask * 0.7);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, skinLipsMask);
        roughnessFactor = mix(roughnessFactor, 0.22, skinNailMask);
        roughnessFactor = mix(roughnessFactor * mix(0.9, 1.1, skinNoise(vSkinUv * 160.0)), roughnessFactor * 0.82, vRegion.g * 0.5);`,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        `#ifdef SKIN_SSS
          // Diffusion sous la surface : éclairage « enveloppant », plus large pour le rouge.
          vec3 sssWrap = vec3(0.62, 0.26, 0.16);
          float sssNL = dot(geometryNormal, directLight.direction);
          vec3 sssIrr = clamp((vec3(sssNL) + sssWrap) / (1.0 + sssWrap), 0.0, 1.0);
          sssIrr *= mix(vec3(1.0), vec3(1.0, 0.92, 0.9), 1.0 - saturate(sssNL));
          reflectedLight.directDiffuse += sssIrr * directLight.color * diffuseBRDF * ( 1.0 - F );
        #else
          reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
        #endif`,
        ),
      );
    // Ces remplacements visent le code de lumière commun : on vérifie qu'ils ont eu lieu.
    if (!shader.fragmentShader.includes('sssWrap')) console.warn('Peau 3D : diffusion non appliquée');
  };
  return m;
}

// ---------------------------------------------------------------------------
// Yeux
// ---------------------------------------------------------------------------

const irisCache = new Map<string, THREE.Texture>();
/** Texture de l'œil vu de face : blanc veiné, iris fibreux, pupille. */
export function eyeTexture(irisColor: string): THREE.Texture {
  const hit = irisCache.get(irisColor);
  if (hit) return hit;
  const S = 512;
  const [c, g] = canvas(S);
  const cx = S / 2;
  // Blanc de l'œil, un peu rosé vers les bords.
  const sclera = g.createRadialGradient(cx, cx, S * 0.1, cx, cx, S * 0.5);
  sclera.addColorStop(0, '#f4efe9');
  sclera.addColorStop(0.7, '#ece0d8');
  sclera.addColorStop(1, '#d9b3a8');
  g.fillStyle = sclera;
  g.fillRect(0, 0, S, S);
  const r = rng(9);
  g.strokeStyle = 'rgba(190,60,60,0.25)';
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    let x = cx + Math.cos(a) * S * 0.5;
    let y = cx + Math.sin(a) * S * 0.5;
    g.lineWidth = 0.6 + r();
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (cx - x) * 0.12 + (r() - 0.5) * 14;
      y += (cx - y) * 0.12 + (r() - 0.5) * 14;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Iris.
  const R = S * 0.2;
  const col = new THREE.Color(irisColor);
  const css = (k: number, a = 1) =>
    `rgba(${Math.round(Math.min(1, col.r * k) * 255)},${Math.round(Math.min(1, col.g * k) * 255)},${Math.round(Math.min(1, col.b * k) * 255)},${a})`;
  const iris = g.createRadialGradient(cx, cx, R * 0.2, cx, cx, R);
  iris.addColorStop(0, css(0.55));
  iris.addColorStop(0.35, css(1.25));
  iris.addColorStop(0.8, css(0.95));
  iris.addColorStop(1, css(0.35));
  g.fillStyle = iris;
  g.beginPath();
  g.arc(cx, cx, R, 0, Math.PI * 2);
  g.fill();
  // Fibres de l'iris.
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2;
    const r0 = R * (0.28 + r() * 0.15);
    const r1 = R * (0.65 + r() * 0.33);
    g.strokeStyle = r() < 0.5 ? css(1.6, 0.35) : css(0.4, 0.35);
    g.lineWidth = 0.6 + r() * 1.2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a + (r() - 0.5) * 0.08) * r1, cx + Math.sin(a + (r() - 0.5) * 0.08) * r1);
    g.stroke();
  }
  // Anneau sombre au bord de l'iris (limbe).
  g.strokeStyle = 'rgba(10,8,6,0.55)';
  g.lineWidth = R * 0.09;
  g.beginPath();
  g.arc(cx, cx, R * 0.97, 0, Math.PI * 2);
  g.stroke();
  // Pupille.
  const pup = g.createRadialGradient(cx, cx, 0, cx, cx, R * 0.36);
  pup.addColorStop(0, '#030303');
  pup.addColorStop(0.85, '#050505');
  pup.addColorStop(1, 'rgba(5,5,5,0)');
  g.fillStyle = pup;
  g.beginPath();
  g.arc(cx, cx, R * 0.36, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  irisCache.set(irisColor, t);
  return t;
}

export function eyeMaterial(irisColor: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: eyeTexture(irisColor),
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 0.8,
  });
}

// ---------------------------------------------------------------------------
// Tissus, cuir, métal
// ---------------------------------------------------------------------------

export type ClothKind = 'toile' | 'laine' | 'soie' | 'cuir' | 'metal' | 'mailles';

export function patternTexture(pattern: string, c1: string, c2: string): THREE.Texture | null {
  if (pattern === 'uni') return null;
  const S = 256;
  const [c, g] = canvas(S);
  g.fillStyle = c1;
  g.fillRect(0, 0, S, S);
  g.fillStyle = c2;
  if (pattern === 'raye') {
    for (let x = 0; x < S; x += 32) g.fillRect(x, 0, 12, S);
  } else if (pattern === 'ecossais') {
    g.globalAlpha = 0.55;
    for (let x = 0; x < S; x += 64) {
      g.fillRect(x, 0, 22, S);
      g.fillRect(0, x, S, 22);
    }
    g.globalAlpha = 0.9;
    for (let x = 30; x < S; x += 64) {
      g.fillRect(x, 0, 3, S);
      g.fillRect(0, x, S, 3);
    }
  } else if (pattern === 'runes') {
    g.strokeStyle = c2;
    g.lineWidth = 3;
    const r = rng(21);
    for (let y = 16; y < S; y += 64) {
      for (let x = 16; x < S; x += 64) {
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) g.lineTo(x + r() * 32, y + r() * 32);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function clothMaterial(kind: ClothKind, color: string, map: THREE.Texture | null = null, repeat = 8) {
  const col = new THREE.Color(color);
  let m: THREE.MeshPhysicalMaterial;
  switch (kind) {
    case 'cuir':
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.55,
        clearcoat: 0.35,
        clearcoatRoughness: 0.45,
        normalMap: leatherNormalMap(),
        normalScale: new THREE.Vector2(0.5, 0.5),
      });
      break;
    case 'metal':
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        metalness: 1,
        roughness: 0.28,
        normalMap: brushedNormalMap(),
        normalScale: new THREE.Vector2(0.15, 0.15),
        clearcoat: 0.2,
      });
      break;
    case 'mailles':
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        metalness: 1,
        roughness: 0.4,
        normalMap: weaveNormalMap(),
        normalScale: new THREE.Vector2(1.6, 1.6),
      });
      break;
    case 'soie':
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.35,
        sheen: 1,
        sheenRoughness: 0.3,
        sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.4),
        normalMap: weaveNormalMap(),
        normalScale: new THREE.Vector2(0.15, 0.15),
      });
      break;
    case 'laine':
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.95,
        sheen: 1,
        sheenRoughness: 0.8,
        sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.25),
        normalMap: weaveNormalMap(),
        normalScale: new THREE.Vector2(0.5, 0.5),
      });
      break;
    default:
      m = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.85,
        sheen: 0.6,
        sheenRoughness: 0.7,
        sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.3),
        normalMap: weaveNormalMap(),
        normalScale: new THREE.Vector2(0.18, 0.18),
      });
  }
  if (map) {
    m.map = map;
    m.color.set('#ffffff');
  }
  if (m.normalMap) {
    // Copie légère (même image) pour régler la répétition propre à ce vêtement.
    m.normalMap = m.normalMap.clone();
    m.normalMap.repeat.set(repeat, repeat);
  }
  m.userData.repeat = repeat;
  return m;
}
