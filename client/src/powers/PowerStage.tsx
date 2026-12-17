// Une « scène » : le personnage animé + un calque Canvas pour les effets des capacités.
// Sert dans l'éditeur de pouvoirs (bouton « Tester ») et pendant le défilé.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { Capacite, CharacterData, EmoteId } from '@atelier/shared';
import { CAST_ANIMATIONS, EMOTE_ANIMATIONS } from '../anim/library';
import { CharacterView, type CharacterViewHandle } from '../components/CharacterView';
import { sounds } from '../audio';
import { CapaciteEffect, type Anchors } from './effects';
import { capaciteSound } from './sounds';

export interface PowerStageHandle {
  playEmote: (id: EmoteId) => void;
  playCapacite: (cap: Capacite) => void;
  stopAll: () => void;
}

interface Props {
  character: CharacterData;
  className?: string;
  background?: boolean;
  /** Jouer les sons des capacités. */
  withSound?: boolean;
}

/** Rectangle qui englobe toutes les parties demandées, relatif à `origin`. */
function partRect(svg: SVGSVGElement, origin: DOMRect, part: string): DOMRect | null {
  let r: DOMRect | null = null;
  for (const g of svg.querySelectorAll<SVGGElement>(`g[data-part="${part}"]`)) {
    const b = g.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    r = r
      ? new DOMRect(Math.min(r.left, b.left), Math.min(r.top, b.top), Math.max(r.right, b.right) - Math.min(r.left, b.left), Math.max(r.bottom, b.bottom) - Math.min(r.top, b.top))
      : b;
  }
  return r ? new DOMRect(r.left - origin.left, r.top - origin.top, r.width, r.height) : null;
}

export const PowerStage = forwardRef<PowerStageHandle, Props>(function PowerStage({ character, className, background = true, withSound = true }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<CharacterViewHandle>(null);
  const effect = useRef<CapaciteEffect | null>(null);

  // Le canvas suit la taille de la scène (et la densité de pixels de l'écran).
  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(el.clientWidth * dpr);
      cv.height = Math.round(el.clientHeight * dpr);
    };
    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => () => effect.current?.stop(), []);

  const anchors = (): Anchors | null => {
    const el0 = box.current;
    // Style 3D : la scène donne directement la position des os à l'écran.
    const a3 = view.current?.anchors3d?.();
    if (a3 && el0) {
      const r = el0.getBoundingClientRect();
      return { ...a3, w: r.width, h: r.height };
    }
    const svg = view.current?.svgElement();
    const el = box.current;
    if (!svg || !el) return null;
    const origin = el.getBoundingClientRect();
    const hand = partRect(svg, origin, 'main-d');
    const torso = partRect(svg, origin, 'torse');
    const head = partRect(svg, origin, 'tete');
    const legs = partRect(svg, origin, 'jambe-d-bas');
    const legs2 = partRect(svg, origin, 'jambe-g-bas');
    if (!hand || !torso || !head) return null;
    const feetY = Math.max(legs?.bottom ?? torso.bottom, legs2?.bottom ?? torso.bottom);
    return {
      hand: [hand.x + hand.width / 2, hand.y + hand.height / 2],
      chest: [torso.x + torso.width / 2, torso.y + torso.height * 0.45],
      head: [head.x + head.width / 2, head.y + head.height / 2],
      feet: [torso.x + torso.width / 2, feetY],
      height: Math.max(80, feetY - head.top),
      w: origin.width,
      h: origin.height,
    };
  };

  useImperativeHandle(ref, () => ({
    playEmote: (id) => {
      view.current?.play(EMOTE_ANIMATIONS[id]);
    },
    playCapacite: (cap) => {
      effect.current?.stop();
      view.current?.play(CAST_ANIMATIONS[cap.forme]);
      if (canvas.current) effect.current = new CapaciteEffect(canvas.current, cap, character.style, anchors);
      if (withSound) capaciteSound(cap);
    },
    stopAll: () => effect.current?.stop(),
  }));

  void sounds;
  return (
    <div ref={box} className={`power-stage ${className ?? ''}`}>
      <CharacterView ref={view} character={character} animated background={background} className="power-stage__view" />
      <canvas ref={canvas} className="power-stage__fx" />
    </div>
  );
});
