# AES LIB GAME

Jeu de tir (FPS) de reconquête territoriale, en **fiction dans un futur proche** : la force commune du Burkina Faso, du Mali et du Niger libère ses villes, puis la campagne continue vers le Soudan.
Application web installable sur Android (PWA), qui marche **100 % hors connexion**.

> Aucun vrai dirigeant, aucune vraie victime, aucune vraie attaque. Les ennemis appartiennent à des organisations inventées. Le jeu ne vise aucun peuple, aucune ethnie, aucune religion.

---

## Où en est le jeu ? (étape 2 sur 5)

| Partie | État |
|---|---|
| Comptes (pseudo + code PIN), plusieurs comptes par téléphone | ✅ fait |
| Sauvegarde automatique, export / import dans un fichier, réinitialisation | ✅ fait |
| Menu, Profil (grade, XP, médailles), Réglages, Crédits | ✅ fait |
| Escouade de 6 soldats, import / recadrage de photo | ✅ fait |
| Cartes réelles du Burkina Faso, du Mali, du Niger et du Soudan (4 niveaux de zoom) | ✅ fait |
| Campagne : villes, ordre de déblocage, briefings, journal radio | ✅ fait |
| Armurerie (déblocage par XP) | ✅ fait |
| Mode hors connexion + mise à jour sans bloquer l'ancienne version | ✅ fait |
| Combat FPS 3D : Ouagadougou phase 1 (QG, 3 étages) et phase 2 (aéroport, 3 vagues, pick-up armés) | ✅ étape 2 |
| Opération rapide (3 types, jour/aube/nuit, 4 météos), Entraînement (tutoriel en 10 étapes) | ✅ étape 2 |
| Bilan : 3 étoiles (temps, précision, civils), XP, quêtes, déblocages | ✅ étape 2 |
| APK Android signé, fabriqué par GitHub Actions et publié dans les Releases | ✅ étape 2 (il faut d'abord ajouter les 2 secrets, voir plus bas) |
| Reste du Burkina (missions des autres villes), nouvelles unités ennemies | ⏳ étape 3 |
| Mali, Niger, véhicules pilotables, boss | ⏳ étape 4 |
| Soudan, mode Survie jouable, voix enregistrées, musique de combat, optimisation | ⏳ étape 5 |

### Commandes en combat

| Téléphone (paysage) | Clavier / souris |
|---|---|
| Pouce gauche n'importe où à gauche : joystick (pousser à fond vers l'avant = courir) | Z Q S D ou W A S D, Maj pour courir |
| Glisser à droite (ou sur TIRER) : regarder | Souris (cliquer dans le jeu pour la capturer) |
| TIRER (maintenir), VISER (bascule), RECH., GREN., ACCR., COMP. | Clic gauche, clic droit, R, G, C / Ctrl, F / Q |
| Toucher le panneau de l'arme : changer d'arme | 1, 2 ou Tab |
| Suivre / Tenir / Attaquer (en haut à droite) | 3, 4, 5 |
| Bouton d'action (libérer, ramasser, hisser le drapeau) | E ou Espace |
| II : pause | Échap ou P |

Les boutons se déplacent et se redimensionnent dans **Réglages**.

---

## Mettre le jeu en ligne avec Vercel (depuis un téléphone)

1. Ouvre **vercel.com** dans le navigateur du téléphone et connecte-toi avec ton compte GitHub.
2. Touche **Add New… → Project**, puis **Import** à côté du dépôt **Nk**.
3. Dans **Root Directory**, touche **Edit** et choisis le dossier **`aes-lib-game`** (important : le jeu est dans ce dossier).
4. Vercel reconnaît tout seul « Vite ». Ne change rien d'autre et touche **Deploy**.
5. Le jeu est sur la branche **`claude/sharp-bohr-jz4063`**. Si Vercel affiche « No Production Deployment », va dans
   **Settings → Git → Production Branch**, écris `claude/sharp-bohr-jz4063`, enregistre, puis **Deployments → Redeploy**.
6. Tu obtiens un lien du type `https://aes-lib-game-xxxx.vercel.app`. Ouvre-le dans **Chrome** sur Android, puis menu **⋮ → Installer l'application** (ou « Ajouter à l'écran d'accueil »).

Chaque nouvelle version poussée sur la branche est mise en ligne automatiquement. Dans le jeu, un bandeau « Nouvelle version prête » apparaît : la partie en cours n'est jamais bloquée.

---

## Pour les développeurs

```bash
npm install
npm run dev        # serveur de développement
npm run build      # vérification TypeScript + fabrication dans dist/
npm run preview    # tester la version fabriquée
npm test           # tests automatiques (comptes, XP, déblocage, sauvegarde, cartes, combat)
```

Node.js 22 ou plus récent (Node 24 pour les commandes Capacitor `npx cap …`).

Mode test du combat : ajouter `?debug=1` à l'adresse affiche les images par seconde et expose `window.__aesMoteur` (téléportation, ennemis éliminés, temps accéléré) pour les tests automatiques.

### Dossiers

| Dossier | Contenu |
|---|---|
| `src/comptes/` | comptes, code PIN haché (PBKDF2-SHA-256 + sel, Web Crypto), sauvegarde, photos (IndexedDB), export/import, service Supabase optionnel |
| `src/escouade/` | les 6 soldats, portraits, recadrage photo |
| `src/carte/` | carte interactive (d3-geo + d3-zoom), plans de ville schématiques |
| `src/campagne/` | `campagne.json` (villes, coordonnées, missions, récompenses) et moteur de progression |
| `src/combat/` | catalogue de l'armurerie, écran de combat, HUD, bilan, notation, application du résultat |
| `src/combat/moteur/` | moteur FPS (Three.js) : monde et collisions, navigation A*, couverts, IA (ennemis, coéquipiers, civils, otages), armes, grenades, véhicules, météo, effets |
| `src/combat/missions/` | QG et aéroport d'Ouagadougou, Opération rapide (quartier généré), Entraînement |
| `android/` | projet Android (Capacitor) : icônes, écran de démarrage, plein écran, signature lue dans les secrets |
| `src/ennemis/` | catalogue des ennemis fictifs (unités, comportements de l’IA) et réglages des 3 difficultés |
| `src/interface/` | écrans, thème, navigation (le bouton retour d'Android fonctionne) |
| `src/sons/` | musique djembé / balafon / kora et effets, générés en direct (Web Audio) ; répliques radio |
| `public/assets/cartes/` | cartes TopoJSON hors connexion : `bf.json`, `mali.json`, `niger.json`, `soudan.json`, `aes.json` + `rapport-cartes.json` |
| `public/assets/soldats/` | portraits d'origine (créations originales) |
| `public/sw.js` | service worker (hors connexion, une version = un cache) |
| `scripts/` | téléchargement et construction des cartes, génération des portraits et icônes |
| `tests/` | tests Vitest |

### Cartes : sources et reconstruction

Les contours ne sont **jamais dessinés à la main** : ils viennent de données ouvertes.

- **Natural Earth 1:10m** (domaine public) : pays, provinces/régions du Burkina Faso, du Mali et du Niger, villes, fleuves, lacs, routes.
- **geoBoundaries** – Soudan ADM1 (OCHA, 2020), licence **CC BY 3.0 IGO** : les 18 États du Soudan + la zone d'Abyei.

```bash
npm run cartes:telecharger   # télécharge les données sources dans .cache-cartes/
npm run cartes:construire    # fabrique public/assets/cartes/*.json et le rapport
```

Les **17 régions du Burkina Faso (réforme de 2025)** sont reconstruites en regroupant les 45 provinces des données ouvertes (qui ont encore l'ancien découpage). Les écarts connus sont listés dans `public/assets/cartes/rapport-cartes.json` et dans l'écran **Crédits** du jeu.

Les **plans de ville** sont **schématiques** (signalés comme tels à l'écran) : quartiers, rues et lieux de mission sont stylisés ; seuls la côte, les fleuves et les grandes routes suivent leur vrai tracé. Aucun vrai site militaire n'est représenté.

### Synchronisation en ligne (facultative)

Le jeu marche sans serveur. Pour activer la synchronisation avec Supabase :

1. Crée un projet Supabase, active **Anonymous sign-ins** (Authentication → Providers).
2. Exécute `supabase/schema.sql` dans l'éditeur SQL (tables `profiles`, `campaign_state`, `soldier_avatars` avec sécurité par ligne).
3. Dans Vercel → Settings → Environment Variables, ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (voir `.env.example`), puis redéploie.

Les photos des soldats ne sont **jamais envoyées** : elles restent sur le téléphone.

### Portraits et icônes

`npm run portraits` refait les portraits (`public/assets/soldats/*.jpg`) et les icônes (`public/assets/icones/*.png`) à partir d'illustrations vectorielles originales. Il faut le paquet `playwright` et Chromium.

---

## Répliques en langues locales — à faire vérifier

Elles sont toujours sous-titrées en français.

| Langue | Réplique | Sens voulu |
|---|---|---|
| Mooré | Ne y yibeogo ! | Bonjour ! (le matin) |
| Mooré | Barka ! | Merci ! |
| Mooré | Laafi bala. | Tout va bien (la paix seulement). |
| Bambara | Aw ni ce ! | Salut à vous tous ! / Merci à vous ! |
| Bambara | I ka kɛnɛ wa ? | Tu vas bien ? |
| Bambara | An ka taa ! | Allons-y ! |
| Haoussa | Sannu ! | Salut ! |
| Haoussa | Mu tafi ! | Allons-y ! |
| Haoussa | Na gode. | Merci. |
| Haoussa | Yi hankali ! | Faites attention ! |

---

## APK Android (GitHub Actions)

À chaque envoi sur la branche `claude/sharp-bohr-jz4063`, le workflow **AES LIB GAME — APK Android** lance les tests, fabrique le jeu, puis l'APK signé, et le publie :
- une release par version : `aes-lib-game-v0.2.N` ;
- un lien fixe vers le dernier APK : release **`aes-lib-game-apk`**, fichier `AES-LIB-GAME.apk`.

**Toujours la même clé de signature** (sinon Android refuse d'installer la mise à jour). Elle n'est jamais dans le dépôt : elle est dans deux secrets du dépôt GitHub.

1. Sur GitHub (navigateur du téléphone) : dépôt **Nk** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Nom `AES_CLE_APK` : colle tout le contenu du fichier `AES_CLE_APK.txt` (la clé en base64).
3. Nom `AES_CLE_MDP` : colle le contenu de `AES_CLE_MDP.txt` (le mot de passe).
4. Onglet **Actions** → **AES LIB GAME — APK Android** → dernier passage → **Re-run jobs**.

Garde une copie privée des fichiers de clé (par exemple dans un coffre de mots de passe). Si elle est perdue, les prochains APK devront être installés après avoir désinstallé l'ancien (la progression du téléphone serait perdue : exporte-la avant depuis le Profil).

Installer : télécharge `AES-LIB-GAME.apk` depuis la release `aes-lib-game-apk`, ouvre-le et autorise l'installation depuis le navigateur si Android le demande. Android 8 ou plus récent. Seules permissions : Internet (chargement interne) et vibreur.

---

## Licences

- Code, illustrations, emblème, musique et sons : créations originales pour AES LIB GAME.
- Natural Earth : domaine public. geoBoundaries (OCHA) : CC BY 3.0 IGO.
- Bibliothèques : React (MIT), d3 (ISC), topojson (ISC), Three.js (MIT), Capacitor (MIT), Vite (MIT), TypeScript (Apache 2.0).
