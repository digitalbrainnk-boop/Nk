// Fabrique les cartes du jeu à partir des données OUVERTES téléchargées
// par « npm run cartes:telecharger » (Natural Earth + geoBoundaries).
// Aucun contour n'est dessiné à la main : les frontières, régions, fleuves,
// lacs et routes viennent tous des sources. Les 17 régions du Burkina Faso
// (réforme de juillet 2025) sont RECONSTRUITES en regroupant les 45
// provinces de Natural Earth : leurs limites sont donc exactement celles
// des provinces d'origine.
//
// Sortie : public/assets/cartes/{aes,bf,mali,niger,soudan}.json (TopoJSON)
//          public/assets/cartes/rapport-cartes.json (contrôles et écarts)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { merge, quantize } from 'topojson-client';
import { geoContains, geoBounds, geoArea } from 'd3-geo';

const racine = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cache = path.join(racine, '.cache-cartes');
const sortie = path.join(racine, 'public', 'assets', 'cartes');
fs.mkdirSync(sortie, { recursive: true });

function lire(f) {
  const p = path.join(cache, f);
  if (!fs.existsSync(p)) {
    console.error(`Fichier manquant : ${f}. Lance d'abord « npm run cartes:telecharger ».`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// ---------- outils géométriques ----------
// d3-geo attend l'anneau extérieur dans le sens horaire (et les trous dans
// l'autre sens). On réoriente tout pour éviter les polygones « inversés ».
function airePlane(ring) {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return s / 2;
}
function reorienterPolygone(rings) {
  return rings.map((r, i) => {
    const a = airePlane(r);
    const exterieur = i === 0;
    return (exterieur && a > 0) || (!exterieur && a < 0) ? r.slice().reverse() : r;
  });
}
function reorienter(g) {
  if (!g) return g;
  if (g.type === 'Polygon') return { type: 'Polygon', coordinates: reorienterPolygone(g.coordinates) };
  if (g.type === 'MultiPolygon') return { type: 'MultiPolygon', coordinates: g.coordinates.map(reorienterPolygone) };
  return g;
}
const arrondir = (n) => Math.round(n * 1e5) / 1e5;
function arrondirGeom(g) {
  const f = (c) => (typeof c[0] === 'number' ? [arrondir(c[0]), arrondir(c[1])] : c.map(f));
  return { type: g.type, coordinates: f(g.coordinates) };
}
function feat(props, geometry) {
  return { type: 'Feature', properties: props, geometry };
}
function boite(geom) {
  return geoBounds(feat({}, geom)); // [[ouest, sud], [est, nord]]
}
function sommets(g) {
  const out = [];
  const f = (c) => (typeof c[0] === 'number' ? out.push(c) : c.forEach(f));
  f(g.coordinates);
  return out;
}
function intersecteBoite(g, b, marge = 0) {
  return sommets(g).some(([x, y]) => x >= b[0][0] - marge && x <= b[1][0] + marge && y >= b[0][1] - marge && y <= b[1][1] + marge);
}
const normaliser = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// ---------- données sources ----------
const ne0 = lire('ne_10m_admin_0_countries.geojson');
const ne1 = lire('ne_10m_admin_1_states_provinces.geojson');
const nePlaces = lire('ne_10m_populated_places.geojson');
const neRivers = lire('ne_10m_rivers_lake_centerlines.geojson');
const neLakes = lire('ne_10m_lakes.geojson');
const neRoads = lire('ne_10m_roads.geojson');
const gbSdn = lire('geoBoundaries-SDN-ADM1_simplified.geojson');
const gbSdnMeta = lire('geoBoundaries-SDN-ADM1-metaData.json');

const rapport = { genereLe: new Date().toISOString(), sources: [], ecarts: [], controles: [] };

// ---------- Burkina Faso : 45 provinces -> 17 régions (2025) ----------
// Provinces renommées par la réforme de juillet 2025 (ancien nom -> nouveau nom).
const RENOMMAGES_BF = {
  Sanmatenga: 'Sandbondtenga',
  Oubritenga: 'Bassitenga',
  Soum: 'Djelgodji',
  Kossi: 'Koosin',
  Tapoa: 'Gobnangou',
};
const REGIONS_BF = [
  { id: 'bankui', nom: 'Bankui', chefLieu: 'Dédougou', ex: 'Boucle du Mouhoun (partie)', provinces: ['Balé', 'Banwa', 'Mouhoun'] },
  { id: 'djoro', nom: 'Djôrô', chefLieu: 'Gaoua', ex: 'Sud-Ouest', provinces: ['Bougouriba', 'Ioba', 'Noumbiel', 'Poni'] },
  { id: 'goulmou', nom: 'Goulmou', chefLieu: "Fada N'Gourma", ex: 'Est (partie)', provinces: ['Gourma', 'Kompienga'] },
  { id: 'guiriko', nom: 'Guiriko', chefLieu: 'Bobo-Dioulasso', ex: 'Hauts-Bassins', provinces: ['Houet', 'Kénédougou', 'Tuy'] },
  { id: 'kadiogo', nom: 'Kadiogo', chefLieu: 'Ouagadougou', ex: 'Centre', provinces: ['Kadiogo'] },
  { id: 'kuilse', nom: 'Kuilsé', chefLieu: 'Kaya', ex: 'Centre-Nord', provinces: ['Bam', 'Namentenga', 'Sanmatenga'] },
  { id: 'liptako', nom: 'Liptako', chefLieu: 'Dori', ex: 'Sahel (partie)', provinces: ['Oudalan', 'Séno', 'Yagha'] },
  { id: 'nakambe', nom: 'Nakambé', chefLieu: 'Tenkodogo', ex: 'Centre-Est', provinces: ['Boulgou', 'Koulpélogo', 'Kouritenga'] },
  { id: 'nando', nom: 'Nando', chefLieu: 'Koudougou', ex: 'Centre-Ouest', provinces: ['Boulkiemdé', 'Sanguié', 'Sissili', 'Ziro'] },
  { id: 'nazinon', nom: 'Nazinon', chefLieu: 'Manga', ex: 'Centre-Sud', provinces: ['Bazèga', 'Nahouri', 'Zoundwéogo'] },
  { id: 'oubri', nom: 'Oubri', chefLieu: 'Ziniaré', ex: 'Plateau-Central', provinces: ['Ganzourgou', 'Kourwéogo', 'Oubritenga'] },
  { id: 'sirba', nom: 'Sirba', chefLieu: 'Bogandé', ex: 'Est (partie)', provinces: ['Gnagna', 'Komondjari'] },
  { id: 'soum', nom: 'Soum', chefLieu: 'Djibo', ex: 'Sahel (partie)', provinces: ['Soum'], nouvelles: ['Karo-Peli (chef-lieu Arbinda)'] },
  { id: 'sourou', nom: 'Sourou', chefLieu: 'Tougan', ex: 'Boucle du Mouhoun (partie)', provinces: ['Sourou', 'Kossi', 'Nayala'] },
  { id: 'tannounyan', nom: 'Tannounyan', chefLieu: 'Banfora', ex: 'Cascades', provinces: ['Comoé', 'Léraba'] },
  { id: 'tapoa', nom: 'Tapoa', chefLieu: 'Diapaga', ex: 'Est (partie)', provinces: ['Tapoa'], nouvelles: ['Dyamongou (chef-lieu Kantchari)'] },
  { id: 'yaadga', nom: 'Yaadga', chefLieu: 'Ouahigouya', ex: 'Nord', provinces: ['Loroum', 'Passoré', 'Yatenga', 'Zondoma'] },
];

const REGIONS_MALI = {
  Kayes: { id: 'kayes', nom: 'Kayes', chefLieu: 'Kayes' },
  Koulikoro: { id: 'koulikoro', nom: 'Koulikoro', chefLieu: 'Koulikoro' },
  Sikasso: { id: 'sikasso', nom: 'Sikasso', chefLieu: 'Sikasso' },
  Ségou: { id: 'segou', nom: 'Ségou', chefLieu: 'Ségou' },
  Mopti: { id: 'mopti', nom: 'Mopti', chefLieu: 'Mopti' },
  Timbuktu: { id: 'tombouctou', nom: 'Tombouctou', chefLieu: 'Tombouctou' },
  Gao: { id: 'gao', nom: 'Gao', chefLieu: 'Gao' },
  Kidal: { id: 'kidal', nom: 'Kidal', chefLieu: 'Kidal' },
  Bamako: { id: 'bamako', nom: 'District de Bamako', chefLieu: 'Bamako' },
};
const REGIONS_NIGER = {
  Agadez: { id: 'agadez', nom: 'Agadez', chefLieu: 'Agadez' },
  Diffa: { id: 'diffa', nom: 'Diffa', chefLieu: 'Diffa' },
  Dosso: { id: 'dosso', nom: 'Dosso', chefLieu: 'Dosso' },
  Maradi: { id: 'maradi', nom: 'Maradi', chefLieu: 'Maradi' },
  Tahoua: { id: 'tahoua', nom: 'Tahoua', chefLieu: 'Tahoua' },
  Tillabéri: { id: 'tillaberi', nom: 'Tillabéri', chefLieu: 'Tillabéri' },
  Zinder: { id: 'zinder', nom: 'Zinder', chefLieu: 'Zinder' },
  Niamey: { id: 'niamey', nom: 'Niamey (capitale)', chefLieu: 'Niamey' },
};
const ETATS_SOUDAN = {
  Khartoum: { id: 'khartoum', nom: 'Khartoum', chefLieu: 'Khartoum' },
  Gezira: { id: 'jazira', nom: 'Al-Jazira', chefLieu: 'Wad Madani' },
  'Blue Nile': { id: 'nil-bleu', nom: 'Nil Bleu', chefLieu: 'Ed-Damazin' },
  'Central Darfur': { id: 'darfour-central', nom: 'Darfour-Central', chefLieu: 'Zalingei' },
  'East Darfur': { id: 'darfour-oriental', nom: 'Darfour-Oriental', chefLieu: 'Ed-Daein' },
  Gedaref: { id: 'qadarif', nom: 'Al-Qadarif', chefLieu: 'Gedaref' },
  Kassala: { id: 'kassala', nom: 'Kassala', chefLieu: 'Kassala' },
  'North Darfur': { id: 'darfour-nord', nom: 'Darfour-du-Nord', chefLieu: 'El-Fasher' },
  'North Kordofan': { id: 'kordofan-nord', nom: 'Kordofan-du-Nord', chefLieu: 'El-Obeid' },
  Northern: { id: 'nord', nom: 'Nord', chefLieu: 'Dongola' },
  'Red Sea': { id: 'mer-rouge', nom: 'Mer Rouge', chefLieu: 'Port-Soudan' },
  'River Nile': { id: 'nil', nom: 'Nil', chefLieu: 'Ed-Damer' },
  Sennar: { id: 'sennar', nom: 'Sennar', chefLieu: 'Singa' },
  'South Darfur': { id: 'darfour-sud', nom: 'Darfour-du-Sud', chefLieu: 'Nyala' },
  'South Kordofan': { id: 'kordofan-sud', nom: 'Kordofan-du-Sud', chefLieu: 'Kadugli' },
  'West Darfur': { id: 'darfour-occidental', nom: 'Darfour-Occidental', chefLieu: 'El-Geneina' },
  'West Kordofan': { id: 'kordofan-occidental', nom: 'Kordofan-Occidental', chefLieu: 'El-Fula' },
  'White Nile': { id: 'nil-blanc', nom: 'Nil Blanc', chefLieu: 'Rabak' },
  'Abyei PCA': { id: 'abyei', nom: 'Abyei (zone à statut spécial)', chefLieu: 'Abyei' },
};

const PAYS = {
  bf: { a3: 'BFA', nom: 'Burkina Faso', capitale: 'Ouagadougou' },
  mali: { a3: 'MLI', nom: 'Mali', capitale: 'Bamako' },
  niger: { a3: 'NER', nom: 'Niger', capitale: 'Niamey' },
  soudan: { a3: 'SDN', nom: 'Soudan', capitale: 'Khartoum' },
};

// ---------- villes ----------
// Noms affichés en français. Corrections d'erreurs connues dans Natural Earth.
const NOMS_VILLES = {
  'Bobo Dioulasso': 'Bobo-Dioulasso',
  'Fada Ngourma': "Fada N'Gourma",
  'Gorom Gorom': 'Gorom-Gorom',
  Leo: 'Léo',
  Timbuktu: 'Tombouctou',
  'Nioro du Sahel': 'Nioro du Sahel',
  'Birni Nkonni': "Birni-N'Konni",
  Nguigmi: "N'Guigmi",
  'Port Sudan': 'Port-Soudan',
  'El Fasher': 'El-Fasher',
  'Al-Ubayyid': 'El-Obeid',
  Medani: 'Wad Madani',
  'Ad Damazīn': 'Ed-Damazin',
  'Ad-Damir': 'Ed-Damer',
  Geneina: 'El-Geneina',
  Atbarah: 'Atbara',
  'Ed Dueim': 'Ed-Dueim',
  'El Manaqil': 'El-Manaqil',
  'En Nuhud': 'En-Nahud',
  'Umm Ruwaba': 'Oum Rouaba',
  Omdurman: 'Omdurman',
  Taoudenni: 'Taoudéni',
};
// Compléments : villes absentes de Natural Earth 10m. Coordonnées du centre-ville
// relevées sur GeoNames / OpenStreetMap ; le script vérifie plus bas que chacune
// tombe bien dans la bonne région des données ouvertes.
const VILLES_COMPLEMENT = [
  { pays: 'mali', nom: 'Kidal', lat: 18.4411, lon: 1.4078 },
  { pays: 'bf', nom: 'Kantchari', lat: 12.4779, lon: 1.5136 },
  { pays: 'bf', nom: 'Arbinda', lat: 14.2339, lon: -0.8681 },
  { pays: 'bf', nom: 'Toma', lat: 12.7667, lon: -2.8833 },
  { pays: 'soudan', nom: 'Zalingei', lat: 12.9077, lon: 23.4742 },
  { pays: 'soudan', nom: 'Ed-Daein', lat: 11.4614, lon: 26.1258 },
  { pays: 'soudan', nom: 'Singa', lat: 13.15, lon: 33.9333 },
  { pays: 'soudan', nom: 'El-Fula', lat: 11.7128, lon: 28.3436 },
  { pays: 'soudan', nom: 'Rabak', lat: 13.1803, lon: 32.7397 },
  { pays: 'soudan', nom: 'Abyei', lat: 9.5956, lon: 28.4364 },
];

function villesDuPays(id) {
  const a3 = PAYS[id].a3;
  const out = [];
  for (const f of nePlaces.features) {
    const p = f.properties;
    if (p.ADM0_A3 !== a3) continue;
    let nom = NOMS_VILLES[p.NAME] || p.NAME;
    // Erreur connue de Natural Earth : Maradi est étiquetée « Niamey ».
    if (p.NAME === 'Niamey' && p.ADM1NAME === 'Maradi') nom = 'Maradi';
    out.push({
      nom,
      lat: arrondir(p.LATITUDE),
      lon: arrondir(p.LONGITUDE),
      pop: p.POP_MAX || 0,
      capitale: p.ADM0CAP === 1,
      source: 'Natural Earth',
    });
  }
  for (const v of VILLES_COMPLEMENT.filter((v) => v.pays === id)) {
    out.push({ nom: v.nom, lat: v.lat, lon: v.lon, pop: 0, capitale: false, source: 'complément GeoNames/OSM' });
  }
  return out;
}

// ---------- topologie complète (pleine résolution) ----------
const provincesBF = ne1.features
  .filter((f) => f.properties.adm0_a3 === 'BFA')
  .map((f) => {
    const ancien = f.properties.name_fr;
    const region = REGIONS_BF.find((r) => r.provinces.includes(ancien));
    if (!region) throw new Error('Province sans région : ' + ancien);
    return feat(
      { id: normaliser(ancien).replace(/ /g, '-'), nom: RENOMMAGES_BF[ancien] || ancien, ancien: RENOMMAGES_BF[ancien] ? ancien : null, region: region.id },
      reorienter(f.geometry),
    );
  });
const affectees = REGIONS_BF.flatMap((r) => r.provinces);
if (affectees.length !== 45 || new Set(affectees).size !== 45 || provincesBF.length !== 45) {
  throw new Error('Le regroupement des 45 provinces en 17 régions est incohérent');
}
rapport.controles.push('Burkina Faso : 45 provinces Natural Earth affectées une fois chacune aux 17 régions.');

const regionsMali = ne1.features
  .filter((f) => f.properties.adm0_a3 === 'MLI')
  .map((f) => {
    const r = REGIONS_MALI[f.properties.name];
    if (!r) throw new Error('Région du Mali inconnue : ' + f.properties.name);
    return feat({ ...r }, reorienter(f.geometry));
  });
const regionsNiger = ne1.features
  .filter((f) => f.properties.adm0_a3 === 'NER')
  .map((f) => {
    const r = REGIONS_NIGER[f.properties.name];
    if (!r) throw new Error('Région du Niger inconnue : ' + f.properties.name);
    return feat({ ...r }, reorienter(f.geometry));
  });
const etatsSoudan = gbSdn.features.map((f) => {
  const r = ETATS_SOUDAN[f.properties.shapeName];
  if (!r) throw new Error('État du Soudan inconnu : ' + f.properties.shapeName);
  return feat({ ...r }, reorienter(f.geometry));
});

const T0 = topology(
  {
    bf: { type: 'FeatureCollection', features: provincesBF },
    mali: { type: 'FeatureCollection', features: regionsMali },
    niger: { type: 'FeatureCollection', features: regionsNiger },
  },
  1e6,
);
const T0s = topology({ soudan: { type: 'FeatureCollection', features: etatsSoudan } }, 1e6);

const geoms = (T, obj, pred = () => true) => T.objects[obj].geometries.filter((g) => pred(g.properties));
const fusion = (T, liste) => reorienter(merge(T, liste));

const contours = {
  bf: fusion(T0, geoms(T0, 'bf')),
  mali: fusion(T0, geoms(T0, 'mali')),
  niger: fusion(T0, geoms(T0, 'niger')),
  soudan: fusion(T0s, geoms(T0s, 'soudan')),
};
const regionsBF = REGIONS_BF.map((r) =>
  feat(
    { id: r.id, nom: r.nom, chefLieu: r.chefLieu, ex: r.ex, provinces: r.provinces.map((p) => RENOMMAGES_BF[p] || p), nouvelles: r.nouvelles || [] },
    fusion(T0, geoms(T0, 'bf', (p) => p.region === r.id)),
  ),
);

// Zone spéciale Liptako-Gourma (zone des trois frontières, définition de jeu) :
// union de régions existantes, sans aucun tracé manuel.
const zoneLiptako = fusion(T0, [
  ...geoms(T0, 'bf', (p) => p.region === 'liptako' || p.region === 'soum'),
  ...geoms(T0, 'mali', (p) => p.id === 'gao' || p.id === 'mopti'),
  ...geoms(T0, 'niger', (p) => p.id === 'tillaberi'),
]);

// ---------- contrôles : chefs-lieux dans leur région ----------
const villes = Object.fromEntries(Object.keys(PAYS).map((id) => [id, villesDuPays(id)]));
function trouverVille(pays, nom) {
  return villes[pays].find((v) => normaliser(v.nom) === normaliser(nom));
}
function verifierChefsLieux(pays, regions) {
  for (const r of regions) {
    const v = trouverVille(pays, r.properties.chefLieu);
    if (!v) {
      rapport.ecarts.push(`${PAYS[pays].nom} : chef-lieu « ${r.properties.chefLieu} » absent des données de villes.`);
      continue;
    }
    v.chefLieu = true;
    v.region = r.properties.id;
    if (!geoContains(r, [v.lon, v.lat])) {
      throw new Error(`${v.nom} (${v.lat}, ${v.lon}) n'est pas dans la région ${r.properties.nom}`);
    }
  }
  rapport.controles.push(`${PAYS[pays].nom} : chaque chef-lieu est bien à l'intérieur de sa région (test point-dans-polygone).`);
}
verifierChefsLieux('bf', regionsBF);
verifierChefsLieux('mali', regionsMali);
verifierChefsLieux('niger', regionsNiger);
verifierChefsLieux('soudan', etatsSoudan);
for (const id of Object.keys(PAYS)) {
  for (const v of villes[id]) {
    const c = feat({}, contours[id]);
    if (!geoContains(c, [v.lon, v.lat])) {
      rapport.ecarts.push(`${v.nom} (${PAYS[id].nom}) est en dehors du contour du pays : retirée.`);
      v.horsPays = true;
    }
    if (!v.region) {
      const liste = id === 'bf' ? regionsBF : id === 'mali' ? regionsMali : id === 'niger' ? regionsNiger : etatsSoudan;
      const r = liste.find((r) => geoContains(r, [v.lon, v.lat]));
      v.region = r ? r.properties.id : null;
    }
  }
  villes[id] = villes[id].filter((v) => !v.horsPays);
}
for (const [id, g] of Object.entries(contours)) {
  const a = geoArea(feat({}, g));
  if (a > 2 * Math.PI) throw new Error('Contour inversé pour ' + id);
}
rapport.controles.push('Orientation des polygones vérifiée (aucun contour inversé).');

// ---------- fleuves, lacs, routes ----------
const NOMS_FLEUVES = {
  Nile: 'Nil',
  'El Bahr el Abyad': 'Nil Blanc',
  'El Bahr el Azraq': 'Nil Bleu',
  Abay: 'Nil Bleu (Abay)',
  'Bahr el Jebel': 'Bahr el-Jebel',
  'Albert Nile': 'Nil Albert',
  Nakanbé: 'Nakambé',
  Mouhoun: 'Mouhoun',
  Sénégal: 'Sénégal',
  Benue: 'Bénoué',
  Bénoué: 'Bénoué',
  'Komadugu Yobe': 'Komadougou Yobé',
  Setit: 'Tekezé (Setit)',
  'Bahr el  Zeraf': 'Bahr el-Zeraf',
};
const tousFleuves = neRivers.features
  .filter((f) => f.geometry && f.properties.featurecla !== 'Lake Centerline (Intermittent)')
  .map((f) => feat({ nom: NOMS_FLEUVES[f.properties.name] || f.properties.name || null, rang: f.properties.scalerank }, arrondirGeom(f.geometry)));
const tousLacs = neLakes.features
  .filter((f) => f.geometry)
  .map((f) => feat({ nom: f.properties.name_fr || f.properties.name || null, rang: f.properties.scalerank }, reorienter(f.geometry)));
// En Afrique, Natural Earth classe surtout les routes par « scalerank » :
// plus il est petit, plus la route est importante.
function typeRoute(p) {
  if (p.type === 'Major Highway' || p.scalerank <= 4) return 'principale';
  if (p.scalerank <= 7) return 'secondaire';
  return null;
}
const toutesRoutes = neRoads.features
  .filter((f) => f.geometry && f.properties.continent === 'Africa' && typeRoute(f.properties))
  .map((f) => feat({ type: typeRoute(f.properties), nom: f.properties.name || f.properties.label || null }, arrondirGeom(f.geometry)));

function lignesDans(liste, contour, marge) {
  const b = boite(contour);
  const c = feat({}, contour);
  return liste.filter((f) => {
    if (!intersecteBoite(f.geometry, b, marge)) return false;
    const pts = sommets(f.geometry);
    const pas = Math.max(1, Math.floor(pts.length / 12));
    for (let i = 0; i < pts.length; i += pas) if (geoContains(c, pts[i])) return true;
    return geoContains(c, pts[pts.length - 1]);
  });
}

// ---------- écriture ----------
function ecrire(nom, objets, garder, quantification = 1e5) {
  // Pas de quantification ici (sinon les points des villes seraient décalés) :
  // on quantifie une seule fois, à la fin.
  let T = topology(objets);
  T = presimplify(T);
  T = simplify(T, quantile(T, 1 - garder));
  // presimplify a remis les arcs en coordonnées absolues avec un poids :
  // on retire le poids puis on re-quantifie (fichier bien plus léger).
  T.arcs = T.arcs.map((arc) => arc.map((p) => [p[0], p[1]]));
  T = quantize(T, quantification);
  // retire les propriétés vides pour alléger
  for (const o of Object.values(T.objects)) {
    for (const g of o.geometries || []) {
      if (g.properties) for (const k of Object.keys(g.properties)) if (g.properties[k] == null) delete g.properties[k];
    }
  }
  const texte = JSON.stringify(T);
  fs.writeFileSync(path.join(sortie, nom + '.json'), texte);
  console.log(`${nom}.json : ${Math.round(texte.length / 1024)} Ko`);
  return texte.length;
}
const fc = (features) => ({ type: 'FeatureCollection', features });
const pointsVilles = (id) =>
  fc(
    villes[id]
      .sort((a, b) => b.pop - a.pop)
      .map((v) =>
        feat(
          { nom: v.nom, pop: v.pop || null, capitale: v.capitale || null, chefLieu: v.chefLieu || null, region: v.region || null, source: v.source === 'Natural Earth' ? null : v.source },
          { type: 'Point', coordinates: [v.lon, v.lat] },
        ),
      ),
  );

function fichierPays(id, regions, extra = {}) {
  const contour = contours[id];
  const b = boite(contour);
  const objets = {
    pays: fc([feat({ id, nom: PAYS[id].nom, capitale: PAYS[id].capitale }, contour)]),
    regions: fc(regions),
    ...extra,
    fleuves: fc(lignesDans(tousFleuves, contour, 0.3)),
    lacs: fc(tousLacs.filter((f) => intersecteBoite(f.geometry, b, 0.2))),
    routes: fc(lignesDans(toutesRoutes, contour, 0.1)),
    villes: pointsVilles(id),
  };
  return objets;
}

ecrire('bf', fichierPays('bf', regionsBF, { provinces: fc(provincesBF) }), 0.22);
ecrire('mali', fichierPays('mali', regionsMali), 0.12);
ecrire('niger', fichierPays('niger', regionsNiger), 0.14);
ecrire('soudan', fichierPays('soudan', etatsSoudan), 0.35);

// Vue globale : les 4 pays de la campagne + les pays voisins (contexte).
const VOISINS = ['MRT', 'SEN', 'GMB', 'GNB', 'GIN', 'SLE', 'LBR', 'CIV', 'GHA', 'TGO', 'BEN', 'NGA', 'CMR', 'TCD', 'CAF', 'SSD', 'ETH', 'ERI', 'DJI', 'LBY', 'DZA', 'EGY', 'SAU', 'YEM', 'SAH', 'MAR', 'TUN', 'COD', 'UGA', 'KEN', 'GNQ', 'GAB', 'COG', 'ISR', 'JOR', 'PSX', 'SOL', 'SOM'];
const voisins = ne0.features
  .filter((f) => VOISINS.includes(f.properties.ADM0_A3))
  .map((f) => feat({ nom: f.properties.NAME_FR || f.properties.NAME }, reorienter(f.geometry)));
const boiteAES = [[-18, 2], [44, 28]];
ecrire(
  'aes',
  {
    pays: fc(Object.keys(PAYS).map((id) => feat({ id, nom: PAYS[id].nom, capitale: PAYS[id].capitale }, contours[id]))),
    voisins: fc(voisins),
    zoneLiptako: fc([feat({ nom: 'Zone Liptako-Gourma' }, zoneLiptako)]),
    fleuves: fc(
      [...new Set(Object.values(contours).flatMap((c) => lignesDans(tousFleuves.filter((f) => f.properties.rang <= 7), c, 0.3)))],
    ),
    lacs: fc(tousLacs.filter((f) => f.properties.rang <= 4 && intersecteBoite(f.geometry, boiteAES))),
  },
  0.005,
  3e4,
);

// ---------- rapport ----------
rapport.sources = [
  { nom: 'Natural Earth 1:10m — Admin 0 (pays), Admin 1 (provinces/régions), lieux habités, fleuves, lacs, routes', licence: 'Domaine public', url: 'https://www.naturalearthdata.com', depot: 'https://github.com/nvkelso/natural-earth-vector' },
  { nom: `geoBoundaries — Soudan ADM1 (${gbSdnMeta.boundarySource}, ${gbSdnMeta.boundaryYear})`, licence: gbSdnMeta.boundaryLicense, url: 'https://www.geoboundaries.org', depot: 'https://github.com/wmgeolab/geoBoundaries' },
];
rapport.ecarts.unshift(
  'Burkina Faso : les données ouvertes datent de l\'ancien découpage (13 régions, 45 provinces). Les 17 régions de 2025 sont reconstruites en regroupant les provinces.',
  'Burkina Faso : les 2 provinces créées en 2025 (Dyamongou, chef-lieu Kantchari, issue de la Tapoa ; Karo-Peli, chef-lieu Arbinda, issue du Soum) n\'ont pas encore de limites dans les données ouvertes : elles restent incluses dans leur province d\'origine. Les limites des régions ne changent pas.',
  'Burkina Faso : provinces renommées affichées avec leur nouveau nom (Sandbondtenga ex-Sanmatenga, Bassitenga ex-Oubritenga, Djelgodji ex-Soum, Koosin ex-Kossi — orthographe « Kossin » aussi vue —, Gobnangou ex-Tapoa — ce dernier nom vient d\'une liste de juin 2025, à confirmer).',
  'Burkina Faso : la région Bankui (Balé, Banwa, Mouhoun) est déduite par élimination après le retrait du Sourou, du Nayala et de la Kossi vers la région Sourou.',
  'Mali : les données ouvertes ont 8 régions + le district de Bamako. Les régions créées depuis (Taoudéni, Ménaka, puis les 19 régions de la réforme de 2023) n\'ont pas de limites disponibles en données ouvertes accessibles.',
  'Soudan : 18 États + la zone d\'Abyei (statut spécial) selon geoBoundaries / OCHA (2020). Natural Earth n\'a que 17 États (pas de Kordofan-Occidental) : c\'est pourquoi le Soudan vient de geoBoundaries.',
  'Soudan : la source OCHA inclut le triangle de Hala\'ib (zone disputée avec l\'Égypte) dans l\'État de la Mer Rouge ; le jeu l\'affiche tel que fourni par la source, sans prendre position.',
);
fs.writeFileSync(path.join(sortie, 'rapport-cartes.json'), JSON.stringify(rapport, null, 2));
console.log('\nContrôles :\n - ' + rapport.controles.join('\n - '));
console.log('\nÉcarts signalés :\n - ' + rapport.ecarts.join('\n - '));
