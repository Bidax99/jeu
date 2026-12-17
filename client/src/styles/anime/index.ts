// Pack de style « Animé » : silhouette élancée, très grands yeux brillants, cheveux en pointes,
// ombres nettes en deux tons (cel-shading) et trait fin coloré.
import type { StylePack } from '@atelier/shared';
import { renderCharacter, type StyleConfig } from '../common/assemble';
import { animePainter } from './painter';
import { ANIME_PALETTES } from './palettes';

const config: StyleConfig = {
  proportions: {
    headRx: 50,
    headRy: 58,
    neck: 14,
    torso: [90, 110],
    legUpper: [70, 92],
    legLower: [66, 86],
    armUpper: [56, 66],
    armLower: [50, 60],
    shoulderHalf: [29, 45],
    armW: [7.5, 11.5],
    legW: [9.5, 14],
    hand: 9.5,
    foot: 13,
  },
  flavor: {
    eyeScale: 1.55,
    irisRatio: 0.95,
    eyeHighlights: 3,
    eyeLevel: 0.2,
    blush: 0.38,
    hairSpikes: 1,
    noseScale: 0.7,
    mouthScale: 0.78,
    look: 'anime',
    chinTaper: 0.3,
  },
  painter: animePainter,
};

export const animePack: StylePack = {
  id: 'anime',
  name: 'Animé',
  description: 'Cel-shading, grands yeux brillants, cheveux en pointes.',
  palettes: ANIME_PALETTES,
  render: (character, options) => renderCharacter(character, config, options),
};
