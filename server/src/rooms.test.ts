// Tests de la gestion des salles. Lancer avec : npm test
import { describe, expect, it } from 'vitest';
import { DEFAULT_CHARACTER, MAX_PLAYERS } from '@atelier/shared';
import { RoomManager } from './rooms.js';

/** Crée une salle et renvoie son code (en échouant le test si ça ne marche pas). */
function setupRoom(manager: RoomManager, hostId = 'hote', nickname = 'Hôte') {
  const res = manager.createRoom(hostId, nickname);
  if (!res.ok) throw new Error(res.error);
  return res.value.code;
}

describe('RoomManager', () => {
  it("montre l'avatar au salon mais le cache pendant une partie", () => {
    const manager = new RoomManager();
    const code = setupRoom(manager, 'a');
    manager.joinRoom('b', 'Bob', code);
    const room = manager.setAvatar('a', DEFAULT_CHARACTER)!;
    expect(manager.toPublic(room, 'b').players[0]!.avatar).toEqual(DEFAULT_CHARACTER);
    room.phase = 'partie';
    expect(manager.toPublic(room, 'b').players[0]!.avatar).toBeNull();
  });

  it('crée une salle avec un code de 4 lettres sans I ni O', () => {
    const manager = new RoomManager();
    for (let i = 0; i < 200; i++) {
      const code = setupRoom(manager, `j${i}`);
      expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    }
    expect(manager.roomCount).toBe(200);
  });

  it('ne donne jamais deux fois le même code', () => {
    // Un « hasard » truqué qui renvoie d'abord toujours la même valeur.
    const values = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5];
    const manager = new RoomManager(() => values.shift() ?? 0.9);
    const a = setupRoom(manager, 'a');
    const b = setupRoom(manager, 'b');
    expect(a).toBe('AAAA');
    expect(b).not.toBe(a);
  });

  it('permet de rejoindre une salle avec son code', () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    const res = manager.joinRoom('ami', 'Ami', code);
    expect(res.ok).toBe(true);
    expect(manager.getRoom(code)!.players.map((p) => p.nickname)).toEqual(['Hôte', 'Ami']);
  });

  it('refuse un code inconnu', () => {
    const manager = new RoomManager();
    const res = manager.joinRoom('ami', 'Ami', 'ZZZZ');
    expect(res).toEqual({ ok: false, error: 'Aucune salle avec le code ZZZZ.' });
  });

  it('refuse un 9e joueur', () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    for (let i = 1; i < MAX_PLAYERS; i++) expect(manager.joinRoom(`j${i}`, `J${i}`, code).ok).toBe(true);
    expect(manager.joinRoom('j9', 'J9', code).ok).toBe(false);
  });

  it('numérote les pseudos en double', () => {
    const manager = new RoomManager();
    const code = setupRoom(manager, 'a', 'Léa');
    manager.joinRoom('b', 'léa', code);
    manager.joinRoom('c', 'Léa', code);
    expect(manager.getRoom(code)!.players.map((p) => p.nickname)).toEqual(['Léa', 'léa 2', 'Léa 3']);
  });

  it("passe le rôle d'hôte au joueur suivant quand l'hôte part", () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    manager.joinRoom('b', 'B', code);
    manager.joinRoom('c', 'C', code);
    const room = manager.removePlayer('hote');
    expect(room?.hostId).toBe('b');
  });

  it("passe le rôle d'hôte à un joueur présent si l'hôte perd la connexion", () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    manager.joinRoom('b', 'B', code);
    manager.joinRoom('c', 'C', code);
    manager.setConnected('b', false);
    manager.setConnected('hote', false);
    expect(manager.getRoom(code)!.hostId).toBe('c');
  });

  it('supprime la salle quand le dernier joueur part', () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    expect(manager.removePlayer('hote')).toBeUndefined();
    expect(manager.getRoom(code)).toBeUndefined();
  });

  it("n'autorise que l'hôte à changer les réglages", () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    manager.joinRoom('b', 'B', code);
    expect(manager.updateSettings('b', { rounds: 5 }).ok).toBe(false);
    expect(manager.updateSettings('hote', { rounds: 5 }).ok).toBe(true);
    expect(manager.getRoom(code)!.settings.rounds).toBe(5);
  });

  it('refuse les réglages hors limites', () => {
    const manager = new RoomManager();
    setupRoom(manager);
    expect(manager.updateSettings('hote', { rounds: 11 }).ok).toBe(false);
    expect(manager.updateSettings('hote', { creationSeconds: 30 }).ok).toBe(false);
    expect(manager.updateSettings('hote', { powersSeconds: 200 }).ok).toBe(false);
    expect(manager.updateSettings('hote', { allowedStyles: [] }).ok).toBe(false);
    expect(manager.updateSettings('hote', { allowedStyles: ['inconnu'] }).ok).toBe(false);
  });

  it('refuse un style imposé qui ne fait pas partie des styles autorisés', () => {
    const manager = new RoomManager();
    setupRoom(manager);
    const res = manager.updateSettings('hote', { allowedStyles: ['anime'], styleMode: 'impose', imposedStyle: 'cartoon' });
    expect(res.ok).toBe(false);
  });

  it('exige au moins 2 joueurs connectés pour lancer', () => {
    const manager = new RoomManager();
    const code = setupRoom(manager);
    expect(manager.checkCanStart('hote').ok).toBe(false);
    manager.joinRoom('b', 'B', code);
    expect(manager.checkCanStart('b').ok).toBe(false); // pas l'hôte
    expect(manager.checkCanStart('hote').ok).toBe(true);
    manager.setConnected('b', false);
    expect(manager.checkCanStart('hote').ok).toBe(false);
  });
});
