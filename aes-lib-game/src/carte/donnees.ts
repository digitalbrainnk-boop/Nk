// Chargement des cartes (TopoJSON dans public/assets/cartes/) et projection
// unique : TOUT (frontières, régions, fleuves, routes, villes) est projeté
// avec la même projection de Mercator, à partir des vraies latitudes et longitudes.
import { feature } from 'topojson-client';
import { geoMercator, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { IdPays } from '../campagne/types';

export const LARGEUR = 1000;
export const HAUTEUR = 640;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Proprietes = Record<string, any>;
export type Collection = GeoJSON.FeatureCollection<GeoJSON.Geometry, Proprietes>;
export type Entite = GeoJSON.Feature<GeoJSON.Geometry, Proprietes>;

export interface DonneesAES {
  pays: Collection;
  voisins: Collection;
  zoneLiptako: Collection;
  fleuves: Collection;
  lacs: Collection;
}

export interface DonneesPays {
  pays: Collection;
  regions: Collection;
  provinces?: Collection;
  fleuves: Collection;
  lacs: Collection;
  routes: Collection;
  villes: Collection;
}

const cache = new Map<string, Promise<Record<string, Collection>>>();

function charger(nom: string): Promise<Record<string, Collection>> {
  let p = cache.get(nom);
  if (!p) {
    p = fetch(`./assets/cartes/${nom}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Carte ${nom} introuvable (${r.status})`);
        return r.json() as Promise<Topology>;
      })
      .then((topo) => {
        const out: Record<string, Collection> = {};
        for (const [cle, objet] of Object.entries(topo.objects)) {
          out[cle] = feature(topo, objet as GeometryCollection<Proprietes>) as unknown as Collection;
        }
        return out;
      });
    p.catch(() => cache.delete(nom));
    cache.set(nom, p);
  }
  return p;
}

export const chargerAES = () => charger('aes') as unknown as Promise<DonneesAES>;
export const chargerPays = (id: IdPays) => charger(id) as unknown as Promise<DonneesPays>;

export interface Projection {
  projection: GeoProjection;
  chemin: GeoPath;
  /** Degrés de longitude par unité de la carte (pour savoir ce qui est visible). */
  degresParUnite: number;
}

export function creerProjection(aes: DonneesAES): Projection {
  const projection = geoMercator().fitExtent(
    [
      [12, 12],
      [LARGEUR - 12, HAUTEUR - 12],
    ],
    aes.pays,
  );
  return { projection, chemin: geoPath(projection), degresParUnite: 180 / Math.PI / projection.scale() };
}

export function normaliserNom(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
