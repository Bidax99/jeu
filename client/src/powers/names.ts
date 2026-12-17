// Noms de capacités proposés automatiquement (le joueur peut les changer).
import type { EffectShapeId, ElementId } from '@atelier/shared';

const NOUNS: Record<ElementId, string> = {
  feu: 'feu',
  glace: 'givre',
  foudre: 'foudre',
  eau: 'eau',
  nature: 'lierre',
  ombre: 'ombre',
  lumiere: 'lumière',
  arcane: 'arcanes',
};

const PATTERNS: Record<EffectShapeId, string[]> = {
  projectile: ['Boule de', 'Comète de', 'Flèche de', 'Météore de'],
  rayon: ['Rayon de', 'Lance de', 'Souffle de'],
  explosion: ['Explosion de', 'Nova de', 'Déflagration de'],
  aura: ['Aura de', 'Éveil de', 'Manteau de'],
  bouclier: ['Bouclier de', 'Rempart de', 'Égide de'],
  cercle: ['Cercle de', 'Sceau de', 'Rituel de'],
  invocation: ['Esprit de', 'Familier de', 'Gardien de'],
};

/** « Boule de feu », « Esprit d'ombre »... (avec l'élision devant une voyelle). */
export function suggestName(element: ElementId, forme: EffectShapeId, pick = Math.random()): string {
  const list = PATTERNS[forme];
  const start = list[Math.floor(pick * list.length) % list.length]!;
  const noun = NOUNS[element];
  return /^[aeiouéèêh]/i.test(noun) ? `${start.slice(0, -2)}d’${noun}` : `${start} ${noun}`;
}

export const ELEMENT_ICONS: Record<ElementId, string> = {
  feu: '🔥',
  glace: '❄️',
  foudre: '⚡',
  eau: '💧',
  nature: '🌿',
  ombre: '🌑',
  lumiere: '☀️',
  arcane: '✨',
};
