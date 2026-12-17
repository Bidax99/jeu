// Éditeur de la phase « Pouvoirs » : 2 capacités et 2 emotes pour le défilé.
// Même disposition que l'éditeur d'apparence : onglets à gauche, scène au centre, réglages à droite.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  EFFECT_SHAPES,
  ELEMENT_COLORS,
  ELEMENTS,
  EMOTES,
  defaultCapacite,
  type Capacite,
  type CharacterData,
  type EffectShapeId,
  type ElementId,
  type EmoteId,
} from '@atelier/shared';
import { EMOTE_ICONS } from '../anim/library';
import { ColorControl, SliderControl } from '../editor/controls';
import { capaciteIcon } from './icon';
import { ELEMENT_ICONS, suggestName } from './names';
import { PowerStage, type PowerStageHandle } from './PowerStage';

type Tab = 0 | 1 | 'emotes';

/** Complète le personnage pour qu'il ait toujours 2 capacités et 2 emotes. */
export function withPowers(c: CharacterData): CharacterData {
  const caps = [...c.capacites];
  const defaults: [ElementId, EffectShapeId][] = [
    ['feu', 'projectile'],
    ['glace', 'bouclier'],
  ];
  while (caps.length < 2) {
    const [el, fo] = defaults[caps.length]!;
    caps.push({ ...defaultCapacite(el, fo), nom: suggestName(el, fo, 0) });
  }
  const emotes = [...c.emotes];
  for (const e of ['salut', 'victoire'] as EmoteId[]) if (emotes.length < 2 && !emotes.includes(e)) emotes.push(e);
  return { ...c, capacites: caps, emotes };
}

function randomCapacite(): Capacite {
  const el = ELEMENTS.ids[Math.floor(Math.random() * ELEMENTS.ids.length)]!;
  const fo = EFFECT_SHAPES.ids[Math.floor(Math.random() * EFFECT_SHAPES.ids.length)]!;
  return { ...defaultCapacite(el, fo), nom: suggestName(el, fo), intensite: 0.4 + Math.random() * 0.6, taille: 0.3 + Math.random() * 0.7 };
}

export function PowersEditor({ initial, onChange, header }: { initial: CharacterData; onChange?: (c: CharacterData) => void; header?: ReactNode }) {
  const [c, setC] = useState(() => withPowers(initial));
  const [tab, setTab] = useState<Tab>(0);
  const stage = useRef<PowerStageHandle>(null);

  useEffect(() => onChange?.(c), [c, onChange]);

  const setCap = (i: 0 | 1, patch: Partial<Capacite>) =>
    setC((prev) => ({ ...prev, capacites: prev.capacites.map((cap, j) => (j === i ? { ...cap, ...patch } : cap)) }));

  const toggleEmote = (id: EmoteId) => {
    stage.current?.playEmote(id);
    setC((prev) => {
      if (prev.emotes.includes(id)) return prev.emotes.length > 1 ? { ...prev, emotes: prev.emotes.filter((e) => e !== id) } : prev;
      // On garde les 2 derniers choix.
      return { ...prev, emotes: [...prev.emotes, id].slice(-2) };
    });
  };

  const cap = tab === 'emotes' ? null : c.capacites[tab]!;

  return (
    <div className="editor powers">
      <header className="editor__bar">{header}</header>

      <nav className="editor__tabs">
        {([0, 1] as const).map((i) => (
          <button key={i} className={tab === i ? 'tab tab--on' : 'tab'} onClick={() => setTab(i)}>
            <span className="tab__icon power-icon" dangerouslySetInnerHTML={{ __html: capaciteIcon(c.capacites[i]!, `tab${i}`) }} />
            <span>Capacité {i + 1}</span>
          </button>
        ))}
        <button className={tab === 'emotes' ? 'tab tab--on' : 'tab'} onClick={() => setTab('emotes')}>
          <span className="tab__icon">🎭</span>
          <span>Emotes</span>
        </button>
      </nav>

      <section className="editor__preview">
        <div className="preview-frame">
          <PowerStage ref={stage} character={c} className="preview-frame__view" />
        </div>
        <div className="emote-bar">
          {c.capacites.map((k, i) => (
            <button key={i} className="chip" onClick={() => stage.current?.playCapacite(k)}>
              ▶ {k.nom || `Capacité ${i + 1}`}
            </button>
          ))}
          {c.emotes.map((e) => (
            <button key={e} className="chip" onClick={() => stage.current?.playEmote(e)}>
              {EMOTE_ICONS[e]} {EMOTES.labels[e]}
            </button>
          ))}
        </div>
      </section>

      <aside className="editor__panel">
        {cap && tab !== 'emotes' ? (
          <>
            <div className="panel__head">
              <h2>Capacité {tab + 1}</h2>
              <button className="btn btn--small" onClick={() => setCap(tab, randomCapacite())}>
                🎲 Aléatoire
              </button>
            </div>
            <div className="power-card">
              <div className="power-card__icon" dangerouslySetInnerHTML={{ __html: capaciteIcon(cap, 'big') }} />
              <div className="power-card__text">
                <strong>{cap.nom || 'Sans nom'}</strong>
                <small>{cap.description || 'Ajoute une description…'}</small>
              </div>
              <button className="btn btn--primary btn--small" onClick={() => stage.current?.playCapacite(cap)}>
                ▶ Tester
              </button>
            </div>

            <div className="panel__section">
              <h3>Nom et description</h3>
              <label className="control">
                <span className="control__label">
                  Nom <small>{cap.nom.length} / 30</small>
                </span>
                <div className="input-row">
                  <input className="text-input" maxLength={30} value={cap.nom} placeholder="Ex. : Boule de feu" onChange={(e) => setCap(tab, { nom: e.target.value })} />
                  <button className="btn btn--small" title="Proposer un nom" onClick={() => setCap(tab, { nom: suggestName(cap.element, cap.forme) })}>
                    🎲
                  </button>
                </div>
              </label>
              <label className="control">
                <span className="control__label">
                  Description <small>{cap.description.length} / 80</small>
                </span>
                <textarea
                  className="text-input"
                  maxLength={80}
                  rows={2}
                  value={cap.description}
                  placeholder="Ce que fait ta capacité, en une phrase"
                  onChange={(e) => setCap(tab, { description: e.target.value.replace(/\n/g, ' ') })}
                />
              </label>
            </div>

            <div className="panel__section">
              <h3>Élément</h3>
              <div className="power-grid">
                {ELEMENTS.ids.map((el) => (
                  <button
                    key={el}
                    className={el === cap.element ? 'power-choice power-choice--on' : 'power-choice'}
                    onClick={() => {
                      // Changer d'élément remet ses couleurs (modifiables ensuite).
                      const [couleur1, couleur2] = ELEMENT_COLORS[el];
                      setCap(tab, { element: el, couleur1, couleur2 });
                    }}
                  >
                    <span className="power-choice__emoji">{ELEMENT_ICONS[el]}</span>
                    {ELEMENTS.labels[el]}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel__section">
              <h3>Forme</h3>
              <div className="power-grid">
                {EFFECT_SHAPES.ids.map((fo) => (
                  <button key={fo} className={fo === cap.forme ? 'power-choice power-choice--on' : 'power-choice'} onClick={() => setCap(tab, { forme: fo })}>
                    <span className="power-choice__icon" dangerouslySetInnerHTML={{ __html: capaciteIcon({ ...cap, forme: fo }, `f${fo}`) }} />
                    {EFFECT_SHAPES.labels[fo]}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel__section">
              <h3>Apparence de l’effet</h3>
              <ColorControl label="Couleur principale" value={cap.couleur1} palette={[...new Set(Object.values(ELEMENT_COLORS).map((p) => p[0]))]} onChange={(v) => setCap(tab, { couleur1: v })} />
              <ColorControl label="Couleur secondaire" value={cap.couleur2} palette={[...new Set(Object.values(ELEMENT_COLORS).map((p) => p[1]))]} onChange={(v) => setCap(tab, { couleur2: v })} />
              <SliderControl label="Intensité" value={cap.intensite} left="douce" right="explosive" onChange={(v) => setCap(tab, { intensite: v })} />
              <SliderControl label="Taille" value={cap.taille} left="petite" right="énorme" onChange={(v) => setCap(tab, { taille: v })} />
            </div>
          </>
        ) : (
          <>
            <div className="panel__head">
              <h2>Emotes du défilé</h2>
            </div>
            <p className="hint">Choisis 2 emotes : ton perso les jouera pendant le défilé (et tu pourras les lancer avec les touches 1 et 2 au salon).</p>
            <div className="emote-grid">
              {EMOTES.ids.map((id) => {
                const rank = c.emotes.indexOf(id);
                return (
                  <button key={id} className={rank >= 0 ? 'emote-card emote-card--on' : 'emote-card'} onClick={() => toggleEmote(id)}>
                    <span className="emote-card__icon">{EMOTE_ICONS[id]}</span>
                    <span>{EMOTES.labels[id]}</span>
                    {rank >= 0 && <span className="emote-card__rank">{rank + 1}</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
