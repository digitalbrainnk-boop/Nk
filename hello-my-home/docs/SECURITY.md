# Sécurité

Hypothèse de départ : la clé publique Supabase est visible dans le navigateur, donc un fraudeur peut appeler la base **sans passer par le site**. Les règles importantes sont dans la base ; Next.js ajoute une seconde barrière.

## En-têtes HTTP

| En-tête | Valeur | Où |
|---|---|---|
| `Content-Security-Policy` | scripts par nonce unique + `strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'` | `src/proxy.ts` (un nonce change à chaque requête, impossible dans `next.config`) |
| `X-Frame-Options` | `DENY` | `next.config.ts` |
| `X-Content-Type-Options` | `nosniff` | `next.config.ts` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | `next.config.ts` |
| `Permissions-Policy` | caméra, micro et position : notre site seulement | `next.config.ts` |
| `Strict-Transport-Security` | 2 ans, sous-domaines inclus | `next.config.ts` |

`style-src` garde `'unsafe-inline'` : React et Leaflet posent des styles en ligne.

## Limites de débit

Stockées dans Postgres, donc communes à toutes les instances Vercel. Si le compteur est en panne, l'action est refusée.

| Action | Limite | Appliquée par |
|---|---|---|
| Demande de code | 10 / 15 min par IP, 4 / 15 min par destinataire | serveur |
| Essai de code | 20 / 15 min par IP, 6 / 15 min par destinataire | serveur |
| Création d'annonce | 10 / jour | base |
| Messages | 20 / min, 300 / jour | base |
| Signalements | 10 / jour | base |
| Révélation de numéro | 20 / jour | base |
| Demandes de visite | 10 / jour (20 contre-propositions) | base |
| Envoi de fichiers | 80 / heure ; KYC 5 / jour | serveur |

Supabase Auth applique en plus ses propres limites, réglables dans son tableau de bord.

## Images et documents

- Chaque image est décodée puis ré-encodée en WebP : EXIF, GPS et contenu caché disparaissent. Aucun droit d'écriture direct sur le stockage : ce passage est inévitable.
- Empreinte visuelle de chaque photo : le modérateur est averti si elle existe déjà chez un autre annonceur.
- KYC : bucket privé, lien signé de 60 secondes, ouverture inscrite au journal **avant** la création du lien.

## Position

Décalage aléatoire de 150 à 450 m, tiré une fois et stocké. Il n'est pas calculé à partir de l'identifiant de l'annonce, sinon il serait réversible.

## Anti-arnaque

- Messages demandant de l'argent : avertissement à l'auteur pendant la frappe, alerte rouge au destinataire, entrée au journal, visibles de l'équipe.
- Numéros de téléphone masqués dans les messages avant la confirmation d'une visite.
- Frais de visite : plafonnés dans la base, avertissement à accepter, « à payer sur place seulement ».
- Suspension automatique dès 3 signalements graves distincts, ou 5 au total.
- Aide au modérateur : prix anormalement bas, photos réutilisées, numéro ou demande d'argent dans le texte, identité non vérifiée.
- Un nom contrôlé par KYC ne peut plus être modifié.

## Session et formulaires

- Cookies `httpOnly`, `SameSite=Lax`, `Secure` en https : aucun script ne peut lire la session.
- CSRF : contrôle d'origine par Next.js sur les Server Actions et par `api/upload`.
- Zod valide chaque entrée côté serveur. Les erreurs techniques ne sont jamais renvoyées au navigateur.
- `SUPABASE_SECRET_KEY` n'est lue que dans `lib/supabase/admin.ts`, protégé par `server-only`.

## Limites connues

- La détection d'argent et de numéros repose sur des expressions : un fraudeur habile peut la contourner (numéro écrit en lettres, par exemple).
- Rien n'empêche deux comptes complices de simuler une visite pour laisser un bon avis. Le journal permet de l'enquêter.
- Pas encore de CAPTCHA ni de double authentification obligatoire pour l'équipe.
- Les pièces d'identité ne sont pas supprimées automatiquement après contrôle.
