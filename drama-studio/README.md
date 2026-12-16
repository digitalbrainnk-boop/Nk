# 🎬 DB Drama Studio

Application web (installable sur Android) qui produit des **micro-dramas verticaux 9:16** pour YouTube Shorts, TikTok, Facebook Reels et Instagram Reels : univers, titres, histoire, personnages, découpage, prompts vidéo, images des personnages, clips vidéo, pack SEO et export ZIP pour CapCut.

Toi, tu choisis, tu valides et tu montes dans CapCut.

## Avancement

- [x] **Étape 1** : squelette Next.js, connexion Google (Supabase Auth), PWA installable, base de données et sécurité (RLS)
- [ ] **Étape 2** : Paramètres (fournisseurs d'IA, clés chiffrées, modèles, prix)
- [ ] **Étape 3** : phases 0 à 5 (validation manuelle et automatique)
- [ ] **Étape 4** : images des personnages (Gemini « Nano Banana »)
- [ ] **Étape 5** : vidéos des scènes (Gemini Omni) et mode manuel Google Flow
- [ ] **Étape 6** : pack SEO, miniature et export ZIP

## Technologies

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Auth Google, Postgres, Storage) · Vercel.

Les clés API ne passent jamais par le navigateur : tous les appels aux IA se font sur le serveur. Chaque table est protégée par Row Level Security : chaque utilisateur ne voit que ses projets.

---

## Mise en ligne depuis ton téléphone

Le code est dans le dossier `drama-studio/` du dépôt GitHub **Nk**, sur la branche `claude/sweet-archimedes-szzp9q`.

### 1. Supabase : la base de données

1. Ouvre https://supabase.com/dashboard et choisis ton projet.
2. Menu **SQL Editor** → **New query**.
3. Colle tout le contenu du fichier `supabase/migrations/20261216120000_schema_initial.sql`, puis **Run**.
   (Si Claude a accès à ton projet Supabase, il peut le faire à ta place.)
4. Note deux valeurs, tu en auras besoin pour Vercel :
   - **Project URL** : bouton **Connect** en haut, ou *Project Settings → Data API* (`https://xxxx.supabase.co`) ;
   - **Publishable key** : *Project Settings → API Keys* (`sb_publishable_…`).

### 2. Google : autoriser la connexion

1. Ouvre https://console.cloud.google.com (même compte Google que d'habitude).
2. Crée un projet (« DB Drama Studio »).
3. **APIs & Services → OAuth consent screen** (ou *Google Auth Platform*) : type **External**, nom de l'appli, ton e-mail. Enregistre.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** :
   - Application type : **Web application** ;
   - **Authorized redirect URIs** : `https://TON-PROJET.supabase.co/auth/v1/callback` (remplace par ta Project URL).
5. Copie le **Client ID** et le **Client secret**.
6. Dans Supabase : **Authentication → Sign In / Providers → Google** → active, colle le Client ID et le Client secret → **Save**.

### 3. Vercel : l'hébergement

1. Ouvre https://vercel.com → **Add New… → Project** → importe le dépôt **Nk**.
2. **Root Directory** : clique *Edit* et choisis `drama-studio`.
3. **Environment Variables** : ajoute
   - `NEXT_PUBLIC_SUPABASE_URL` = ta Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = ta Publishable key
4. **Deploy**.
5. Le code n'est pas encore sur la branche `main` : dans le projet Vercel, **Settings → Environments → Production → Branch Tracking**, mets `claude/sweet-archimedes-szzp9q`, puis **Deployments → ⋮ → Redeploy**.
6. Note l'adresse du site (ex. `https://db-drama-studio.vercel.app`).

### 4. Supabase : autoriser l'adresse du site

Dans Supabase : **Authentication → URL Configuration**.

- **Site URL** : l'adresse Vercel (ex. `https://db-drama-studio.vercel.app`)
- **Redirect URLs** → *Add URL* :
  - `https://db-drama-studio.vercel.app/**`
  - `https://*-TON-COMPTE-VERCEL.vercel.app/**` (pour les versions de test de Vercel ; facultatif)

Sans cette étape, Google te renverrait vers une mauvaise adresse après la connexion.

### 5. Installer l'appli sur Android

Ouvre l'adresse Vercel dans **Chrome** → connecte-toi avec Google → menu ⋮ → **Installer l'application** (ou *Ajouter à l'écran d'accueil*). L'icône DB Drama apparaît avec tes autres applis.

---

## Variables d'environnement

| Variable | Où la trouver | Étape |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Connect / Data API | 1 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → API Keys → Publishable key | 1 |
| `SUPABASE_SECRET_KEY` | Supabase → API Keys → Secret key | 2 |
| `ENCRYPTION_KEY` | générée pour toi à l'étape 2 | 2 |

Le modèle est dans `.env.example`. Après toute modification d'une variable sur Vercel, il faut **redéployer**.

## Développement sur ordinateur (facultatif)

```bash
cd drama-studio
npm install
cp .env.example .env.local   # puis remplis les valeurs
npm run dev                  # http://localhost:3000
```

Commandes utiles :

| Commande | Rôle |
|---|---|
| `npm test` | tests automatiques (Vitest) |
| `npm run typecheck` | vérification TypeScript |
| `npm run lint` | vérification du code |
| `npm run build` | construction de production |
| `npm run icones` | régénère les icônes de l'appli |

## Organisation du code

```
drama-studio/
├─ app/
│  ├─ connexion/            écran de connexion Google
│  ├─ auth/                 retour de Google, déconnexion
│  ├─ (studio)/projets/     mes projets, nouveau projet
│  ├─ (studio)/parametres/  paramètres
│  ├─ hors-ligne/           page affichée sans réseau
│  └─ manifest.ts           manifeste PWA
├─ components/              logo, navigation, bouton d'installation…
├─ lib/
│  ├─ supabase/             clients Supabase (navigateur, serveur, proxy)
│  ├─ auth/                 session et chemins autorisés
│  └─ libelles.ts           textes de l'interface
├─ proxy.ts                 rafraîchit la session et protège les pages
├─ public/sw.js             service worker (installation, page hors ligne)
├─ supabase/migrations/     tables, sécurité RLS, stockage
└─ tests/                   tests Vitest
```

## Base de données

| Table | Contenu |
|---|---|
| `profiles` | nom de l'utilisateur |
| `user_settings` | fournisseurs, modèles, mode de validation, budget, prix unitaires |
| `provider_keys` | clés API chiffrées (colonne illisible depuis le navigateur) |
| `projects` | univers, pays, style, langue, durée, nombre de scènes, étape en cours |
| `phases` | texte + JSON de chaque phase, statut brouillon / validé / à revoir |
| `characters` | Character Sheets et leurs images |
| `scenes` | prompts vidéo, clips, état de la file d'attente |
| `usage_log` | journal de consommation et coûts estimés |

Fichiers : bucket privé `medias`, rangé par `utilisateur/projet/…` (50 Mo maximum par fichier).
