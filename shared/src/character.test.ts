// Tests du format CharacterData (c'est ce que le serveur vérifiera pendant les parties).
import { describe, expect, it } from 'vitest';
import { CharacterDataSchema, DEFAULT_CHARACTER } from './character.js';

describe('CharacterDataSchema', () => {
  it('accepte le personnage par défaut', () => {
    expect(CharacterDataSchema.safeParse(DEFAULT_CHARACTER).success).toBe(true);
  });
  it('refuse une couleur mal écrite', () => {
    const bad = { ...DEFAULT_CHARACTER, face: { ...DEFAULT_CHARACTER.face, skin: 'red' } };
    expect(CharacterDataSchema.safeParse(bad).success).toBe(false);
  });
  it('refuse une coupe de cheveux inventée', () => {
    const bad = { ...DEFAULT_CHARACTER, hair: { ...DEFAULT_CHARACTER.hair, style: 'iroquois-arc-en-ciel' } };
    expect(CharacterDataSchema.safeParse(bad).success).toBe(false);
  });
  it('refuse un curseur hors limites et plus de 2 emotes', () => {
    expect(CharacterDataSchema.safeParse({ ...DEFAULT_CHARACTER, body: { ...DEFAULT_CHARACTER.body, height: 3 } }).success).toBe(false);
    expect(CharacterDataSchema.safeParse({ ...DEFAULT_CHARACTER, emotes: ['salut', 'rire', 'danse'] }).success).toBe(false);
  });
});
