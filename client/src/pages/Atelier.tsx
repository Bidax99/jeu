// Page « Atelier » : l'éditeur en solo, pour s'entraîner sans lancer de partie.
// Le personnage est sauvegardé dans le navigateur (localStorage).
import { useCallback, useMemo } from 'react';
import { CharacterDataSchema, DEFAULT_CHARACTER, type CharacterData } from '@atelier/shared';
import { Logo } from '../components/Logo';
import { Editor } from '../editor/Editor';

const KEY = 'adh.atelier';

function loadSaved(): CharacterData {
  try {
    const parsed = CharacterDataSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    if (parsed.success) return parsed.data;
  } catch {
    /* rien de sauvegardé, ou sauvegarde abîmée */
  }
  return DEFAULT_CHARACTER;
}

export function Atelier({ onBack }: { onBack: () => void }) {
  const initial = useMemo(loadSaved, []);
  const save = useCallback((c: CharacterData) => localStorage.setItem(KEY, JSON.stringify(c)), []);

  return (
    <Editor
      initial={initial}
      onChange={save}
      header={
        <div className="editor__title">
          <button className="btn btn--small btn--ghost" onClick={onBack}>
            ← Accueil
          </button>
          <Logo small />
          <span className="badge">Atelier solo</span>
        </div>
      }
    />
  );
}
