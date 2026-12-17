// L'éditeur de personnage : aperçu au centre, onglets à gauche, réglages à droite.
// Il sert en solo (page Atelier) et servira pendant les manches (étape 3).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { STYLE_IDS, STYLE_NAMES, type CharacterData, type StyleId } from '@atelier/shared';
import { ALL_EMOTES, EMOTE_ICONS } from '../anim/library';
import { CharacterView, type CharacterViewHandle } from '../components/CharacterView';
import { getStylePack, STYLE_PACKS } from '../styles';
import { ChoiceControl, ColorControl, SliderControl, ToggleControl } from './controls';
import { getAt, setAt } from './path';
import { randomizeAll, randomizeTab } from './random';
import { LIP_COLORS, TABS, type Control, type TabId } from './tabs';
import { useHistory } from './useHistory';

interface EditorProps {
  initial: CharacterData;
  /** Appelé à chaque modification (pour sauvegarder, ou envoyer au serveur). */
  onChange?: (c: CharacterData) => void;
  /** Styles que le joueur peut choisir (tous par défaut). */
  allowedStyles?: readonly StyleId[];
  /** Contenu ajouté dans la barre du haut (minuteur, thème...). */
  header?: ReactNode;
}

export function Editor({ initial, onChange, allowedStyles = STYLE_IDS, header }: EditorProps) {
  const history = useHistory(initial);
  const c = history.value;
  const [tab, setTab] = useState<TabId>('visage');
  const [zoom, setZoom] = useState(false);
  const preview = useRef<CharacterViewHandle>(null);
  const pack = getStylePack(c.style);

  useEffect(() => onChange?.(c), [c, onChange]);

  // Raccourcis clavier : Ctrl+Z (annuler), Ctrl+Y ou Ctrl+Maj+Z (rétablir)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        history.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        history.redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history]);

  const update = useCallback((path: string, value: unknown, merge = false) => history.set(setAt(history.value, path, value), merge ? path : undefined), [history]);

  const current = TABS.find((t) => t.id === tab)!;

  const renderControl = (ctrl: Control) => {
    const value = getAt(c, ctrl.path);
    switch (ctrl.kind) {
      case 'choice':
        return (
          <ChoiceControl
            key={ctrl.path}
            label={ctrl.label}
            value={value as string}
            ids={ctrl.only ?? ctrl.options.ids}
            labels={ctrl.options.labels}
            character={c}
            path={ctrl.path}
            thumbs={ctrl.thumbs}
            background={ctrl.background}
            onChange={(v) => update(ctrl.path, v)}
          />
        );
      case 'slider':
        return <SliderControl key={ctrl.path} label={ctrl.label} value={(value as number | undefined) ?? 0.5} left={ctrl.left} right={ctrl.right} onChange={(v) => update(ctrl.path, v, true)} />;
      case 'color':
        return (
          <ColorControl
            key={ctrl.path}
            label={ctrl.label}
            value={value as string}
            palette={ctrl.palette === 'lips' ? LIP_COLORS : pack.palettes[ctrl.palette]}
            onChange={(v) => update(ctrl.path, v, true)}
          />
        );
      case 'toggle':
        return <ToggleControl key={ctrl.path} label={ctrl.label} value={value as boolean} onChange={(v) => update(ctrl.path, v)} />;
    }
  };

  return (
    <div className="editor">
      <header className="editor__bar">
        {header}
        <div className="editor__actions">
          <button className="btn btn--small" onClick={history.undo} disabled={!history.canUndo} title="Annuler (Ctrl+Z)">
            ↶ Annuler
          </button>
          <button className="btn btn--small" onClick={history.redo} disabled={!history.canRedo} title="Rétablir (Ctrl+Y)">
            ↷ Rétablir
          </button>
          <button className="btn btn--small btn--primary" onClick={() => history.set(randomizeAll(c, pack.palettes))} title="Tout tirer au hasard">
            🎲 Tout aléatoire
          </button>
        </div>
      </header>

      {/* ---------- Onglets ---------- */}
      <nav className="editor__tabs">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'tab tab--on' : 'tab'} onClick={() => setTab(t.id)}>
            <span className="tab__icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {/* ---------- Aperçu ---------- */}
      <section className="editor__preview">
        <div className="styles-bar">
          {STYLE_IDS.map((id) => {
            const available = !!STYLE_PACKS[id] && allowedStyles.includes(id);
            return (
              <button
                key={id}
                className={id === c.style ? 'chip chip--on' : 'chip'}
                disabled={!available}
                title={available ? '' : 'Style non autorisé dans cette partie'}
                onClick={() => update('style', id)}
              >
                {STYLE_NAMES[id]}
              </button>
            );
          })}
        </div>
        <div className="preview-frame">
          <CharacterView ref={preview} character={c} focus={zoom ? 'visage' : 'entier'} animated className="preview-frame__view" />
          <button className="zoom-btn" onClick={() => setZoom((z) => !z)} title="Zoom sur le visage">
            {zoom ? '🔍 Vue entière' : '🔍 Zoom visage'}
          </button>
        </div>
        <div className="emote-bar">
          <span>Tester :</span>
          {ALL_EMOTES.map((anim) => (
            <button key={anim.id} className="chip chip--icon" title={anim.name} onClick={() => preview.current?.play(anim)}>
              {EMOTE_ICONS[anim.id as keyof typeof EMOTE_ICONS]}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- Réglages ---------- */}
      <aside className="editor__panel">
        <div className="panel__head">
          <h2>
            {current.icon} {current.label}
          </h2>
          <button className="btn btn--small" onClick={() => history.set(randomizeTab(c, tab, pack.palettes))} title="Aléatoire pour cet onglet">
            🎲 Aléatoire
          </button>
        </div>
        {current.sections.map((section) => (
          <div key={section.title} className="panel__section">
            <h3>{section.title}</h3>
            {section.controls.map(renderControl)}
          </div>
        ))}
      </aside>
    </div>
  );
}
