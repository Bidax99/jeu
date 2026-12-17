// Historique Annuler / Rétablir.
// - past : les états précédents ; future : les états annulés (pour Rétablir).
// - Quand on fait glisser un curseur, on ne veut pas 50 étapes d'annulation :
//   les changements rapprochés sur le même réglage sont fusionnés en une seule étape.
import { useCallback, useRef, useState } from 'react';

const MAX_STEPS = 100;
const MERGE_DELAY_MS = 700;

export function useHistory<T>(initial: T) {
  const [state, setState] = useState({ past: [] as T[], present: initial, future: [] as T[] });
  const lastEdit = useRef<{ key: string; time: number } | null>(null);

  /** Nouvelle valeur. `mergeKey` : identifiant du réglage modifié (pour fusionner les glissements). */
  const set = useCallback((next: T, mergeKey?: string) => {
    const now = Date.now();
    const merge = mergeKey !== undefined && lastEdit.current?.key === mergeKey && now - lastEdit.current.time < MERGE_DELAY_MS;
    lastEdit.current = mergeKey !== undefined ? { key: mergeKey, time: now } : null;
    setState((s) => ({
      past: merge ? s.past : [...s.past, s.present].slice(-MAX_STEPS),
      present: next,
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    lastEdit.current = null;
    setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1]!, future: [s.present, ...s.future] } : s));
  }, []);

  const redo = useCallback(() => {
    lastEdit.current = null;
    setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0]!, future: s.future.slice(1) } : s));
  }, []);

  return { value: state.present, set, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
