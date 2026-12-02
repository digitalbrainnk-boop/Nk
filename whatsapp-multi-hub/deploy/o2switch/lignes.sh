#!/bin/bash
# Commandes de Multi-Lignes chez o2switch :  lignes <commande>
#   lignes lien        lien de connexion pour ton téléphone (valable 10 minutes, une seule fois)
#   lignes etat        vérifier que l'application tourne
#   lignes journal     voir ce que fait l'application
#   lignes relancer    redémarrer (les lignes restent reliées)
#   lignes maj         installer la dernière version
#   lignes retour      revenir à la version précédente
#   lignes sauvegarde  copier les données (connexions WhatsApp, historique) dans ~/multi-lignes-sauvegardes
CMD="${1:-aide}"
APP="$HOME/multi-lignes"
DONNEES="$HOME/multi-lignes-donnees"
SCRIPT="https://raw.githubusercontent.com/digitalbrainnk-boop/Nk/ccr-2ad928f4-gleusx/whatsapp-multi-hub/deploy/o2switch/installer.sh"
SCHEMA="${ML_SCHEMA:-https}"
ADRESSE=$(cat "$APP/adresse" 2>/dev/null || true)

jeton() {
  local t
  t=$(grep -E '^API_TOKEN=.+' "$APP/.env" 2>/dev/null | cut -d= -f2- || true)
  [ -n "$t" ] || t=$(cat "$DONNEES/api-token.txt" 2>/dev/null || true)
  printf '%s' "$t"
}
reveil() { [ -n "$ADRESSE" ] && curl -fsS -m 60 "$SCHEMA://$ADRESSE/api/health" >/dev/null 2>&1; }

case "$CMD" in
  lien)
    if [ -z "$ADRESSE" ]; then echo "Adresse inconnue : relance l'installation (lignes maj)."; exit 1; fi
    echo "Réveil de l'application…"
    CODE=""
    for _ in $(seq 1 20); do
      reveil || true
      TOKEN=$(jeton)
      if [ -n "$TOKEN" ]; then
        REP=$(curl -fsS -m 30 -X POST -H "Authorization: Bearer $TOKEN" "$SCHEMA://$ADRESSE/api/auth/login-code" 2>/dev/null || true)
        CODE=$(printf '%s' "$REP" | sed -n 's/.*"code":"\([^"]*\)".*/\1/p')
        [ -n "$CODE" ] && break
      fi
      sleep 3
    done
    if [ -z "$CODE" ]; then
      echo "❌ L'application ne répond pas. Vérifie cPanel → Setup Node.js App (application « multi-lignes » démarrée), puis : lignes journal"
      exit 1
    fi
    echo
    echo "Ouvre ce lien sur ton téléphone (valable 10 minutes, une seule fois) :"
    echo
    echo "   $SCHEMA://$ADRESSE/#login=$CODE"
    echo ;;
  etat)
    if reveil; then echo "✅ Multi-Lignes répond : $SCHEMA://$ADRESSE"; else echo "❌ Pas de réponse de $SCHEMA://$ADRESSE — regarde : lignes journal"; fi
    grep -E "Ligne connectée|Reconnexion programmée|Connexion arrêtée|délié" "$APP/journal.log" 2>/dev/null | tail -n 8 ;;
  journal) tail -n 80 "$APP/journal.log" ;;
  relancer) touch "$APP/tmp/restart.txt" && reveil; echo "Multi-Lignes redémarre : les lignes se reconnectent toutes seules (sans QR)." ;;
  maj) curl -fsSL "$SCRIPT" | bash ;;
  retour)
    ACTUELLE=$(readlink -f "$APP/actuelle")
    PRECEDENTE=$(ls -1dt "$APP"/versions/*/ | sed 's#/$##' | grep -vx "$ACTUELLE" | head -n 1)
    if [ -z "$PRECEDENTE" ]; then echo "Aucune version précédente."; exit 1; fi
    ln -sfn "$PRECEDENTE" "$APP/actuelle" && touch "$APP/tmp/restart.txt" && reveil
    echo "Retour à la version $(cat "$PRECEDENTE/VERSION")." ;;
  sauvegarde)
    mkdir -p "$HOME/multi-lignes-sauvegardes" && chmod 700 "$HOME/multi-lignes-sauvegardes"
    FICHIER="$HOME/multi-lignes-sauvegardes/lignes-$(date +%Y%m%d-%H%M).tgz"
    (umask 077 && tar -czf "$FICHIER" -C "$DONNEES" .) && echo "Sauvegarde : $FICHIER ($(du -h "$FICHIER" | cut -f1))"
    echo "⚠️  Elle contient les clés de tes comptes WhatsApp : ne la partage jamais." ;;
  *) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//' ;;
esac
