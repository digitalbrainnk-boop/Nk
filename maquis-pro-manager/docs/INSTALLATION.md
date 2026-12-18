# Installation et mise en ligne

L'application doit tourner sur un **serveur en ligne** pour que le propriétaire suive le maquis à distance et que les bilans de 03 h 00 soient produits même quand tous les téléphones sont éteints.

## Ce dont vous avez besoin

- Un hébergement qui **fait tourner un serveur Node.js 22.16 ou plus récent en continu** et qui a un **disque permanent** : Render, Railway, o2switch, un serveur VPS…
- Une adresse **https** (par exemple `maquis.votre-domaine.com`). Le https est obligatoire pour installer l'application sur les téléphones et recevoir les notifications. Render la fournit automatiquement.

### Pourquoi pas Vercel (ni Netlify) ?

Vercel et Netlify sont faits pour des sites dont les données sont ailleurs. Avec MAQUIS PRO MANAGER, ils posent trois problèmes graves :
- **les données seraient perdues** : le serveur n'y a pas de disque permanent. La base des ventes, des stocks et de la caisse serait effacée à chaque redémarrage, sans prévenir ;
- **pas de bilan à 03 h 00** : le serveur s'arrête entre deux visites, donc le planificateur ne tourne pas ;
- **pas d'alerte en direct** : la sonnerie de commande du gérant utilise une connexion qui reste ouverte, coupée au bout de quelques secondes sur Vercel.

Les adapter demanderait de réécrire toute la partie données de l'application (base PostgreSQL externe, tâches planifiées, stockage des fichiers). Render fait tourner l'application telle quelle, avec la même image Docker que celle qui a été testée.

## Option 1 — Render (recommandé, en ligne en 15 minutes)

Render fait tourner l'application en continu, avec un disque permanent et une adresse https. Le dépôt contient aussi un autre projet : MAQUIS PRO MANAGER est dans le dossier `maquis-pro-manager`, et c'est ce dossier qu'il faut indiquer à Render.

1. Créez un compte sur **render.com**, avec votre compte GitHub (*Sign in with GitHub*). Ajoutez un moyen de paiement (*Billing*).
2. *New* → **Web Service** → autorisez Render à lire le dépôt `Nk` → choisissez-le.
3. Remplissez :

   | Réglage | Valeur |
   |---|---|
   | Name | `maquis-pro-manager` (ou le nom du maquis) |
   | Branch | `ccr-98ef2a93-v667hk` (ou `main` si l'application y a été fusionnée) |
   | Region | **Frankfurt** (le plus proche de l'Afrique de l'Ouest) |
   | Root Directory | `maquis-pro-manager` |
   | Language / Runtime | **Docker** (détecté grâce au `Dockerfile`) |
   | Instance Type | **Starter** |

   La formule gratuite (*Free*) ne convient pas : elle n'a pas de disque, donc les ventes seraient perdues à chaque redémarrage, et elle s'endort après 15 minutes.
4. *Advanced* :
   - **Environment Variables** : `DATA_DIR` = `/data`, `PORT` = `3000` ;
   - **Add Disk** : nom `donnees-maquis`, *Mount Path* `/data`, taille 1 Go ;
   - **Health Check Path** : `/health`.
5. *Create Web Service*. Attendez la fin de la construction (5 à 10 minutes la première fois). Dans l'onglet **Logs**, une ligne affiche le **code d'installation** :
   `👉 Première installation : ouvrez l'application et saisissez le code d'installation 12345678`
6. Ouvrez l'adresse du service (`https://maquis-pro-manager-xxxx.onrender.com`, en haut de la page Render). L'écran *Bienvenue* demande ce code, le nom du maquis, puis l'identifiant et le mot de passe du propriétaire.
7. Facultatif :
   - **votre propre adresse** (par exemple `maquis.votre-domaine.com`) : *Settings → Custom Domains*, puis suivez les indications de Render chez votre fournisseur de nom de domaine ;
   - **notifications push sur iPhone** : *Environment* → ajoutez `VAPID_SUBJECT` = `mailto:votre-adresse@email` (une adresse de contact pour les services de notification).

Raccourci : le fichier `maquis-pro-manager/render.yaml` contient ces mêmes réglages. *New → Blueprint* → dépôt et branche → *Blueprint Path* = `maquis-pro-manager/render.yaml`. N'utilisez pas le `render.yaml` à la racine du dépôt : il appartient à l'autre projet.

**Mises à jour** : chaque nouvelle version poussée sur la branche est installée automatiquement. Les données restent sur le disque. L'application est coupée environ une minute pendant l'installation ; préférez faire les mises à jour en dehors du service.

**Identifiants oubliés** : onglet **Shell** du service, puis `npm run acces` (liste les comptes) et `npm run acces -- patron` (mot de passe provisoire).

**Restaurer une sauvegarde** : onglet **Shell**, `npm run restaurer`, puis redémarrez le service (*Restart service*).

**Autre hébergeur du même genre** : Railway (railway.com) accepte aussi le `Dockerfile`. Dans les réglages du service, mettez le *Root Directory* `maquis-pro-manager`, ajoutez un **Volume** monté sur `/data` et la variable `DATA_DIR=/data`.

## Option 2 — o2switch (cPanel)

1. **Sous-domaine** : cPanel → *Domaines* → créez `maquis.votre-domaine.com`, puis activez le certificat SSL (cPanel → *Lets Encrypt™ SSL*).
2. **Fichiers** : dans le *Terminal* de cPanel :
   ```bash
   cd ~
   git clone https://github.com/digitalbrainnk-boop/Nk.git nk-source
   cp -r nk-source/maquis-pro-manager ~/maquis-pro-manager
   cp ~/maquis-pro-manager/deploy/o2switch/app.js ~/maquis-pro-manager/app.js
   mkdir -p ~/maquis-donnees
   cp ~/maquis-pro-manager/.env.example ~/maquis-pro-manager/.env
   ```
   Dans `~/maquis-pro-manager/.env`, mettez `DATA_DIR=/home/VOTRE_UTILISATEUR/maquis-donnees` et votre adresse dans `VAPID_SUBJECT`.
3. **Application Node.js** : cPanel → *Setup Node.js App* → *Create Application* :
   - Node.js version : **22** (la plus récente proposée, 22.16 au minimum) ;
   - Application mode : *Production* ;
   - Application root : `maquis-pro-manager` ;
   - Application URL : `maquis.votre-domaine.com` ;
   - Application startup file : `app.js`.

   Cliquez sur *Create*, puis *Run NPM Install*, puis *Restart*.
4. **Code d'installation** : ouvrez `https://maquis.votre-domaine.com`. Le code se trouve dans `~/maquis-donnees/CODE-INSTALLATION.txt` (`cat ~/maquis-donnees/CODE-INSTALLATION.txt` dans le Terminal). Créez le compte du propriétaire.
5. **Tâches planifiées (indispensable chez o2switch)** : l'hébergeur met l'application en veille quand personne ne l'utilise. Les bilans doivent donc aussi être lancés par une tâche planifiée du serveur. cPanel → *Tâches Cron* → ajoutez :
   ```
   */10 * * * * cd ~/maquis-pro-manager && . ~/nodevenv/maquis-pro-manager/22/bin/activate && node --env-file-if-exists=.env scripts/rapports.js >> ~/maquis-donnees/rapports.log 2>&1
   */5 * * * * curl -fsS -m 30 https://maquis.votre-domaine.com/health > /dev/null 2>&1
   ```
   La première ligne produit les bilans dus, au plus 10 minutes après 03 h 00, même si le site dormait. Elle n'en produit jamais deux fois et fait aussi la sauvegarde quotidienne. La seconde garde le site éveillé pour les notifications en temps réel.
   Adaptez le chemin `nodevenv/…/22` : cPanel l'affiche en haut de la page *Setup Node.js App* (« Enter to the virtual environment »).

### Mettre à jour

```bash
cd ~/nk-source && git pull
rsync -a --exclude node_modules --exclude .env ~/nk-source/maquis-pro-manager/ ~/maquis-pro-manager/
cp ~/maquis-pro-manager/deploy/o2switch/app.js ~/maquis-pro-manager/app.js
```
Puis *Run NPM Install* et *Restart* dans *Setup Node.js App*. Les données (`~/maquis-donnees`) ne sont jamais touchées par une mise à jour.

## Option 3 — Serveur avec Docker

```bash
cd maquis-pro-manager
docker build -t maquis-pro-manager .
docker run -d --name maquis --restart unless-stopped -p 3000:3000 -v maquis-donnees:/data \
  -e VAPID_SUBJECT=mailto:vous@exemple.com maquis-pro-manager
docker exec maquis cat /data/CODE-INSTALLATION.txt
```
Placez un relais https devant (Caddy, Nginx…). Ici l'application tourne en continu : son planificateur interne produit les bilans à 03 h 00 précises.

## Option 4 — Essai sur un ordinateur

```bash
cd maquis-pro-manager && npm install && npm start
```
Ouvrez http://localhost:3000. Pour un vrai usage, préférez un serveur en ligne : un ordinateur éteint la nuit ne produit pas le bilan à 03 h 00. Le bilan sera produit au redémarrage (reprise), mais avec du retard.

## Identifiant ou mot de passe du propriétaire oublié

Sur le serveur (Terminal de cPanel, ou là où tourne l'application) :
```bash
cd ~/maquis-pro-manager
npm run acces              # liste les comptes et leurs identifiants
npm run acces -- patron    # mot de passe provisoire pour le compte « patron »
```
Le mot de passe provisoire doit être changé à la connexion ; les anciennes sessions de ce compte sont déconnectées et l'opération est inscrite au journal d'audit. Seule une personne ayant accès au serveur peut le faire.

## Sauvegardes et restauration

- Une sauvegarde complète et vérifiée est faite **chaque jour** après le bilan de 03 h 00, dans `DATA_DIR/sauvegardes` (les 30 dernières sont gardées).
- Le propriétaire peut en créer une et la **télécharger** : *Administration → Sauvegardes*. Gardez de temps en temps une copie hors du serveur.
- Restaurer :
  ```bash
  npm run restaurer                                  # liste les sauvegardes
  npm run restaurer -- maquis-20261105-031002.db     # prépare la restauration
  ```
  Redémarrez ensuite l'application. La base actuelle est gardée de côté (`sauvegardes/avant-restauration-….db`).

## Installer l'application sur les téléphones

- **Android (Chrome)** : ouvrez l'adresse → menu ⋮ → *Installer l'application*.
- **iPhone / iPad (Safari)** : ouvrez l'adresse → bouton *Partager* → *Sur l'écran d'accueil*. Ouvrez ensuite l'application depuis l'icône.
- **Ordinateur (Chrome, Edge)** : icône d'installation dans la barre d'adresse.

Puis, dans *Mon compte*, touchez **Activer les notifications sur cet appareil**.
