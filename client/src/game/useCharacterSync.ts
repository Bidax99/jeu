// Envoi du personnage au serveur pendant les phases de création (Apparence et Pouvoirs) :
// toutes les 5 secondes, à la fermeture de l'onglet et juste avant la fin du temps.
// Un brouillon est aussi gardé dans l'onglet, pour le retrouver après un rechargement (F5).
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { CharacterDataSchema, type CharacterData } from '@atelier/shared';
import { useGame } from '../net/game-connection';

const SEND_EVERY_MS = 5000;

function loadDraft(key: string): CharacterData | null {
  try {
    const parsed = CharacterDataSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * @param draftKey clé du brouillon (différente par salle, manche et phase)
 * @param fallback personnage de départ s'il n'y a pas de brouillon
 * @param secondsLeft temps restant (pour le dernier envoi)
 */
export function useCharacterSync(draftKey: string, fallback: () => CharacterData, secondsLeft: number) {
  const { sendCharacter } = useGame();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(() => loadDraft(draftKey) ?? fallback(), [draftKey]);
  const latest = useRef<CharacterData>(initial);
  const dirty = useRef(true);

  const flush = useCallback(() => {
    if (!dirty.current) return;
    dirty.current = false;
    sendCharacter(latest.current);
  }, [sendCharacter]);

  const onChange = useCallback(
    (c: CharacterData) => {
      latest.current = c;
      dirty.current = true;
      try {
        sessionStorage.setItem(draftKey, JSON.stringify(c));
      } catch {
        /* stockage plein ou désactivé : pas grave */
      }
    },
    [draftKey],
  );

  useEffect(() => {
    flush();
    const t = setInterval(flush, SEND_EVERY_MS);
    window.addEventListener('pagehide', flush);
    return () => {
      clearInterval(t);
      window.removeEventListener('pagehide', flush);
      flush(); // dernier envoi en quittant la phase
    };
  }, [flush]);

  useEffect(() => {
    if (secondsLeft === 1) {
      dirty.current = true;
      flush();
    }
  }, [secondsLeft, flush]);

  return { initial, onChange };
}
