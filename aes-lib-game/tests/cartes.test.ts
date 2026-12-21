// Vérifie que les cartes générées sont complètes et que chaque ville de la
// campagne est bien placée (mêmes coordonnées que les données ouvertes,
// et à l'intérieur du bon pays et de la bonne région).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { CAMPAGNE } from '../src/campagne/moteur';

const dossier = path.resolve(__dirname, '../public/assets/cartes');
const lire = (n: string) => JSON.parse(fs.readFileSync(path.join(dossier, n + '.json'), 'utf8')) as Topology;
const collection = (t: Topology, o: string) => feature(t, t.objects[o] as GeometryCollection) as unknown as GeoJSON.FeatureCollection;

describe('cartes', () => {
  it('contient les 5 fichiers attendus', () => {
    for (const n of ['aes', 'bf', 'mali', 'niger', 'soudan']) expect(fs.existsSync(path.join(dossier, n + '.json'))).toBe(true);
  });

  it('a les 17 régions de 2025 au Burkina Faso', () => {
    const regions = collection(lire('bf'), 'regions').features.map((f) => f.properties?.nom).sort();
    expect(regions).toEqual(
      ['Bankui', 'Djôrô', 'Goulmou', 'Guiriko', 'Kadiogo', 'Kuilsé', 'Liptako', 'Nakambé', 'Nando', 'Nazinon', 'Oubri', 'Sirba', 'Soum', 'Sourou', 'Tannounyan', 'Tapoa', 'Yaadga'].sort(),
    );
    expect(collection(lire('bf'), 'provinces').features).toHaveLength(45);
  });

  it('a toutes les régions du Mali, du Niger et du Soudan', () => {
    expect(collection(lire('mali'), 'regions').features).toHaveLength(9);
    expect(collection(lire('niger'), 'regions').features).toHaveLength(8);
    expect(collection(lire('soudan'), 'regions').features).toHaveLength(19);
  });

  for (const p of CAMPAGNE.pays) {
    it(`place les villes de ${p.nom} au bon endroit`, () => {
      const t = lire(p.carte);
      const contour = collection(t, 'pays').features[0];
      const regions = collection(t, 'regions').features;
      const villes = collection(t, 'villes').features;
      for (const v of [...p.principales, ...p.secondaires]) {
        expect(geoContains(contour, [v.lon, v.lat]), `${v.nom} dans ${p.nom}`).toBe(true);
        const r = regions.find((f) => f.properties?.id === v.region)!;
        expect(r, `région ${v.region}`).toBeDefined();
        expect(geoContains(r, [v.lon, v.lat]), `${v.nom} dans la région ${v.region}`).toBe(true);
        const ref = villes.find((f) => f.properties?.nom.normalize('NFD').replace(/[\u0300-\u036f'-]/g, '').toLowerCase() === v.nom.normalize('NFD').replace(/[\u0300-\u036f'-]/g, '').toLowerCase());
        expect(ref, `${v.nom} présente dans les données de villes`).toBeDefined();
        const [lon, lat] = (ref!.geometry as GeoJSON.Point).coordinates;
        expect(Math.abs(lon - v.lon) + Math.abs(lat - v.lat), `${v.nom} mêmes coordonnées`).toBeLessThan(0.01);
      }
    });
  }
});
