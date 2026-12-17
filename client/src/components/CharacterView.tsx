// Affiche un personnage avec le pack de style choisi.
// Si `animated` est vrai, le moteur d'animation le fait respirer, cligner des yeux,
// et peut jouer des emotes (via la référence `ref.current.play(...)`).
//
// Style 3D : une vue animée ouvre une vraie scène 3D ; une vue fixe (vote, galerie,
// petits avatars) affiche une image calculée une fois, pour ne pas ouvrir des dizaines
// de scènes 3D en même temps.
import { forwardRef, memo, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { POSE_DATA, type AnimationData, type CharacterData, type FocusArea, type Pose } from '@atelier/shared';
import { CharacterAnimator } from '../anim/engine';
import { getStylePack } from '../styles';
import { is3D, webglAvailable, type Anchors3D, type Mounted3D, type StylePack3D } from '../styles/realiste-3d';

export interface CharacterViewHandle {
  play: (anim: AnimationData) => void;
  /** Le SVG affiché (pour l'export PNG plus tard). */
  svgElement: () => SVGSVGElement | null;
  /** Style 3D : positions à l'écran de la main, du torse… (pour les effets des pouvoirs). */
  anchors3d?: () => Anchors3D | null;
}

interface Props {
  character: CharacterData;
  focus?: FocusArea;
  background?: boolean;
  animated?: boolean;
  /** Pose imposée (ex. pose neutre pour les vignettes). */
  pose?: Pose;
  className?: string;
  /** Style 3D : forcer une image fixe même si la vue est animée (petits avatars). */
  still3d?: boolean;
}

const CharacterViewInner = forwardRef<CharacterViewHandle, Props>(function CharacterView(props, ref) {
  const pack = getStylePack(props.character.style);
  if (is3D(pack) && webglAvailable()) {
    return props.animated && !props.still3d ? (
      <Live3D ref={ref} pack={pack} {...props} />
    ) : (
      <Still3D ref={ref} pack={pack} {...props} />
    );
  }
  return <Svg2D ref={ref} {...props} />;
});

const Svg2D = forwardRef<CharacterViewHandle, Props>(function Svg2D(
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

/** Scène 3D animée (éditeur, défilé, pouvoirs). */
const Live3D = forwardRef<CharacterViewHandle, Props & { pack: StylePack3D }>(function Live3D(
  { pack, character, focus = 'entier', background = true, pose, className },
  ref,
) {
  const box = useRef<HTMLDivElement>(null);
  const mounted = useRef<Mounted3D | null>(null);

  useEffect(() => {
    mounted.current = pack.mount(box.current!, character, { focus, background, pose, animated: true });
    return () => {
      mounted.current?.destroy();
      mounted.current = null;
    };
    // La scène est créée une seule fois ; les changements passent par update() ci-dessous.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack]);

  useEffect(() => {
    mounted.current?.update(character, { focus, background, pose });
  }, [character, focus, background, pose]);

  useImperativeHandle(ref, () => ({
    play: (anim) => mounted.current?.play(anim),
    svgElement: () => null,
    anchors3d: () => mounted.current?.anchors() ?? null,
  }));

  return <div ref={box} className={`character-view character-view--3d ${className ?? ''}`} />;
});

/** Image fixe calculée par le moteur 3D. */
const Still3D = forwardRef<CharacterViewHandle, Props & { pack: StylePack3D }>(function Still3D(
  { pack, character, focus = 'entier', background = true, pose, className },
  ref,
) {
  const [src, setSrc] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    let alive = true;
    pack
      .snapshot(character, { focus, background, pose, width: 400, height: 560 })
      .then((url) => alive && setSrc(url))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pack, character, focus, background, pose]);

  useImperativeHandle(ref, () => ({
    // Sur une image fixe, une emote fait juste sautiller le personnage.
    play: () => setBump((b) => b + 1),
    svgElement: () => null,
  }));

  return (
    <div className={`character-view character-view--3d ${className ?? ''}`}>
      {src ? (
        <img key={bump} className={bump ? 'still3d still3d--bump' : 'still3d'} src={src} alt="" draggable={false} />
      ) : (
        <div className="still3d__wait" aria-label="Chargement du personnage 3D" />
      )}
    </div>
  );
});

/** memo : on ne redessine que si les données changent vraiment. */
export const CharacterView = memo(CharacterViewInner);
