// Bibliothèque d'animations, chargée depuis des fichiers JSON faciles à modifier.
// - emotes/ : les 12 emotes (salut, danse...), choisies par les joueurs ;
// - casts/  : les mouvements du personnage quand il lance une capacité.
import { EMOTES, type AnimationData, type EffectShapeId, type EmoteId } from '@atelier/shared';
import lancer from './casts/lancer.json';
import invoquer from './casts/invoquer.json';
import concentrer from './casts/concentrer.json';
import proteger from './casts/proteger.json';
import applaudissements from './emotes/applaudissements.json';
import clin from './emotes/clin.json';
import colere from './emotes/colere.json';
import danse from './emotes/danse.json';
import haussement from './emotes/haussement.json';
import pleurs from './emotes/pleurs.json';
import poseHeroique from './emotes/pose-heroique.json';
import provocation from './emotes/provocation.json';
import reverence from './emotes/reverence.json';
import rire from './emotes/rire.json';
import salut from './emotes/salut.json';
import victoire from './emotes/victoire.json';

export const EMOTE_ANIMATIONS: Record<EmoteId, AnimationData> = {
  salut,
  reverence,
  rire,
  colere,
  pleurs,
  danse,
  'pose-heroique': poseHeroique,
  victoire,
  clin,
  haussement,
  applaudissements,
  provocation,
} as Record<EmoteId, AnimationData>;

/** Une petite icône par emote (pour les boutons). */
export const EMOTE_ICONS: Record<EmoteId, string> = {
  salut: '👋',
  reverence: '🙇',
  rire: '😂',
  colere: '😠',
  pleurs: '😢',
  danse: '💃',
  'pose-heroique': '🦸',
  victoire: '🏆',
  clin: '😉',
  haussement: '🤷',
  applaudissements: '👏',
  provocation: '😏',
};

export const ALL_EMOTES: AnimationData[] = EMOTES.ids.map((id) => EMOTE_ANIMATIONS[id]);

/** Quel mouvement fait le personnage pour chaque forme de capacité. */
export const CAST_ANIMATIONS: Record<EffectShapeId, AnimationData> = {
  projectile: lancer,
  rayon: lancer,
  explosion: invoquer,
  aura: concentrer,
  bouclier: proteger,
  cercle: invoquer,
  invocation: invoquer,
} as Record<EffectShapeId, AnimationData>;

/** Les emotes jouables en direct avec les touches 1 à 4 : celles du perso, puis des classiques. */
export function liveEmotes(chosen: readonly EmoteId[] = []): EmoteId[] {
  const list: EmoteId[] = [];
  for (const id of [...chosen, 'salut', 'rire', 'victoire', 'danse', 'applaudissements'] as EmoteId[]) {
    if (!list.includes(id)) list.push(id);
    if (list.length === 4) break;
  }
  return list;
}
