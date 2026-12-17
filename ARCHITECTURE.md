# Architecture d’« Atelier des Héros »

Ce document explique comment le jeu est construit et comment l’étendre, en particulier
pour ajouter un **style 3D** plus tard (phase 2).

---

## 1. Vue d’ensemble

```
atelier-des-heros/
├── shared/   Code commun au serveur et au navigateur (TypeScript + Zod)
├── server/   Serveur Node : Express + Socket.IO, état de jeu en mémoire
└── client/   Interface : Vite + React, rendu des personnages en SVG
```

- **Un seul serveur, sur le PC de l’organisateur.** Il sert les pages du jeu et gère les salles
  via Socket.IO. Rien n’est stocké sur disque : pas de base de données, pas de comptes.
- **Le serveur fait autorité.** C’est lui qui tient le minuteur, choisit le thème, fige les
  personnages, compte les votes et les points. Le navigateur ne fait qu’afficher et envoyer
  les actions du joueur.
- **Seul du JSON circule sur le réseau.** Un personnage est un objet `CharacterData`
  (voir `shared/src/character.ts`), validé par Zod à chaque réception. Les images sont
  fabriquées dans le navigateur de chaque joueur, à partir de ce JSON.

### Le parcours d’une partie

| Phase (serveur)  | Ce qui se passe                                                                  | Fichiers clés                                        |
| ---------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| salon            | Joueurs, réglages, avatars animés, emotes en direct (touches 1 à 4)              | `server/src/rooms.ts`, `client/src/pages/Lobby.tsx`  |
| `apparence`      | Thème imposé, éditeur, envoi du perso toutes les 5 s                             | `server/src/game.ts`, `client/src/game/CreationPhase.tsx` |
| `pouvoirs`       | 2 capacités + 2 emotes (l’apparence est verrouillée par le serveur)              | `client/src/powers/PowersEditor.tsx`                 |
| `defile`         | Persos anonymes, 15 s chacun : entrée, emote 1, capacité 1, capacité 2, emote 2  | `client/src/game/ParadePhase.tsx`                    |
| `vote`           | 1 à 5 étoiles pour les autres, fin anticipée quand tout le monde a validé        | `server/src/game.ts`, `client/src/game/VotePhase.tsx` |
| `resultats`      | Auteurs révélés, points = moyenne × 100, +50 au meilleur (ex æquo compris)       | `server/src/scoring.ts`                              |
| `podium`         | Top 3, galerie, export PNG, « Rejouer »                                          | `client/src/game/PodiumPhase.tsx`                    |

La machine à états (`server/src/game.ts`) reçoit une **horloge injectable** : les tests
(`game.test.ts`) avancent le temps instantanément pour vérifier minuteurs, votes et scores.

### Sécurité et robustesse

- Mot de passe vérifié dès la connexion Socket.IO (comparaison à temps constant),
  5 essais ratés par adresse IP puis 60 s de blocage.
- Chaque joueur reçoit un identifiant + un jeton. Recharger la page (F5) redonne la même place.
  Le brouillon du perso en cours est aussi gardé dans l’onglet.
- Si l’hôte part, le rôle passe au joueur suivant. Un joueur arrivé en cours de partie
  participe à la manche suivante.
- Pendant la partie, les avatars du salon ne sont pas envoyés, pour ne pas trahir les auteurs.

---

## 2. Les personnages : données, squelette, styles

### 2.1 Les données (`CharacterData`)

Le JSON du personnage ne dit **rien du style de dessin** : il décrit un visage (forme, yeux,
nez…), des cheveux, un corps, une tenue, des accessoires, une scène, 2 capacités et 2 emotes.
Le champ `style` indique seulement quel pack utiliser pour le dessiner.

### 2.2 Le squelette (`shared/src/rig.ts`)

Le corps est découpé en **parties articulées** (`tete`, `torse`, `bras-d-haut`, `bras-d-bas`,
`main-d`, `jambe-g-bas`, `queue`, `aile-d`…), organisées en hiérarchie. Chaque partie a un
**pivot** (l’articulation). Une pose = une rotation, un décalage et une échelle par partie.

Dans le SVG, chaque partie est un groupe `<g data-part="…" data-pivot="x y">`. Les groupes
restent « à plat » (pas imbriqués) : le moteur calcule la matrice finale de chaque partie en
composant celles de ses parents (`computeWorldMatrices`). On peut ainsi dessiner les calques
dans l’ordre de profondeur voulu (bras devant le torse, cape derrière…).

### 2.3 Les packs de style (`client/src/styles/<nom>/`)

Chaque style respecte l’interface `StylePack` (`shared/src/style-pack.ts`) :

```ts
interface StylePack {
  id: StyleId;
  name: string;
  description: string;
  palettes: StylePalettes;              // nuanciers proposés dans l’éditeur
  render(perso: CharacterData, options: RenderOptions): string; // renvoie un SVG
}
```

Les 4 packs 2D partagent les **formes** (`styles/common/parts/`) et diffèrent par :

| Ingrédient    | Rôle                                                       | Exemple                                                      |
| ------------- | ---------------------------------------------------------- | ------------------------------------------------------------ |
| `proportions` | taille de la tête, longueur des membres                    | Cartoon : grosse tête ; Semi-réaliste : proportions réelles  |
| `flavor`      | détails du visage (taille des yeux, menton, nez…)           | Animé : yeux immenses, menton pointu                         |
| `painter`     | façon de peindre chaque forme (contour, ombre, reflets)    | Cartoon : encre épaisse ; Animé : cel-shading ; Semi : dégradés |
| `decor`       | effets en plus (filtre, éclairage, particules, runes)      | Fantasy : aura, cercle de runes animé, particules            |

Pour **ajouter un style 2D** : créer `client/src/styles/mon-style/index.ts` qui exporte un
`StylePack`, ajouter son identifiant dans `STYLE_IDS` (`shared/src/game-rules.ts`), puis
l’inscrire dans `client/src/styles/index.ts`. Les tests (`styles.test.ts`) dessinent
automatiquement toutes les options avec chaque pack.

### 2.4 Le moteur d’animation (`client/src/anim/engine.ts`)

- Les animations sont des **fichiers JSON** (`client/src/anim/emotes/*.json`,
  `client/src/anim/casts/*.json`) : des étapes clés par partie du squelette, des changements
  d’expression (bouche, yeux, clin d’œil) et de petits effets (cœurs, étoiles, larmes…).
- Le moteur ajoute la « vie » au repos (respiration, clignements, balancement des ailes et de
  la queue) et mélange en douceur la pose de base et l’animation.
- La lecture d’une animation (`sampleAnimation`, dans `shared/`) est une fonction pure,
  sans DOM : **elle servira telle quelle pour la 3D**.

### 2.5 Les effets des capacités (`client/src/powers/`)

Une capacité = un **élément** (aspect des particules : flammes, éclats de glace, éclairs,
gouttes, feuilles, fumée, rayons, runes) × une **forme** (trajectoire : projectile, rayon,
explosion, aura, bouclier, cercle runique, invocation). Le rendu se fait en **Canvas 2D**
par-dessus le personnage, en suivant la position réelle de sa main et de son torse.
Il s’adapte au style : contours épais et onomatopées (Cartoon), lignes de vitesse et flash
(Animé), lueurs et mélange additif (Semi-réaliste, Fantasy). Les sons sont synthétisés avec
Web Audio (aucun fichier audio).

---

## 3. Phase 2 : brancher un style 3D

L’architecture a été pensée pour qu’un style 3D vienne **s’ajouter** sans rien casser.

### 3.1 Ce qui ne change pas

- Le JSON `CharacterData`, sa validation Zod et tout le serveur.
- Le squelette logique (`RIG_PARTS`) et les animations JSON : un fichier « danse » décrit
  des rotations d’articulations, que ce soit pour des groupes SVG ou des os 3D.
- Les phases de jeu, le vote, les scores.

### 3.2 Les briques prévues (toutes gratuites et libres)

| Brique                                   | Licence             | Usage                                                        |
| ---------------------------------------- | ------------------- | ------------------------------------------------------------ |
| [Three.js](https://threejs.org)          | MIT                 | moteur 3D dans le navigateur (WebGL)                         |
| Modèles de base **MakeHuman / MPFB**     | CC0 (domaine public) pour les modèles exportés | corps humain avec **morph targets** (formes de visage, corpulence…) |
| [@pixiv/three-vrm](https://github.com/pixiv/three-vrm) | MIT  | charger des avatars **VRM** (format ouvert d’avatars 3D), avec expressions et os humanoïdes standard |

> À vérifier au moment de l’intégration : la licence exacte de chaque fichier 3D ajouté
> (n’utiliser que du CC0 ou équivalent, et l’indiquer dans un fichier `CREDITS.md`).
> Tous les fichiers 3D seront copiés dans le projet (pas de téléchargement depuis Internet
> pendant le jeu), pour rester 100 % hors ligne.

### 3.3 Comment le pack 3D se branche

1. **Un nouveau type de pack.** On élargit l’interface avec un rendu « monté » dans un élément
   de la page, au lieu d’une chaîne SVG :

   ```ts
   interface StylePack3D {
     id: StyleId;                 // ex. 'realiste-3d'
     kind: '3d';
     name: string;
     palettes: StylePalettes;
     /** Crée la scène 3D dans `container` et renvoie un contrôleur. */
     mount(container: HTMLElement, perso: CharacterData): CharacterRenderer3D;
   }

   interface CharacterRenderer3D {
     update(perso: CharacterData): void;    // l’éditeur a changé un réglage
     setPose(pose: Pose): void;             // même format de pose que le SVG
     setExpression(mouth: ExpressionId, eyes: EyeState): void;
     snapshot(): Promise<Blob>;             // export PNG du podium
     destroy(): void;
   }
   ```

   `CharacterView` choisit simplement entre l’ancien chemin (`render()` → SVG) et le nouveau
   (`mount()` → canvas WebGL) selon le pack.

2. **Des réglages vers les morph targets.** Une table de correspondance traduit chaque réglage
   du JSON en poids de morph targets ou en choix de maillage :
   `face.jaw` → morph « mâchoire large », `body.build` → morph « musclé »,
   `face.eyes.size` → morph « grands yeux », `hair.style` → maillage de cheveux à afficher,
   `outfit.top.type` → vêtement à afficher, couleurs → `material.color`.

3. **Du squelette 2D vers les os 3D.** Une table relie chaque partie du rig aux os humanoïdes
   VRM (`tete` → `head`, `bras-d-haut` → `rightUpperArm`, `bras-d-bas` → `rightLowerArm`,
   `main-d` → `rightHand`, `jambe-g-bas` → `leftLowerLeg`…). Le même `sampleAnimation()`
   produit une pose ; le pack 3D convertit chaque rotation (en degrés, dans le plan de l’écran)
   en rotation de l’os autour de l’axe Z de la caméra. Les 12 emotes existantes fonctionnent
   donc sans être réécrites (on pourra ensuite les enrichir avec une profondeur).

4. **Les expressions** passent par les « expressions » VRM (`happy`, `angry`, `surprised`,
   `blink`…), reliées aux valeurs `sourire`, `colere`, `surprise` et aux états des yeux.

5. **Les effets des capacités** restent en Canvas 2D par-dessus la vue 3D : il suffit que
   le pack 3D fournisse la position à l’écran de la main, du torse et des pieds
   (projection des os avec la caméra), exactement comme les `Anchors` actuels.

6. **Performance.** Une seule scène WebGL à la fois en grand (éditeur, défilé) ; les vignettes
   et la galerie utilisent des images fixes (`snapshot()`), pour ne pas ouvrir 8 contextes WebGL.

### 3.4 Plan de travail conseillé pour la phase 2

1. Ajouter `three` et `@pixiv/three-vrm` (gratuits, installés par `npm install`).
2. Exporter un modèle de base depuis MakeHuman/MPFB (CC0) en glTF/VRM avec ses morph targets,
   le placer dans `client/public/modeles/`.
3. Créer `client/src/styles/realiste-3d/` avec `mount()`, la table réglages → morphs et
   la table rig → os.
4. Adapter `CharacterView` (choix SVG ou 3D) et l’export PNG.
5. Ajouter `'realiste-3d'` à `STYLE_IDS` : il apparaît alors dans le salon et l’éditeur.

---

## 4. Tests

- `npm test` lance Vitest :
  - serveur : salles, mot de passe, scores, minuteurs et votes (horloge simulée) ;
  - partagé : squelette, animations, schémas ;
  - client : chaque option de l’éditeur dessinée avec chacun des 4 styles, persos aléatoires valides.
- `npm run typecheck` vérifie les types TypeScript des trois parties.
