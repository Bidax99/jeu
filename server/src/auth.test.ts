// Tests du mot de passe, de la limite de tentatives et des identités.
import { describe, expect, it } from 'vitest';
import { AttemptLimiter, passwordMatches, SessionStore } from './auth.js';

describe('passwordMatches', () => {
  it('accepte le bon mot de passe et refuse les autres', () => {
    expect(passwordMatches('dragon42', 'dragon42')).toBe(true);
    expect(passwordMatches('dragon41', 'dragon42')).toBe(false);
    expect(passwordMatches('', 'dragon42')).toBe(false);
  });
});

describe('AttemptLimiter', () => {
  it('bloque une IP après 5 erreurs, puis la débloque au bout d’une minute', () => {
    let now = 0;
    const limiter = new AttemptLimiter(5, 60_000, () => now);
    for (let i = 0; i < 4; i++) limiter.recordFailure('1.2.3.4');
    expect(limiter.isBlocked('1.2.3.4')).toBe(false);
    limiter.recordFailure('1.2.3.4');
    expect(limiter.isBlocked('1.2.3.4')).toBe(true);
    expect(limiter.isBlocked('5.6.7.8')).toBe(false); // les autres ne sont pas gênés
    now = 60_001;
    expect(limiter.isBlocked('1.2.3.4')).toBe(false);
  });
});

describe('SessionStore', () => {
  it('reconnaît un joueur seulement avec le bon jeton', () => {
    const store = new SessionStore();
    const { playerId, token } = store.create();
    expect(store.isValid(playerId, token)).toBe(true);
    expect(store.isValid(playerId, 'faux')).toBe(false);
    expect(store.isValid('inconnu', token)).toBe(false);
    expect(store.isValid(undefined, undefined)).toBe(false);
  });
});
