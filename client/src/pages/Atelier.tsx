// Page « Atelier » : l'éditeur en solo, pour s'entraîner sans lancer de partie.
// Deux modes : Apparence (le perso) et Pouvoirs (capacités et emotes).
// Le personnage est sauvegardé dans le navigateur (localStorage).
import { useCallback, useState } from 'react';
import type { CharacterData } from '@atelier/shared';
import { Logo } from '../components/Logo';
import { Editor } from '../editor/Editor';
import { loadAtelierCharacter } from '../game/util';
import { PowersEditor } from '../powers/PowersEditor';

const KEY = 'adh.atelier';

export function Atelier({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<'apparence' | 'pouvoirs'>('apparence');
  // On recharge le perso sauvegardé à chaque changement de mode (l'autre éditeur l'a peut-être modifié).
  const [initial, setInitial] = useState(loadAtelierCharacter);
  const save = useCallback((c: CharacterData) => localStorage.setItem(KEY, JSON.stringify(c)), []);
  const switchTo = (m: typeof mode) => {
    setInitial(loadAtelierCharacter());
    setMode(m);
  };

  const header = (
    <div className="editor__title">
      <button className="btn btn--small btn--ghost" onClick={onBack}>
        ← Accueil
      </button>
      <Logo small />
      <span className="badge">Atelier solo</span>
      <div className="segmented">
        <button type="button" className={mode === 'apparence' ? 'on' : ''} onClick={() => switchTo('apparence')}>
          🎨 Apparence
        </button>
        <button type="button" className={mode === 'pouvoirs' ? 'on' : ''} onClick={() => switchTo('pouvoirs')}>
          ✨ Pouvoirs
        </button>
      </div>
    </div>
  );

  return mode === 'apparence' ? <Editor key="a" initial={initial} onChange={save} header={header} /> : <PowersEditor key="p" initial={initial} onChange={save} header={header} />;
}
