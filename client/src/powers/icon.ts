// Icône d'une capacité, générée automatiquement : un médaillon aux couleurs de la capacité,
// le symbole de sa forme au centre et celui de son élément en petit.
import type { Capacite, EffectShapeId, ElementId } from '@atelier/shared';

const SHAPE_GLYPHS: Record<EffectShapeId, string> = {
  projectile: '<circle cx="40" cy="26" r="9"/><path d="M33 31L14 44M35 34L20 48M31 27L12 36" stroke-width="5" stroke-linecap="round" fill="none"/>',
  rayon: '<path d="M10 40L46 16" stroke-width="10" stroke-linecap="round"/><circle cx="46" cy="16" r="7"/>',
  explosion: '<path d="M32 8L37 22L51 15L44 29L58 34L43 38L48 53L34 44L26 57L24 42L9 45L19 33L7 22L22 23Z"/>',
  aura: '<circle cx="32" cy="32" r="8"/><circle cx="32" cy="32" r="16" fill="none" stroke-width="4"/><circle cx="32" cy="32" r="24" fill="none" stroke-width="3" stroke-dasharray="6 5"/>',
  bouclier: '<path d="M32 8L52 16V30C52 43 43 52 32 57C21 52 12 43 12 30V16Z"/>',
  cercle: '<circle cx="32" cy="32" r="22" fill="none" stroke-width="4"/><path d="M32 12L44 48L13 26H51L20 48Z" fill="none" stroke-width="3" stroke-linejoin="round"/>',
  invocation: '<path d="M32 9C44 22 47 30 47 38C47 48 40 55 32 55C24 55 17 48 17 38C17 30 20 22 32 9Z"/><circle cx="26.5" cy="38" r="3.5" fill="#2b1b33" stroke="none"/><circle cx="37.5" cy="38" r="3.5" fill="#2b1b33" stroke="none"/>',
};

const ELEMENT_GLYPHS: Record<ElementId, string> = {
  feu: '<path d="M8 1C11 5 13 7 13 10A5 5 0 0 1 3 10C3 7 5 5 8 1Z"/>',
  glace: '<path d="M8 1V15M2 4.5L14 11.5M2 11.5L14 4.5" stroke-width="2" fill="none" stroke-linecap="round"/>',
  foudre: '<path d="M9 1L3 9H8L6 15L13 6H8Z"/>',
  eau: '<path d="M8 1C11 6 13 8 13 10.5A5 5 0 0 1 3 10.5C3 8 5 6 8 1Z"/>',
  nature: '<path d="M3 13C3 6 8 2 14 2C14 8 10 13 3 13Z"/>',
  ombre: '<path d="M11 2A6.5 6.5 0 1 0 14 12A5 5 0 1 1 11 2Z"/>',
  lumiere: '<circle cx="8" cy="8" r="3.5"/><path d="M8 0.5V3M8 13V15.5M0.5 8H3M13 8H15.5M2.6 2.6L4.4 4.4M11.6 11.6L13.4 13.4M2.6 13.4L4.4 11.6M11.6 4.4L13.4 2.6" stroke-width="1.6" stroke-linecap="round"/>',
  arcane: '<path d="M8 1L9.8 6.2L15 8L9.8 9.8L8 15L6.2 9.8L1 8L6.2 6.2Z"/>',
};

export function capaciteIcon(cap: Pick<Capacite, 'element' | 'forme' | 'couleur1' | 'couleur2'>, id = 'ic'): string {
  const gid = `${id}-${cap.element}-${cap.forme}`.replace(/[^a-z0-9-]/gi, '');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<defs><radialGradient id="${gid}" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="${cap.couleur2}"/><stop offset="1" stop-color="${cap.couleur1}"/></radialGradient></defs>` +
    `<circle cx="32" cy="32" r="29" fill="url(#${gid})" stroke="#2b1b33" stroke-width="3.5"/>` +
    `<circle cx="32" cy="32" r="24" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>` +
    `<g fill="#ffffff" stroke="#ffffff" opacity="0.95">${SHAPE_GLYPHS[cap.forme]}</g>` +
    `<g transform="translate(42 42)"><circle cx="8" cy="8" r="10" fill="#2b1b33"/><g fill="${cap.couleur2}" stroke="${cap.couleur2}" transform="translate(0.5 0.5) scale(0.94)">${ELEMENT_GLYPHS[cap.element]}</g></g>` +
    `</svg>`
  );
}
