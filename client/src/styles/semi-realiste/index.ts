// Pack de style « Semi-réaliste » : proportions plus proches du réel, volumes en dégradés,
// pas de contour noir, éclairage d'ambiance et léger effet « coup de pinceau » (filtre SVG).
import type { StylePack } from '@atelier/shared';
import { renderCharacter, type StyleConfig } from '../common/assemble';
import { ambientLight, softGlowFilter } from '../common/effects';
import { softPainter } from './painter';
import { SEMI_PALETTES } from './palettes';

export const SEMI_PROPORTIONS: StyleConfig['proportions'] = {
  headRx: 42,
  headRy: 55,
  neck: 17,
  torso: [102, 124],
  legUpper: [82, 102],
  legLower: [76, 96],
  armUpper: [64, 74],
  armLower: [56, 66],
  shoulderHalf: [36, 54],
  armW: [9, 14],
  legW: [12, 18],
  hand: 10,
  foot: 14,
};

export const SEMI_FLAVOR: StyleConfig['flavor'] = {
  eyeScale: 1.05,
  irisRatio: 0.72,
  eyeHighlights: 1,
  eyeLevel: 0.04,
  blush: 0.14,
  hairSpikes: 0.3,
  noseScale: 1,
  mouthScale: 0.92,
  look: 'realiste',
  chinTaper: 0.12,
};

const config: StyleConfig = {
  proportions: SEMI_PROPORTIONS,
  flavor: SEMI_FLAVOR,
  painter: (b) => softPainter(b),
  decor: {
    characterFilter: (b) => softGlowFilter(b, '#fff1d6', 0.28),
    front: (ctx, o) => (o.background ? ambientLight(ctx) : ''),
  },
};

export const semiRealistePack: StylePack = {
  id: 'semi-realiste',
  name: 'Semi-réaliste',
  description: 'Proportions réalistes, volumes peints en dégradés, éclairage doux.',
  palettes: SEMI_PALETTES,
  render: (character, options) => renderCharacter(character, config, options),
};
