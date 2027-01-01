// Blindés et motos réalistes (modèles 3D texturés, allégés pour le téléphone) :
// blindé de patrouille, blindé camouflé, pick-up blindé 6 roues, moto tout-terrain militaire,
// moto de police, moto 125 cm³ des villes et avion de chasse (appel de frappe).
// Modèles génériques : aucune marque, aucun logo, aucune cocarde.
import { DoubleSide, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, SRGBColorSpace, TextureLoader, type BufferGeometry, type Material, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModeleVehicule = 'blinde' | 'blinde_camo' | 'pickup6' | 'moto_militaire' | 'moto_police' | 'moto_civile' | 'avion_chasse';
export const MODELES_VEHICULES: ModeleVehicule[] = ['blinde', 'blinde_camo', 'pickup6', 'moto_militaire', 'moto_police', 'moto_civile', 'avion_chasse'];

/** Encombrement au sol (m) : largeur x, hauteur de caisse, longueur z (avant vers -z). */
export const ENCOMBREMENT: Record<ModeleVehicule, { l: number; h: number; L: number }> = {
  blinde: { l: 2.45, h: 2.3, L: 5.8 },
  blinde_camo: { l: 2.5, h: 2.3, L: 5.6 },
  pickup6: { l: 2.4, h: 1.9, L: 6.4 },
  moto_militaire: { l: 0.7, h: 1.0, L: 2.1 },
  moto_police: { l: 0.8, h: 1.0, L: 2.15 },
  moto_civile: { l: 0.7, h: 1.0, L: 2.0 },
  avion_chasse: { l: 14.3, h: 4.0, L: 17 },
};

const etat: { enCours: Promise<boolean> | null; qualite: string; modeles: Map<ModeleVehicule, { geometrie: BufferGeometry; materiau: Material }> } = {
  enCours: null,
  qualite: '',
  modeles: new Map(),
};

const base = () => (import.meta.env?.BASE_URL ?? '/') + 'vehicules/';

/**
 * Charge un modèle allégé (GLB géométrie seule) et ses images webp à côté :
 * couleur, relief (_n) et métal-rugosité (_mr). Qualité basse : couleur seule.
 */
export async function chargerModeleTexture(dossier: string, nom: string, qualite: 'bas' | 'moyen' | 'eleve'): Promise<{ geometrie: BufferGeometry; materiau: Material }> {
  const chargeur = new GLTFLoader();
  const tex = new TextureLoader();
  const image = async (url: string, couleur: boolean): Promise<Texture> => {
    const t = await tex.loadAsync(url);
    t.flipY = false;
    if (couleur) t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const [gltf, couleur, ...autres] = await Promise.all([
    chargeur.loadAsync(dossier + nom + '.glb'),
    image(dossier + nom + '.webp', true),
    ...(qualite === 'bas' ? [] : [image(dossier + nom + '_n.webp', false), image(dossier + nom + '_mr.webp', false)]),
  ]);
  let geometrie: BufferGeometry | null = null;
  gltf.scene.traverse((o) => {
    if (o instanceof Mesh) geometrie = o.geometry as BufferGeometry;
  });
  if (!geometrie) throw new Error('maillage absent : ' + nom);
  const materiau =
    qualite === 'bas'
      ? new MeshLambertMaterial({ map: couleur, side: DoubleSide })
      : new MeshStandardMaterial({ map: couleur, normalMap: autres[0], roughnessMap: autres[1], metalnessMap: autres[1], side: DoubleSide });
  return { geometrie: geometrie as BufferGeometry, materiau };
}

/** Charge une fois les six modèles et leurs images (couleur, relief, métal et rugosité). */
export function prechargerVehicules(qualite: 'bas' | 'moyen' | 'eleve'): Promise<boolean> {
  if (etat.qualite !== qualite) {
    for (const m of etat.modeles.values()) m.materiau.dispose();
    etat.modeles.clear();
    etat.enCours = null;
    etat.qualite = qualite;
  }
  if (etat.enCours) return etat.enCours;
  etat.enCours = (async () => {
    try {
      const charges = await Promise.all(MODELES_VEHICULES.map(async (nom) => [nom, await chargerModeleTexture(base(), nom, qualite)] as const));
      for (const [nom, m] of charges) etat.modeles.set(nom, m);
      return true;
    } catch (e) {
      console.warn('Véhicules réalistes indisponibles, modèles simples utilisés :', e);
      etat.enCours = null;
      return false;
    }
  })();
  return etat.enCours;
}

export const vehiculeDisponible = (nom: ModeleVehicule) => etat.modeles.has(nom);

/** Nouveau véhicule (sol à y = 0, avant vers -z) ou null si les modèles ne sont pas chargés. */
export function creerVehiculeReel(nom: ModeleVehicule, ombres: boolean): Group | null {
  const m = etat.modeles.get(nom);
  if (!m) return null;
  const g = new Group();
  const maillage = new Mesh(m.geometrie, m.materiau);
  maillage.castShadow = ombres;
  maillage.receiveShadow = ombres;
  g.add(maillage);
  g.name = nom;
  return g;
}
