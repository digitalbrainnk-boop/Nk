# Hello my Home

Application web (PWA, mobile d'abord) de **location** immobilière : annonceurs vérifiés, coût d'entrée affiché, visites protégées. Aucune vente.

Next.js 16 · TypeScript · Tailwind 4 · Supabase (Postgres, Auth, Storage) · Leaflet/OpenStreetMap · Zod

- [Architecture et schéma de données](docs/ARCHITECTURE.md)
- [Règles de sécurité](docs/SECURITY.md)

## Lancer en local

Prérequis : Node 20.9 ou plus, Docker.

```bash
cd hello-my-home
npm install
npm run db:start              # Supabase local + migrations ; affiche l'URL et les clés
cp .env.example .env.local    # y coller API_URL, PUBLISHABLE_KEY et SECRET_KEY
npm run dev                   # http://localhost:3000
```

Les emails de connexion locaux arrivent dans http://127.0.0.1:54324.

Données de démonstration (Ouagadougou, Bobo-Dioulasso, Abidjan, Paris, Montréal) : ajoutez `SEED_CONFIRM=yes` dans `.env.local`, puis `npm run seed`. Pour les retirer : `npm run seed -- --clean`. Les photos sont des dessins, pour ne jamais passer pour de vraies annonces.

Devenir administrateur : connectez-vous une fois sur le site, puis `npm run make-admin -- vous@exemple.com`. L'icône bouclier apparaît en haut de l'écran.

## Mettre en ligne

### 1. Supabase

1. Créez un projet sur supabase.com, dans la région la plus proche de vos utilisateurs.
2. Envoyez le schéma. Il crée les tables, les règles RLS et les 4 espaces de stockage :
   ```bash
   npx supabase login
   npx supabase link --project-ref VOTRE_REF
   npx supabase db push
   ```
3. **Authentication → URL Configuration** : *Site URL* = `https://votre-domaine`, *Redirect URLs* = `https://votre-domaine/auth/callback`.
4. **Authentication → Emails → SMTP** : branchez un fournisseur (Resend, Brevo…). L'envoi intégré de Supabase est limité à quelques emails par heure : sans SMTP, vos utilisateurs ne pourront pas se connecter.
5. **Authentication → Emails → Templates** : collez `supabase/templates/code.html` dans *Magic Link* **et** *Confirm signup*. Sans cela, l'email ne contient qu'un lien, sans le code à 6 chiffres.
6. Facultatif, SMS : activez *Phone* avec un fournisseur, puis `NEXT_PUBLIC_PHONE_LOGIN=true`. Sinon, l'équipe valide les numéros depuis `/admin`.

### 2. Vercel

1. *Add New Project* → ce dépôt → **Root Directory : `hello-my-home`**.
2. Ajoutez les variables de `.env.example`. `SUPABASE_SECRET_KEY` et `CRON_SECRET` restent sans préfixe `NEXT_PUBLIC_`.
3. Déployez, puis mettez le domaine définitif dans `NEXT_PUBLIC_SITE_URL` et redéployez.
4. Connectez-vous sur le site, puis nommez-vous administrateur. Mettez les valeurs de production dans un fichier temporaire hors du dépôt :
   ```bash
   npx tsx --env-file=/chemin/prod.env scripts/make-admin.ts vous@exemple.com
   ```

`vercel.json` programme la mise à jour quotidienne des taux de change.

### 3. Avant d'ouvrir au public

- [ ] Faites un parcours complet : publier, approuver, demander une visite, confirmer.
- [ ] Rédigez conditions d'utilisation et politique de confidentialité : l'application stocke des pièces d'identité, ce qui est encadré (RGPD en Europe, CIL au Burkina Faso). Fixez une durée de conservation.
- [ ] Choisissez un fournisseur de carte si le trafic grandit : les serveurs publics d'OpenStreetMap ne sont pas prévus pour un usage commercial intensif. Mapbox : `NEXT_PUBLIC_TILE_URL=https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=…`
- [ ] Activez les sauvegardes Supabase et la double authentification sur vos comptes Supabase, Vercel et GitHub.

## Réglages sans redéployer

Table `app_settings` (Supabase → Table Editor) :

| Clé | Défaut | Effet |
|---|---|---|
| `report_suspend_serious` | 3 | Signalements graves distincts avant suspension automatique |
| `report_suspend_total` | 5 | Signalements distincts, tous motifs, avant suspension |
| `visit_fee_max_percent` | 10 | Plafond des frais de visite, en % du loyer. À changer aussi dans `src/lib/money.ts` |

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Développement, compilation, production |
| `npm run typecheck` | Types |
| `npm test` | Tests unitaires |
| `npm run test:db` | Tests d'attaque contre la base **locale** |
| `npm run db:reset` | Recrée la base locale (efface ses données) |

Après une modification du schéma : `npx supabase gen types typescript > src/lib/database.types.ts`.

**Ajouter une langue** : copier `src/lib/i18n/en.ts`, l'inscrire dans `types.ts` et `server.ts`. TypeScript signale toute phrase manquante.
