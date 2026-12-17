// Affiche un personnage avec le pack de style choisi.
// Si `animated` est vrai, le moteur d'animation le fait respirer, cligner des yeux,
// et peut jouer des emotes (via la référence `ref.current.play(...)`).
import { forwardRef, memo, useEffect, useId, useImperativeHandle, useMemo, useRef } from 'react';
import { POSE_DATA, type AnimationData, type CharacterData, type FocusArea, type Pose } from '@atelier/shared';
import { CharacterAnimator } from '../anim/engine';
import { getStylePack } from '../styles';

export interface CharacterViewHandle {
  play: (anim: AnimationData) => void;
  /** Le SVG affiché (pour l'export PNG plus tard). */
  svgElement: () => SVGSVGElement | null;
}

interface Props {
  character: CharacterData;
  focus?: FocusArea;
  background?: boolean;
  animated?: boolean;
  /** Pose imposée (ex. pose neutre pour les vignettes). */
  pose?: Pose;
  className?: string;
}

const CharacterViewInner = forwardRef<CharacterViewHandle, Props>(function CharacterView(
  { character, focus = 'entier', background = true, animated = false, pose, className },
  ref,
) {
  // Identifiant unique pour que les dégradés de deux persos ne se mélangent pas.
  const idPrefix = 'p' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const box = useRef<HTMLDivElement>(null);
  const animator = useRef<CharacterAnimator | null>(null);

  const svg = useMemo(
    () => getStylePack(character.style).render(character, { idPrefix, focus, background, pose, still: !animated }),
    [character, idPrefix, focus, background, pose, animated],
  );

  useEffect(() => {
    if (!animated || !box.current) return;
    const el = box.current.querySelector('svg');
    if (!el) return;
    animator.current = new CharacterAnimator(el, POSE_DATA[character.scene.pose], character.face.mouth.expression);
    return () => {
      animator.current?.destroy();
      animator.current = null;
    };
  }, [svg, animated, character.scene.pose, character.face.mouth.expression]);

  useImperativeHandle(ref, () => ({
    play: (anim) => animator.current?.play(anim),
    svgElement: () => box.current?.querySelector('svg') ?? null,
  }));

  return <div ref={box} className={`character-view ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: svg }} />;
});

/** memo : on ne redessine que si les données changent vraiment. */
export const CharacterView = memo(CharacterViewInner);
