// Bibliothèque d'animations, chargée depuis des fichiers JSON faciles à modifier.
// (Les 12 emotes complètes arrivent avec la phase Pouvoirs, à l'étape 5.)
import type { AnimationData } from '@atelier/shared';
import rire from './emotes/rire.json';
import salut from './emotes/salut.json';
import victoire from './emotes/victoire.json';

export const DEMO_EMOTES: AnimationData[] = [salut, victoire, rire] as AnimationData[];
