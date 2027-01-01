// Armes réalistes à la première personne : modèles 3D texturés génériques (aucune
// marque, aucun marquage), allégés pour le téléphone. Chaque modèle est calé sur
// les mains du soldat : axe du canon en y = 0, poignée sous la main droite,
// garde-main sous la main gauche, bouche vers -z. Mesures relevées sur les modèles.
import { Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Material } from 'three';
import { chargerModeleTexture } from './vehiculesReels';

interface CalageArme {
  fichier: string;
  /** Hauteur de l'axe du canon au-dessus du point le plus bas du modèle (m). */
  axe: number;
  /** Position z de la poignée (main droite) dans le modèle centré. */
  poignee: number;
  /** Position z de la main gauche dans le modèle centré. */
  gauche: number;
  /** Demi-longueur du modèle (bouche en -demi). */
  demi: number;
  /** Hauteur des organes de visée au-dessus de l'axe du canon. */
  hausse: number;
}

/** Main droite du soldat (repère de la vue) : le centre de la poignée. */
const MAIN_DROITE_Z = -0.065;

const CALAGES: Record<string, CalageArme> = {
  'fusil-assaut': { fichier: 'arme_fusil', axe: 0.2, poignee: 0.185, gauche: -0.16, demi: 0.44, hausse: 0.045 },
  'fusil-pompe': { fichier: 'arme_pompe', axe: 0.19, poignee: 0.2, gauche: -0.36, demi: 0.5, hausse: 0.02 },
  sniper: { fichier: 'arme_precision', axe: 0.186, poignee: 0.33, gauche: -0.14, demi: 0.6, hausse: 0.084 },
  mitrailleuse: { fichier: 'arme_mitrailleuse', axe: 0.187, poignee: 0.19, gauche: -0.17, demi: 0.52, hausse: 0.055 },
  pistolet: { fichier: 'arme_pistolet', axe: 0.11, poignee: 0.069, gauche: 0.069, demi: 0.1, hausse: 0.03 },
  'lance-roquettes': { fichier: 'arme_roquettes', axe: 0.204, poignee: 0.01, gauche: -0.163, demi: 0.5, hausse: 0.066 },
};

const modeles = new Map<string, { geometrie: BufferGeometry; materiau: Material }>();
let enCours: Promise<boolean> | null = null;
let qualiteChargee = '';

/** Charge une fois les six armes (environ 1,6 Mo avec les images). */
export function prechargerArmes(qualite: 'bas' | 'moyen' | 'eleve'): Promise<boolean> {
  if (qualite !== qualiteChargee) {
    for (const m of modeles.values()) m.materiau.dispose();
    modeles.clear();
    enCours = null;
    qualiteChargee = qualite;
  }
  if (enCours) return enCours;
  const dossier = (import.meta.env?.BASE_URL ?? '/') + 'armes/';
  enCours = Promise.all(
    Object.values(CALAGES).map(async (c) => {
      const m = await chargerModeleTexture(dossier, c.fichier, qualite);
      // acier bruni et polymère : reflets du ciel atténués (sinon l'arme paraît bleue)
      if (m.materiau instanceof MeshStandardMaterial) {
        m.materiau.metalness = 0.55;
        m.materiau.envMapIntensity = 0.6;
      }
      m.geometrie.computeBoundingBox();
      modeles.set(c.fichier, m);
    }),
  )
    .then(() => true)
    .catch((e) => {
      console.warn('Armes réalistes indisponibles, armes dessinées utilisées :', e);
      enCours = null;
      return false;
    });
  return enCours;
}

export interface ArmeReelle {
  groupe: Group;
  bouche: Vector3;
  /** z de la main gauche dans le repère de la vue. */
  gaucheZ: number;
  hausse: number;
}

/** Modèle réaliste calé pour la vue à la première personne, ou null s'il n'est pas chargé. */
export function creerArmeReelle(categorie: string): ArmeReelle | null {
  const c = CALAGES[categorie];
  const m = c && modeles.get(c.fichier);
  if (!c || !m) return null;
  const dz = MAIN_DROITE_Z - c.poignee;
  const maillage = new Mesh(m.geometrie, m.materiau);
  maillage.position.set(0, -c.axe, dz);
  const groupe = new Group();
  groupe.add(maillage);
  return { groupe, bouche: new Vector3(0, 0, -c.demi + dz - 0.01), gaucheZ: c.gauche + dz, hausse: c.hausse };
}

/** Arme posée à plat sur le sol (ramassable), ou null si le modèle n'est pas chargé. */
export function creerArmeSol(categorie: string, ombres = true): Group | null {
  const c = CALAGES[categorie];
  const m = c && modeles.get(c.fichier);
  const bb = m?.geometrie.boundingBox;
  if (!m || !bb) return null;
  const maillage = new Mesh(m.geometrie, m.materiau);
  // couchée sur le flanc : (x, y, z) devient (-y, x, z)
  maillage.rotation.z = Math.PI / 2;
  maillage.position.set((bb.min.y + bb.max.y) / 2, -bb.min.x, 0);
  maillage.castShadow = ombres;
  const g = new Group();
  g.add(maillage);
  return g;
}
