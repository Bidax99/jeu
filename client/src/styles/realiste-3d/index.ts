// Pack de style « Réaliste 3D » : personnage en 3D temps réel (Three.js).
//
// Contrairement aux packs 2D, il ne renvoie pas une image SVG mais se « monte » dans un
// élément de la page (mount) et peut fabriquer des images fixes (snapshot) pour les
// vignettes, la galerie et l'export PNG. Si le navigateur ne sait pas faire de 3D (WebGL),
// on retombe sur le dessin Semi-réaliste.
import {
  addPoses,
  EXPRESSION_POSE,
  POSE_DATA,
  type AnimationData,
  type CharacterData,
  type FocusArea,
  type Pose,
  type StylePack,
} from '@atelier/shared';
import * as THREE from 'three';
import { semiRealistePack } from '../semi-realiste';
import { SEMI_PALETTES } from '../semi-realiste/palettes';
import { Animator3D } from './animateur';
import { buildCharacter, type Character3D } from './personnage';
import { Poser } from './pose3d';
import { Viewer } from './scene';

export interface Anchors3D {
  hand: [number, number];
  chest: [number, number];
  head: [number, number];
  feet: [number, number];
  height: number;
}

export interface MountOptions {
  focus?: FocusArea;
  background?: boolean;
  animated?: boolean;
  pose?: Pose;
}

export interface Mounted3D {
  update(c: CharacterData, opts?: MountOptions): void;
  play(anim: AnimationData): void;
  /** Positions à l'écran (pixels, relatives au conteneur) de la main, du torse, de la tête, des pieds. */
  anchors(): Anchors3D | null;
  destroy(): void;
}

export interface StylePack3D extends StylePack {
  kind: '3d';
  mount(container: HTMLElement, c: CharacterData, opts?: MountOptions): Mounted3D;
  snapshot(c: CharacterData, opts?: MountOptions & { width?: number; height?: number }): Promise<string>;
}

export function is3D(pack: StylePack): pack is StylePack3D {
  return (pack as Partial<StylePack3D>).kind === '3d';
}

let webgl: boolean | null = null;
/** Le navigateur sait-il afficher de la 3D ? */
export function webglAvailable(): boolean {
  if (webgl === null) {
    try {
      webgl = !!document.createElement('canvas').getContext('webgl2');
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

function basePose(c: CharacterData, pose?: Pose): Pose {
  return pose ?? addPoses(POSE_DATA[c.scene.pose], EXPRESSION_POSE[c.face.mouth.expression]);
}

/** Construit les personnages un par un (et garde le dernier si plusieurs demandes s'enchaînent). */
function makeBuilder() {
  let token = 0;
  return async (c: CharacterData): Promise<Character3D | null> => {
    const mine = ++token;
    const ch = await buildCharacter(c);
    if (mine !== token) {
      ch.dispose();
      return null;
    }
    return ch;
  };
}

function mount(container: HTMLElement, first: CharacterData, firstOpts: MountOptions = {}): Mounted3D {
  const viewer = new Viewer(container, { quality: 'haute' });
  let opts = { ...firstOpts };
  let c = first;
  let ch: Character3D | null = null;
  let poser: Poser | null = null;
  let animator: Animator3D | null = null;
  let pending: AnimationData | null = null;
  const build = makeBuilder();
  let destroyed = false;
  let rotY = 0;
  let timer = 0;

  const apply = async () => {
    const next = await build(c);
    if (!next || destroyed) return next?.dispose();
    if (ch) {
      viewer.stage.remove(ch.root);
      ch.dispose();
    }
    ch = next;
    ch.root.rotation.y = rotY;
    viewer.stage.add(ch.root);
    poser = new Poser(ch);
    const old = animator;
    animator = new Animator3D(poser, basePose(c, opts.pose), c.face.mouth.expression, opts.animated !== false);
    if (old?.isPlaying && pending) animator.play(pending);
    animator.update();
    viewer.setAmbiance(c.scene.background);
    viewer.setBackground(opts.background !== false);
    viewer.frame(opts.focus ?? 'entier', ch.marks);
    if (opts.animated === false) viewer.render();
  };

  viewer.onFrame = () => animator?.update();
  if (opts.animated !== false) viewer.start();
  void apply();

  // Faire tourner le personnage en le « glissant » avec la souris ou le doigt.
  let drag: { x: number; rot: number } | null = null;
  const el = viewer.renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.style.cursor = 'grab';
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, rot: rotY };
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    rotY = drag.rot + ((e.clientX - drag.x) / Math.max(200, el.clientWidth)) * Math.PI * 2;
    if (ch) ch.root.rotation.y = rotY;
  };
  const up = () => (drag = null);
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  return {
    update(next, nextOpts) {
      const shapeChanged = JSON.stringify({ ...next, scene: 0 }) !== JSON.stringify({ ...c, scene: 0 });
      c = next;
      if (nextOpts) opts = { ...opts, ...nextOpts };
      viewer.setAmbiance(c.scene.background);
      viewer.setBackground(opts.background !== false);
      if (ch) viewer.frame(opts.focus ?? 'entier', ch.marks);
      animator?.setBase(basePose(c, opts.pose), c.face.mouth.expression);
      // On reconstruit le personnage (après une courte pause si les réglages bougent vite).
      if (shapeChanged) {
        clearTimeout(timer);
        timer = window.setTimeout(() => void apply(), 120);
      }
    },
    play(anim) {
      pending = anim;
      animator?.play(anim, () => (pending = null));
    },
    anchors() {
      if (!ch) return null;
      ch.root.updateMatrixWorld(true);
      const w = el.clientWidth;
      const h = el.clientHeight;
      const proj = (o: THREE.Object3D, offset = new THREE.Vector3()): [number, number] => {
        const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).add(offset).project(viewer.camera);
        return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
      };
      const hand = proj(ch.bones['hand_r']);
      const chest = proj(ch.bones['spine_03']);
      const head = proj(ch.bones['head'], new THREE.Vector3(0, 0.1, 0));
      const feet = proj(ch.bones['Root']);
      return { hand, chest, head, feet, height: Math.max(80, feet[1] - head[1] + 40) };
    },
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      ch?.dispose();
      viewer.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Images fixes : un seul moteur 3D caché, partagé, qui fabrique les images une par une.
// ---------------------------------------------------------------------------

let snapViewer: Viewer | null = null;
let queue: Promise<unknown> = Promise.resolve();
const cache = new Map<string, Promise<string>>();

function snapshot(c: CharacterData, o: MountOptions & { width?: number; height?: number } = {}): Promise<string> {
  const width = o.width ?? 400;
  const height = o.height ?? 560;
  const key = JSON.stringify([c, o.focus, o.background, o.pose, width, height]);
  const hit = cache.get(key);
  if (hit) return hit;
  const job = queue.then(async () => {
    if (!snapViewer) {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden';
      document.body.appendChild(box);
      snapViewer = new Viewer(box, { quality: 'normale', fixedSize: [width, height] });
    }
    const v = snapViewer;
    v.setFixedSize(width, height);
    const ch = await buildCharacter(c);
    try {
      v.stage.add(ch.root);
      const poser = new Poser(ch);
      poser.apply(basePose(c, o.pose));
      poser.setExpression(c.face.mouth.expression);
      v.setAmbiance(c.scene.background);
      v.setBackground(o.background !== false);
      v.frame(o.focus ?? 'entier', ch.marks, width / height);
      v.render();
      return v.renderer.domElement.toDataURL('image/png');
    } finally {
      v.stage.remove(ch.root);
      ch.dispose();
    }
  });
  queue = job.catch(() => undefined);
  cache.set(key, job);
  // On garde les 150 dernières images.
  if (cache.size > 150) cache.delete(cache.keys().next().value!);
  job.catch(() => cache.delete(key));
  return job;
}

export const realiste3dPack: StylePack3D = {
  id: 'realiste-3d',
  kind: '3d',
  name: 'Réaliste 3D',
  description: 'Personnage en 3D temps réel : peau, cheveux et tissus réalistes, lumière de studio.',
  palettes: SEMI_PALETTES,
  // Dessin de secours (sans 3D) : le style Semi-réaliste.
  render: (c, options) => semiRealistePack.render(c, options),
  mount,
  snapshot,
};
