// Télécharge les données cartographiques OUVERTES utilisées par le jeu.
// Rien n'est dessiné à la main : tout vient de Natural Earth et de geoBoundaries.
// Les fichiers bruts vont dans .cache-cartes/ (non versionné), puis
// « npm run cartes:construire » fabrique les cartes légères de public/assets/cartes/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cache = path.join(racine, '.cache-cartes');
fs.mkdirSync(cache, { recursive: true });

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const GB = 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/';

export const SOURCES = [
  { fichier: 'ne_10m_admin_0_countries.geojson', url: NE + 'ne_10m_admin_0_countries.geojson' },
  { fichier: 'ne_10m_admin_1_states_provinces.geojson', url: NE + 'ne_10m_admin_1_states_provinces.geojson' },
  { fichier: 'ne_10m_populated_places.geojson', url: NE + 'ne_10m_populated_places.geojson' },
  { fichier: 'ne_10m_rivers_lake_centerlines.geojson', url: NE + 'ne_10m_rivers_lake_centerlines.geojson' },
  { fichier: 'ne_10m_lakes.geojson', url: NE + 'ne_10m_lakes.geojson' },
  { fichier: 'ne_10m_roads.geojson', url: NE + 'ne_10m_roads.geojson' },
  { fichier: 'geoBoundaries-SDN-ADM1_simplified.geojson', url: GB + 'SDN/ADM1/geoBoundaries-SDN-ADM1_simplified.geojson' },
  { fichier: 'geoBoundaries-SDN-ADM1-metaData.json', url: GB + 'SDN/ADM1/geoBoundaries-SDN-ADM1-metaData.json' },
];

const echecs = [];
for (const s of SOURCES) {
  const dest = path.join(cache, s.fichier);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000 && !process.argv.includes('--forcer')) {
    console.log('déjà présent :', s.fichier);
    continue;
  }
  try {
    const rep = await fetch(s.url);
    if (!rep.ok) throw new Error('HTTP ' + rep.status);
    const texte = await rep.text();
    JSON.parse(texte); // vérifie que le fichier est complet
    fs.writeFileSync(dest, texte);
    console.log('téléchargé :', s.fichier, Math.round(texte.length / 1024), 'Ko');
  } catch (e) {
    echecs.push(s.fichier + ' (' + e.message + ')');
    console.error('ÉCHEC :', s.fichier, '←', s.url, ':', e.message);
  }
}
if (echecs.length) {
  console.error('\nTéléchargement incomplet. Fichiers manquants :\n - ' + echecs.join('\n - '));
  process.exit(1);
}
console.log('\nToutes les données sont prêtes dans .cache-cartes/');
