// Règles et bornes du jeu, partagées entre le serveur et le client.
// Modifier une valeur ici la change partout (interface ET vérifications serveur).
import { z } from 'zod';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

/** Longueur d'un code de salle, ex. « KBRT ». */
export const ROOM_CODE_LENGTH = 4;
/** Lettres utilisées pour les codes : on retire I et O, trop proches de 1 et 0. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export const NICKNAME_MAX = 20;

/** Les styles graphiques prévus. Chaque style aura son « pack » dans client/src/styles/. */
export const STYLE_IDS = ['cartoon', 'anime', 'semi-realiste', 'fantasy', 'realiste-3d'] as const;
export type StyleId = (typeof STYLE_IDS)[number];
export const StyleIdSchema = z.enum(STYLE_IDS);

/** Nom affiché de chaque style. */
export const STYLE_NAMES: Record<StyleId, string> = {
  cartoon: 'Cartoon',
  anime: 'Animé',
  'semi-realiste': 'Semi-réaliste',
  'realiste-3d': 'Réaliste 3D',
  fantasy: 'Fantasy',
};

/**
 * Réglages d'une salle, choisis par l'hôte dans le salon.
 * Le schéma Zod sert à la fois à typer et à vérifier ce que le client envoie.
 */
export const RoomSettingsSchema = z
  .object({
    /** Nombre de manches (1 à 10). */
    rounds: z.number().int().min(1).max(10),
    /** Durée de la phase Apparence, en secondes (1 à 5 min). */
    creationSeconds: z.number().int().min(60).max(300),
    /** Phase Pouvoirs activée ? */
    powersEnabled: z.boolean(),
    /** Durée de la phase Pouvoirs, en secondes (1 à 3 min). */
    powersSeconds: z.number().int().min(60).max(180),
    /** Styles que les joueurs ont le droit d'utiliser. */
    allowedStyles: z.array(StyleIdSchema).min(1),
    /** « libre » : chacun choisit parmi les styles autorisés. « impose » : tout le monde utilise imposedStyle. */
    styleMode: z.enum(['libre', 'impose']),
    imposedStyle: StyleIdSchema,
  })
  .refine((s) => s.styleMode === 'libre' || s.allowedStyles.includes(s.imposedStyle), {
    message: 'Le style imposé doit faire partie des styles autorisés.',
  });
export type RoomSettings = z.infer<typeof RoomSettingsSchema>;

export const DEFAULT_SETTINGS: RoomSettings = {
  rounds: 3,
  creationSeconds: 180,
  powersEnabled: true,
  powersSeconds: 90,
  allowedStyles: [...STYLE_IDS],
  styleMode: 'libre',
  imposedStyle: 'cartoon',
};
