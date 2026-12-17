// Les petits composants de réglage : vignettes cliquables, curseurs, nuanciers, interrupteurs.
import { memo, useEffect, useMemo, useState } from 'react';
import { addPoses, EXPRESSION_POSE, POSE_DATA, type CharacterData, type FocusArea } from '@atelier/shared';
import { getStylePack } from '../styles';
import { setAt } from './path';

/** Vignette : le personnage avec cette option, en gros plan. */
// Les vignettes utilisent la pose « droite » (sauf pour choisir la pose), pour bien voir le visage et la tenue.
const Thumb = memo(function Thumb(props: { character: CharacterData; focus: FocusArea; background: boolean; keepPose: boolean }) {
  const c = props.character;
  // Les vignettes sont des images (et non du SVG dans la page) : le navigateur les dessine bien plus vite.
  const src = useMemo(() => {
    const pose = props.keepPose ? undefined : addPoses(POSE_DATA.droite, EXPRESSION_POSE[c.face.mouth.expression]);
    const svg = getStylePack(c.style).render(c, { idPrefix: 't', focus: props.focus, background: props.background, pose, still: true });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [c, props.focus, props.background, props.keepPose]);
  return <img className="thumb__view" src={src} alt="" draggable={false} />;
});

export function ChoiceControl(props: {
  label: string;
  value: string;
  ids: readonly string[];
  labels: Record<string, string>;
  character: CharacterData;
  path: string;
  thumbs?: FocusArea;
  background?: boolean;
  onChange: (id: string) => void;
}) {
  const { path, thumbs } = props;
  // Pendant qu'on glisse un curseur, l'aperçu principal reste fluide :
  // les vignettes ne se mettent à jour qu'une fois le geste terminé.
  const character = useDebounced(props.character, 300);
  // Les personnages des vignettes ne changent que si le perso change.
  const variants = useMemo(
    () => (thumbs ? props.ids.map((id) => setAt(character, path, id)) : []),
    [thumbs, props.ids, character, path],
  );

  if (!thumbs) {
    return (
      <div className="control">
        <span className="control__label">{props.label}</span>
        <div className="chips">
          {props.ids.map((id) => (
            <button key={id} type="button" className={id === props.value ? 'chip chip--on' : 'chip'} onClick={() => props.onChange(id)}>
              {props.labels[id]}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="control">
      <span className="control__label">
        {props.label} <strong>{props.labels[props.value]}</strong>
      </span>
      <div className="thumbs">
        {props.ids.map((id, i) => (
          <button
            key={id}
            type="button"
            className={id === props.value ? 'thumb thumb--on' : 'thumb'}
            onClick={() => props.onChange(id)}
            title={props.labels[id]}
          >
            <Thumb character={variants[i]!} focus={thumbs} background={!!props.background} keepPose={path === 'scene.pose'} />
            <span className="thumb__label">{props.labels[id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SliderControl(props: { label: string; value: number; left: string; right: string; onChange: (v: number) => void }) {
  return (
    <label className="control">
      <span className="control__label">{props.label}</span>
      <div className="slider-row">
        <small>{props.left}</small>
        <input type="range" min={0} max={1} step={0.01} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} />
        <small>{props.right}</small>
      </div>
    </label>
  );
}

export function ColorControl(props: { label: string; value: string; palette: string[]; onChange: (v: string) => void }) {
  return (
    <div className="control">
      <span className="control__label">{props.label}</span>
      <div className="swatches">
        {props.palette.map((c) => (
          <button
            key={c}
            type="button"
            className={c.toLowerCase() === props.value.toLowerCase() ? 'swatch swatch--on' : 'swatch'}
            style={{ background: c }}
            onClick={() => props.onChange(c)}
            aria-label={c}
          />
        ))}
        {/* Couleur libre */}
        <label className="swatch swatch--custom" title="Autre couleur">
          <input type="color" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
          <span>+</span>
        </label>
      </div>
    </div>
  );
}

export function ToggleControl(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={props.value} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  );
}

/** Renvoie la valeur seulement quand elle n'a plus changé depuis `delay` millisecondes. */
function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
