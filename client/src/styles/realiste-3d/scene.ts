// La scène 3D : moteur de rendu, lumières de studio, reflets, ombres douces et
// post-traitement (occlusion ambiante, halo lumineux, anticrénelage).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { CharacterData, FocusArea } from '@atelier/shared';

export interface Ambiance {
  top: string;
  bottom: string;
  ground: string;
  key: string;
  keyIntensity: number;
  fill: string;
  rimA: string;
  rimB: string;
  rimIntensity: number;
  env: number;
  exposure: number;
}

/** Une ambiance lumineuse par décor. */
export const AMBIANCES: Record<CharacterData['scene']['background'], Ambiance> = {
  studio: {
    top: '#5c6069', bottom: '#202227', ground: '#26272c', key: '#fff1e2', keyIntensity: 3.6,
    fill: '#c4d0ff', rimA: '#ffe2c4', rimB: '#bcd2ff', rimIntensity: 3, env: 0.14, exposure: 0.95,
  },
  prairie: {
    top: '#8fb4d9', bottom: '#d9c9a0', ground: '#4f6a34', key: '#ffe1b0', keyIntensity: 3.6,
    fill: '#a9c8ff', rimA: '#ffd28a', rimB: '#ffe9c9', rimIntensity: 3.5, env: 0.3, exposure: 0.85,
  },
  foret: {
    top: '#2c4a3a', bottom: '#0c1a12', ground: '#1f2b17', key: '#ffe7b8', keyIntensity: 3,
    fill: '#7fbf9a', rimA: '#d6ff9e', rimB: '#7fe0c0', rimIntensity: 4, env: 0.22, exposure: 0.9,
  },
  chateau: {
    top: '#4a3c36', bottom: '#15100e', ground: '#2b2420', key: '#ffd29a', keyIntensity: 3.4,
    fill: '#8a9cc9', rimA: '#ffb066', rimB: '#ffcf8a', rimIntensity: 4.5, env: 0.22, exposure: 0.9,
  },
  nuit: {
    top: '#16204a', bottom: '#05060f', ground: '#0f1324', key: '#c8d6ff', keyIntensity: 2.6,
    fill: '#4a5cff', rimA: '#8fb0ff', rimB: '#c9a8ff', rimIntensity: 5, env: 0.18, exposure: 1,
  },
  neon: {
    top: '#2a0f3d', bottom: '#07040f', ground: '#120a1c', key: '#ffe6f4', keyIntensity: 2.6,
    fill: '#4ad7ff', rimA: '#ff3fb4', rimB: '#3fd2ff', rimIntensity: 7, env: 0.2, exposure: 1,
  },
};

/** Fond en dégradé vertical + léger halo derrière le personnage. */
function backdrop(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(40, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
      void main(){ float t = smoothstep(-0.15, 0.6, vP.y); vec3 c = mix(bottom, top, t);
        float halo = pow(max(0.0, vP.z), 8.0) * smoothstep(-0.2, 0.3, vP.y) * 0.12;
        gl_FragColor = vec4(c * (1.0 + halo), 1.0); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;
  return mesh;
}

/** Vignette douce et léger grain de film. */
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.35 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uVignette; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.85, d);
      c.rgb += (h(vUv * 800.0) - 0.5) * 0.012;
      gl_FragColor = c; }`,
};

/** Environnements lumineux (photos HDR à 360°, Poly Haven, CC0), chargés une fois. */
const hdrCache = new Map<string, Promise<THREE.DataTexture>>();
export function loadHdr(name: string): Promise<THREE.DataTexture> {
  let p = hdrCache.get(name);
  if (!p) {
    p = new HDRLoader().loadAsync(`/hdri/${name}.hdr`).then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      return t;
    });
    hdrCache.set(name, p);
  }
  return p;
}

export interface ViewerOptions {
  /** Qualité : « haute » active l'occlusion ambiante et l'anticrénelage multi-échantillons. */
  quality?: 'haute' | 'normale';
  /** Taille fixe en pixels (rendu hors écran pour les vignettes) au lieu de suivre le conteneur. */
  fixedSize?: [number, number];
}

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 0.05, 100);
  readonly stage = new THREE.Group();
  private composer: EffectComposer;
  private gtao: GTAOPass | null = null;
  private bloom: UnrealBloomPass;
  private finish: ShaderPass;
  private sky: THREE.Mesh;
  private floor: THREE.Mesh;
  private key: THREE.DirectionalLight;
  private fill: THREE.DirectionalLight;
  private rimA: THREE.SpotLight;
  private rimB: THREE.SpotLight;
  private envTex: THREE.Texture;
  private resizeObs: ResizeObserver | null = null;
  private fixed: [number, number] | null;
  private raf = 0;
  private lastTime = performance.now();
  /** Appelée à chaque image (animation). */
  onFrame: ((dt: number, time: number) => void) | null = null;
  readonly target = new THREE.Vector3(0, 1, 0);

  constructor(
    readonly container: HTMLElement,
    opts: ViewerOptions = {},
  ) {
    const quality = opts.quality ?? 'haute';
    const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
    r.setPixelRatio(opts.fixedSize ? 1 : Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.style.display = 'block';
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    container.appendChild(r.domElement);
    this.renderer = r;

    // Reflets : une pièce éclairée générée par le code (pas de fichier HDR à télécharger).
    const pmrem = new THREE.PMREMGenerator(r);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;

    this.sky = backdrop();
    this.scene.add(this.sky);
    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 64).rotateX(-Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: '#222', roughness: 0.85 }),
    );
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // Éclairage « trois points » de studio photo.
    this.key = new THREE.DirectionalLight('#fff', 3);
    this.key.position.set(2.4, 2.8, 1.9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0002;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 4;
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -1.4;
    sc.right = sc.top = 1.4;
    sc.near = 0.5;
    sc.far = 8;
    this.key.target = new THREE.Object3D();
    this.key.target.position.set(0, 0.9, 0);
    this.scene.add(this.key, this.key.target);
    this.fill = new THREE.DirectionalLight('#fff', 0.6);
    this.fill.position.set(-2.5, 1.4, 2);
    this.scene.add(this.fill);
    const rim = (x: number) => {
      const s = new THREE.SpotLight('#fff', 30, 12, 0.5, 0.8, 2);
      s.position.set(x, 2.6, -2.4);
      s.target.position.set(0, 1.2, 0);
      this.scene.add(s, s.target);
      return s;
    };
    this.rimA = rim(-1.8);
    this.rimB = rim(1.9);
    this.scene.add(this.stage);

    // Post-traitement.
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: quality === 'haute' ? 4 : 0,
    });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (quality === 'haute') {
      this.gtao = new GTAOPass(this.scene, this.camera, 1, 1);
      this.gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.5, thickness: 1, scale: 1 });
      this.gtao.blendIntensity = 0.85;
      this.composer.addPass(this.gtao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.08, 0.4, 1.2);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FinishShader);
    this.composer.addPass(this.finish);

    this.fixed = opts.fixedSize ?? null;
    if (!this.fixed) {
      this.resizeObs = new ResizeObserver(() => this.resize());
      this.resizeObs.observe(container);
    }
    this.resize();
  }

  private envName = '';
  private envMaps = new Map<string, THREE.Texture>();

  /** Charge l'éclairage HDR du décor (à attendre avant une image fixe). */
  async loadAmbiance(name: CharacterData['scene']['background']) {
    if (this.envMaps.has(name)) return;
    const hdr = await loadHdr(name);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMaps.set(name, pmrem.fromEquirectangular(hdr).texture);
    pmrem.dispose();
    if (this.envName === name) this.scene.environment = this.envMaps.get(name)!;
  }

  setAmbiance(name: CharacterData['scene']['background']) {
    const a = AMBIANCES[name] ?? AMBIANCES.studio;
    this.envName = name;
    const env = this.envMaps.get(name);
    if (env) this.scene.environment = env;
    else void this.loadAmbiance(name).catch(() => undefined);
    const u = (this.sky.material as THREE.ShaderMaterial).uniforms;
    u.top.value.set(a.top);
    u.bottom.value.set(a.bottom);
    (this.floor.material as THREE.MeshPhysicalMaterial).color.set(a.ground);
    this.scene.fog = new THREE.Fog(a.bottom, 6, 30);
    this.key.color.set(a.key);
    this.key.intensity = a.keyIntensity;
    this.fill.color.set(a.fill);
    this.fill.intensity = a.keyIntensity * 0.12;
    this.rimA.color.set(a.rimA);
    this.rimB.color.set(a.rimB);
    this.rimA.intensity = this.rimB.intensity = a.rimIntensity * 5;
    this.scene.environmentIntensity = a.env;
    this.renderer.toneMappingExposure = a.exposure;
  }

  /** Cadre la caméra sur une zone du personnage. */
  frame(focus: FocusArea, marks: { eyes: THREE.Vector3; top: number; chest: THREE.Vector3 }, aspect = this.camera.aspect) {
    const h = marks.top;
    let center: THREE.Vector3;
    let height: number;
    switch (focus) {
      case 'visage':
        center = marks.eyes.clone().add(new THREE.Vector3(0, -0.02, 0));
        height = 0.32;
        break;
      case 'buste':
        center = new THREE.Vector3(0, marks.chest.y + 0.12, 0);
        height = 0.85;
        break;
      case 'jambes':
        center = new THREE.Vector3(0, h * 0.3, 0);
        height = h * 0.65;
        break;
      case 'pieds':
        center = new THREE.Vector3(0, 0.12, 0);
        height = 0.5;
        break;
      default:
        center = new THREE.Vector3(0, h * 0.5, 0);
        height = h * 1.18;
    }
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitH = height / 2 / Math.tan(fov / 2);
    const fitW = (height * 0.55) / aspect / Math.tan(fov / 2);
    const dist = Math.max(fitH, fitW);
    this.target.copy(center);
    this.camera.position.set(center.x + dist * 0.12, center.y + dist * 0.03, center.z + dist);
    this.camera.lookAt(center);
  }

  /** Change la taille fixe (rendu hors écran). */
  setFixedSize(w: number, h: number) {
    this.fixed = [w, h];
    this.resize();
  }

  /** Affiche ou masque le décor (fond et sol). Sans décor, le fond est transparent. */
  setBackground(visible: boolean) {
    this.sky.visible = visible;
    this.floor.visible = visible;
    this.finish.uniforms.uVignette.value = visible ? 0.35 : 0;
  }

  resize() {
    const w = Math.max(1, this.fixed ? this.fixed[0] : this.container.clientWidth);
    const h = Math.max(1, this.fixed ? this.fixed[1] : this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.onFrame?.(dt, now / 1000);
    this.finish.uniforms.uTime.value = (now / 1000) % 10;
    this.composer.render(dt);
  }

  start() {
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.render();
    };
    cancelAnimationFrame(this.raf);
    loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.stop();
    this.resizeObs?.disconnect();
    this.composer.dispose();
    this.envTex.dispose();
    for (const t of this.envMaps.values()) t.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
