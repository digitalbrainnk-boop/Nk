#!/usr/bin/env bash
# Fabrique les personnages réalistes du jeu (public/personnages).
# Outils (hors du dépôt) : ara3d 0.32.0 + ara3d-data 1.4.0 (npm, MIT / CC0) et meshoptimizer 0.22.0 (npm, MIT).
#   OUTILS_ARA3D=<dossier où ara3d est installé>  OUTILS_GLB=<dossier où meshoptimizer est installé>
# Usage : scripts/personnages/construire.sh <dossier de travail>
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
JEU="$(cd "$ICI/../.." && pwd)"
TRAVAIL="$1"
A="$OUTILS_ARA3D/node_modules/.bin/ara3d"
SORTIE="$JEU/public/personnages"
mkdir -p "$TRAVAIL/brut" "$TRAVAIL/x" "$TRAVAIL/simpl" "$SORTIE"
# lunettes de soleil retirées : verres trop simplifiés (triangles noirs)
RETIRER="Skin details,Briefs,Teeth,Tongue,Aviators frame,Aviators lenses,Sunglasses frame,Sunglasses lenses"
for f in "$ICI"/variantes/*.json; do
  n=$(basename "$f" .json)
  rm -rf "$TRAVAIL/brut/$n" "$TRAVAIL/x/$n"
  "$A" export --params "$f" --weapon rifle --separate-props --no-animations --out "$TRAVAIL/brut/$n" | grep triangles
  (cd "$TRAVAIL/x" && python3 -I -m zipfile -e "../brut/$n/${n}_rigged.zip" .)
  (cd "$OUTILS_GLB" && node "$ICI/simplifier.mjs" "$TRAVAIL/x/$n/$n.glb" "$TRAVAIL/simpl/$n.glb" 9000 "$RETIRER")
  # version allégée pour les personnages lointains (même squelette, même image)
  (cd "$OUTILS_GLB" && node "$ICI/simplifier.mjs" "$TRAVAIL/x/$n/$n.glb" "$TRAVAIL/simpl/${n}_loin.glb" 2400 "$RETIRER,Eyelashes" libre)
  TEINTE=""
  # matières camouflées recolorées selon la tenue choisie dans l'armurerie
  case "$n" in
    soldat_h2) TEINTE="Fatigue shirt,Fatigue pants,Tactical vest" ;;
    soldat_h3) TEINTE="Fatigue shirt,Fatigue pants" ;;
    soldat_*) TEINTE="Fatigue shirt,Fatigue pants" ;;
  esac
  python3 -I "$ICI/empaqueter.py" personnage "$TRAVAIL/simpl/$n.glb:$TRAVAIL/simpl/${n}_loin.glb" "$SORTIE" "$n" "$TEINTE"
done
# pistolet (exporté à part)
rm -rf "$TRAVAIL/brut/pistolet"
"$A" export --params "$ICI/variantes/ennemi_2.json" --weapon pistol --separate-props --no-animations --out "$TRAVAIL/brut/pistolet" | grep triangles
(cd "$TRAVAIL/x" && python3 -I -m zipfile -e ../brut/pistolet/ennemi_2_rigged.zip pistolet)
python3 -I "$ICI/empaqueter.py" armes "$TRAVAIL/x/soldat_h1/soldat_h1_rifle.glb" "$TRAVAIL/x/pistolet/ennemi_2/ennemi_2_pistol.glb" "$SORTIE/armes.glb"
# animations (capture de mouvement CMU), une seule fois pour tous
rm -rf "$TRAVAIL/brut/anims"
"$A" export --params "$ICI/variantes/soldat_h1.json" --out "$TRAVAIL/brut/anims" --animations \
  idle,walk,run,crouch,rifle_idle,rifle_aim,rifle_fire_auto,rifle_walk,rifle_run,rifle_crouch_aim,rifle_crouch_walk,rifle_reload,throw_grenade,rifle_death_forward,rifle_death_backward,death_forward,death_backward,pistol_idle,pistol_aim,pistol_walk,pistol_run,look_around,talk_gestures,sit_idle,lie_down,stumble_recover,cover_idle,hit_front,rifle_hit_front | grep triangles
python3 -I "$ICI/empaqueter.py" animations "$TRAVAIL/brut/anims/soldat_h1.glb" "$SORTIE/animations.glb"
du -sh "$SORTIE"
