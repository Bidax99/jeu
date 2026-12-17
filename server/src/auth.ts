// Sécurité : mot de passe du serveur, limite de tentatives et identités des joueurs.
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

/**
 * Compare deux mots de passe « en temps constant » : la comparaison prend
 * toujours le même temps, qu'ils diffèrent dès la 1re lettre ou à la dernière.
 * Ça évite qu'un petit malin devine le mot de passe en mesurant les temps de réponse.
 */
export function passwordMatches(given: string, expected: string): boolean {
  // On compare les empreintes SHA-256, qui ont toujours la même longueur.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Limite les essais de mot de passe : après `maxFailures` erreurs,
 * l'adresse IP est bloquée pendant `blockMs` millisecondes.
 */
export class AttemptLimiter {
  private failures = new Map<string, { count: number; blockedUntil: number }>();

  constructor(
    private maxFailures = 5,
    private blockMs = 60_000,
    private now: () => number = Date.now,
  ) {}

  isBlocked(ip: string): boolean {
    const entry = this.failures.get(ip);
    if (!entry) return false;
    if (entry.blockedUntil > this.now()) return true;
    if (entry.blockedUntil !== 0) this.failures.delete(ip); // le blocage est terminé
    return false;
  }

  recordFailure(ip: string): void {
    const entry = this.failures.get(ip) ?? { count: 0, blockedUntil: 0 };
    entry.count++;
    if (entry.count >= this.maxFailures) {
      entry.blockedUntil = this.now() + this.blockMs;
      entry.count = 0;
    }
    this.failures.set(ip, entry);
  }

  recordSuccess(ip: string): void {
    this.failures.delete(ip);
  }
}

/**
 * Identités des joueurs : chaque joueur reçoit un identifiant public (playerId)
 * et un jeton secret (token). Le client garde les deux pour retrouver sa place
 * après un rechargement. Sans le bon jeton, impossible de se faire passer pour quelqu'un.
 */
export class SessionStore {
  private tokens = new Map<string, string>();

  create(): { playerId: string; token: string } {
    const playerId = randomUUID();
    const token = randomBytes(24).toString('hex');
    this.tokens.set(playerId, token);
    return { playerId, token };
  }

  isValid(playerId: string | undefined, token: string | undefined): boolean {
    if (!playerId || !token) return false;
    const expected = this.tokens.get(playerId);
    return expected !== undefined && passwordMatches(token, expected);
  }

  tokenOf(playerId: string): string | undefined {
    return this.tokens.get(playerId);
  }

  delete(playerId: string): void {
    this.tokens.delete(playerId);
  }
}
