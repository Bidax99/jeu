// Pour chaque pack de style : vérifie que TOUTES les options se dessinent sans erreur, et que l'aléatoire
// produit toujours des personnages valides.
import { describe, expect, it } from 'vitest';
import { CharacterDataSchema, DEFAULT_CHARACTER, RIG_PART_IDS } from '@atelier/shared';
import { getAt, setAt } from '../editor/path';
import { randomizeAll } from '../editor/random';
import { TABS } from '../editor/tabs';
import { STYLE_PACKS } from './index';

describe.each(Object.values(STYLE_PACKS).map((pack) => [pack!.name, pack!] as const))('Pack %s', (_name, pack) => {
  it('dessine chaque option de chaque réglage', () => {
    let count = 0;
    for (const tab of TABS) {
      for (const section of tab.sections) {
        for (const ctrl of section.controls) {
          if (ctrl.kind !== 'choice') continue;
          for (const id of ctrl.only ?? ctrl.options.ids) {
            const c = setAt(DEFAULT_CHARACTER, ctrl.path, id);
            expect(getAt(c, ctrl.path)).toBe(id);
            const svg = pack.render({ ...c, style: pack.id }, { idPrefix: 't' });
            expect(svg.startsWith('<svg')).toBe(true);
            expect(svg).not.toContain('NaN');
            expect(svg).not.toContain('undefined');
            count++;
          }
        }
      }
    }
    expect(count).toBeGreaterThan(100);
  });

  it('range les parties dans des groupes articulés', () => {
    const svg = pack.render({ ...DEFAULT_CHARACTER, style: pack.id }, { idPrefix: 't' });
    for (const part of ['tete', 'torse', 'bras-d-haut', 'bras-d-bas', 'main-d', 'jambe-g-bas', 'bouche', 'sourcil-g'] as const) {
      expect(RIG_PART_IDS).toContain(part);
      expect(svg).toContain(`data-part="${part}"`);
    }
    expect(svg).toContain('data-mouth="rire"');
    expect(svg).toContain('data-eyestate="fermes"');
  });

  it('produit une image fixe sans animation pour les vignettes', () => {
    const svg = pack.render({ ...DEFAULT_CHARACTER, style: pack.id }, { idPrefix: 't', still: true });
    expect(svg).not.toContain('<animate');
  });

  it('produit toujours des personnages valides en mode aléatoire', () => {
    let c = DEFAULT_CHARACTER;
    for (let i = 0; i < 60; i++) {
      c = randomizeAll(c, pack.palettes);
      expect(CharacterDataSchema.safeParse(c).success).toBe(true);
      expect(pack.render(c, { idPrefix: 'r' })).not.toContain('NaN');
    }
  });
});
