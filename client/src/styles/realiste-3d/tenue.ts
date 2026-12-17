// Vêtements, chaussures, capes et armures en 3D.
//
// Les vêtements ajustés sont découpés dans une « combinaison » qui épouse le corps
// (le maillage « collant » de MakeHuman) puis gonflés de quelques millimètres ; les
// jupes et robes viennent du maillage « jupe ». Ils suivent donc toujours la
// morphologie et le squelette du personnage. Sous un vêtement opaque, la peau
// est retirée pour qu'elle ne traverse jamais le tissu.
import * as THREE from 'three';
import type { CharacterData } from '@atelier/shared';
import { clothMaterial, patternTexture, type ClothKind } from './materiaux';
import { centroid } from './modele';
import { Collider } from './cheveux';
import type { BuildContext } from './personnage';

/** Zones du corps, déduites de l'os principal de chaque sommet. */
type Zone =
  | 'tete'
  | 'cou'
  | 'torse'
  | 'bassin'
  | 'bras-haut'
  | 'bras-bas'
  | 'mains'
  | 'cuisses'
  | 'mollets'
  | 'pieds';

const BONE_ZONE: Record<string, Zone> = {
  head: 'tete',
  neck_01: 'cou',
  spine_01: 'torse',
  spine_02: 'torse',
  spine_03: 'torse',
  clavicle_l: 'torse',
  clavicle_r: 'torse',
  pelvis: 'bassin',
  Root: 'bassin',
  upperarm_l: 'bras-haut',
  upperarm_r: 'bras-haut',
  lowerarm_l: 'bras-bas',
  lowerarm_r: 'bras-bas',
  thigh_l: 'cuisses',
  thigh_r: 'cuisses',
  calf_l: 'mollets',
  calf_r: 'mollets',
  foot_l: 'pieds',
  foot_r: 'pieds',
  ball_l: 'pieds',
  ball_r: 'pieds',
};

interface Frame {
  zone: (v: number) => Zone;
  /** Hauteurs utiles (m, sol à 0). */
  y: { neck: number; shoulder: number; chest: number; waist: number; hip: number; crotch: number; knee: number; ankle: number; elbow: number; wrist: number };
  /** Position le long du bras (0 = épaule, 1 = poignet) pour un sommet. */
  armT: (v: number) => number;
}

function frameOf(ctx: BuildContext): Frame {
  const { model, pos } = ctx;
  const bones = model.manifest.bones;
  const names = bones.map((b) => b.name);
  const zoneOf = new Array<Zone>(model.manifest.vertexCount);
  for (let v = 0; v < zoneOf.length; v++) {
    const name = names[model.skinIndex[v * 4]];
    zoneOf[v] = BONE_ZONE[name] ?? (name.includes('_l') || name.includes('_r') ? 'mains' : 'torse');
  }
  const j = (bone: string) => centroid(pos, bones[ctx.boneIndex[bone]].head);
  const shoulderL = new THREE.Vector3(...j('upperarm_l'));
  const wristL = new THREE.Vector3(...j('hand_l'));
  const armLen = shoulderL.distanceTo(wristL);
  const armDir = wristL.clone().sub(shoulderL).normalize();
  const P = new THREE.Vector3();
  return {
    zone: (v) => zoneOf[v],
    y: {
      neck: j('neck_01')[1],
      shoulder: shoulderL.y,
      chest: j('spine_03')[1],
      waist: j('spine_01')[1],
      hip: j('pelvis')[1],
      crotch: j('thigh_l')[1] - 0.06,
      knee: j('calf_l')[1],
      ankle: j('foot_l')[1],
      elbow: j('lowerarm_l')[1],
      wrist: wristL.y,
    },
    armT: (v) => {
      P.fromArray(pos, v * 3);
      P.x = Math.abs(P.x);
      return THREE.MathUtils.clamp(P.sub(shoulderL).dot(armDir) / armLen, -0.3, 1.2);
    },
  };
}

/** Garde les triangles d'une pièce dont les 3 sommets passent le test. */
type Cloth = { color1: string; color2: string; pattern: string };

function select(ctx: BuildContext, piece: string, keep: (v: number) => boolean): Uint32Array {
  const tris = ctx.model.pieces[piece];
  const ro = ctx.model.renderOrig;
  const out: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    if (keep(ro[tris[i]]) && keep(ro[tris[i + 1]]) && keep(ro[tris[i + 2]])) out.push(tris[i], tris[i + 1], tris[i + 2]);
  }
  return new Uint32Array(out);
}

function material(g: Cloth, kind: ClothKind, repeat = 8): THREE.MeshPhysicalMaterial {
  const map = patternTexture(g.pattern, g.color1, g.color2);
  const m = clothMaterial(kind, g.color1, map, repeat);
  m.side = THREE.DoubleSide;
  return m;
}

/** Bordure ou détail dans la 2e couleur (ceinture, revers…). */
function trimMaterial(g: Cloth, kind: ClothKind = 'cuir'): THREE.MeshPhysicalMaterial {
  return clothMaterial(kind, g.color2, null, 6);
}

export function buildOutfit(ctx: BuildContext): void {
  const c = ctx.c;
  const f = frameOf(ctx);
  const P = new THREE.Vector3();
  const yOf = (v: number) => ctx.pos[v * 3 + 1];
  const hidden = new Set<Zone | 'torse-haut' | 'bassin-bas'>();
  /** Sommets du corps cachés par un vêtement (on retire la peau en dessous). */
  const hideSkin: ((v: number) => boolean)[] = [];

  // ----- Haut -----
  const top = c.outfit.top;
  const isTorso = (v: number) => {
    const z = f.zone(v);
    return z === 'torse' || (z === 'bassin' && yOf(v) > f.y.hip - 0.02) || (z === 'cou' && yOf(v) < f.y.neck + 0.03);
  };
  const sleeve = (maxT: number) => (v: number) => {
    const z = f.zone(v);
    return (z === 'bras-haut' || z === 'bras-bas') && f.armT(v) < maxT;
  };
  const topKind: Record<CharacterData['outfit']['top']['type'], [ClothKind, number, number] | null> = {
    // [matière, longueur des manches (0 = aucune, 1 = poignet), épaisseur]
    aucun: null,
    tshirt: ['coton', 0.38, 0.004],
    chemise: ['toile', 0.97, 0.004],
    pull: ['laine', 0.97, 0.008],
    debardeur: ['coton', 0, 0.003],
    tunique: ['toile', 0.45, 0.005],
    veste: ['cuir', 0.97, 0.009],
    robe: ['soie', 0.4, 0.004],
    manteau: ['laine', 1, 0.012],
  };
  const tk = topKind[top.type];
  if (tk) {
    const [kind, sl, thick] = tk;
    const keep = (v: number) => {
      if (isTorso(v)) {
        if (top.type === 'debardeur') {
          // Débardeur : épaules dégagées.
          P.fromArray(ctx.pos, v * 3);
          return !(Math.abs(P.x) > 0.075 && P.y > f.y.chest + 0.04);
        }
        return true;
      }
      return sl > 0 && sleeve(sl)(v);
    };
    // Manches : on prend un peu plus large, puis découpe nette à la bonne longueur.
    const keepWide = (v: number) => keep(v) || (sl > 0 && sl < 1 && sleeve(sl + 0.12)(v));
    const armCut = (v: number) => {
      const z = f.zone(v);
      return z === 'bras-haut' || z === 'bras-bas' ? f.armT(v) : -1;
    };
    ctx.skinned(select(ctx, 'collant', keepWide), material(top, kind), {
      offset: thick,
      // Découpe nette des manches et de l'encolure.
      cut: { value: (v) => Math.max(sl > 0 && sl < 1 ? armCut(v) - sl : -1, yOf(v) - (f.y.neck - 0.005)), max: 0 },
    });
    hideSkin.push((v) => keep(v) && f.zone(v) !== 'cou');
    // Robe, tunique, manteau : partie basse avec la jupe.
    const skirtTo = { robe: f.y.ankle + 0.06, tunique: f.y.crotch - 0.12, manteau: f.y.knee - 0.08 } as Record<string, number>;
    if (skirtTo[top.type] !== undefined) {
      const cut = skirtTo[top.type];
      ctx.skinned(
        select(ctx, 'jupe', (v) => yOf(v) > cut),
        material(top, kind),
        { offset: thick + 0.006 },
      );
    }
    // Ceinture dans la 2e couleur.
    if (top.type === 'tunique' || top.type === 'robe' || top.type === 'manteau') {
      ctx.skinned(
        select(ctx, 'collant', (v) => isTorso(v) && Math.abs(yOf(v) - (f.y.waist - 0.01)) < 0.022),
        trimMaterial(top),
        { offset: thick + 0.016 },
      );
    }
  }

  // ----- Bas -----
  const bottom = c.outfit.bottom;
  const legTo: Record<CharacterData['outfit']['bottom']['type'], number> = {
    pantalon: f.y.ankle + 0.02,
    short: f.y.knee + 0.14,
    'jupe-courte': -1,
    'jupe-longue': -1,
    bouffant: f.y.ankle + 0.06,
    collant: f.y.ankle - 0.02,
    cargo: f.y.ankle + 0.03,
    pagne: -1,
  };
  const pantsKeep = (cut: number) => (v: number) => {
    const z = f.zone(v);
    if (z === 'bassin') return yOf(v) <= f.y.hip + 0.02;
    return (z === 'cuisses' || z === 'mollets' || z === 'pieds') && yOf(v) > cut;
  };
  const bottomRobe = top.type === 'robe';
  if (!bottomRobe) {
    if (legTo[bottom.type] > 0) {
      const kind: ClothKind = bottom.type === 'collant' ? 'soie' : bottom.type === 'bouffant' ? 'laine' : bottom.type === 'pantalon' || bottom.type === 'short' ? 'denim' : 'toile';
      const thick = bottom.type === 'bouffant' ? 0.03 : bottom.type === 'collant' ? 0.0015 : bottom.type === 'cargo' ? 0.009 : 0.006;
      const keep = pantsKeep(legTo[bottom.type]);
      ctx.skinned(select(ctx, 'collant', pantsKeep(legTo[bottom.type] - 0.05)), material(bottom, kind), {
        offset: thick,
        cut: { value: (v) => -yOf(v), max: -legTo[bottom.type] },
      });
      hideSkin.push(keep);
    } else {
      // Jupes et pagne.
      const cut = bottom.type === 'jupe-longue' ? f.y.ankle + 0.05 : bottom.type === 'jupe-courte' ? f.y.crotch - 0.08 : f.y.crotch - 0.14;
      const keep = (v: number) => {
        if (yOf(v) <= cut) return false;
        if (bottom.type === 'pagne') {
          P.fromArray(ctx.pos, v * 3);
          return Math.abs(P.x) < 0.07 || yOf(v) > f.y.hip - 0.02;
        }
        return true;
      };
      ctx.skinned(select(ctx, 'jupe', keep), material(bottom, bottom.type === 'pagne' ? 'cuir' : 'toile'), { offset: 0.004 });
      // Culotte ajustée dessous.
      const under = pantsKeep(f.y.crotch - 0.03);
      ctx.skinned(select(ctx, 'collant', under), material(bottom, 'toile'), { offset: 0.003 });
      hideSkin.push(under);
    }
    // Ceinture.
    ctx.skinned(
      select(ctx, 'collant', (v) => f.zone(v) !== 'bras-haut' && f.zone(v) !== 'bras-bas' && Math.abs(yOf(v) - (f.y.hip + 0.025)) < 0.018),
      clothMaterial('cuir', bottom.color2, null, 6),
      { offset: 0.012 },
    );
  }

  // ----- Chaussures -----
  const shoes = c.outfit.shoes;
  const shoeTo: Record<CharacterData['outfit']['shoes']['type'], number> = {
    'pieds-nus': -1,
    baskets: f.y.ankle + 0.02,
    bottes: f.y.knee - 0.06,
    bottines: f.y.ankle + 0.07,
    sandales: -2,
    souliers: f.y.ankle - 0.01,
    cuissardes: f.y.knee + 0.15,
    poulaines: f.y.ankle - 0.01,
    sabots: f.y.ankle,
  };
  const st = shoeTo[shoes.type];
  if (st !== -1) {
    const kind: ClothKind = shoes.type === 'baskets' ? 'toile' : 'cuir';
    const keep =
      st === -2
        ? (v: number) => f.zone(v) === 'pieds' && yOf(v) < 0.012 // semelle des sandales
        : (v: number) => {
            const z = f.zone(v);
            return (z === 'pieds' || z === 'mollets' || z === 'cuisses') && yOf(v) < st;
          };
    const keepWide = st === -2 ? keep : (v: number) => {
      const z = f.zone(v);
      return (z === 'pieds' || z === 'mollets' || z === 'cuisses') && yOf(v) < st + 0.05;
    };
    const mesh = ctx.skinned(select(ctx, 'collant', keepWide), material(shoes, kind, 6), {
      offset: shoes.type === 'baskets' ? 0.01 : shoes.type === 'sabots' ? 0.014 : 0.006,
      cut: st === -2 ? undefined : { value: yOf, max: st },
    });
    if (shoes.type === 'poulaines') mesh.scale.set(1, 1, 1);
    if (st !== -2) hideSkin.push(keep);
    // Semelle dans la 2e couleur.
    ctx.skinned(
      select(ctx, 'collant', (v) => f.zone(v) === 'pieds' && yOf(v) < 0.018),
      clothMaterial(shoes.type === 'baskets' ? 'toile' : 'cuir', shoes.type === 'baskets' ? '#f2f2f2' : shoes.color2, null, 6),
      { offset: shoes.type === 'baskets' ? 0.016 : 0.009 },
    );
  }

  // ----- Armure -----
  const armor = c.outfit.armor;
  const metal = (keep: (v: number) => boolean, offset: number, kind: ClothKind = 'metal') =>
    ctx.skinned(select(ctx, 'collant', keep), material(armor, kind, kind === 'mailles' ? 10 : 3), { offset });
  switch (armor.type) {
    case 'epaulieres':
      metal((v) => f.zone(v) !== 'cou' && (sleeve(0.28)(v) || (isTorso(v) && Math.abs(ctx.pos[v * 3]) > 0.11 && yOf(v) > f.y.shoulder - 0.02)), 0.022);
      break;
    case 'plastron':
      metal((v) => isTorso(v) && ctx.pos[v * 3 + 2] > -0.02 && yOf(v) < f.y.neck - 0.02, 0.016);
      break;
    case 'complete':
      metal((v) => (isTorso(v) && yOf(v) < f.y.neck - 0.02) || sleeve(0.95)(v), 0.016);
      metal((v) => (f.zone(v) === 'cuisses' || f.zone(v) === 'mollets') && yOf(v) > f.y.ankle + 0.05, 0.018);
      break;
    case 'brassards':
      metal((v) => f.zone(v) === 'bras-bas' && f.armT(v) > 0.55 && f.armT(v) < 0.95, 0.012);
      break;
    case 'mailles':
      metal((v) => (isTorso(v) && yOf(v) < f.y.neck - 0.015) || sleeve(0.5)(v), 0.011, 'mailles');
      break;
    case 'cuir':
      metal((v) => isTorso(v) && yOf(v) < f.y.neck - 0.03, 0.013, 'cuir');
      break;
    case 'jambieres':
      metal((v) => f.zone(v) === 'mollets' && yOf(v) > f.y.ankle + 0.04, 0.016);
      break;
    case 'ceinturon':
      metal((v) => f.zone(v) !== 'bras-haut' && f.zone(v) !== 'bras-bas' && Math.abs(yOf(v) - (f.y.hip + 0.03)) < 0.035, 0.02, 'cuir');
      break;
  }

  // ----- Cape -----
  buildCape(ctx, f);

  // ----- Peau cachée sous les vêtements -----
  if (hideSkin.length) {
    const body = ctx.root().children.find((o) => o.name === 'corps') as THREE.SkinnedMesh | undefined;
    if (body) {
      const keep = (v: number) => !hideSkin.some((h) => h(v));
      const tris = ctx.model.pieces['corps'];
      const ro = ctx.model.renderOrig;
      const out: number[] = [];
      for (let i = 0; i < tris.length; i += 3) {
        // On garde le triangle si l'un de ses sommets est visible (bords sans trou).
        if (keep(ro[tris[i]]) || keep(ro[tris[i + 1]]) || keep(ro[tris[i + 2]])) out.push(tris[i], tris[i + 1], tris[i + 2]);
      }
      body.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1));
    }
  }
  void hidden;
}

/** Cape : une étoffe qui tombe des épaules, posée sur le dos (contourne le corps). */
function buildCape(ctx: BuildContext, f: Frame) {
  const cape = ctx.c.outfit.cape;
  if (cape.type === 'aucune') return;
  const j = (bone: string) => new THREE.Vector3(...centroid(ctx.pos, ctx.model.manifest.bones[ctx.boneIndex[bone]].head));
  const shL = j('upperarm_l');
  const neck = j('neck_01');
  const halfW = Math.abs(shL.x) + 0.035;
  // Profondeur du dos : le point le plus en arrière du torse à hauteur de poitrine.
  let backZ = 0;
  for (let v = 0; v < 13380; v++) {
    const y = ctx.pos[v * 3 + 1];
    if (Math.abs(y - f.y.chest) < 0.05 && Math.abs(ctx.pos[v * 3]) < 0.1) backZ = Math.min(backZ, ctx.pos[v * 3 + 2]);
  }
  const lengths: Record<string, number> = {
    courte: f.y.shoulder - f.y.hip + 0.05,
    longue: f.y.shoulder - 0.06,
    dechiree: f.y.shoulder - f.y.knee + 0.05,
    'col-haut': f.y.shoulder - f.y.knee,
    echarpe: 0.45,
    pelerine: 0.24,
    royale: f.y.shoulder - 0.02,
    etendard: f.y.shoulder - f.y.hip + 0.25,
  };
  const L = lengths[cape.type];
  const COLS = 32;
  const ROWS = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const bodyVerts: number[] = [];
  for (let v = 0; v < 13380; v++) if (ctx.pos[v * 3 + 1] > f.y.knee - 0.3) bodyVerts.push(v);
  const collider = new Collider(ctx.pos, ctx.normals, bodyVerts, 0.03);
  // Profondeur du cou (pour la boucle de l'encolure).
  const neckDepth = Math.max(0.06, (neck.z - backZ) * 0.9);
  const wrap = cape.type === 'pelerine' ? 1.9 : 1.45; // demi-angle d'enveloppe des épaules (rad)
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS;
    for (let col = 0; col <= COLS; col++) {
      const u = col / COLS;
      let x: number;
      let y: number;
      let z: number;
      if (cape.type === 'echarpe') {
        // Écharpe : un tour du cou.
        const a = u * Math.PI * 2;
        x = Math.sin(a) * 0.072;
        z = neck.z + Math.cos(a) * 0.075;
        y = neck.y - 0.005 - t * 0.06;
      } else {
        // En haut : un arc qui passe derrière le cou et se pose sur les épaules.
        const a = (u - 0.5) * 2 * wrap;
        const topX = Math.sin(a) * halfW * 0.62;
        const topZ = neck.z - Math.cos(a) * neckDepth;
        // Plus bas : la cape tombe dans le dos et s'évase, avec des plis.
        const spread = 1 + t * (cape.type === 'royale' ? 0.55 : 0.35);
        const hangX = (u - 0.5) * 2 * halfW * 1.05 * spread;
        const hangZ = backZ - 0.03 - t * 0.05 + Math.sin(u * Math.PI * 9) * 0.014 * t;
        const k = Math.min(1, t * 5); // transition rapide de l'arc au pan
        x = topX + (hangX - topX) * k;
        z = topZ + (hangZ - topZ) * k;
        let len = L;
        if (cape.type === 'dechiree') len -= Math.abs(Math.sin(u * 37.0)) * 0.12 + Math.abs(Math.sin(u * 13)) * 0.06;
        y = f.y.shoulder + 0.05 - t * len;
        if (cape.type === 'pelerine') {
          x = topX * (1 + t * 0.6);
          z = topZ - t * 0.02;
          y = f.y.shoulder + 0.05 - t * L;
        }
      }
      const p = new THREE.Vector3(x, y, z);
      for (let it = 0; it < 3; it++) collider.push(p, 0.012);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 3, 1 - t);
      if (r > 0 && col > 0) {
        const a0 = (r - 1) * (COLS + 1) + col - 1;
        const b0 = a0 + 1;
        const c0 = a0 + COLS + 1;
        const d0 = c0 + 1;
        idx.push(a0, c0, b0, b0, c0, d0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = positions.length / 3;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    si[i * 4] = ctx.boneIndex['spine_03'];
    sw[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mat = material(cape, 'velours', 2);
  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.bind(ctx.skeleton, new THREE.Matrix4());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'cape';
  ctx.root().add(mesh);
  // Col (col haut, royale) : un bourrelet autour du cou.
  if (cape.type === 'col-haut' || cape.type === 'royale') {
    const col = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, cape.type === 'royale' ? 0.03 : 0.022, 16, 40, Math.PI * 1.4),
      cape.type === 'royale'
        ? clothMaterial('laine', '#f1ece2', null, 3)
        : clothMaterial('laine', cape.color2, null, 3),
    );
    col.rotation.set(Math.PI / 2, 0, Math.PI * 0.8);
    col.position.set(0, neck.y - 0.02, neck.z - 0.005);
    col.castShadow = true;
    ctx.attach(col, 'spine_03');
  }
}
