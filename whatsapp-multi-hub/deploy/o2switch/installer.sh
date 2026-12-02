#!/bin/bash
# Multi-Lignes chez o2switch : installe ou met à jour. À coller dans le Terminal de cPanel :
#   curl -fsSL https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/ccr-2ad928f4-gleusx/whatsapp-multi-hub/deploy/o2switch/installer.sh | bash
# Le paquet est préparé par GitHub (.github/workflows/multi-lignes-o2switch.yml) : rien à compiler sur le serveur.
set -euo pipefail

APP="$HOME/multi-lignes"                  # racine de l'application Node.js déclarée dans cPanel
DONNEES="$HOME/multi-lignes-donnees"      # connexions WhatsApp, historique, médias : conservés d'une version à l'autre
OUTILS="$HOME/multi-lignes-outils"        # commande « lignes » et ffmpeg
PAQUET="${ML_PAQUET:-https://github.com/digitalbrainnk-boop/Nk/releases/download/multi-lignes-o2switch/multi-lignes-o2switch.tar.gz}"

echo "=== Multi-Lignes : installation sur o2switch ==="
mkdir -p "$APP/versions" "$APP/tmp" "$DONNEES" "$OUTILS"
chmod 700 "$DONNEES"   # les clés WhatsApp ne sont lisibles que par toi

VERSION="$APP/versions/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$VERSION"
echo "Téléchargement de la dernière version…"
if ! curl -fSL --retry 3 --progress-bar "$PAQUET" | tar -xz -C "$VERSION"; then
  rm -rf "$VERSION"
  echo "❌ Téléchargement impossible. Réessaie dans quelques minutes (le paquet est peut-être en cours de préparation)."
  exit 1
fi
echo "Version : $(cat "$VERSION/VERSION")"

# Fichier de démarrage (Passenger) et commande « lignes ».
cp "$VERSION/o2switch/app.js" "$VERSION/o2switch/package.json" "$APP/"
cp "$VERSION/o2switch/lignes.sh" "$OUTILS/lignes.sh"

# Réglage d'une ligne du .env (remplacée si elle existe, ajoutée sinon).
regle() {
  if grep -q "^$1=" "$APP/.env"; then sed -i "s|^$1=.*|$1=$2|" "$APP/.env"; else echo "$1=$2" >> "$APP/.env"; fi
}

# Configuration : créée une seule fois, jamais écrasée par les mises à jour.
NOUVEAU=0
if [ ! -f "$APP/.env" ]; then
  NOUVEAU=1
  cp "$VERSION/o2switch/env.example" "$APP/.env"
  regle DATA_DIR "$DONNEES"
fi
chmod 600 "$APP/.env"

# ffmpeg (une seule fois) : les vocaux enregistrés dans l'app partent comme de vraies notes vocales.
if [ -z "${ML_SANS_FFMPEG:-}" ] && [ ! -x "$OUTILS/ffmpeg/ffmpeg" ]; then
  echo "Installation de ffmpeg (pour les vocaux, ~40 Mo)…"
  TMPF=$(mktemp -d)
  if curl -fsSL --retry 2 https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz | tar -xJ -C "$TMPF" 2>/dev/null; then
    mkdir -p "$OUTILS/ffmpeg"
    mv "$TMPF"/ffmpeg-*-static/ffmpeg "$TMPF"/ffmpeg-*-static/ffprobe "$OUTILS/ffmpeg/" 2>/dev/null || true
  fi
  rm -rf "$TMPF"
fi
if [ -x "$OUTILS/ffmpeg/ffmpeg" ] && "$OUTILS/ffmpeg/ffmpeg" -version >/dev/null 2>&1; then
  regle FFMPEG_PATH "$OUTILS/ffmpeg/ffmpeg"
  echo "🎤 ffmpeg prêt (vocaux)."
else
  echo "⚠️  ffmpeg indisponible : les vocaux enregistrés dans l'app partiront comme fichiers audio."
fi

# Adresse de l'application : lien public + réveil automatique.
if [ ! -f "$APP/adresse" ]; then
  echo
  echo "Adresse de l'application, sans https:// (ex. lignes.tondomaine.com) :"
  { read -r ADRESSE < /dev/tty; } 2>/dev/null || ADRESSE=""
  ADRESSE=$(printf '%s' "$ADRESSE" | tr -d '[:space:]' | sed -E 's#^https?://##; s#/+$##')
  [ -n "$ADRESSE" ] && echo "$ADRESSE" > "$APP/adresse"
fi
ADRESSE=""
if [ -f "$APP/adresse" ]; then
  ADRESSE=$(cat "$APP/adresse")
  regle PUBLIC_URL "https://$ADRESSE"
  # Toutes les 3 minutes : l'application ne s'endort jamais, les lignes restent connectées
  # et se rouvrent toutes seules si l'hébergeur redémarre.
  LIGNE="*/3 * * * * curl -fsS -m 30 https://$ADRESSE/api/health >/dev/null 2>&1 # multi-lignes"
  ( crontab -l 2>/dev/null | grep -v "# multi-lignes\$" ; echo "$LIGNE" ) | crontab - \
    && echo "⏰ Réveil automatique toutes les 3 minutes : https://$ADRESSE/api/health" \
    || echo "⚠️  Ajoute toi-même une tâche cron (cPanel → Tâches Cron, toutes les 3 minutes) : curl -fsS https://$ADRESSE/api/health"
fi

# Bascule sur la nouvelle version, puis redémarrage.
ln -sfn "$VERSION" "$APP/actuelle"
touch "$APP/tmp/restart.txt"
# Garde la version précédente pour un retour arrière (« lignes retour »).
ls -1dt "$APP"/versions/*/ | tail -n +3 | xargs -r rm -rf

# Commande « lignes » dans le Terminal (une seule fois).
if ! grep -q "# multi-lignes-outils" "$HOME/.bashrc" 2>/dev/null; then
  printf '\n# multi-lignes-outils : commandes de Multi-Lignes\nalias lignes="bash $HOME/multi-lignes-outils/lignes.sh"\n' >> "$HOME/.bashrc"
fi
# Réveil immédiat après une mise à jour.
[ -n "$ADRESSE" ] && curl -fsS -m 60 "https://$ADRESSE/api/health" >/dev/null 2>&1 || true

echo
echo "=== Multi-Lignes installé ! ==="
if [ "$NOUVEAU" = 1 ]; then
  echo
  echo "Dernière étape dans cPanel → « Setup Node.js App » → « Create Application » :"
  echo "  • Node.js version          : 22 (la plus récente proposée)"
  echo "  • Application mode         : Production"
  echo "  • Application root         : multi-lignes"
  echo "  • Application URL          : ${ADRESSE:-ton sous-domaine}"
  echo "  • Application startup file : app.js"
  echo "Puis « Create » (pas besoin de « Run NPM Install »)."
  echo
  echo "Ensuite, ouvre un NOUVEAU Terminal et tape :  lignes lien"
  echo "→ ouvre le lien obtenu sur ton téléphone, puis « Installer l'application »."
fi
echo
echo "Commandes (ouvre un nouveau Terminal pour les avoir) :"
echo "  lignes lien        : lien de connexion pour ton téléphone (valable 10 min, une fois)"
echo "  lignes etat        : vérifier que l'application tourne"
echo "  lignes journal     : voir ce que fait l'application"
echo "  lignes relancer    : redémarrer (les lignes restent reliées)"
echo "  lignes maj         : installer la dernière version"
echo "  lignes retour      : revenir à la version précédente"
echo "  lignes sauvegarde  : sauvegarder les connexions et l'historique"
