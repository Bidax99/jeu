// Pack de style « Cartoon » : contours épais, couleurs franches, grosse tête,
// grands yeux ronds et ombres en aplat.
import type { StylePack } from '@atelier/shared';
import { renderCharacter, type StyleConfig } from '../common/assemble';
import { cartoonPainter } from './painter';
import { CARTOON_PALETTES } from './palettes';

const config: StyleConfig = {
  // Proportions exagérées : la tête fait environ un tiers de la hauteur.
  proportions: {
    headRx: 66,
    headRy: 70,
    neck: 10,
    torso: [78, 98],
    legUpper: [50, 70],
    legLower: [46, 64],
    armUpper: [44, 54],
    armLower: [40, 50],
    shoulderHalf: [32, 50],
    armW: [9, 14],
    legW: [11, 17],
    hand: 11,
    foot: 15,
  },
  flavor: {
    eyeScale: 1.25,
    irisRatio: 0.82,
    eyeHighlights: 2,
    eyeLevel: 0.12,
    blush: 0.3,
    hairSpikes: 0.6,
    noseScale: 1,
    mouthScale: 1.05,
    look: 'cartoon',
    chinTaper: 0,
  },
  painter: cartoonPainter,
};

export const cartoonPack: StylePack = {
  id: 'cartoon',
  name: 'Cartoon',
  description: 'Contours épais, couleurs franches, proportions exagérées.',
  palettes: CARTOON_PALETTES,
  render: (character, options) => renderCharacter(character, config, options),
};
