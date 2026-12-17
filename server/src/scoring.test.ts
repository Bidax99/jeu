// Tests du calcul des points.
import { describe, expect, it } from 'vitest';
import { BEST_BONUS, scoreRound } from './scoring.js';

const entries = [
  { entryId: 'e1', playerId: 'alice' },
  { entryId: 'e2', playerId: 'bob' },
  { entryId: 'e3', playerId: 'chloe' },
];

describe('scoreRound', () => {
  it('donne moyenne × 100 et 50 de bonus au meilleur', () => {
    const votes = new Map<string, Record<string, number>>([
      ['alice', { e2: 4, e3: 2 }],
      ['bob', { e1: 5, e3: 3 }],
      ['chloe', { e1: 3, e2: 5 }],
    ]);
    const res = Object.fromEntries(scoreRound(entries, votes).map((r) => [r.playerId, r]));
    expect(res.alice!.points).toBe(400); // (5 + 3) / 2 = 4
    expect(res.bob!.points).toBe(450); // (4 + 5) / 2 = 4,5
    expect(res.chloe!.points).toBe(250);
    expect(res.bob!.bonus).toBe(BEST_BONUS);
    expect(res.alice!.bonus).toBe(0);
  });

  it('donne le bonus à tous les ex æquo', () => {
    const votes = new Map<string, Record<string, number>>([
      ['alice', { e2: 4, e3: 4 }],
      ['bob', { e1: 1 }],
    ]);
    const res = scoreRound(entries, votes);
    expect(res.filter((r) => r.bonus === BEST_BONUS).map((r) => r.playerId).sort()).toEqual(['bob', 'chloe']);
  });

  it('ignore les votes pour soi-même et les valeurs hors limites', () => {
    const votes = new Map<string, Record<string, number>>([['alice', { e1: 5, e2: 9, e3: 0 }]]);
    const res = scoreRound(entries, votes);
    expect(res.every((r) => r.votes === 0 && r.points === 0 && r.bonus === 0)).toBe(true);
  });

  it('arrondit les points', () => {
    const votes = new Map<string, Record<string, number>>([
      ['bob', { e1: 5 }],
      ['chloe', { e1: 4 }],
      ['dan', { e1: 4 }],
    ]);
    expect(scoreRound(entries, votes).find((r) => r.playerId === 'alice')!.points).toBe(433);
  });
});
