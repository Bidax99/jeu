// Tests du lecteur d'animations.
import { describe, expect, it } from 'vitest';
import { sampleAnimation, sampleTrack, type AnimationData } from './animation.js';

describe('sampleTrack', () => {
  it('interpole entre deux étapes', () => {
    const v = sampleTrack([{ t: 0, r: 0 }, { t: 1, r: 100, ease: 'lineaire' }], 0.25);
    expect(v.r).toBeCloseTo(25);
  });
  it('revient au neutre avant la première et après la dernière étape', () => {
    const keys = [{ t: 0.5, r: 40 }];
    expect(sampleTrack(keys, 0).r).toBeCloseTo(0);
    expect(sampleTrack(keys, 0.5).r).toBeCloseTo(40);
    expect(sampleTrack(keys, 1).r).toBeCloseTo(0);
  });
  it("garde une échelle neutre de 1 quand elle n'est pas précisée", () => {
    expect(sampleTrack([{ t: 0.5, r: 10 }], 0.5).s).toBe(1);
  });
});

describe('sampleAnimation', () => {
  const anim: AnimationData = {
    id: 'test',
    name: 'Test',
    duration: 1000,
    tracks: { 'bras-d-haut': [{ t: 0.5, r: 120 }] },
    expressions: [
      { t: 0, mouth: 'sourire' },
      { t: 0.6, mouth: 'rire', eyes: 'joie' },
    ],
  };
  it('donne la pose et l’expression du moment', () => {
    const a = sampleAnimation(anim, 0.3);
    expect(a.mouth).toBe('sourire');
    expect(a.eyes).toBeUndefined();
    const b = sampleAnimation(anim, 0.7);
    expect(b.mouth).toBe('rire');
    expect(b.eyes).toBe('joie');
    expect(sampleAnimation(anim, 0.5).pose['bras-d-haut']!.r).toBeCloseTo(120);
  });
});
