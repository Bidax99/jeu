// CharacterData : la description complète d'un personnage, en JSON pur.
//
// - Elle ne dépend d'AUCUN style graphique : les mêmes données donnent un rendu
//   Cartoon, Animé, Semi-réaliste ou Fantasy selon le « pack » de style choisi.
// - C'est la seule chose qui circule sur le réseau (jamais d'image).
// - Le serveur la vérifie avec Zod : impossible d'envoyer une couleur ou une option inventée.
//
// Pour ajouter une option (ex. une coupe de cheveux), il suffit de l'ajouter dans la liste
// correspondante ci-dessous, puis de la dessiner dans chaque pack de style.
import { z } from 'zod';
import { StyleIdSchema } from './game-rules.js';

/** Crée une liste d'options avec leurs noms affichés, et le schéma Zod qui va avec. */
function options<const T extends Record<string, string>>(labels: T) {
  const ids = Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]];
  return { ids, labels, schema: z.enum(ids) };
}

// ---------------------------------------------------------------------------
// Listes d'options (identifiant → nom affiché)
// ---------------------------------------------------------------------------

export const FACE_SHAPES = options({ ovale: 'Ovale', rond: 'Rond', carre: 'Carré', coeur: 'Cœur', long: 'Long' });
export const EYE_SHAPES = options({
  amande: 'Amande',
  rond: 'Rond',
  tombant: 'Tombant',
  percant: 'Perçant',
  endormi: 'Endormi',
});
export const LASHES = options({ aucuns: 'Aucuns', courts: 'Courts', longs: 'Longs' });
export const BROW_SHAPES = options({
  droit: 'Droits',
  arque: 'Arqués',
  fronce: 'Froncés',
  fin: 'Fins',
  broussailleux: 'Broussailleux',
});
export const NOSE_SHAPES = options({
  bouton: 'Bouton',
  droit: 'Droit',
  aquilin: 'Aquilin',
  large: 'Large',
  pointu: 'Pointu',
  retrousse: 'Retroussé',
});
export const MOUTH_SHAPES = options({ petite: 'Petite', moyenne: 'Moyenne', large: 'Large', pleine: 'Pulpeuse' });
/** Expressions possibles du visage. Les 4 premières se choisissent dans l'éditeur, les autres servent aux emotes. */
export const EXPRESSIONS = options({
  neutre: 'Neutre',
  sourire: 'Sourire',
  colere: 'Colère',
  surprise: 'Surprise',
  rire: 'Rire',
  triste: 'Triste',
  moqueur: 'Moqueur',
});
export const EDITOR_EXPRESSIONS = ['neutre', 'sourire', 'colere', 'surprise'] as const;
export const EARS = options({ humaines: 'Humaines', elfiques: 'Elfiques', animales: 'Animales' });
export const SCARS = options({ aucune: 'Aucune', joue: 'Joue', oeil: 'Œil', front: 'Front' });
export const FACE_TATTOOS = options({ aucun: 'Aucun', traits: 'Traits', etoile: 'Étoile', runes: 'Runes' });
export const MAKEUPS = options({ aucun: 'Aucun', joues: 'Joues roses', eyeliner: 'Eyeliner', guerre: 'Peinture de guerre' });

export const HAIR_STYLES = options({
  chauve: 'Chauve',
  courte: 'Courte',
  herissee: 'Hérissée',
  raie: 'Raie sur le côté',
  carre: 'Carré',
  'mi-longue': 'Mi-longue',
  longue: 'Longue',
  ondulee: 'Ondulée',
  bouclee: 'Bouclée',
  chignon: 'Chignon',
  'queue-de-cheval': 'Queue de cheval',
  nattes: 'Nattes',
  crete: 'Crête',
});
export const BEARDS = options({ aucune: 'Aucune', courte: 'Courte', longue: 'Longue', bouc: 'Bouc', collier: 'Collier' });
export const MUSTACHES = options({ aucune: 'Aucune', fine: 'Fine', epaisse: 'Épaisse', guidon: 'Guidon' });

export const WINGS = options({
  aucunes: 'Aucunes',
  plumes: 'Plumes',
  membrane: 'Membrane',
  fee: 'Fée',
  dragon: 'Dragon',
});
export const TAILS = options({ aucune: 'Aucune', chat: 'Chat', renard: 'Renard', dragon: 'Dragon', diable: 'Diable' });
export const HORNS = options({ aucunes: 'Aucunes', petites: 'Petites', belier: 'Bélier', demon: 'Démon', licorne: 'Licorne', bois: 'Bois' });

export const TOPS = options({
  aucun: 'Aucun',
  tshirt: 'T-shirt',
  chemise: 'Chemise',
  pull: 'Pull',
  debardeur: 'Débardeur',
  tunique: 'Tunique',
  veste: 'Veste',
  robe: 'Robe',
  manteau: 'Manteau',
});
export const BOTTOMS = options({
  pantalon: 'Pantalon',
  short: 'Short',
  'jupe-courte': 'Jupe courte',
  'jupe-longue': 'Jupe longue',
  bouffant: 'Bouffant',
  collant: 'Collant',
  cargo: 'Cargo',
  pagne: 'Pagne',
});
export const SHOES = options({
  'pieds-nus': 'Pieds nus',
  baskets: 'Baskets',
  bottes: 'Bottes',
  bottines: 'Bottines',
  sandales: 'Sandales',
  souliers: 'Souliers',
  cuissardes: 'Cuissardes',
  poulaines: 'Poulaines',
  sabots: 'Sabots',
});
export const CAPES = options({
  aucune: 'Aucune',
  courte: 'Courte',
  longue: 'Longue',
  dechiree: 'Déchirée',
  'col-haut': 'Col haut',
  echarpe: 'Écharpe',
  pelerine: 'Pèlerine',
  royale: 'Royale',
  etendard: 'Étendard',
});
export const ARMORS = options({
  aucune: 'Aucune',
  epaulieres: 'Épaulières',
  plastron: 'Plastron',
  complete: 'Complète',
  brassards: 'Brassards',
  mailles: 'Cotte de mailles',
  cuir: 'Cuir',
  jambieres: 'Jambières',
  ceinturon: 'Ceinturon',
});
export const PATTERNS = options({ uni: 'Uni', raye: 'Rayé', ecossais: 'Écossais', runes: 'Runes' });

export const HEADWEAR = options({
  aucun: 'Aucun',
  'chapeau-pointu': 'Chapeau pointu',
  casque: 'Casque',
  couronne: 'Couronne',
  bandeau: 'Bandeau',
  beret: 'Béret',
  'haut-de-forme': 'Haut-de-forme',
  aviateur: 'Casque d’aviateur',
  capuche: 'Capuche',
});
export const GLASSES = options({
  aucunes: 'Aucunes',
  rondes: 'Rondes',
  carrees: 'Carrées',
  soleil: 'Soleil',
  monocle: 'Monocle',
  'cache-oeil': 'Cache-œil',
  masque: 'Masque',
  'lunettes-pilote': 'Lunettes de pilote',
});
export const JEWELRY = options({ aucun: 'Aucun', collier: 'Collier', amulette: 'Amulette', boucles: 'Boucles d’oreilles', perles: 'Perles' });
export const ITEMS = options({
  aucun: 'Aucun',
  epee: 'Épée',
  baton: 'Bâton magique',
  arc: 'Arc',
  bouclier: 'Bouclier',
  livre: 'Grimoire',
  lanterne: 'Lanterne',
  potion: 'Potion',
  hache: 'Hache',
  'pistolet-laser': 'Pistolet laser',
});

export const BACKGROUNDS = options({
  studio: 'Studio',
  prairie: 'Prairie',
  foret: 'Forêt',
  chateau: 'Château',
  nuit: 'Nuit étoilée',
  neon: 'Ville néon',
});
export const POSES = options({ droite: 'Droite', heroique: 'Héroïque', decontractee: 'Décontractée' });

// ---------- Phase Pouvoirs (éditée à l'étape 5, mais déjà dans les données) ----------
export const ELEMENTS = options({
  feu: 'Feu',
  glace: 'Glace',
  foudre: 'Foudre',
  eau: 'Eau',
  nature: 'Nature',
  ombre: 'Ombre',
  lumiere: 'Lumière',
  arcane: 'Arcane',
});
export const EFFECT_SHAPES = options({
  projectile: 'Projectile',
  rayon: 'Rayon',
  explosion: 'Explosion',
  aura: 'Aura',
  bouclier: 'Bouclier',
  cercle: 'Cercle runique',
  invocation: 'Invocation',
});
export const EMOTES = options({
  salut: 'Salut',
  reverence: 'Révérence',
  rire: 'Rire',
  colere: 'Colère',
  pleurs: 'Pleurs',
  danse: 'Danse',
  'pose-heroique': 'Pose héroïque',
  victoire: 'Victoire',
  clin: 'Clin d’œil',
  haussement: 'Haussement d’épaules',
  applaudissements: 'Applaudissements',
  provocation: 'Provocation',
});

// ---------------------------------------------------------------------------
// Schémas
// ---------------------------------------------------------------------------

/** Une couleur au format #rrggbb. */
export const ColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur invalide');
/** Un réglage continu entre 0 et 1 (les curseurs de l'éditeur). */
const unit = z.number().min(0).max(1);

/** Un vêtement : son modèle, ses deux couleurs et son motif. */
function garment<T extends z.ZodTypeAny>(type: T) {
  return z.object({ type, color1: ColorSchema, color2: ColorSchema, pattern: PATTERNS.schema });
}

export const CapaciteSchema = z.object({
  nom: z.string().trim().max(30),
  description: z.string().trim().max(80),
  element: ELEMENTS.schema,
  forme: EFFECT_SHAPES.schema,
  couleur1: ColorSchema,
  couleur2: ColorSchema,
  intensite: unit,
  taille: unit,
});
export type Capacite = z.infer<typeof CapaciteSchema>;

export const CharacterDataSchema = z.object({
  /** Version du format, pour pouvoir le faire évoluer sans casser les anciens persos. */
  version: z.literal(1),
  style: StyleIdSchema,
  face: z.object({
    shape: FACE_SHAPES.schema,
    jaw: unit,
    skin: ColorSchema,
    eyes: z.object({ shape: EYE_SHAPES.schema, size: unit, spacing: unit, iris: ColorSchema, lashes: LASHES.schema }),
    brows: z.object({ shape: BROW_SHAPES.schema, thickness: unit, color: ColorSchema }),
    nose: z.object({ shape: NOSE_SHAPES.schema, size: unit }),
    mouth: z.object({ shape: MOUTH_SHAPES.schema, lips: unit, expression: EXPRESSIONS.schema, lipColor: ColorSchema }),
    ears: EARS.schema,
    marks: z.object({
      freckles: z.boolean(),
      scar: SCARS.schema,
      tattoo: FACE_TATTOOS.schema,
      makeup: MAKEUPS.schema,
      color: ColorSchema,
    }),
  }),
  hair: z.object({
    style: HAIR_STYLES.schema,
    color1: ColorSchema,
    color2: ColorSchema,
    beard: BEARDS.schema,
    mustache: MUSTACHES.schema,
  }),
  body: z.object({
    height: unit,
    build: unit,
    shape: unit,
    /** Silhouette (style 3D) : 0 = féminine, 1 = masculine. Absente des anciens persos. */
    gender: unit.optional(),
    wings: WINGS.schema,
    tail: TAILS.schema,
    horns: HORNS.schema,
    fantasyColor: ColorSchema,
  }),
  outfit: z.object({
    top: garment(TOPS.schema),
    bottom: garment(BOTTOMS.schema),
    shoes: garment(SHOES.schema),
    cape: garment(CAPES.schema),
    armor: garment(ARMORS.schema),
  }),
  accessories: z.object({
    head: HEADWEAR.schema,
    headColor: ColorSchema,
    glasses: GLASSES.schema,
    jewelry: JEWELRY.schema,
    jewelryColor: ColorSchema,
    item: ITEMS.schema,
    itemColor: ColorSchema,
  }),
  scene: z.object({ background: BACKGROUNDS.schema, pose: POSES.schema }),
  capacites: z.array(CapaciteSchema).max(2),
  emotes: z.array(EMOTES.schema).max(2),
});
export type CharacterData = z.infer<typeof CharacterDataSchema>;
export type Garment = CharacterData['outfit']['top'];
export type ExpressionId = (typeof EXPRESSIONS.ids)[number];
export type EmoteId = (typeof EMOTES.ids)[number];
export type ElementId = (typeof ELEMENTS.ids)[number];
export type EffectShapeId = (typeof EFFECT_SHAPES.ids)[number];

/** Les 2 couleurs proposées par défaut pour chaque élément (modifiables ensuite). */
export const ELEMENT_COLORS: Record<ElementId, [string, string]> = {
  feu: ['#ff7a1a', '#ffd23f'],
  glace: ['#7fd8ff', '#e8fbff'],
  foudre: ['#ffe14a', '#8ab4ff'],
  eau: ['#2e8bff', '#8fe3ff'],
  nature: ['#4cc95a', '#c8f26a'],
  ombre: ['#6a2bb0', '#1a0b2e'],
  lumiere: ['#fff2a8', '#ffffff'],
  arcane: ['#b45cff', '#ff7ad9'],
};

/** Une capacité toute prête (utilisée quand le joueur en ajoute une). */
export function defaultCapacite(element: ElementId = 'feu', forme: EffectShapeId = 'projectile'): Capacite {
  const [couleur1, couleur2] = ELEMENT_COLORS[element];
  return { nom: '', description: '', element, forme, couleur1, couleur2, intensite: 0.6, taille: 0.5 };
}

/** Le personnage de départ affiché à l'ouverture de l'éditeur. */
export const DEFAULT_CHARACTER: CharacterData = {
  version: 1,
  style: 'cartoon',
  face: {
    shape: 'ovale',
    jaw: 0.45,
    skin: '#e8b48f',
    eyes: { shape: 'amande', size: 0.5, spacing: 0.5, iris: '#3f7fbf', lashes: 'courts' },
    brows: { shape: 'arque', thickness: 0.5, color: '#4a2c1d' },
    nose: { shape: 'bouton', size: 0.45 },
    mouth: { shape: 'moyenne', lips: 0.4, expression: 'sourire', lipColor: '#c96b6b' },
    ears: 'humaines',
    marks: { freckles: true, scar: 'aucune', tattoo: 'aucun', makeup: 'aucun', color: '#8a3b5c' },
  },
  hair: { style: 'herissee', color1: '#6b3a22', color2: '#c7743a', beard: 'aucune', mustache: 'aucune' },
  body: { height: 0.5, build: 0.5, shape: 0.4, wings: 'aucunes', tail: 'aucune', horns: 'aucunes', fantasyColor: '#7d5bd6' },
  outfit: {
    top: { type: 'tunique', color1: '#3d7a5a', color2: '#e0b84a', pattern: 'uni' },
    bottom: { type: 'pantalon', color1: '#4a4060', color2: '#2e2840', pattern: 'uni' },
    shoes: { type: 'bottes', color1: '#7a4a2a', color2: '#d9a441', pattern: 'uni' },
    cape: { type: 'courte', color1: '#b23a48', color2: '#e0b84a', pattern: 'uni' },
    armor: { type: 'aucune', color1: '#9aa3b5', color2: '#d9a441', pattern: 'uni' },
  },
  accessories: {
    head: 'aucun',
    headColor: '#3b3b6d',
    glasses: 'aucunes',
    jewelry: 'amulette',
    jewelryColor: '#e0b84a',
    item: 'epee',
    itemColor: '#c9d2e0',
  },
  scene: { background: 'prairie', pose: 'heroique' },
  capacites: [],
  emotes: ['salut', 'victoire'],
};
