# Architecture

```
hello-my-home/
├── src/
│   ├── proxy.ts                 CSP à nonce + rafraîchissement de session
│   ├── app/                     /, /search, /listings/[id], /publish, /favorites, /visits, /visits/[id],
│   │                            /messages, /messages/[listing]/[tenant], /alerts, /profile, /login, /admin
│   │   ├── api/upload           seule entrée des images (nettoyage EXIF)
│   │   ├── api/cron/rates       taux de change quotidiens
│   │   └── auth/callback        lien de connexion par email
│   ├── actions/                 Server Actions ; toutes passent par run.ts (Zod + session + RLS)
│   ├── components/              cartes, galerie, calculateur, carte Leaflet, badge, bandeau anti-arnaque…
│   └── lib/                     clients Supabase, schémas Zod, images, limites, devises, lieux, i18n
├── public/                      sw.js, offline.html, icônes
├── supabase/
│   ├── migrations/              1 tables · 2 règles métier · 3 droits, RLS, stockage
│   └── templates/code.html      email de connexion
├── scripts/                     seed.ts, make-admin.ts
└── tests/                       unit/ et db/ (attaques réelles contre l'API)
```

## Public et privé séparés dans la base

| Donnée | Table | Qui peut lire |
|---|---|---|
| Ville, quartier, repère public, point flouté | `listings` | Tout le monde si `published` |
| Adresse, porte, GPS exact, vidéo de contrôle | `listing_private_details` | Annonceur, équipe |
| Téléphone, WhatsApp | `profile_private` | La personne, l'équipe |
| Les deux précédentes, pour l'autre partie d'une visite | fonction `reveal_contact()` | Visite confirmée par les deux, journalisé |
| Nom, photo, badges, note | `profiles` | Tout le monde si une annonce est en ligne ; sinon la personne avec qui on échange |
| Pièces d'identité | bucket `kyc-documents` | Équipe, par lien signé de 60 s |

## Tables et politiques RLS

| Table | Lire | Écrire |
|---|---|---|
| `profiles` | voir ci-dessus ; `role` et `is_suspended` jamais exposés | soi-même : nom, photo, rôle d'annonceur, présentation |
| `profile_private` | soi-même, équipe | soi-même : les deux numéros |
| `kyc_verifications` | soi-même (sans les chemins de fichiers), équipe | serveur ; décision par `review_kyc()` |
| `listings` | `published`, les siennes, équipe, ou relation en cours | les siennes, sauf suspendues et archivées ; jamais `status`, `approx_*`, `onsite_*` |
| `listing_private_details` | annonceur, équipe | annonceur |
| `listing_photos` | comme l'annonce | serveur uniquement |
| `visit_requests` | les deux parties, équipe | `request_visit()`, `update_visit()` |
| `messages` | les deux parties ; équipe si signalé automatiquement | insertion par l'expéditeur |
| `reviews` | tout le monde | locataire, une fois, visite `completed` |
| `reports` | l'auteur, équipe | insertion ; un par personne et par annonce |
| `saved_listings`, `search_alerts`, `notifications` | soi-même | soi-même |
| `audit_logs` | équipe | personne : ajout par les fonctions de la base |
| `app_settings`, `exchange_rates` | tout le monde | serveur |

## Cycle de vie

- **Annonce** : `draft` → `pending_review` → `published` → `rented` / `archived`. Aussi `rejected` (à corriger) et `suspended_review` (signalements). Changer le prix, le texte, le lieu ou les photos d'une annonce en ligne la renvoie en `pending_review`.
- **Visite** : `pending` → `confirmed` → `completed`, ou `cancelled`. Proposer une autre date annule l'accord de l'autre partie. Le prix est figé dès la demande.
- **Confiance** : 1 téléphone + photo · 2 identité contrôlée · 3 identité contrôlée **et** logement vérifié par vidéo ou sur place. Déplacer l'épingle retire le niveau 3.

## Choix à connaître

- **Budget d'entrée** = loyer + caution + avance + charges + frais d'agence + frais de visite. L'avance s'ajoute donc au premier loyer.
- **Budget multi-devises** : un plafond en EUR est converti dans chaque devise, il trouve aussi les loyers en FCFA.
- **« En direct »** : un navigateur ne peut pas prouver qu'une photo vient de la caméra. C'est un indice pour le modérateur ; seul le contrôle humain donne « Photos vérifiées ».
- **Vidéo** : elle peut contenir une position GPS que le serveur ne sait pas retirer. Elle reste donc privée ; le public voit le badge.
