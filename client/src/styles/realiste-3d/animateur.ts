// Animation du personnage 3D : la même logique que le moteur 2D (anim/engine.ts),
// mais le résultat pilote les os et les expressions du modèle 3D.
import {
  addPoses,
  blendPoses,
  POSE_DATA,
  sampleAnimation,
  type AnimationData,
  type ExpressionId,
  type EyeState,
  type Pose,
  type RigPart,
} from '@atelier/shared';
import type { Poser } from './pose3d';

export class Animator3D {
  private current: { anim: AnimationData; start: number; onEnd?: () => void } | null = null;
  private nextBlink = 0;
  private blinkStart = -1;
  private readonly startTime = performance.now();

  constructor(
    private poser: Poser,
    private basePose: Pose,
    private expression: ExpressionId,
    private idle = true,
  ) {
    this.nextBlink = performance.now() + 1500;
  }

  setBase(pose: Pose, expression: ExpressionId) {
    this.basePose = pose;
    this.expression = expression;
  }

  play(anim: AnimationData, onEnd?: () => void) {
    this.current = { anim, start: performance.now(), onEnd };
  }

  get isPlaying() {
    return this.current !== null;
  }

  /** Calcule et applique la pose de l'instant `now` (ms). */
  update(now = performance.now()) {
    let pose = this.basePose;
    let mouth: ExpressionId = this.expression;
    let eyes: EyeState = 'ouverts';
    let blink = 0;

    if (this.idle) {
      const t = (now - this.startTime) / 1000;
      const breath = Math.sin(t * 2.2);
      pose = addPoses(pose, {
        torse: { r: breath * 0.4 },
        tete: { r: Math.sin(t * 0.9) * 1.5 },
        cou: { r: Math.sin(t * 0.7 + 1) * 0.8 },
        'bras-d-haut': { r: breath * 1 },
        'bras-g-haut': { r: breath * 1 },
      });
      // Clignement doux (fermeture puis ouverture en 150 ms).
      if (now > this.nextBlink) {
        this.blinkStart = now;
        this.nextBlink = now + 2200 + Math.random() * 3200;
      }
      const b = (now - this.blinkStart) / 150;
      if (b >= 0 && b <= 1) blink = Math.sin(b * Math.PI);
    }

    if (this.current) {
      const { anim, start } = this.current;
      const t = Math.min(1, (now - start) / anim.duration);
      const sample = sampleAnimation(anim, t);
      const parts = Object.keys(anim.tracks) as RigPart[];
      const animated = addPoses(POSE_DATA.droite, sample.pose);
      const fade = anim.loop ? 1 : Math.min(1, t / 0.12, (1 - t) / 0.12);
      pose = blendPoses(pose, animated, Math.max(0, fade), parts);
      if (sample.mouth) mouth = sample.mouth;
      if (sample.eyes) eyes = sample.eyes;
      if (t >= 1) {
        const done = this.current.onEnd;
        if (anim.loop) this.current = { ...this.current, start: now };
        else this.current = null;
        done?.();
      }
    }
    this.poser.apply(pose);
    this.poser.setExpression(mouth, eyes, blink);
  }
}
