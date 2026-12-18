# MAQUIS PRO MANAGER

Application de gestion d'un maquis : stocks, entrées et sorties de boissons, commandes des serveurs, ventes, caisse, reçus PDF, bilans automatiques à 03 h 00 (heure du Burkina Faso), notifications et journal d'audit.

- **Une seule application** pour Android, iPhone, iPad et ordinateur. Elle s'ouvre dans le navigateur et s'installe sur l'écran d'accueil comme une application (PWA).
- **Un serveur** qui garde toutes les données dans une base sécurisée, synchronisée entre tous les appareils autorisés.
- **Langue** : français. **Devise** : FCFA. **Fuseau** : Africa/Ouagadougou. **Journée commerciale** : de 03 h 00 à 02 h 59 min 59 s le lendemain.

## Ce qui est réellement opérationnel

| Exigence du cahier des charges | État |
|---|---|
| 4 comptes : propriétaire (lecture seule), gérant, caissier, serveur | ✅ Droits vérifiés **côté serveur** à chaque requête |
| Interfaces séparées : le gérant a son **accueil**, **tient la caisse** (sonnerie à chaque commande) et enregistre entrées et sorties ; le propriétaire voit tout l'**espace du gérant**, et **lui seul corrige ou annule** une entrée ou une sortie ; le gérant ne voit pas l'espace du propriétaire | ✅ |
| Catalogue complet (catégories, marques, photo, référence, prix, casier, stock min., fournisseur, valeur du stock) | ✅ |
| Entrées en casiers + bouteilles, calcul automatique, reçu PDF, reste à payer | ✅ |
| Sorties différenciées : vendues, offertes, personnel, cassées, perdues, périmées, autres | ✅ Une vente n'est jamais comptée deux fois |
| **Bilan quotidien à 03 h 00** par marque, par catégorie, par serveur, pertes, analyse, PDF | ✅ Produit par le serveur, avec reprise automatique après une panne |
| **Bilan hebdomadaire le lundi à 03 h 00** avec comparaison, graphiques, PDF et Excel | ✅ |
| Caisse : fonds, ventes, paiements partiels, crédits, dépenses, retraits, ajouts, remboursements, solde théorique / physique / écart | ✅ Calcul pour chaque mode de paiement (Espèces, Orange Money, Moov Money, Wave…) |
| Reçus numérotés : téléchargement PDF, impression (ticket 80 mm ou A4), partage WhatsApp et e-mail, historique et recherche | ✅ Un reçu émis n'est jamais modifié ; une correction crée un document rectificatif |
| Stock calculé (STOCK INITIAL + ENTRÉES − SORTIES), alertes, inventaires avec écarts justifiés | ✅ |
| Tableau de bord du propriétaire, période au choix, graphiques | ✅ |
| Sécurité : mots de passe chiffrés, sessions, déconnexion automatique, appareils, historique des connexions, journal d'audit infalsifiable, sauvegardes | ✅ |
| Notifications (entrée, sortie, vente, dépense, écart, stock faible, rupture, clôture, bilans, connexion inhabituelle…) | ✅ Dans l'application et en push |
| Fournisseurs, dettes, paiements, consignes et casiers | ✅ |
| Fonctionnement hors connexion avec synchronisation sans doublon | ✅ Testé dans un vrai navigateur |
| **Bon de commande** imprimable pour chaque commande, **addition** de table, **encaissement de toute une table** en une fois | ✅ Prix annoncé à la commande conservé ; chaque bouteille reste au compte de son serveur |
| **Commandes fournisseurs** : quantités calculées d'après les ventes réelles, bon de commande PDF à envoyer, réception avec écarts commandé / reçu | ✅ |
| **Fiche de stock** : stock début + entrées − sorties = stock fin, boisson par boisson, contrôlée, en PDF et Excel (aussi dans les bilans) | ✅ |
| **Billetage** à la fermeture de caisse (billets et pièces) | ✅ |
| **Rentabilité par boisson** (marge, marge par bouteille, bénéfice net après pertes) et **point des serveurs** | ✅ Tableau de bord, bilans PDF et Excel |

## Démonstration (exemplaire à montrer)

Un maquis fictif avec une semaine d'activité, pour découvrir l'application et la présenter au propriétaire, au gérant et aux serveurs :
- `maquis demo` dans Termux ;
- `DEMO.bat` sur Windows ;
- `npm run demo` ailleurs.

Les comptes sont proposés sur l'écran de connexion (mot de passe : `demo1234`). La démonstration est séparée des vraies données et marquée « DÉMONSTRATION » partout. Le fonctionnement conseillé (qui fait quoi, journée type) est dans [docs/MODELE-DE-FONCTIONNEMENT.md](docs/MODELE-DE-FONCTIONNEMENT.md).

## Tester avant la mise en ligne

Sans hébergeur : l'application tourne sur un téléphone Android (Termux) ou un ordinateur Windows, avec un lien https temporaire et gratuit pour les autres téléphones de test. Dans Termux :

```
curl -fsSL https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/ccr-98ef2a93-v667hk/maquis-pro-manager/installer-android.sh | bash
```

Sur Windows : double-cliquez sur `DEMARRER-TEST.bat`. La marche à suivre et la liste complète des tests sont dans [docs/TESTER-AVANT-MISE-EN-LIGNE.md](docs/TESTER-AVANT-MISE-EN-LIGNE.md).

## Démarrage rapide (ordinateur ou serveur)

Il faut **Node.js 22.16 ou plus récent**.

```bash
cd maquis-pro-manager
npm install
npm start
```

Ouvrez http://localhost:3000. **Il n'y a pas de compte par défaut** : au premier démarrage, le serveur affiche un **code d'installation** (aussi écrit dans `data/CODE-INSTALLATION.txt`) et l'écran « Bienvenue » vous fait choisir l'identifiant et le mot de passe du propriétaire. Identifiants oubliés : `npm run acces` (ou `maquis acces` dans Termux).

Mise en ligne : voir [docs/INSTALLATION.md](docs/INSTALLATION.md). **Render** est recommandé (disque permanent, https, en ligne en 15 minutes) ; o2switch et un serveur Docker conviennent aussi. **Vercel et Netlify ne conviennent pas** : les données y seraient perdues à chaque redémarrage et le bilan de 03 h 00 ne tournerait pas.

## Tests

```bash
npm test
```

42 tests automatiques sur un vrai serveur et une vraie base. Ils couvrent les 18 tests obligatoires du cahier des charges (scénario d'une semaine dans un maquis : entrées, ventes, casses, crédits, caisse, reçus, permissions, bilans de 03 h 00 et du lundi, hors connexion, sauvegarde et restauration), ainsi que la sécurité. Le détail est dans [docs/DOCUMENTATION-TECHNIQUE.md](docs/DOCUMENTATION-TECHNIQUE.md#tests).

## Documentation

- [Modèle de fonctionnement](docs/MODELE-DE-FONCTIONNEMENT.md) : qui fait quoi, journée type, contrôles.
- [Tester avant la mise en ligne](docs/TESTER-AVANT-MISE-EN-LIGNE.md) : installation de test et liste de vérifications.
- [Guide d'utilisation](docs/GUIDE-UTILISATION.md) : propriétaire, gérant, caissier, serveur.
- [Installation et mise en ligne](docs/INSTALLATION.md).
- [Documentation technique](docs/DOCUMENTATION-TECHNIQUE.md) : architecture, règles de calcul, sécurité, API.

## Choix techniques et limites (à connaître)

Le cahier des charges recommandait Flutter, Next.js, NestJS et PostgreSQL. L'application a été construite avec **Node.js + Express + SQLite + une application web installable (PWA)** :

- **une seule application** au lieu de trois (Android, iPhone, Web), donc moins de risques d'écarts entre les versions ;
- elle fonctionne sur un **hébergement simple** comme o2switch, sans boutique d'applications ;
- SQLite tient dans un seul fichier, facile à sauvegarder. Il convient à un établissement. Pour gérer plusieurs maquis sur un même serveur, il faudra passer à PostgreSQL : toutes les requêtes sont en SQL standard.

Limites actuelles :

- l'application ne se trouve pas sur le Play Store ni l'App Store : elle s'installe depuis le navigateur (« Installer l'application » sur Android, « Sur l'écran d'accueil » sur iPhone) ;
- sur **iPhone**, les notifications push demandent **iOS 16.4 ou plus récent** et l'application ajoutée à l'écran d'accueil ;
- **hors connexion**, on peut passer les commandes, enregistrer les ventes et paiements de crédit, les dépenses, les ajouts et retraits de caisse, les entrées et les sorties. Les annulations, la fermeture de caisse, la validation d'un inventaire et l'administration demandent une connexion. Le reçu d'une opération faite hors connexion est disponible après la synchronisation ;
- l'impression passe par le menu d'impression du téléphone ou de l'ordinateur (format ticket 80 mm prévu). Il n'y a pas de pilote direct d'imprimante Bluetooth ;
- le partage par e-mail utilise l'application de messagerie du téléphone : le serveur n'envoie pas d'e-mails ;
- les tests ont été faits dans Chromium avec l'écran d'un téléphone Android simulé (Pixel 7) et un écran d'ordinateur. **Pas encore sur de vrais téléphones** : faites un essai sur un Android et un iPhone avant l'ouverture.
