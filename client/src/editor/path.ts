// Lire et modifier une valeur du personnage à partir de son « chemin », ex. "face.eyes.size".
// La modification renvoie un NOUVEL objet (on ne modifie jamais l'ancien) : c'est ce qui
// permet à React de voir le changement, et à l'historique Annuler/Rétablir de fonctionner.

export function getAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, key) => (o as Record<string, unknown> | undefined)?.[key], obj);
}

export function setAt<T>(obj: T, path: string, value: unknown): T {
  const [key, ...rest] = path.split('.');
  const current = obj as Record<string, unknown>;
  return {
    ...current,
    [key!]: rest.length ? setAt(current[key!], rest.join('.'), value) : value,
  } as T;
}
