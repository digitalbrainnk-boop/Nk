// Caractéristiques de combat des armes de l'armurerie (valeurs réelles
// utilisées par le moteur) et effets des accessoires.
import { arme as trouverArme, effetAmelioration, type Arme, type CategorieArme } from '../armes';

export interface ArmeCombat {
  id: string;
  nom: string;
  categorie: CategorieArme;
  /** Dégâts par projectile (avant multiplicateurs). */
  degats: number;
  /** Projectiles par tir (fusil à pompe). */
  plombs: number;
  /** Tirs par seconde. */
  cadence: number;
  /** Dispersion en degrés : hanche / visée. */
  dispersion: number;
  dispersionVisee: number;
  /** Recul vertical par tir (radians). */
  recul: number;
  /** Portée efficace (m) ; au-delà les dégâts baissent. */
  portee: number;
  chargeur: number;
  reserve: number;
  rechargement: number;
  /** Champ de vision en visée (degrés). */
  fovVisee: number;
  /** Rayon d'explosion (lance-roquettes). */
  explosion?: number;
  /** Distance à laquelle les ennemis entendent le tir. */
  bruit: number;
  multiplicateurTete: number;
}

const BASE: Record<CategorieArme, Omit<ArmeCombat, 'id' | 'nom' | 'categorie' | 'chargeur' | 'rechargement' | 'reserve'> & { chargeursReserve: number }> = {
  pistolet: { degats: 24, plombs: 1, cadence: 5, dispersion: 1.6, dispersionVisee: 0.5, recul: 0.018, portee: 45, fovVisee: 58, bruit: 35, multiplicateurTete: 2, chargeursReserve: 4 },
  'fusil-assaut': { degats: 27, plombs: 1, cadence: 9.5, dispersion: 2.2, dispersionVisee: 0.45, recul: 0.012, portee: 110, fovVisee: 50, bruit: 50, multiplicateurTete: 2, chargeursReserve: 4 },
  'fusil-pompe': { degats: 15, plombs: 9, cadence: 1.2, dispersion: 6, dispersionVisee: 4.5, recul: 0.06, portee: 22, fovVisee: 60, bruit: 50, multiplicateurTete: 1.5, chargeursReserve: 5 },
  sniper: { degats: 115, plombs: 1, cadence: 0.75, dispersion: 6, dispersionVisee: 0.03, recul: 0.07, portee: 300, fovVisee: 16, bruit: 70, multiplicateurTete: 3, chargeursReserve: 5 },
  mitrailleuse: { degats: 25, plombs: 1, cadence: 12, dispersion: 3.2, dispersionVisee: 1.2, recul: 0.01, portee: 110, fovVisee: 52, bruit: 60, multiplicateurTete: 2, chargeursReserve: 2 },
  'lance-roquettes': { degats: 260, plombs: 1, cadence: 0.4, dispersion: 1.5, dispersionVisee: 0.4, recul: 0.09, portee: 150, fovVisee: 45, explosion: 5.5, bruit: 70, multiplicateurTete: 1, chargeursReserve: 5 },
};

export function armeCombat(id: string, accessoires: string[] = [], niveau = 0): ArmeCombat {
  const am = effetAmelioration(niveau);
  const a: Arme = trouverArme(id) ?? trouverArme('fa-harmattan')!;
  const b = BASE[a.categorie];
  let chargeur = a.chargeur;
  let dispersion = b.dispersion;
  let dispersionVisee = b.dispersionVisee;
  let recul = b.recul;
  let fovVisee = b.fovVisee;
  let bruit = b.bruit;
  if (accessoires.includes('acc-chargeur') && a.categorie !== 'lance-roquettes') chargeur = Math.round(chargeur * 1.5);
  if (accessoires.includes('acc-poignee')) {
    recul *= 0.65;
    dispersion *= 0.85;
  }
  if (accessoires.includes('acc-lunette') && (a.categorie === 'fusil-assaut' || a.categorie === 'mitrailleuse' || a.categorie === 'sniper')) {
    fovVisee = a.categorie === 'sniper' ? 11 : 30;
    dispersionVisee *= 0.8;
  }
  if (accessoires.includes('acc-silencieux') && a.categorie !== 'lance-roquettes' && a.categorie !== 'fusil-pompe') bruit = 14;
  if (a.categorie !== 'lance-roquettes') chargeur = Math.round(chargeur * am.chargeur);
  return {
    id: a.id,
    nom: niveau > 0 ? `${a.nom} +${niveau}` : a.nom,
    categorie: a.categorie,
    degats: b.degats * am.degats,
    plombs: b.plombs,
    cadence: b.cadence,
    dispersion,
    dispersionVisee,
    recul,
    portee: b.portee,
    chargeur,
    reserve: chargeur * b.chargeursReserve,
    rechargement: a.rechargementSecondes * am.rechargement,
    fovVisee,
    explosion: b.explosion,
    bruit,
    multiplicateurTete: b.multiplicateurTete,
  };
}

/** Dégâts après la distance : plein jusqu'à la portée, puis baisse jusqu'à 40 %. */
export function degatsADistance(a: ArmeCombat, distance: number): number {
  if (distance <= a.portee) return a.degats;
  const k = Math.max(0.4, 1 - (distance - a.portee) / (a.portee * 1.5));
  return a.degats * k;
}

/** Dégâts d'une explosion selon la distance au centre. */
export function degatsExplosion(max: number, rayon: number, distance: number): number {
  if (distance >= rayon) return 0;
  return max * (1 - (distance / rayon) ** 1.4);
}

export const GRENADES_COMBAT = {
  'gr-frag': { degats: 190, rayon: 6.5, fusee: 2.4 },
  'gr-fumee': { degats: 0, rayon: 6, fusee: 1.6 },
  'gr-flash': { degats: 0, rayon: 9, fusee: 1.6 },
} as const;
