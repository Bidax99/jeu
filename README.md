# 🎨 Atelier des Héros

Un jeu de soirée entre amis : chacun crée un personnage sur un thème imposé, en temps limité, puis tout le monde vote pour le plus réussi.

Le jeu tourne **sur ton PC**. Tes amis le rejoignent depuis leur navigateur. Pas de compte, pas d’hébergement, rien de payant, et ça marche même sans Internet.

> **Le jeu est complet (étape 6 sur 6).** 4 styles de dessin, phase Pouvoirs avec effets spéciaux, défilé, vote, podium, export PNG et emotes en direct. Pour comprendre comment il est construit (et comment ajouter un style 3D plus tard), lis [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 🚀 Le plus simple : double-clic

1. Installe **Node.js** (version LTS) depuis <https://nodejs.org> si ce n’est pas déjà fait.
2. Dans le dossier du jeu, **double-clique sur `Lancer le jeu.bat`**.
   - La première fois, il installe tout seul ce qu’il faut et te demande le mot de passe de la partie.
   - Ensuite, le navigateur s’ouvre tout seul sur le jeu.
3. Garde la fenêtre noire ouverte pendant la partie. Pour arrêter le jeu, ferme-la.

Les sections suivantes expliquent la même chose « à la main », si tu préfères.

---

## 1. Installation (une seule fois)

### a) Installer Node.js

1. Va sur <https://nodejs.org> et télécharge la version **LTS** (le gros bouton vert de gauche).
2. Lance l’installateur et clique sur « Suivant » jusqu’au bout (les options par défaut conviennent).

### b) Ouvrir un terminal dans le dossier du jeu

1. Ouvre le dossier du jeu dans l’Explorateur Windows. Attention : quand on extrait un zip, Windows crée souvent un sous-dossier. Il faut être dans le dossier qui contient le fichier `package.json`.
2. Clique dans la barre d’adresse en haut, efface le texte, tape `cmd` puis appuie sur **Entrée**. Une fenêtre noire s’ouvre : c’est le terminal, déjà placé dans le bon dossier.
3. Vérifie que Node est bien installé en tapant :

   ```
   node -v
   ```

   Tu dois voir un numéro comme `v24.x.x`. (Si la commande est inconnue, ferme et rouvre le terminal, ou redémarre le PC.)

### c) Installer les dépendances du projet

```
npm install
```

Ça télécharge les bibliothèques open source utilisées par le jeu (une ou deux minutes la première fois).

### d) Choisir le mot de passe

1. Dans le dossier du jeu, copie le fichier `.env.example` et renomme la copie en `.env` (juste `.env`, sans rien avant le point).
   En ligne de commande : `copy .env.example .env`
2. Ouvre `.env` avec le Bloc-notes (commande : `notepad .env`) et remplace `change-moi` par le mot de passe de ton choix :

   ```
   GAME_PASSWORD=mon-super-mot-de-passe
   ```

Sans ce mot de passe, personne ne peut créer ni rejoindre de salle.

---

## 2. Lancer le jeu

```
npm start
```

Le terminal affiche les adresses à ouvrir, par exemple :

```
🎨 Atelier des Héros : serveur prêt sur le port 3000
   Sur ce PC      : http://localhost:3000
   Pour tes amis  : http://192.168.1.42:3000
```

Laisse le terminal ouvert pendant la partie. Pour arrêter le serveur : **Ctrl + C** dans le terminal.

### Pour développer (modifier le code)

```
npm run dev
```

Puis ouvre <http://localhost:5173>. Chaque modification du code est visible immédiatement, sans relancer.

### Lancer les tests

```
npm test
```

---

## 3. Tester à plusieurs sur un seul PC

Ouvre plusieurs **onglets** sur le jeu : chaque onglet est un joueur différent.

1. Onglet 1 : mot de passe, pseudo, « Créer une salle ». Note le code à 4 lettres.
2. Onglet 2 : le mot de passe est déjà retenu, tape un autre pseudo et le code, puis « Rejoindre ».
3. Dans l’onglet 1 (l’hôte, avec la couronne 👑), change les réglages : l’onglet 2 les voit bouger en direct.
4. Recharge l’onglet 2 (F5) : il retrouve sa place dans la salle.
5. Dans l’onglet 1, clique sur « Quitter la salle » : l’onglet 2 devient l’hôte.

**Faire une partie complète rapide** (avec 2 ou 3 onglets) :

1. L’hôte règle **Manches = 1**, **Phase Apparence = 1 min**, **Phase Pouvoirs = 1 min**, puis clique sur « Lancer la partie ». (Pour aller encore plus vite, décoche « Phase Pouvoirs ».)
2. Tous les onglets reçoivent le même thème. Crée ton perso (bips à 30 s et 10 s). Ton perso part tout seul au serveur toutes les 5 secondes.
3. **Phase Pouvoirs** : donne 2 capacités à ton perso (élément, forme, couleurs, nom…) et choisis 2 emotes. Le bouton **▶ Tester** montre l’effet.
4. À zéro, c’est le **défilé** : chaque perso passe 15 secondes, sans le nom de son auteur (entrée, emote, capacité 1, capacité 2, emote).
5. **Vote** : donne de 1 à 5 étoiles aux autres persos (pas au tien), puis « Valider mes votes ». Quand tout le monde a validé, on passe directement aux résultats.
6. **Résultats** : les auteurs sont révélés. Points = moyenne des étoiles × 100, et +50 pour le meilleur perso.
7. **Podium** : les 3 meilleurs, la galerie de toutes les manches, le bouton pour **télécharger ton perso en PNG**, et « Rejouer » pour l’hôte.

Astuces :
- Recharge un onglet (F5) en pleine création : tu retrouves ton perso là où tu l’avais laissé.
- Au salon, aux résultats et au podium, appuie sur les touches **1, 2, 3, 4** (ou clique sur les boutons « Emotes ») : ton perso fait une emote chez tout le monde. Une emote toutes les 3 secondes maximum.
- Les sons sont fabriqués par le jeu lui-même. Si tu n’entends rien, clique une fois dans la page (les navigateurs bloquent le son tant qu’on n’a pas cliqué).

---

## 4. L’atelier solo (créer son personnage)

Sur la page d’accueil, clique sur **« S’entraîner dans l’atelier (solo) »** (ou va directement sur `http://localhost:3000/#atelier`). Pas besoin de mot de passe pour l’atelier.

- À gauche, les onglets : Visage, Cheveux, Corps, Tenue, Accessoires, Fond et pose.
- À droite, les réglages : vignettes cliquables, curseurs et nuanciers (le « + » arc-en-ciel permet de choisir n’importe quelle couleur).
- En haut : **Annuler** (Ctrl+Z), **Rétablir** (Ctrl+Y) et **Tout aléatoire**. Chaque onglet a aussi son bouton **Aléatoire**.
- Sous l’aperçu : **Zoom visage** et les 12 emotes à essayer (survole un bouton pour voir son nom).
- Le personnage est gardé dans le navigateur : en revenant plus tard, tu le retrouves.
- Au-dessus de l’aperçu, choisis le **style** : le même personnage est redessiné en
  **Cartoon** (contours épais, grosse tête), **Animé** (grands yeux brillants, ombres nettes),
  **Semi-réaliste** (proportions réalistes, volumes peints, éclairage doux) ou
  **Fantasy** (comme le semi-réaliste, avec aura, cercle de runes animé et particules magiques).
- En haut, le bouton **✨ Pouvoirs** ouvre l’éditeur de capacités et d’emotes (le même que pendant la partie).
  Tes 2 emotes choisies deviennent les touches 1 et 2 au salon.
- Ton perso de l’atelier sert d’**avatar animé** dans le salon.

### Les règles en bref

- Une partie = 1 à 10 manches. Chaque manche a un **thème** tiré au sort (le même pour tous).
- **Phase Apparence** (1 à 5 min) : crée ton perso. **Phase Pouvoirs** (1 à 3 min, désactivable par l’hôte) : 2 capacités + 2 emotes ; l’apparence ne peut plus changer.
- **Défilé anonyme**, puis **vote** : 1 à 5 étoiles pour chaque perso sauf le tien (30 s).
- **Points** = moyenne des étoiles reçues × 100. Le meilleur perso de la manche gagne **50 points de bonus** (tous les ex æquo aussi). Les points s’additionnent d’une manche à l’autre.
- L’hôte peut **imposer un style** à tout le monde, ou limiter les styles autorisés.
- Un joueur qui arrive en cours de partie joue à partir de la manche suivante.

### Modifier ou ajouter des thèmes

Les thèmes sont dans le fichier `server/src/data/themes.json` (plus de 60). Ouvre-le avec le Bloc-notes,
ajoute une ligne entre guillemets suivie d’une virgule, par exemple `"Pirate de l’espace",`, et enregistre.
Pas besoin de tout reconstruire : le fichier est relu au début de chaque partie.

## 5. Jouer avec tes amis

### Sur le même réseau (même box / même Wi-Fi)

1. **Trouver ton adresse IP locale** : elle est affichée au lancement (« Pour tes amis »). Sinon, tape `ipconfig` dans le terminal et cherche la ligne « Adresse IPv4 » (souvent `192.168.x.x`).
2. **Autoriser le port 3000 dans le pare-feu Windows** (une seule fois) :
   - Au premier lancement, Windows peut afficher une fenêtre « Pare-feu Windows Defender » : coche **Réseaux privés** et clique sur **Autoriser**.
   - Si tu n’as pas eu la fenêtre : ouvre PowerShell **en administrateur** (clic droit sur le menu Démarrer → « Terminal (administrateur) ») et tape :

     ```
     New-NetFirewallRule -DisplayName "Atelier des Heros" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
     ```

   - Vérifie aussi que ton réseau Wi-Fi est en mode **Privé** (Paramètres → Réseau et Internet → ton Wi-Fi → « Type de profil réseau : Privé »).
3. Tes amis ouvrent `http://<ton-ip>:3000` dans leur navigateur, par exemple `http://192.168.1.42:3000`.

### À distance, sans rendre le jeu public : Tailscale (recommandé)

Tailscale crée un petit réseau privé entre vos appareils, gratuit pour un usage personnel.

1. Installe Tailscale sur ton PC (<https://tailscale.com/download>) et connecte-toi.
2. Invite tes amis dans ton réseau Tailscale (console Tailscale → « Users » → « Invite users »), ou partage-leur ton PC (« Share »). Ils installent Tailscale à leur tour.
3. Ton adresse Tailscale (elle commence par `100.`) s’affiche dans l’application Tailscale, et aussi au lancement du jeu.
4. Tes amis ouvrent `http://<ton-ip-tailscale>:3000`.

### En dépannage : un tunnel temporaire avec cloudflared

Si Tailscale n’est pas possible, `cloudflared` crée une adresse publique temporaire, sans compte :

1. Installe cloudflared (<https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/>), ou avec `winget install --id Cloudflare.cloudflared`.
2. Le jeu étant lancé, ouvre un **second** terminal et tape :

   ```
   cloudflared tunnel --url http://localhost:3000
   ```

3. Une adresse du type `https://mots-au-hasard.trycloudflare.com` s’affiche : envoie-la à tes amis. Elle change à chaque fois et disparaît quand tu fermes le terminal.

⚠️ Cette adresse est accessible à n’importe qui sur Internet : seul le mot de passe `GAME_PASSWORD` protège le jeu. Choisis-en un solide.

---

## 6. Mettre à jour le jeu

- Si tu as récupéré le jeu avec Git : `git pull`, puis `npm install`, puis `npm start`.
- Si tu as téléchargé un zip : extrais le nouveau zip, **recopie ton fichier `.env`** dedans, puis `npm install` et `npm start`.

## 7. En cas de problème

| Problème | Solution |
| --- | --- |
| « npm n’est pas reconnu » | Node.js n’est pas installé, ou le terminal était ouvert avant l’installation : ferme-le et rouvre-le. |
| PowerShell affiche « l’exécution de scripts est désactivée » | Utilise plutôt **cmd** (tape `cmd` dans la barre d’adresse de l’Explorateur, voir 1.b). |
| « ENOENT … package.json » | Tu n’es pas dans le bon dossier : ouvre le terminal dans le dossier qui contient `package.json`. |
| « Aucun mot de passe défini » | Crée le fichier `.env` (voir 1.d). |
| « Le port 3000 est déjà utilisé » | Le jeu tourne déjà dans un autre terminal : ferme-le, ou change `PORT=3001` dans `.env`. |
| Mes amis n’arrivent pas à se connecter | Vérifie le pare-feu et le réseau « Privé » (section 5), et qu’ils utilisent bien `http://` (pas `https://`) avec ton adresse IP. |
| « Trop de tentatives » | 5 mauvais mots de passe d’affilée bloquent pendant 1 minute. |

## 8. Organisation du projet

```
shared/   Code commun au serveur et au client (règles, messages réseau, validation Zod)
server/   Le serveur : Express + Socket.IO, garde l’état des parties en mémoire
client/   Le jeu dans le navigateur : Vite + React
  src/styles/      Les packs de style (un dossier par style) et les formes communes
  src/anim/        Le moteur d’animation et les emotes (fichiers JSON faciles à modifier)
  src/editor/      L’éditeur de personnage
  src/powers/      Les capacités : éditeur, effets spéciaux (Canvas 2D), icônes, sons
  src/game/        Les écrans de la partie (création, défilé, vote, résultats, podium)
```

Tout le code est commenté en français. Les explications détaillées (et le plan pour un futur
style 3D avec Three.js, MakeHuman/MPFB et VRM) sont dans [ARCHITECTURE.md](ARCHITECTURE.md).

Tout ce qui est dessiné (personnages, décors, effets, icônes) est **généré par le code** : aucune
image, aucune police ni aucun son n’est chargé depuis Internet. Les polices Fredoka et Nunito sont
incluses dans le projet (licence libre SIL OFL).
