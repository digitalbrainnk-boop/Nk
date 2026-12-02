#!/data/data/com.termux/files/usr/bin/bash
# Installe et lance Multi-Lignes sur Android (application Termux, depuis F-Droid).
# Dans Termux, colle cette ligne puis Entrée :
#   curl -fsSL https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/ccr-2ad928f4-gleusx/whatsapp-multi-hub/installer-android.sh | bash
set -e
BRANCHE="${BRANCHE:-ccr-2ad928f4-gleusx}"
DEPOT="$HOME/multi-lignes"
APP="$DEPOT/whatsapp-multi-hub"

echo "=== Installation de Multi-Lignes (3 à 15 minutes) ==="
# Serveur officiel de Termux en secours (les miroirs choisis au hasard sont parfois saturés).
OFFICIEL="deb https://packages.termux.dev/apt/termux-main stable main"
APT_OPTS=(-y -o Dpkg::Options::="--force-confnew" -o Dpkg::Options::="--force-confdef")

# Un paquet facultatif à moitié installé (souvent ffmpeg) bloque toutes les
# installations suivantes : on termine ce qui peut l'être, sinon on le retire.
reparer() {
  dpkg --configure -a >/dev/null 2>&1 && return 0
  echo "Réparation des paquets Termux (ffmpeg incomplet retiré)…"
  apt-get remove "${APT_OPTS[@]}" ffmpeg >/dev/null 2>&1 || dpkg --remove --force-remove-reinstreq ffmpeg >/dev/null 2>&1 || true
  dpkg --configure -a >/dev/null 2>&1 || true
}
mettre_a_jour_liste() {
  apt-get update -y && return 0
  echo "Passage au serveur officiel Termux…"
  rm -f "$PREFIX/etc/termux/chosen_mirrors"
  echo "$OFFICIEL" > "$PREFIX/etc/apt/sources.list"
  apt-get update -y
}
installer() { apt-get install "${APT_OPTS[@]}" "$@"; }
node_ok() { command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 20 ]; }

reparer
mettre_a_jour_liste
# Termux exige des paquets à jour : un Termux à moitié mis à jour donne des erreurs
# du type « CANNOT LINK EXECUTABLE … library not found ».
echo "Mise à jour des paquets Termux (peut prendre quelques minutes la première fois)…"
apt-get full-upgrade "${APT_OPTS[@]}" || { reparer; apt-get full-upgrade "${APT_OPTS[@]}" || echo "⚠️  Mise à jour incomplète : on continue."; }

# Indispensables : Node.js (20 ou plus — celui déjà installé est gardé) et git.
node_ok || installer nodejs-lts || installer nodejs || { reparer; installer nodejs-lts || installer nodejs; } || true
command -v git >/dev/null 2>&1 || installer git || { reparer; installer git; } || true
if ! node_ok; then
  echo "❌ Node.js n'a pas pu être installé. Dans Termux : pkg upgrade, puis relance cette installation."
  exit 1
fi
echo "Node.js $(node -v) ✓"

# Facultatifs : jamais bloquants.
# termux-api : nouveaux messages en vraies notifications Android
installer termux-api || { reparer; echo "termux-api non installé : les notifications passeront par Chrome."; }
# ffmpeg : vocaux enregistrés dans l'app envoyés comme de vraies notes vocales
if ! ffmpeg -version >/dev/null 2>&1; then
  if ! installer ffmpeg || ! ffmpeg -version >/dev/null 2>&1; then
    reparer
    echo "ffmpeg indisponible pour l'instant : les vocaux partiront comme fichiers audio (tout le reste marche)."
  fi
fi

if [ -d "$DEPOT/.git" ]; then
  echo "Mise à jour de l'application…"
  # Les lignes reliées (data/) et le réglage .env ne sont pas touchés.
  git -C "$DEPOT" fetch --depth 1 origin "$BRANCHE"
  git -C "$DEPOT" reset --hard FETCH_HEAD
else
  git clone --depth 1 -b "$BRANCHE" https://github.com/digitalbrainnk-boop/Nk.git "$DEPOT"
fi

cd "$APP"
npm install --no-audit --no-fund --omit=dev
[ -f .env ] || cp .env.example .env

# Commande « lignes » : démarre l'application, ou l'ouvre si elle tourne déjà.
#   lignes        démarrer / ouvrir (avec un lien de connexion à usage unique)
#   lignes stop   arrêter
#   lignes log    voir le journal du démarrage automatique
cat > "$PREFIX/bin/lignes" <<'EOS'
#!/data/data/com.termux/files/usr/bin/bash
APP="$HOME/multi-lignes/whatsapp-multi-hub"
cd "$APP" || { echo "Multi-Lignes n'est pas installé."; exit 1; }
PORT=$(grep -E '^PORT=[0-9]+' .env 2>/dev/null | cut -d= -f2); PORT=${PORT:-3100}
case "$1" in
  stop)
    pkill -f "$APP/scripts/termux-run.sh" 2>/dev/null
    if pkill -f "$APP/server.js"; then echo "Multi-Lignes arrêté (les lignes restent reliées)."; else echo "Multi-Lignes n'était pas lancé."; fi
    exit 0 ;;
  log) tail -n 60 -f data/server.log; exit 0 ;;
esac
if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
  # Déjà lancé : on demande un lien de connexion à usage unique au serveur.
  TOKEN=$(grep -E '^API_TOKEN=.+' .env 2>/dev/null | cut -d= -f2-)
  [ -n "$TOKEN" ] || TOKEN=$(cat data/api-token.txt 2>/dev/null)
  CODE=$(curl -fsS -X POST -H "Authorization: Bearer $TOKEN" "http://127.0.0.1:$PORT/api/auth/login-code" | sed -n 's/.*"code":"\([^"]*\)".*/\1/p')
  URL="http://localhost:$PORT/"
  [ -n "$CODE" ] && URL="http://localhost:$PORT/#login=$CODE"
  echo "Multi-Lignes tourne déjà : ouverture de l'application."
  termux-open-url "$URL" 2>/dev/null || echo "Ouvre : $URL"
  exit 0
fi
termux-wake-lock 2>/dev/null || true
echo "Multi-Lignes démarre : Chrome va s'ouvrir. Laisse Termux ouvert (Ctrl + C pour arrêter)."
OPEN_BROWSER=1 exec sh "$APP/scripts/termux-run.sh"
EOS
chmod +x "$PREFIX/bin/lignes"

# Démarrage automatique quand le téléphone redémarre (application Termux:Boot).
mkdir -p "$HOME/.termux/boot" "$APP/data"
cat > "$HOME/.termux/boot/multi-lignes" <<'EOS'
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
APP="$HOME/multi-lignes/whatsapp-multi-hub"
cd "$APP" || exit 0
# Journal limité à ~5 Mo
[ -f data/server.log ] && [ "$(wc -c < data/server.log)" -gt 5000000 ] && mv data/server.log data/server.log.old
nohup sh "$APP/scripts/termux-run.sh" >> data/server.log 2>&1 &
EOS
chmod +x "$HOME/.termux/boot/multi-lignes"

echo
echo "=== Installé ! ==="
echo "• Les prochaines fois : ouvre Termux et tape  lignes   (lignes stop = arrêter)"
echo "• Installe l'application : bandeau « Installe Multi-Lignes » ou Chrome → ⋮ → « Installer l'application »."
echo "• Puis Réglages → active le code de verrouillage 🔒."
echo
echo "🔔 NOTIFICATIONS (pour voir les messages arriver, comme WhatsApp) :"
echo "   1. Installe l'application « Termux:API » depuis F-Droid :"
echo "      https://f-droid.org/packages/com.termux.api/"
echo "   2. Ouvre-la une fois."
echo "   3. Paramètres Android → Applications → Termux:API → Notifications → Autoriser."
echo "   4. Dans l'app Multi-Lignes : Réglages → Notifications → « Envoyer une notification de test »."
echo "• Démarrage automatique au rallumage du téléphone : installe « Termux:Boot »"
echo "  depuis F-Droid et ouvre-le une fois. C'est tout."
echo "• Pense à retirer Termux de l'optimisation de batterie (Paramètres Android → Applis → Termux → Batterie → Sans restriction)."
sleep 3
exec lignes
