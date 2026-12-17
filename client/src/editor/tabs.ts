// Description des onglets de l'éditeur : quels réglages, dans quel ordre.
// Ajouter un réglage = ajouter une ligne ici (l'interface se construit toute seule).
import {
  ARMORS,
  BACKGROUNDS,
  BEARDS,
  BOTTOMS,
  BROW_SHAPES,
  CAPES,
  EARS,
  EDITOR_EXPRESSIONS,
  EXPRESSIONS,
  EYE_SHAPES,
  FACE_SHAPES,
  FACE_TATTOOS,
  GLASSES,
  HAIR_STYLES,
  HEADWEAR,
  HORNS,
  ITEMS,
  JEWELRY,
  LASHES,
  MAKEUPS,
  MOUTH_SHAPES,
  MUSTACHES,
  NOSE_SHAPES,
  PATTERNS,
  POSES,
  SCARS,
  SHOES,
  TAILS,
  TOPS,
  WINGS,
  type FocusArea,
  type StylePalettes,
} from '@atelier/shared';

type OptionList = { ids: readonly string[]; labels: Record<string, string> };

export type Control =
  | { kind: 'choice'; path: string; label: string; options: OptionList; only?: readonly string[]; thumbs?: FocusArea; background?: boolean }
  | { kind: 'slider'; path: string; label: string; left: string; right: string }
  | { kind: 'color'; path: string; label: string; palette: keyof StylePalettes | 'lips' }
  | { kind: 'toggle'; path: string; label: string };

export interface Section {
  title: string;
  controls: Control[];
}

export type TabId = 'visage' | 'cheveux' | 'corps' | 'tenue' | 'accessoires' | 'scene';

export interface Tab {
  id: TabId;
  label: string;
  icon: string;
  /** Cadrage de l'aperçu conseillé pour cet onglet. */
  sections: Section[];
}

/** Un vêtement = modèle + 2 couleurs + motif. */
function garmentSection(title: string, key: string, options: OptionList, thumbs: FocusArea): Section {
  return {
    title,
    controls: [
      { kind: 'choice', path: `outfit.${key}.type`, label: 'Modèle', options, thumbs },
      { kind: 'color', path: `outfit.${key}.color1`, label: 'Couleur principale', palette: key === 'armor' ? 'metal' : 'cloth' },
      { kind: 'color', path: `outfit.${key}.color2`, label: 'Couleur secondaire', palette: key === 'armor' ? 'metal' : 'cloth' },
      { kind: 'choice', path: `outfit.${key}.pattern`, label: 'Motif', options: PATTERNS },
    ],
  };
}

export const TABS: Tab[] = [
  {
    id: 'visage',
    label: 'Visage',
    icon: '🙂',
    sections: [
      {
        title: 'Forme',
        controls: [
          { kind: 'choice', path: 'face.shape', label: 'Forme du visage', options: FACE_SHAPES, thumbs: 'visage' },
          { kind: 'slider', path: 'face.jaw', label: 'Mâchoire', left: 'fine', right: 'large' },
          { kind: 'color', path: 'face.skin', label: 'Teint', palette: 'skin' },
          { kind: 'choice', path: 'face.ears', label: 'Oreilles', options: EARS, thumbs: 'visage' },
        ],
      },
      {
        title: 'Yeux',
        controls: [
          { kind: 'choice', path: 'face.eyes.shape', label: 'Forme', options: EYE_SHAPES, thumbs: 'visage' },
          { kind: 'slider', path: 'face.eyes.size', label: 'Taille', left: 'petits', right: 'grands' },
          { kind: 'slider', path: 'face.eyes.spacing', label: 'Écartement', left: 'rapprochés', right: 'écartés' },
          { kind: 'color', path: 'face.eyes.iris', label: 'Couleur de l’iris', palette: 'eyes' },
          { kind: 'choice', path: 'face.eyes.lashes', label: 'Cils', options: LASHES },
        ],
      },
      {
        title: 'Sourcils',
        controls: [
          { kind: 'choice', path: 'face.brows.shape', label: 'Forme', options: BROW_SHAPES, thumbs: 'visage' },
          { kind: 'slider', path: 'face.brows.thickness', label: 'Épaisseur', left: 'fins', right: 'épais' },
          { kind: 'color', path: 'face.brows.color', label: 'Couleur', palette: 'hair' },
        ],
      },
      {
        title: 'Nez',
        controls: [
          { kind: 'choice', path: 'face.nose.shape', label: 'Forme', options: NOSE_SHAPES, thumbs: 'visage' },
          { kind: 'slider', path: 'face.nose.size', label: 'Taille', left: 'petit', right: 'grand' },
        ],
      },
      {
        title: 'Bouche',
        controls: [
          { kind: 'choice', path: 'face.mouth.expression', label: 'Expression', options: EXPRESSIONS, only: EDITOR_EXPRESSIONS, thumbs: 'visage' },
          { kind: 'choice', path: 'face.mouth.shape', label: 'Forme', options: MOUTH_SHAPES },
          { kind: 'slider', path: 'face.mouth.lips', label: 'Lèvres', left: 'fines', right: 'épaisses' },
          { kind: 'color', path: 'face.mouth.lipColor', label: 'Couleur des lèvres', palette: 'lips' },
        ],
      },
      {
        title: 'Marques',
        controls: [
          { kind: 'toggle', path: 'face.marks.freckles', label: 'Taches de rousseur' },
          { kind: 'choice', path: 'face.marks.scar', label: 'Cicatrice', options: SCARS, thumbs: 'visage' },
          { kind: 'choice', path: 'face.marks.tattoo', label: 'Tatouage', options: FACE_TATTOOS, thumbs: 'visage' },
          { kind: 'choice', path: 'face.marks.makeup', label: 'Maquillage', options: MAKEUPS, thumbs: 'visage' },
          { kind: 'color', path: 'face.marks.color', label: 'Couleur des tatouages et maquillage', palette: 'fantasy' },
        ],
      },
    ],
  },
  {
    id: 'cheveux',
    label: 'Cheveux',
    icon: '💇',
    sections: [
      {
        title: 'Coiffure',
        controls: [
          { kind: 'choice', path: 'hair.style', label: 'Coupe', options: HAIR_STYLES, thumbs: 'visage' },
          { kind: 'color', path: 'hair.color1', label: 'Couleur des racines', palette: 'hair' },
          { kind: 'color', path: 'hair.color2', label: 'Couleur des pointes', palette: 'hair' },
        ],
      },
      {
        title: 'Pilosité',
        controls: [
          { kind: 'choice', path: 'hair.beard', label: 'Barbe', options: BEARDS, thumbs: 'visage' },
          { kind: 'choice', path: 'hair.mustache', label: 'Moustache', options: MUSTACHES, thumbs: 'visage' },
        ],
      },
    ],
  },
  {
    id: 'corps',
    label: 'Corps',
    icon: '🧍',
    sections: [
      {
        title: 'Silhouette',
        controls: [
          { kind: 'slider', path: 'body.height', label: 'Taille', left: 'petit', right: 'grand' },
          { kind: 'slider', path: 'body.build', label: 'Carrure', left: 'fine', right: 'costaude' },
          { kind: 'slider', path: 'body.shape', label: 'Morphologie', left: 'mince', right: 'ronde' },
          { kind: 'slider', path: 'body.gender', label: 'Silhouette (3D)', left: 'féminine', right: 'masculine' },
        ],
      },
      {
        title: 'Options fantastiques',
        controls: [
          { kind: 'choice', path: 'body.wings', label: 'Ailes', options: WINGS, thumbs: 'entier' },
          { kind: 'choice', path: 'body.tail', label: 'Queue', options: TAILS, thumbs: 'entier' },
          { kind: 'choice', path: 'body.horns', label: 'Cornes', options: HORNS, thumbs: 'visage' },
          { kind: 'color', path: 'body.fantasyColor', label: 'Couleur fantastique', palette: 'fantasy' },
        ],
      },
    ],
  },
  {
    id: 'tenue',
    label: 'Tenue',
    icon: '👕',
    sections: [
      garmentSection('Haut', 'top', TOPS, 'buste'),
      garmentSection('Bas', 'bottom', BOTTOMS, 'jambes'),
      garmentSection('Chaussures', 'shoes', SHOES, 'pieds'),
      garmentSection('Cape', 'cape', CAPES, 'entier'),
      garmentSection('Armure', 'armor', ARMORS, 'entier'),
    ],
  },
  {
    id: 'accessoires',
    label: 'Accessoires',
    icon: '🎩',
    sections: [
      {
        title: 'Tête',
        controls: [
          { kind: 'choice', path: 'accessories.head', label: 'Chapeau ou casque', options: HEADWEAR, thumbs: 'visage' },
          { kind: 'color', path: 'accessories.headColor', label: 'Couleur', palette: 'cloth' },
          { kind: 'choice', path: 'accessories.glasses', label: 'Lunettes', options: GLASSES, thumbs: 'visage' },
        ],
      },
      {
        title: 'Bijoux',
        controls: [
          { kind: 'choice', path: 'accessories.jewelry', label: 'Bijou', options: JEWELRY, thumbs: 'buste' },
          { kind: 'color', path: 'accessories.jewelryColor', label: 'Métal', palette: 'metal' },
        ],
      },
      {
        title: 'En main',
        controls: [
          { kind: 'choice', path: 'accessories.item', label: 'Objet ou arme', options: ITEMS, thumbs: 'entier' },
          { kind: 'color', path: 'accessories.itemColor', label: 'Couleur', palette: 'metal' },
        ],
      },
    ],
  },
  {
    id: 'scene',
    label: 'Fond et pose',
    icon: '🖼️',
    sections: [
      {
        title: 'Décor',
        controls: [{ kind: 'choice', path: 'scene.background', label: 'Fond', options: BACKGROUNDS, thumbs: 'entier', background: true }],
      },
      {
        title: 'Pose',
        controls: [{ kind: 'choice', path: 'scene.pose', label: 'Pose', options: POSES, thumbs: 'entier' }],
      },
    ],
  },
];

export const LIP_COLORS = ['#c96b6b', '#e07a8a', '#b04a5a', '#8a3b5c', '#d98b6a', '#a0524a', '#6b2f4a', '#3a2a4a', '#4a7fbf', '#2a2a2a'];
