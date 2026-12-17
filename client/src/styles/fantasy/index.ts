// Pack de style « Fantasy » : la base Semi-réaliste, plus de la magie :
// aura lumineuse, cercle de runes animé au sol, particules, yeux et métaux qui brillent.
import type { StylePack } from '@atelier/shared';
import { renderCharacter, type StyleConfig } from '../common/assemble';
import { ambientLight, aura, eyeGlow, particles, runeCircle, softGlowFilter } from '../common/effects';
import { SEMI_FLAVOR, SEMI_PROPORTIONS } from '../semi-realiste';
import { softPainter } from '../semi-realiste/painter';
import { FANTASY_PALETTES } from './palettes';

const config: StyleConfig = {
  // Silhouette un peu plus héroïque que le Semi-réaliste.
  proportions: { ...SEMI_PROPORTIONS, headRx: 46, headRy: 56, shoulderHalf: [38, 58], torso: [104, 126] },
  flavor: { ...SEMI_FLAVOR, eyeScale: 1.02, hairSpikes: 0.5, blush: 0.1 },
  painter: (b) => softPainter(b, { glow: true }),
  decor: {
    characterFilter: (b) => softGlowFilter(b, '#d8e4ff', 0.4),
    behind: (ctx, o) => aura(ctx, o.still) + runeCircle(ctx, o.still),
    head: eyeGlow,
    front: (ctx, o) => (o.background ? ambientLight(ctx, 0.1, 0.6) : '') + particles(ctx, o.still),
  },
};

export const fantasyPack: StylePack = {
  id: 'fantasy',
  name: 'Fantasy',
  description: 'Peinture numérique, lueurs magiques, runes animées et particules.',
  palettes: FANTASY_PALETTES,
  render: (character, options) => renderCharacter(character, config, options),
};
