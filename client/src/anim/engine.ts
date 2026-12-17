// Moteur d'animation commun à tous les styles.
//
// Il prend le SVG produit par un pack de style, repère les groupes data-part="..."
// et, à chaque image (60 fois par seconde), calcule et applique leur transformation :
//   pose de base + respiration/clignements + animation en cours.
// Il gère aussi l'expression du visage (variantes data-mouth / data-eyes)
// et les petits effets (cœurs, étoiles, gouttes...).
import {
  addPoses,
  blendPoses,
  computeWorldMatrices,
  POSE_DATA,
  EXPRESSION_POSE,
  matrixToSvg,
  sampleAnimation,
  type AnimationData,
  type EffectKey,
  type ExpressionId,
  type EyeState,
  type Pose,
  type RigPart,
} from '@atelier/shared';
import { spawnEffect, type LiveEffect } from './effects';

export class CharacterAnimator {
  private parts = new Map<RigPart, SVGGElement[]>();
  private pivots: Partial<Record<RigPart, [number, number]>> = {};
  private mouths: SVGGElement[];
  private eyes: Record<'d' | 'g', SVGGElement[]>;
  private frame = 0;
  private current: { anim: AnimationData; start: number; onEnd?: () => void; firedEffects: Set<EffectKey> } | null = null;
  private effects: LiveEffect[] = [];
  private effectLayer: SVGGElement;
  private nextBlink = 0;
  private blinkUntil = 0;
  private shownMouth: string | null = null;
  private shownEyes: string | null = null;
  private readonly startTime = performance.now();

  constructor(
    svg: SVGSVGElement,
    private basePose: Pose,
    private expression: ExpressionId,
    private options: { idle?: boolean } = {},
  ) {
    for (const g of svg.querySelectorAll<SVGGElement>('g[data-part]')) {
      const part = g.dataset.part as RigPart;
      if (!this.parts.has(part)) this.parts.set(part, []);
      this.parts.get(part)!.push(g);
      const [x, y] = (g.dataset.pivot ?? '0 0').split(' ').map(Number);
      this.pivots[part] = [x!, y!];
    }
    this.mouths = [...svg.querySelectorAll<SVGGElement>('g[data-mouth]')];
    this.eyes = {
      d: [...svg.querySelectorAll<SVGGElement>('g[data-eye="d"] > g[data-eyestate]')],
      g: [...svg.querySelectorAll<SVGGElement>('g[data-eye="g"] > g[data-eyestate]')],
    };
    // Calque des effets, rattaché à la tête pour qu'ils suivent ses mouvements.
    this.effectLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.effectLayer.setAttribute('class', 'effects');
    svg.appendChild(this.effectLayer);
    this.scheduleBlink(performance.now());
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Change la pose de repos (ex. quand le joueur choisit une autre pose). */
  setBase(pose: Pose, expression: ExpressionId) {
    this.basePose = pose;
    this.expression = expression;
  }

  /** Joue une animation (emote). La précédente est interrompue. */
  play(anim: AnimationData, onEnd?: () => void) {
    this.current = { anim, start: performance.now(), onEnd, firedEffects: new Set() };
  }

  get isPlaying() {
    return this.current !== null;
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.effectLayer.remove();
  }

  private scheduleBlink(now: number) {
    this.nextBlink = now + 2200 + Math.random() * 3200;
  }

  private tick = (now: number) => {
    let pose = this.basePose;
    let mouth: ExpressionId = this.expression;
    let eyes: EyeState = 'ouverts';

    // 1. Vie au repos : respiration et léger balancement.
    if (this.options.idle !== false) {
      const t = (now - this.startTime) / 1000;
      const breath = Math.sin(t * 2.2);
      pose = addPoses(pose, {
        torse: { sy: 1 + breath * 0.012 },
        tete: { y: breath * 0.8, r: Math.sin(t * 0.9) * 1.2 },
        'bras-d-haut': { r: breath * 1.2 },
        'bras-g-haut': { r: breath * 1.2 },
        'aile-d': { r: Math.sin(t * 3) * 4 },
        'aile-g': { r: Math.sin(t * 3) * 4 },
        queue: { r: Math.sin(t * 1.7) * 6 },
        cape: { sy: 1 + Math.sin(t * 1.3) * 0.01 },
      });
      // Clignement des yeux
      if (now > this.nextBlink) {
        this.blinkUntil = now + 130;
        this.scheduleBlink(now);
      }
      if (now < this.blinkUntil) eyes = 'fermes';
    }

    // 2. Animation en cours
    let expressionPose = EXPRESSION_POSE[mouth];
    if (this.current) {
      const { anim, start } = this.current;
      const t = Math.min(1, (now - start) / anim.duration);
      const sample = sampleAnimation(anim, t);
      // Les parties animées partent de la pose « droite » (et non de la pose choisie),
      // avec un fondu au début et à la fin pour passer en douceur d'une pose à l'autre.
      const parts = Object.keys(anim.tracks) as RigPart[];
      const animated = addPoses(POSE_DATA.droite, sample.pose);
      const fade = anim.loop ? 1 : Math.min(1, t / 0.12, (1 - t) / 0.12);
      pose = blendPoses(pose, animated, Math.max(0, fade), parts);
      if (sample.mouth) {
        mouth = sample.mouth;
        expressionPose = EXPRESSION_POSE[mouth];
      }
      if (sample.eyes) eyes = sample.eyes;
      for (const fx of anim.effects ?? []) {
        if (t >= fx.t && !this.current.firedEffects.has(fx)) {
          this.current.firedEffects.add(fx);
          this.effects.push(spawnEffect(this.effectLayer, fx.effect, this.pivots, fx.length * anim.duration, now));
        }
      }
      if (t >= 1) {
        const done = this.current.onEnd;
        if (anim.loop) this.current = { ...this.current, start: now, firedEffects: new Set() };
        else this.current = null;
        done?.();
      }
    }
    pose = addPoses(pose, expressionPose);

    // 3. Appliquer les transformations
    const world = computeWorldMatrices(this.pivots, pose);
    for (const [part, groups] of this.parts) {
      const m = matrixToSvg(world[part]);
      for (const g of groups) g.setAttribute('transform', m);
    }
    // Les effets suivent la tête
    this.effectLayer.setAttribute('transform', matrixToSvg(world.tete));

    // 4. Expression (seulement si elle change, pour ne pas toucher au DOM inutilement)
    if (mouth !== this.shownMouth) {
      for (const g of this.mouths) g.setAttribute('display', g.dataset.mouth === mouth ? 'inline' : 'none');
      this.shownMouth = mouth;
    }
    if (eyes !== this.shownEyes) {
      const stateFor = (side: 'd' | 'g'): string => (eyes === 'clin' ? (side === 'g' ? 'fermes' : 'ouverts') : eyes);
      for (const side of ['d', 'g'] as const) {
        const want = stateFor(side);
        for (const g of this.eyes[side]) g.setAttribute('display', g.dataset.eyestate === want ? 'inline' : 'none');
      }
      this.shownEyes = eyes;
    }

    // 5. Effets
    this.effects = this.effects.filter((fx) => fx.update(now));

    this.frame = requestAnimationFrame(this.tick);
  };
}
