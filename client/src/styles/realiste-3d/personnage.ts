// Fabrique le personnage 3D complet (corps, yeux, cheveux, tenue) à partir de CharacterData.
import * as THREE from 'three';
import type { CharacterData } from '@atelier/shared';
import {
  centroid,
  computeNormals,
  genderOf,
  loadHumanModel,
  morphPositions,
  toRender,
  type HumanModel,
} from './modele';
import { eyeMaterial, preloadMaterials, skinMaterial } from './materiaux';
import { browCurve, browWidth, buildHair } from './cheveux';
import { BROW_BOX, browTexture, buildLashes, corneaMesh, shadeEyeball } from './visage';
import { buildOutfit } from './tenue';

export interface Character3D {
  root: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  /** Maillages qui portent les expressions (morph targets). */
  faceMeshes: THREE.Mesh[];
  exprIndex: Record<string, number>;
  /** Hauteur des yeux, de la tête… pour cadrer la caméra. */
  marks: { head: THREE.Vector3; eyes: THREE.Vector3; chest: THREE.Vector3; feet: THREE.Vector3; top: number };
  dispose(): void;
}

let masksTex: Promise<THREE.Texture> | null = null;
function skinMasks(): Promise<THREE.Texture> {
  masksTex ??= new THREE.TextureLoader().loadAsync('/modeles/humain/peau-masques.png').then((t) => {
    t.colorSpace = THREE.NoColorSpace;
    return t;
  });
  return masksTex;
}

/** Contexte de construction partagé avec cheveux.ts et tenue.ts. */
export interface BuildContext {
  model: HumanModel;
  c: CharacterData;
  /** Positions (sommets d'origine), sol à y = 0. */
  pos: Float32Array;
  normals: Float32Array;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  boneIndex: Record<string, number>;
  /** Crée un maillage « habillé » sur le squelette à partir d'une liste de triangles (indices de rendu). */
  skinned(
    tris: Uint32Array,
    material: THREE.Material,
    opts?: { offset?: number; morphs?: boolean; cut?: { value: (v: number) => number; max: number; fuzz?: number } },
  ): THREE.SkinnedMesh;
  /** Accroche un objet (en coordonnées du corps au repos) à un os. */
  attach(obj: THREE.Object3D, bone: string): void;
  root(): THREE.Group;
  /** Déclare un maillage qui porte les expressions (morph targets). */
  addFaceMesh(mesh: THREE.Mesh): void;
}

export async function buildCharacter(c: CharacterData): Promise<Character3D> {
  const [model, masks] = await Promise.all([loadHumanModel(), skinMasks(), preloadMaterials()]);
  const m = model.manifest;
  const pos = morphPositions(model, c);
  // Sol à y = 0.
  const ground = centroid(pos, m.groups['joint-ground']);
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] -= ground[1];
  const normals = computeNormals(model, pos);

  // --- Squelette ---
  const bones: Record<string, THREE.Bone> = {};
  const boneIndex: Record<string, number> = {};
  const list: THREE.Bone[] = [];
  const heads: THREE.Vector3[] = [];
  m.bones.forEach((b, i) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    const h = new THREE.Vector3(...centroid(pos, b.head));
    heads.push(h);
    if (b.parent >= 0) {
      bone.position.copy(h).sub(heads[b.parent]);
      list[b.parent].add(bone);
    } else bone.position.copy(h);
    bones[b.name] = bone;
    boneIndex[b.name] = i;
    list.push(bone);
  });
  const root = new THREE.Group();
  root.name = 'personnage-3d';
  root.add(list[0]);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);

  const renderPos = toRender(model, pos);
  const renderNrm = toRender(model, normals);
  const ro = model.renderOrig;
  const skinIndex = new Uint16Array(ro.length * 4);
  const skinWeight = new Float32Array(ro.length * 4);
  for (let i = 0; i < ro.length; i++) {
    for (let k = 0; k < 4; k++) {
      skinIndex[i * 4 + k] = model.skinIndex[ro[i] * 4 + k];
      skinWeight[i * 4 + k] = model.skinWeight[ro[i] * 4 + k];
    }
  }

  // Morph targets des expressions, en sommets de rendu (uniquement les sommets touchés).
  const exprIndex: Record<string, number> = {};
  const exprAttrs: THREE.BufferAttribute[] = [];
  const origToRender: number[][] = [];
  for (let i = 0; i < ro.length; i++) (origToRender[ro[i]] ??= []).push(i);
  m.expr.forEach((name, k) => {
    const arr = new Float32Array(ro.length * 3);
    const t = model.expr[name];
    for (let j = 0; j < t.idx.length; j++) {
      for (const r of origToRender[t.idx[j]] ?? []) {
        arr[r * 3] = t.d[j * 3];
        arr[r * 3 + 1] = t.d[j * 3 + 1];
        arr[r * 3 + 2] = t.d[j * 3 + 2];
      }
    }
    exprAttrs.push(new THREE.BufferAttribute(arr, 3));
    exprIndex[name] = k;
  });

  const uvAttr = new THREE.BufferAttribute(model.uv, 2);
  const faceMeshes: THREE.Mesh[] = [];
  const disposables: { dispose(): void }[] = [];

  const skinned: BuildContext['skinned'] = (tris, material, opts = {}) => {
    const g = new THREE.BufferGeometry();
    let p = renderPos;
    if (opts.offset) {
      p = new Float32Array(renderPos);
      for (let i = 0; i < p.length; i++) p[i] += renderNrm[i] * opts.offset;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(renderNrm, 3));
    g.setAttribute('uv', uvAttr);
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    g.setIndex(new THREE.BufferAttribute(tris, 1));
    if (opts.cut) {
      // Découpe nette au pixel près (bas de manche, haut de botte…) au lieu d'un bord en escalier.
      const cv = new Float32Array(ro.length);
      for (let i = 0; i < ro.length; i++) cv[i] = opts.cut.value(ro[i]);
      g.setAttribute('cutValue', new THREE.BufferAttribute(cv, 1));
      addCut(material, opts.cut.max, opts.cut.fuzz ?? 0);
    }
    if (opts.morphs) {
      g.morphAttributes.position = exprAttrs;
      g.morphTargetsRelative = true;
    }
    g.computeBoundingSphere();
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton, new THREE.Matrix4());
    if (opts.morphs) {
      mesh.updateMorphTargets();
      faceMeshes.push(mesh);
    }
    root.add(mesh);
    disposables.push(g);
    if ('dispose' in material) disposables.push(material);
    return mesh;
  };

  const attach: BuildContext['attach'] = (obj, boneName) => {
    const bone = bones[boneName];
    const wp = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    obj.position.sub(wp);
    bone.add(obj);
  };

  // --- Peau ---
  const headY = centroid(pos, m.bones[boneIndex['head']].head)[1];
  const eyeL = new THREE.Vector3(...centroid(pos, m.groups['helper-l-eye']));
  const eyeR = new THREE.Vector3(...centroid(pos, m.groups['helper-r-eye']));
  const colors = skinRegions(model, pos, headY, eyeL, eyeR, c);
  const skin = skinMaterial({
    skin: c.face.skin,
    lips: c.face.mouth.lipColor,
    freckles: c.face.marks.freckles,
    makeup: c.face.marks.makeup,
    makeupColor: c.face.marks.color,
    brows: c.face.brows.color,
    browTex: browTexture(c),
    browBox: BROW_BOX,
    eyeL,
    eyeR,
    masks,
  });
  const body = skinned(model.pieces['corps'], skin, { morphs: true });
  body.name = 'corps';
  // Position au repos de chaque sommet : sert à poser les sourcils dessinés sur la peau.
  body.geometry.setAttribute('restPos', new THREE.BufferAttribute(renderPos, 3));
  body.geometry.setAttribute('skinRegion', new THREE.BufferAttribute(toRender(model, colors, 4), 4));

  // Dents, langue, cils.
  skinned(
    model.pieces['dents'],
    new THREE.MeshPhysicalMaterial({ color: '#efe8da', roughness: 0.25, clearcoat: 0.6 }),
    { morphs: true },
  );
  skinned(model.pieces['langue'], new THREE.MeshPhysicalMaterial({ color: '#a8545a', roughness: 0.4 }), {
    morphs: true,
  });

  // --- Yeux ---
  const eyeRadius = 0.0122;
  for (const [center, name] of [
    [eyeL, 'oeil-g'],
    [eyeR, 'oeil-d'],
  ] as const) {
    const geo = new THREE.SphereGeometry(eyeRadius, 48, 32);
    // UV « vue de face » : l'iris au pôle avant (+z).
    const p = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, 0.5 + (p.getX(i) / eyeRadius) * 0.5, 0.5 + (p.getY(i) / eyeRadius) * 0.5);
      // L'arrière de l'œil reste blanc.
      if (p.getZ(i) < 0) uv.setXY(i, 0.02, 0.5);
    }
    const eyeMat = eyeMaterial(c.face.eyes.iris);
    shadeEyeball(eyeMat, eyeRadius);
    const eye = new THREE.Mesh(geo, eyeMat);
    eye.add(corneaMesh(eyeRadius));
    eye.name = name;
    eye.position.copy(center).add(new THREE.Vector3(0, 0, -0.0015));
    eye.castShadow = false;
    eye.receiveShadow = true;
    disposables.push(geo);
    attach(eye, 'head');
  }

  const ctx: BuildContext = {
    model,
    c,
    pos,
    normals,
    skeleton,
    bones,
    boneIndex,
    skinned,
    attach,
    root: () => root,
    addFaceMesh: (mesh) => faceMeshes.push(mesh),
  };
  buildLashes(ctx, [
    { center: eyeL, radius: eyeRadius, side: 1 },
    { center: eyeR, radius: eyeRadius, side: -1 },
  ]);
  buildHair(ctx);
  buildOutfit(ctx);

  const top = Math.max(...Array.from({ length: pos.length / 3 }, (_, i) => pos[i * 3 + 1]).slice(0, 13380));
  const chest = new THREE.Vector3(...centroid(pos, m.bones[boneIndex['spine_03']].head));
  return {
    root,
    skeleton,
    bones,
    faceMeshes,
    exprIndex,
    marks: {
      head: new THREE.Vector3(0, headY, 0),
      eyes: eyeL.clone().add(eyeR).multiplyScalar(0.5),
      chest,
      feet: new THREE.Vector3(0, 0, 0),
      top,
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

function addCut(material: THREE.Material, max: number, fuzz: number) {
  const prev = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|cut' + max.toFixed(4) + '|' + fuzz;
  material.onBeforeCompile = (shader, r) => {
    prev.call(material, shader, r);
    shader.uniforms.uCutMax = { value: max };
    shader.uniforms.uCutFuzz = { value: fuzz };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float cutValue;\nvarying float vCut;\nvarying vec3 vCutP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = cutValue;\nvCutP = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCut;\nvarying vec3 vCutP;\nuniform float uCutMax;\nuniform float uCutFuzz;')
      .replace(
        '#include <clipping_planes_fragment>',
        // Bord irrégulier en fines stries (comme des cheveux qui dépassent) plutôt qu'en points.
        `#include <clipping_planes_fragment>
        vec2 cutCell = floor(vec2(vCutP.x + vCutP.z, vCutP.y * 0.1) * 6500.0);
        float cutN = fract(sin(dot(cutCell, vec2(12.9898, 78.233))) * 43758.5453);
        if (vCut > uCutMax - uCutFuzz * cutN * cutN) discard;`,
      );
  };
}

/**
 * Couleurs par sommet (non affichées telles quelles) : R = rougeur (joues, nez, oreilles,
 * articulations), G = zone du visage, B = zone de maquillage des pommettes.
 */
function skinRegions(
  model: HumanModel,
  pos: Float32Array,
  headY: number,
  eyeL: THREE.Vector3,
  eyeR: THREE.Vector3,
  c: CharacterData,
): Float32Array {
  const n = model.manifest.vertexCount;
  const out = new Float32Array(n * 4);
  // Sourcils peints sur la peau (sous les poils 3D) : 21 points par sourcil.
  const bw = browWidth(c);
  const brows = [1, -1].flatMap((sx) =>
    Array.from({ length: 21 }, (_, i) => ({ p: browCurve(sx > 0 ? eyeL : eyeR, sx, c.face.brows.shape, i / 20), w: bw * (1 - 0.55 * (i / 20)) })),
  );
  const eyeMid = eyeL.clone().add(eyeR).multiplyScalar(0.5);
  const ipd = eyeL.distanceTo(eyeR);
  const nose = eyeMid.clone().add(new THREE.Vector3(0, -ipd * 0.55, ipd * 0.55));
  const cheekL = eyeL.clone().add(new THREE.Vector3(ipd * 0.15, -ipd * 0.55, -ipd * 0.05));
  const cheekR = eyeR.clone().add(new THREE.Vector3(-ipd * 0.15, -ipd * 0.55, -ipd * 0.05));
  const earL = new THREE.Vector3(eyeL.x + ipd * 1.1, eyeL.y - ipd * 0.2, eyeL.z - ipd * 1.6);
  const earR = new THREE.Vector3(eyeR.x - ipd * 1.1, eyeR.y - ipd * 0.2, eyeR.z - ipd * 1.6);
  const v = new THREE.Vector3();
  const blob = (c: THREE.Vector3, r: number) => Math.max(0, 1 - v.distanceTo(c) / r) ** 1.5;
  for (let i = 0; i < n; i++) {
    v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const red =
      blob(cheekL, ipd * 0.9) * 0.55 +
      blob(cheekR, ipd * 0.9) * 0.55 +
      blob(nose, ipd * 0.55) * 0.5 +
      blob(earL, ipd * 0.9) * 0.6 +
      blob(earR, ipd * 0.9) * 0.6;
    const face = v.y > headY - 0.02 && v.z > eyeMid.z - ipd * 1.2 ? 1 : 0;
    const blush = Math.max(blob(cheekL, ipd * 0.75), blob(cheekR, ipd * 0.75));
    let brow = 0;
    if (face && v.z > eyeMid.z - 0.03) {
      for (const b of brows) {
        const d = Math.hypot(v.x - b.p.x, v.y - b.p.y) / b.w;
        brow = Math.max(brow, 1 - d);
      }
    }
    out[i * 4] = Math.min(0.7, red);
    out[i * 4 + 1] = face;
    out[i * 4 + 2] = blush;
    out[i * 4 + 3] = Math.max(0, brow);
  }
  return out;
}

export { genderOf };
