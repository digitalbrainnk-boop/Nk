# 🎵 DB.Mélo — chansons personnalisées de qualité studio

Application SaaS **Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Framer Motion**, installable sur **Android, iPhone, iPad et ordinateur** (PWA).

L'utilisateur écrit ses paroles (ou les fait écrire par l'IA), choisit la voix et le style, puis **paie 1 200 FCFA** par **Mobile Money** (Orange Money, Wave, MTN MoMo, Moov, Airtel Money, M-Pesa…) ou **carte** (Visa, Mastercard, Apple Pay, Google Pay), depuis **n'importe quel pays d'Afrique**. Le paiement confirmé, Suno (via Kie.ai) compose la chanson et en livre **deux versions** au choix (une seule composition, ≈ 12 crédits Kie) ; le **MP3 HD** s'enregistre sur le téléphone, s'envoie sur WhatsApp ou se partage via une **page cadeau avec QR code**.

> **Aucun son n'existe avant le paiement** : il n'y a rien à enregistrer à l'écran pour obtenir la chanson sans payer. (Bloquer l'enregistrement d'écran est impossible sur un site web ou une application installée depuis le navigateur ; aucun navigateur ne le permet, et le son peut de toute façon être capté par un autre téléphone.)

> Sans aucune clé, l'application tourne en **mode démo** : maquette musicale synthétisée, paiement simulé. Le parcours complet est testable tout de suite.

## Démarrer

Il faut **Node.js 20.9 ou plus récent**.

```bash
cd db-melo
npm install
cp .env.example .env.local   # facultatif : sans clé = mode démo
npm run dev                  # http://localhost:3000
```

Production : `npm run build && npm start` (port `PORT`, 3000 par défaut).

### Sur Android, avec Termux

1. Installe **Termux** depuis F-Droid : https://f-droid.org/packages/com.termux/ (pas la version du Play Store). Téléphone **64 bits (ARM64)** obligatoire.
2. Ouvre Termux et colle cette ligne, puis Entrée :
   ```
   curl -fsSL https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/claude/db-melo-saas-app-14k2yw/db-melo/installer-termux.sh | bash
   ```
3. Réponds aux questions (clé Kie.ai, paiement simulé pour tes essais). La première installation prend 10 à 20 minutes : Next.js n'ayant pas de compilateur natif pour Android, l'application est compilée avec sa version WebAssembly (`next build --webpack`).
4. Chrome s'ouvre sur **http://localhost:3001** (le port 3000 reste à l'agent IA). Menu ⋮ → *Ajouter à l'écran d'accueil* pour l'icône DB.Mélo.

Commandes dans Termux :

| Commande | Effet |
|---|---|
| `dbmelo` | lance DB.Mélo (en arrière-plan) et ouvre Chrome ; il démarre aussi tout seul à l'ouverture de Termux |
| `dbmelo-stop` | arrête DB.Mélo et l'accès public |
| `dbmelo-journal` | affiche ce que fait le serveur |
| `dbmelo-public` | ouvre une adresse publique temporaire `https://….trycloudflare.com` pour montrer DB.Mélo à des clients (refusé tant que le paiement simulé est actif) |
| `dbmelo-maj` | met à jour, recompile et relance |
| `dbmelo-cles` | menu pour saisir **et tester** tes clés API (Kie.ai avec ton crédit restant, Claude, CinetPay, Flutterwave, Stripe, Paystack), activer ou couper le paiement simulé, choisir les versions (économiques ou rythmée + acoustique) et le modèle Suno, puis relancer |

Les clés restent dans `~/DBMelo/db-melo/.env.local` (lisible par toi seul), les commandes et les chansons dans `~/dbmelo-donnees`.

Limites : Termux doit rester ouvert et le téléphone allumé (idéalement en charge) ; l'adresse publique change à chaque `dbmelo-public`, et les webhooks configurés dans les tableaux de bord (Stripe, Flutterwave) ne peuvent pas la suivre. Le téléphone convient pour tester et faire des démonstrations ; pour vendre durablement, héberge DB.Mélo (o2switch, Render…).
Contrôles : `npm test` (tests unitaires), `npm run typecheck`.

## Parcours

1. **Studio** (`/studio`) : formulaire en 4 onglets validés étape par étape (Paroles · Voix · Style · Finaliser), brouillon sauvegardé sur l'appareil.
   - **Mode 1 « Studio Paroles »** : éditeur avec balises cliquables `[Couplet]`, `[Refrain]`, `[Pont]`, `[Solo Instrumental]`, `[Outro]`, détection des rimes (lettres A/B/C et couleurs par strophe) et compte des syllabes.
   - **Mode 2 « Parolier & Compositeur IA »** : prénom, surnoms, occasion, anecdotes, curseur d'émotion → paroles proposées, modifiables librement avant la musique.
   - **Voix** : masculine, féminine, duo, enfant, avec échantillon de 5 s.
   - **Style** : grille de styles (Afro-pop, Coupé-décalé, Zouk, R&B, Amapiano, Gospel…), inspiration libre, **Style Match** (tempo et énergie d'un MP3/WAV de référence mesurés dans le navigateur ; option « base » via Suno upload-cover si l'on détient les droits), instruments prioritaires.
2. **Commande** (`/chanson/:id`) : récapitulatif des paroles (encore modifiables) → **paiement** → composition en direct (1 à 5 min) → lecteur HD (forme d'onde, karaoké synchronisé), téléchargement mobile, choix de pochette, page cadeau. Si Suno échoue (mot refusé…), le client corrige ses paroles et relance sans repayer (3 compositions maximum par chanson, `MAX_GENERATION_ATTEMPTS`).
3. **Page cadeau** (`/cadeau/:slug`) : pochette, mot doux, lecteur karaoké, « Garder cette chanson sur mon téléphone », QR code.
4. **Mes chansons** (`/mes-chansons`) : les commandes créées sur cet appareil.

Parcours par défaut `FLOW_MODE=pay_first` : rien n'est composé ni audible avant le paiement (le serveur refuse la composition et la pré-écoute d'une chanson non payée). La composition démarre **côté serveur** dès la confirmation du paiement, même si le client a fermé la page (confirmation Mobile Money reçue par webhook). L'ancien parcours `FLOW_MODE=preview_first` (pré-écoute de 45 s avant paiement) reste disponible mais est déconseillé.

## Livrables demandés : où les trouver

| Livrable | Fichier |
|---|---|
| Interfaces `SongConfig`, `KieGenerationRequest`, `PaymentProvider` (et tout le modèle) | `src/lib/types.ts` |
| Formulaire principal à onglets + validation | `src/components/creator/SongCreator.tsx` (schémas : `src/lib/schemas.ts`) |
| Hook `useKieSuno` (appel, polling, états) | `src/hooks/useKieSuno.ts` |
| `downloadToMobile` (Web Share API + Blob) | `src/lib/client/download-to-mobile.ts` |
| Sélection de paiement Mobile Money / carte | `src/components/payment/PaymentSelector.tsx` |
| Service `/api/generate-music` (Kie/Suno) | `src/app/api/generate-music/route.ts`, `src/lib/server/kie.ts`, `src/lib/server/songs.ts`, `src/lib/kie-prompt.ts` |

## Architecture

```
src/
  app/                    pages + routes API (App Router)
    api/generate-music    POST lance A + B · GET suivi (polling)
    api/generate-lyrics   parolier IA
    api/kie/callback      webhook Kie (adresse signée HMAC)
    api/songs/[id]/audio  pré-écoute tronquée · HD étiqueté ID3 · WAV
    api/songs/[id]/cover  pochettes (IA, Suno, collector)
    api/payments/*        options · checkout · verify · return · webhooks/[provider]
    api/gift/[slug]/*     audio et pochette de la page cadeau
    manifest.ts, icons/, apple-icon.tsx      PWA
  components/             creator · player · payment · song · gift · pwa · landing
  hooks/useKieSuno.ts
  lib/
    types.ts, constants.ts, schemas.ts, pricing.ts, kie-prompt.ts
    lyrics/   rimes françaises, balises Suno, calage karaoké, parolier de secours
    audio/    écriture ID3v2.3, maquette de démo
    client/   downloadToMobile, analyse BPM, envoi de fichiers…
    server/   env, store (disque / Upstash), kie, songs, audio, cover, lyrics, payments/
public/sw.js              service worker (hors ligne, installation)
```

### Moteur musical : Suno via Kie.ai

- `POST /api/v1/generate` en **Custom Generation** (`customMode: true`) : paroles, style, titre, `vocalGender`, `negativeTags`, `styleWeight`, `weirdnessConstraint`. Deux tâches sont lancées : **A** (« upbeat rhythmic… ») et **B** (« acoustic, soft and intimate… »). Chaque tâche renvoie 2 prises (les 4 prises sont incluses dans l'offre Prestige).
- Les balises françaises sont converties pour Suno : `[Couplet 1]` → `[Verse 1]`, `[Refrain]` → `[Chorus]`, `[Pont]` → `[Bridge]`, `[Solo Instrumental]` → `[Saxophone Solo]` (selon l'instrument choisi)… En duo, les couplets sont attribués `[Verse 1: Male Vocal]`, `[Chorus: Duet]`…
- Suivi : le navigateur interroge `GET /api/generate-music?songId=` toutes les 5 s (pause en arrière-plan, ralentissement sur erreur) ; le serveur relit `GET /api/v1/generate/record-info` (au plus toutes les 3 s). Le webhook Kie (`callBackUrl` signé) accélère la mise à jour quand `PUBLIC_BASE_URL` est une adresse https publique.
- À la réussite : `get-timestamped-lyrics` fournit les mots horodatés (karaoké exact) et la forme d'onde ; à défaut, le calage est estimé par syllabes.
- Offre Prestige, après paiement : conversion **WAV** (`/api/v1/wav/generate`) et **pochette IA** (`/api/v1/jobs/createTask`, modèles `KIE_IMAGE_MODEL` / `KIE_IMAGE_EDIT_MODEL` avec la photo).
- **Alerte crédit** : après chaque lancement et chaque chanson livrée, le serveur relit le crédit Kie (`GET /api/v1/chat/credit`, gratuit). Sous `KIE_CREDIT_ALERT` (50 par défaut), il envoie un e-mail au propriétaire, puis un rappel par jour jusqu'à la recharge ; si Kie refuse une chanson payée faute de crédit, un e-mail part aussitôt avec le lien pour la relancer (le client, lui, lit seulement que sa chanson sera relancée). Envoi par le `sendmail` du serveur (o2switch, cPanel) ; réglage et e-mail d'essai : `dbmelo-cles` → **a**.
- **Relais OmniaKey** (`OMNIAKEY_API_KEY`, `src/lib/server/omniakey.ts`) : si Kie est injoignable, en maintenance (455), à court de crédit (402), refuse la clé (401), limite la cadence (429/430) ou renvoie une erreur serveur (5xx), la composition part chez [OmniaKey](https://omniakey.com) : `POST /v1/media/tasks` (`model: "suno-v6"`, `type: "audio"`, `operation: "generate"`, paroles dans `input.lyrics`, `parameters.title` et `parameters.style`, en-tête `Idempotency-Key`). OmniaKey livre **un morceau par demande** : DB.Mélo en lance deux pour les deux versions (environ 0,40 $ chacune). Le numéro de tâche est `omniakey:id1+id2` et le suivi (`GET /v1/media/tasks/:id`) est traduit au format Kie : le reste de DB.Mélo ne voit pas la différence, et le client non plus. Les liens audio signés ne durent qu'une heure : l'audio est désigné par `omniakey:<tâche>/<n>` et relu au téléchargement, et une copie locale est faite dès la livraison (OmniaKey garde les tâches 3 jours). Un refus du *modèle* par Kie n'est pas relayé (DB.Mélo réessaie d'abord chez Kie en V5), ni une chanson d'après un morceau de référence. Pendant le relais : pas de karaoké mot à mot (calage estimé), ni de WAV, ni de pochette Suno. Un e-mail prévient le propriétaire (au plus un toutes les 6 heures). Clé : `dbmelo-cles` → **r**, vérifiée par le test (**9**) avec la liste gratuite des modèles.
- Les URL audio Kie **ne sont jamais envoyées au navigateur avant paiement** : la pré-écoute est servie par nos routes (requête `Range`, coupée à `PREVIEW_SECONDS`). Après paiement, une copie locale est gardée (les liens Kie expirent après environ deux semaines).

### Parolier IA

Ordre : **Claude** (`ANTHROPIC_API_KEY`, modèle `LYRICS_MODEL`, sortie JSON structurée), sinon **DeepSeek via Kie** (`KIE_CHAT_MODEL`), sinon un parolier intégré à partir de modèles rimés (proposition à retoucher).

### Paiements : 1 200 FCFA, partout en Afrique

Le prix est défini dans `src/lib/constants.ts` (`SONG_PRICES`) : **1 200 FCFA** (XOF et XAF), **2 500 FCFA** avec la vidéo lyrique (`VIDEO_PRICES`). Pour le Mobile Money hors zone FCFA, le client paie l'équivalent dans sa monnaie (GNF, CDF, GHS, KES, UGX, TZS, RWF, ZMW) ; ces équivalents sont **approximatifs, à ajuster** selon les taux du moment. Par carte, le client paie 1 200 FCFA, 1,80 € ou 2,10 $ ; sa banque convertit.

Le client choisit son **pays** (présélectionné d'après son fuseau horaire, les **54 pays d'Afrique** sont listés) :

| Pays | Mobile Money | Passerelle |
|---|---|---|
| Bénin, Togo, Côte d'Ivoire, Sénégal, Burkina Faso, Niger, Mali | Orange Money, Wave, MTN, Moov, Free Money, T-Money, Airtel (selon le pays) | **Chariow** (sinon FedaPay, CinetPay, Flutterwave ou Paystack) |
| Cameroun, Guinée, RD Congo | Orange Money, MTN, Airtel, M-Pesa, Afrimoney (selon le pays) | **CinetPay** (facultatif) |
| Ghana, Kenya, Ouganda, Rwanda, Zambie, Tanzanie | MTN, Telecel Cash, AirtelTigo, M-Pesa, Airtel, Mixx by Yas, HaloPesa, Zamtel | **Flutterwave** (Paystack pour le Ghana et le Kenya) |
| Tous les autres pays (Nigeria, Maroc, Afrique du Sud, Gabon, Congo…) | — | **Carte bancaire** : Chariow (en FCFA), sinon Stripe, FedaPay, Flutterwave, Paystack ou CinetPay |

Sécurité : le **montant vient toujours du serveur**, la passerelle renvoie sur `/api/payments/return`, puis le statut est **revérifié auprès du prestataire** (montant et devise contrôlés) avant de lancer la composition. Les webhooks sont authentifiés (HMAC Chariow `x-chariow-signature`, HMAC FedaPay `x-fedapay-signature`, HMAC CinetPay `x-token`, HMAC-SHA512 Paystack, `verif-hash` Flutterwave, signature Stripe) puis revérifiés.

Configuration chez les prestataires (au moins un pour le Mobile Money et un pour la carte) :

- **Chariow** : `CHARIOW_API_KEY`, `CHARIOW_PRODUCT_ID` (produit de type Licence à 1 200 FCFA) ; Pulse `https://ton-domaine/api/payments/webhooks/chariow` avec son secret dans `CHARIOW_PULSE_SECRET`. Chariow exige un e-mail et un téléphone : sans e-mail du client, celui de DB.Mélo est utilisé.
- **FedaPay** (facultatif) : `FEDAPAY_SECRET_KEY` (`sk_sandbox_…` = paiements fictifs, `sk_live_…` = réels) ; webhook `https://ton-domaine/api/payments/webhooks/fedapay` avec sa clé secrète dans `FEDAPAY_WEBHOOK_SECRET`.
- **CinetPay** (facultatif) : `CINETPAY_API_KEY`, `CINETPAY_SITE_ID`, `CINETPAY_SECRET_KEY`. L'adresse de notification `https://ton-domaine/api/payments/webhooks/cinetpay` est transmise à chaque paiement.
- **Flutterwave** : `FLUTTERWAVE_SECRET_KEY` ; webhook `https://ton-domaine/api/payments/webhooks/flutterwave` avec un « Secret hash » recopié dans `FLUTTERWAVE_WEBHOOK_HASH`.
- **Stripe** : `STRIPE_SECRET_KEY` ; webhook `https://ton-domaine/api/payments/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, puis `STRIPE_WEBHOOK_SECRET`. Activez Apple Pay / Google Pay dans le tableau de bord Stripe.
- **Paystack** : `PAYSTACK_SECRET_KEY` ; webhook `https://ton-domaine/api/payments/webhooks/paystack`.
- **Ton entreprise** (`MERCHANT_NAME`, `MERCHANT_EMAIL`, `MERCHANT_WHATSAPP`, `MERCHANT_PHONE`, `MERCHANT_ADDRESS`, `MERCHANT_REGISTRATION`, `HOSTING_INFO` ; vides, ce sont les coordonnées de `CONTACT` dans `src/lib/constants.ts` : dbmelox@gmail.com, WhatsApp +226 72 83 01 94, téléphone +226 75 54 10 16) : affichée sur `/contact`, `/conditions` et `/confidentialite`, que les passerelles de paiement vérifient avant de valider un compte. `MERCHANT_EMAIL` sert aussi de reçu quand Flutterwave ou Paystack exigent un e-mail. Tout se règle dans `dbmelo-cles` → 7.

#### Vendre avec Chariow (sans RCCM)

Chariow encaisse pour ta boutique (Mobile Money et cartes) et te reverse les ventes. Le prix est celui du produit créé dans Chariow : DB.Mélo l'ouvre au nom du client et vérifie la vente avant de composer.

1. Crée ta boutique sur chariow.com avec `dbmelox@gmail.com`, en **FCFA**.
2. Crée un produit **« Chanson personnalisée »** de type **Licence**, au prix de **1 200 FCFA**, puis publie-le. Le type Licence est indispensable : avec un autre type, un même client ne pourrait acheter qu'une seule chanson. Note son identifiant (`prd_…`).
3. **Paramètres → API** : copie la clé API (`sk_live_…`). Dans `dbmelo-cles` → 3 : la clé, l'identifiant du produit, puis (étape 4) le secret du Pulse.
4. Quand le site est en ligne : **Automatisations → Pulses → Ajouter**, adresse `https://ton-domaine/api/payments/webhooks/chariow`, événements « vente réussie », « vente échouée », « vente abandonnée » ; copie son secret (`whsec_…`) dans `dbmelo-cles` → 3.
5. `dbmelo-cles` → 9 vérifie la clé, le produit, son prix et son type. Fais ensuite un vrai paiement de 1 200 FCFA.

L'API Chariow accepte 100 requêtes par minute : les vérifications d'une même vente sont espacées de 8 secondes.

#### FedaPay (facultatif)

Utilisé seulement si Chariow n'est pas configuré. Un compte FedaPay non vérifié est limité à quelques paiements.

1. **Paramètres → Clés API** : clé de test (`sk_sandbox_…`, paiements fictifs) ou réelle (`sk_live_…`) dans `dbmelo-cles` → f.
2. **Paramètres → Webhooks** : adresse `https://ton-domaine/api/payments/webhooks/fedapay`, puis sa clé secrète (`wh_…`) dans `dbmelo-cles` → f (le secret diffère entre test et réel).

Sans Chariow ni FedaPay, CinetPay (`dbmelo-cles` → c), Flutterwave ou Paystack prennent le relais s'ils sont configurés.

Le paiement simulé n'est proposé que pour les chansons de démo, ou si `ALLOW_DEMO_PAYMENTS=true` (tests uniquement).

L'offre Prestige (WAV, 4 prises, pochette IA) est désactivée ; pour la proposer, passer `enabled: true` dans `PLANS` et fixer ses prix.

### Téléchargement sur le téléphone

`downloadToMobile` (`src/lib/client/download-to-mobile.ts`) :

1. **Web Share API** (`navigator.share({ files })`) : feuille de partage native → « Enregistrer dans Fichiers » (iPhone, iPad), Fichiers / lecteurs (Android), ou WhatsApp en un geste.
2. Sinon, **téléchargement forcé** via un Blob et `<a download>` (Android → Téléchargements, ordinateur → dossier choisi).

Le fichier est préchargé avant le clic : Safari exige que le partage parte directement du geste. Le MP3 contient le **titre**, l'**artiste « DB.Mélo »**, l'album, les **paroles** et la **pochette** (ID3v2.3 écrit côté serveur, `src/lib/audio/id3.ts`, vérifié avec ffprobe dans les tests).
Limite des navigateurs : sur iPhone, un site ne peut pas ajouter un fichier directement à l'app Musique ; il s'enregistre dans Fichiers, d'où on peut l'ouvrir et le partager.

### Application installable

`manifest.webmanifest` (icônes 192/512 et maskable générées au build), icône Apple, `display: standalone`, raccourcis, service worker (coquille hors ligne, jamais de cache pour l'API). Bouton **« Installer l'app »** sur Android / Chrome / Edge, et instructions « Partager → Sur l'écran d'accueil » sur iPhone et iPad. Depuis un navigateur intégré (Facebook, TikTok, Phoenix, application Google…) ou une fenêtre ouverte par une autre application (Gmail, Telegram… : reconnue au référent `android-app://`), le site explique comment rouvrir la page dans Chrome ou Safari ; `dbmelo-cles` (test 9) vérifie que le manifeste, le service worker et les icônes répondent.

### Vitrine : des chansons qui jouent dès l'arrivée

Pour rassurer et donner envie, une petite barre en bas de l'écran présente les chansons de la vitrine (4 tiennent côte à côte sur un téléphone ; au-delà, elle défile) : un toucher joue une chanson, un autre la met en pause, la croix la ferme. Elles jouent dès l'arrivée sur l'accueil et la musique suit la navigation. Les navigateurs interdisant le son automatique sans geste, la musique démarre sinon au premier toucher (pas sur un lien vers le studio) ; dans l'application installée, elle démarre tout de suite. Elle se tait dans le studio, sur les pages de chanson et de cadeau, dès qu'un autre son démarre, et ne revient pas après « Pause » ou « Fermer » pendant la visite.

Les chansons sont les MP3 du dossier `DATA_DIR/vitrine` (`~/dbmelo-donnees/vitrine` chez o2switch), jouées dans l'ordre des noms de fichiers (`01-…`, `02-…`) :
- **`dbmelo-cles` → e) Vitrine → a)** : choisir parmi les dernières chansons payées du site (titre, styles et pochette repris de la chanson) ;
- **cPanel → Gestionnaire de fichiers → dbmelo-donnees/vitrine → Téléverser** : n'importe quel MP3 ; titre lu dans l'étiquette ID3 (les MP3 téléchargés depuis DB.Mélo l'ont, avec la pochette) ou tiré du nom du fichier ; une image `.jpg` du même nom sert de pochette ; un `.json` du même nom (`{"title": "…", "subtitle": "…"}`) fixe le titre et le sous-titre.

Les premières chansons (dossier `vitrine/` du dépôt, glissé dans le paquet) sont copiées **une seule fois** dans `DATA_DIR/vitrine` par `installer.sh` (repère `.premieres-chansons`) : une chanson retirée ensuite ne revient pas à la mise à jour suivante.

Visibles par tous les visiteurs : n'y mettre que ses propres chansons, ou celles de clients d'accord. Pas de vitrine si le dossier est vide.

### Vidéo lyrique : l'offre à 2 500 FCFA

Au paiement, le client choisit **Chanson complète** (1 200 F) ou **Chanson + vidéo lyrique** (2 500 F, `VIDEO_PRICES`). Une fois la chanson prête, la page de la chanson propose la vidéo : **photo au centre** (cercle doré), **photo en arrière-plan** (plein écran assombri) ou **sans photo** (pochette), sur la version choisie. Le serveur crée un MP4 vertical 720×1280 (H.264 + AAC, ≈ 5 Mo pour 3 minutes, 1 à 3 minutes de calcul) : titre et destinataire en haut, paroles karaoké qui se remplissent d'or mot après mot (horodatage Suno via Kie ; réparties sur la durée pour les chansons du relais), signature `DB.Mélo · dbmelo.com` en bas. Puis : lecture, téléchargement, envoi WhatsApp. 5 vidéos réussies par chanson (`VIDEO_RENDERS_MAX`).

- **Moteur** : ffmpeg avec libass et libx264 (`src/lib/server/video.tsx`, sous-titres `src/lib/video/ass.ts`, polices libres Sora et Manrope dans `public/fonts`). Une vidéo à la fois, en priorité basse. Chez o2switch, `installer.sh` utilise le ffmpeg du serveur s'il est complet, sinon télécharge une fois la version autonome publiée par GitHub (`dbmelo-ffmpeg.gz`, validée par un vrai rendu de test).
- **Chariow** : un 2e produit **« Chanson + vidéo lyrique », type Licence, 2 500 FCFA** ; son identifiant dans `dbmelo-cles` → **d**. Sans lui (ou sans moteur vidéo), l'offre reste masquée ; `dbmelo-cles` → 9 dit pourquoi.

### Application Android à télécharger

Bouton **« Télécharger »** en haut de l'écran sur téléphone, page `dbmelo.com/telecharger` (→ `/installer`). Sur Android, un toucher ouvre la fenêtre d'installation de Chrome (`beforeinstallprompt`) : « Installer », et l'application s'installe toute seule (WebAPK). Dès que Chrome le permet (environ 30 secondes sur le site et un toucher, règle de Chrome), une **notification** le propose en bas de l'écran (sauf dans le studio ; « Plus tard » la masque 3 jours). Avant cela, la fenêtre d'aide affiche « Préparation de l'installation… » puis s'allume d'elle-même, avec le menu ⋮ en secours. Le fichier `DBMelo.apk` reste proposé, replié, pour les navigateurs qui n'installent pas. Sur iPhone, Apple n'autorisant que l'App Store, le site guide l'ajout à l'écran d'accueil.

- `android/` : projet Trusted Web Activity généré avec [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (paquet `com.dbmelo.app`, Android 7.0 minimum). Il ouvre `https://dbmelo.com/?source=android` en plein écran dans Chrome, ou dans un WebView si Chrome est absent ; le site s'y reconnaît et masque alors ses boutons d'installation.
- GitHub le compile **non signé** quand le dossier change, vérifie une signature d'essai avec `apksigner`, et le glisse dans le paquet o2switch.
- Le serveur le **signe lui-même** (APK Signature Scheme v2, `src/lib/server/apk-sign.ts`) avec une clé créée au premier téléchargement dans `DATA_DIR/android/cle-signature.json` : la clé ne quitte jamais le serveur. **Sauvegardez ce fichier** : Android n'accepte une mise à jour de l'application que signée par la même clé.
- `/.well-known/assetlinks.json` publie l'empreinte de cette clé : l'application s'ouvre sans barre d'adresse. `dbmelo-cles` (test 9) vérifie les deux.
- **Mises à jour** : l'application (Chrome ou Android) affiche le site en direct, donc chaque `dbmelo-maj` y est visible sans rien réinstaller. Une page restée ouverte compare `/api/version` au retour sur l'application et se recharge d'elle-même (pendant la création d'une chanson, une notification « Mettre à jour » attend). Seule l'enveloppe Android (icône, nom) demande une nouvelle version : augmenter `appVersionCode` dans `android/app/build.gradle`. Cette version est ajoutée à l'adresse de lancement (`&app=`), et l'application plus ancienne affiche « Mise à jour disponible » : un toucher, puis « Mettre à jour » dans la fenêtre d'Android (Android impose cette confirmation hors Play Store).

## Variables d'environnement

Voir `.env.example`. Les plus importantes :

| Variable | Rôle |
|---|---|
| `PUBLIC_BASE_URL` | Adresse https publique (webhooks Kie et paiements, liens cadeau) |
| `KIE_API_KEY` | Clé Kie.ai (sans elle : mode démo) |
| `KIE_SUNO_MODEL` | `V6` par défaut ; `V6_MINI`, `V6_WILD` ou `V5` possibles |
| `KIE_SUNO_FALLBACK_MODEL` | `V5` : utilisé si Kie refuse le modèle principal, et pour les relances après un échec |
| `VERSIONS_MODE` | `takes` (défaut) : 1 composition Suno, ses 2 prises font les 2 versions (≈ 12 crédits) ; `styles` : une version rythmée + une acoustique (2 compositions, ≈ 24 crédits) |
| `KIE_CREDIT_ALERT` | E-mail d'alerte quand le crédit Kie passe sous ce seuil (50 ; `0` = pas d'alerte) |
| `ALERT_EMAIL` | Destinataire des alertes (défaut : `MERCHANT_EMAIL`, sinon dbmelox@gmail.com) |
| `ANTHROPIC_API_KEY` | Parolier Claude (facultatif) |
| `FLOW_MODE` | `pay_first` (défaut : paiement avant composition) ou `preview_first` |
| `MAX_GENERATION_ATTEMPTS` | Compositions autorisées par chanson, relances comprises (3) |
| `PREVIEW_SECONDS`, `GENERATIONS_PER_HOUR` | Pré-écoute et limite par adresse IP, en `preview_first` uniquement |
| `TRUSTED_PROXY_HOPS` | Proxys de confiance devant l'application (1 : Apache/Passenger, Vercel…) pour lire l'adresse réelle du visiteur |
| `LYRICS_PER_HOUR_GLOBAL` | Propositions du parolier IA par heure, tous visiteurs confondus (60) ; au-delà, un modèle de paroles à personnaliser |
| `FFMPEG_PATH`, `VIDEO_RENDERS_MAX` | Moteur des vidéos lyriques (défaut : ffmpeg du PATH) et vidéos par chanson (5) |
| `CHARIOW_*`, `FEDAPAY_*`, `CINETPAY_*`, `FLUTTERWAVE_*`, `PAYSTACK_SECRET_KEY`, `STRIPE_*`, `MERCHANT_EMAIL` | Passerelles de paiement |
| `DATA_DIR` | Dossier de stockage persistant (défaut `.data`) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | Stockage pour l'hébergement serverless |

## Hébergement

### o2switch (recommandé)

GitHub compile DB.Mélo à chaque modification (`.github/workflows/dbmelo-o2switch.yml`) et publie un paquet prêt à installer : le serveur n'a rien à compiler. Les données (`~/dbmelo-donnees`) et la configuration (`~/dbmelo-app/.env`) sont conservées d'une version à l'autre.

1. **Commande** l'offre o2switch et choisis ton nom de domaine. Attends l'e-mail avec l'accès à cPanel.
2. **cPanel → Setup Node.js App → Create Application** :
   - Node.js version : la plus récente (au moins 20) ;
   - Application mode : Production ;
   - Application root : `dbmelo-app` ;
   - Application URL : ton domaine ;
   - Application startup file : `app.js` ;
   - puis **Create**.
3. **cPanel → Terminal** : colle la ligne suivante, puis Entrée, et donne ton domaine quand il est demandé :
   ```bash
   curl -fsSL https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/claude/db-melo-saas-app-14k2yw/db-melo/deploy/o2switch/installer.sh | bash
   ```
4. Ouvre un **nouveau** Terminal et tape `dbmelo-cles` : clé Kie (1), Chariow (3), ton entreprise (7) si besoin, test (9), puis 0 pour redémarrer.
5. **cPanel → Let's Encrypt SSL** : génère le certificat de ton domaine (gratuit), puis tape `dbmelo-maj` dans le Terminal : les visiteurs arrivés en `http://` sont renvoyés vers `https://` (« Redirection vers https activée »). Ouvre `https://ton-domaine` : DB.Mélo est en ligne.

| Commande (Terminal cPanel) | Rôle |
|---|---|
| `dbmelo-cles` | clés API, ton entreprise, adresse du site, test du site et des clés |
| `dbmelo-maj` | installer la dernière version |
| `dbmelo-journal` | voir ce que fait le serveur |
| `dbmelo-relancer` | redémarrer DB.Mélo (ou bouton **Restart** dans Setup Node.js App) |
| `dbmelo-retour` | revenir à la version précédente |

Passenger peut lancer plusieurs processus Node : le stockage sur fichiers est protégé par un verrou partagé.

### Autres hébergeurs

- **Render / VPS / Railway** : dossier racine `db-melo`, build `npm install && npm run build`, démarrage `npm start`, **disque persistant** monté sur `DATA_DIR` (commandes, copies audio, photos).
- **Vercel** : dossier racine `db-melo`, renseigner `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. Sans disque, les fichiers ne sont pas copiés localement : les liens audio restent ceux de Kie (expiration d'environ deux semaines). Prévoir un stockage objet (S3, R2…) pour une conservation longue.

## Échantillons vocaux

`KIE_API_KEY=… npm run samples` génère `public/samples/voice-{male,female,duo,child}.mp3` (extraits de 5 s, coupés avec ffmpeg). Sans eux, un aperçu synthétique du timbre est proposé.

## À savoir avant la mise en ligne

- **Accès** : pas de compte utilisateur. Une commande est accessible par son lien privé (identifiant aléatoire de 128 bits) ; la page cadeau a un identifiant distinct et ne donne accès qu'à l'écoute. Pour un historique multi-appareils, ajouter une authentification (Auth.js, Clerk…).
- **Limiteur de débit** en mémoire : par visiteur (adresse lue depuis la fin de `X-Forwarded-For`, la partie que le navigateur ne peut pas inventer ; `TRUSTED_PROXY_HOPS` proxys de confiance) et plafonds globaux par heure (parolier IA `LYRICS_PER_HOUR_GLOBAL`, chansons, paiements, envois). Si l'hébergeur ne transmet pas l'adresse des visiteurs, seuls les plafonds globaux s'appliquent, pour ne pas bloquer les vrais clients ; `dbmelo-cles` → **9** indique le cas du serveur (`GET /api/sante`). Derrière plusieurs instances serverless, utiliser un limiteur partagé.
- **Autres protections** : corps des requêtes bornés (256 Ko en JSON, 1 Mo pour les webhooks, taille annoncée vérifiée avant la lecture d'un fichier), type réel des fichiers vérifié par leurs premiers octets, erreurs internes gardées dans le journal (le visiteur voit un message générique), en-têtes `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` (cadres, `base-uri`, objets, formulaires) et `Strict-Transport-Security`.
- **Enregistrement d'écran** : impossible à bloquer sur le web. La protection repose sur le paiement avant composition ; une fois payée, la chanson appartient au client.
- **Coût par commande** : une composition Suno par chanson (≈ 12 crédits Kie, ses 2 prises font les 2 versions), et jusqu'à 2 relances gratuites en cas d'échec, en V5. Garde toujours du crédit Kie d'avance : sans crédit, un client qui a payé ne reçoit pas sa chanson.
- **Langue** : l'interface est en français ; une version anglaise faciliterait l'usage au Nigeria, au Ghana, au Kenya…
- **API Kie** : les routes `get-timestamped-lyrics`, `wav`, `jobs` (images) et l'envoi de fichiers suivent la documentation Kie ; les noms de modèles d'image sont réglables (`KIE_IMAGE_MODEL`, `KIE_IMAGE_EDIT_MODEL`). Faites un premier essai réel avec une petite recharge.
- **Paystack en XOF** : le montant est envoyé en « sous-unité » (× 100), comme pour les autres devises ; à confirmer sur votre compte.
- **Flutterwave** : les options Mobile Money par pays (`mobilemoneyghana`, `mpesa`, `mobilemoneyfranco`…) suivent sa documentation ; faites un paiement test par pays visé.
- **Textes** : la FAQ, les conditions de vente et la politique de confidentialité sont des propositions à faire relire ; vérifie aussi les conditions de Kie et de Suno sur l'usage commercial des chansons générées.
