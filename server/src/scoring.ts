// Calcul des points d'une manche.
// Règles : points = moyenne des étoiles reçues × 100 (arrondi),
// + 50 de bonus pour le meilleur personnage (tous les ex æquo le reçoivent).
// Un personnage qui n'a reçu aucun vote marque 0 point.

export const BEST_BONUS = 50;

export interface ScoredEntry {
  entryId: string;
  playerId: string;
  average: number;
  votes: number;
  points: number;
  bonus: number;
}

/**
 * @param entries les personnages de la manche (identifiant anonyme + auteur)
 * @param votes   pour chaque votant : identifiant du perso → étoiles (1 à 5)
 */
export function scoreRound(
  entries: { entryId: string; playerId: string }[],
  votes: Map<string, Record<string, number>>,
): ScoredEntry[] {
  const owner = new Map(entries.map((e) => [e.entryId, e.playerId]));
  const received = new Map<string, number[]>(entries.map((e) => [e.entryId, []]));

  for (const [voterId, ballot] of votes) {
    for (const [entryId, stars] of Object.entries(ballot)) {
      // On ignore les votes pour un perso inconnu, pour soi-même, ou hors limites.
      if (!owner.has(entryId) || owner.get(entryId) === voterId) continue;
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) continue;
      received.get(entryId)!.push(stars);
    }
  }

  const scored = entries.map((e) => {
    const list = received.get(e.entryId)!;
    const average = list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
    return { entryId: e.entryId, playerId: e.playerId, average, votes: list.length, points: Math.round(average * 100), bonus: 0 };
  });

  const best = Math.max(0, ...scored.map((s) => s.average));
  if (best > 0) {
    for (const s of scored) {
      // Comparaison avec une petite marge, à cause des arrondis des nombres à virgule.
      if (Math.abs(s.average - best) < 1e-9) s.bonus = BEST_BONUS;
    }
  }
  return scored;
}
