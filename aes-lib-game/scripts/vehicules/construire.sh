#!/usr/bin/env bash
# Allège les blindés et motos 3D (modèles texturés générés, ~500 000 triangles) pour le téléphone :
# ~9 000 triangles, images webp 1024 (blindés) ou 512 (motos), sol à 0, avant vers -z, taille réelle.
#   OUTILS_GLB=<dossier où meshoptimizer 0.22 est installé>
# Usage : scripts/vehicules/construire.sh <dossier des modèles : nom/modele.glb>
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
SORTIE="$(cd "$ICI/../.." && pwd)/public/vehicules"
SRC="$1"
mkdir -p "$SORTIE"
for spec in "blinde 9000 5.8" "blinde_camo 9000 5.6" "pickup6 9000 6.4" "moto_militaire 4500 2.1" "moto_police 4500 2.15" "moto_civile 4500 2.0"; do
  set -- $spec
  case "$1" in moto_*) ERR=0.2; TEX=512 ;; *) ERR=0.05; TEX=1024 ;; esac
  (cd "$OUTILS_GLB" && ERREUR=$ERR node "$ICI/decimer.mjs" "$SRC/$1/modele.glb" "$SORTIE/$1.glb" "$2" "$3" 1)
  python3 -I "$ICI/textures.py" "$SRC/$1/modele.glb" "$SORTIE/$1" "$TEX"
done
du -sh "$SORTIE"
