# AES LIB GAME

Jeu de tir (FPS) de reconquête territoriale, en **fiction dans un futur proche** : la force commune du Burkina Faso, du Mali et du Niger libère ses villes, puis la campagne continue vers le Soudan.
Application web installable sur Android (PWA), qui marche **100 % hors connexion**.

> Aucun vrai dirigeant, aucune vraie victime, aucune vraie attaque. Les ennemis appartiennent à des organisations inventées. Le jeu ne vise aucun peuple, aucune ethnie, aucune religion.

---

## Où en est le jeu ? (étape 1 sur 5)

| Partie | État |
|---|---|
| Comptes (pseudo + code PIN), plusieurs comptes par téléphone | ✅ fait |
| Sauvegarde automatique, export / import dans un fichier, réinitialisation | ✅ fait |
| Menu, Profil (grade, XP, médailles), Réglages, Crédits | ✅ fait |
| Escouade de 6 soldats, import / recadrage de photo | ✅ fait |
| Cartes réelles du Burkina Faso, du Mali, du Niger et du Soudan (4 niveaux de zoom) | ✅ fait |
| Campagne : villes, ordre de déblocage, briefings, journal radio | ✅ fait (les missions ne se jouent pas encore) |
| Armurerie (déblocage par XP) | ✅ fait |
| Mode hors connexion + mise à jour sans bloquer l'ancienne version | ✅ fait |
| Combat FPS 3D (mission d'Ouagadougou), Opération rapide, tutoriel, premier APK | ⏳ étape 2 |
| Reste du Burkina, armes en jeu, ennemis, coéquipiers IA | ⏳ étape 3 |
| Mali, Niger, véhicules, boss | ⏳ étape 4 |
| Soudan, mode Survie jouable, voix, optimisation | ⏳ étape 5 |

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
npm test           # tests automatiques (comptes, XP, déblocage, sauvegarde, cartes)
```

Node.js 20 ou plus récent.

### Dossiers

| Dossier | Contenu |
|---|---|
| `src/comptes/` | comptes, code PIN haché (PBKDF2-SHA-256 + sel, Web Crypto), sauvegarde, photos (IndexedDB), export/import, service Supabase optionnel |
| `src/escouade/` | les 6 soldats, portraits, recadrage photo |
| `src/carte/` | carte interactive (d3-geo + d3-zoom), plans de ville schématiques |
| `src/campagne/` | `campagne.json` (villes, coordonnées, missions, récompenses) et moteur de progression |
| `src/combat/` | catalogue de l'armurerie (le combat 3D arrive à l'étape 2) |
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

## Licences

- Code, illustrations, emblème, musique et sons : créations originales pour AES LIB GAME.
- Natural Earth : domaine public. geoBoundaries (OCHA) : CC BY 3.0 IGO.
- Bibliothèques : React (MIT), d3 (ISC), topojson (ISC), Vite (MIT), TypeScript (Apache 2.0).
