// Boutons « Aléatoire » : tire des réglages au hasard, onglet par onglet.
// Pour que le résultat reste joli, les options « spéciales » (cicatrices, ailes...)
// sortent moins souvent, et les couleurs viennent des nuanciers du style.
import type { CharacterData, StylePalettes } from '@atelier/shared';
import { setAt } from './path';
import { LIP_COLORS, TABS, type TabId } from './tabs';

/** Probabilité de tirer « aucun » pour certaines options. */
const NONE_CHANCE: Record<string, number> = {
  'face.marks.scar': 0.8,
  'face.marks.tattoo': 0.85,
  'face.marks.makeup': 0.7,
  'hair.beard': 0.7,
  'hair.mustache': 0.75,
  'body.wings': 0.75,
  'body.tail': 0.75,
  'body.horns': 0.75,
  'outfit.cape.type': 0.45,
  'outfit.armor.type': 0.5,
  'accessories.head': 0.55,
  'accessories.glasses': 0.75,
  'accessories.jewelry': 0.5,
  'accessories.item': 0.15,
};

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export function randomizeTab(c: CharacterData, tab: TabId, palettes: StylePalettes): CharacterData {
  let out = c;
  const t = TABS.find((x) => x.id === tab)!;
  for (const section of t.sections) {
    for (const ctrl of section.controls) {
      switch (ctrl.kind) {
        case 'choice': {
          const ids = ctrl.only ?? ctrl.options.ids;
          const none = ids.find((id) => id.startsWith('aucun'));
          const chance = NONE_CHANCE[ctrl.path];
          let value: string;
          if (none && chance !== undefined && Math.random() < chance) value = none;
          else if (ctrl.path.endsWith('.pattern')) value = Math.random() < 0.7 ? 'uni' : pick(ids);
          else value = pick(ids.filter((id) => id !== none || chance === undefined));
          out = setAt(out, ctrl.path, value);
          break;
        }
        case 'slider':
          out = setAt(out, ctrl.path, Math.round((0.1 + Math.random() * 0.8) * 100) / 100);
          break;
        case 'color': {
          const list = ctrl.palette === 'lips' ? LIP_COLORS : palettes[ctrl.palette];
          // Teint : on favorise les carnations naturelles (les 10 premières).
          const source = ctrl.path === 'face.skin' && Math.random() < 0.8 ? list.slice(0, 10) : list;
          out = setAt(out, ctrl.path, pick(source));
          break;
        }
        case 'toggle':
          out = setAt(out, ctrl.path, Math.random() < 0.3);
          break;
      }
    }
  }
  // Les sourcils prennent souvent la couleur des cheveux.
  if (tab === 'cheveux' && Math.random() < 0.8) out = setAt(out, 'face.brows.color', out.hair.color1);
  return out;
}

export function randomizeAll(c: CharacterData, palettes: StylePalettes): CharacterData {
  let out = c;
  for (const tab of TABS) out = randomizeTab(out, tab.id, palettes);
  out = setAt(out, 'face.brows.color', out.hair.color1);
  return out;
}
