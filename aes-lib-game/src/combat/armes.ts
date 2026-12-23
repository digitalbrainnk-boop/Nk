// Catalogue de l'armurerie. Tout se débloque avec l'XP gagnée en jouant, ou
// plus tôt avec l'argent du jeu (gagné en mission et dans les coffres).
// Aucun argent réel. Les noms et modèles sont inventés.

export type CategorieArme = 'pistolet' | 'fusil-assaut' | 'fusil-pompe' | 'sniper' | 'mitrailleuse' | 'lance-roquettes';
export type Emplacement = 'principale' | 'secondaire';

export interface Arme {
  id: string;
  nom: string;
  categorie: CategorieArme;
  emplacement: Emplacement;
  xpRequise: number;
  description: string;
  /** Valeurs de 1 à 10 pour l'affichage. */
  degats: number;
  cadence: number;
  precision: number;
  portee: number;
  chargeur: number;
  rechargementSecondes: number;
}

export interface Equipement {
  id: string;
  nom: string;
  xpRequise: number;
  description: string;
}

export const ARMES: Arme[] = [
  { id: 'pa-sahel', nom: 'Pistolet « Sahel 9 »', categorie: 'pistolet', emplacement: 'secondaire', xpRequise: 0, description: 'Arme de poing fiable, toujours avec vous.', degats: 3, cadence: 5, precision: 6, portee: 3, chargeur: 15, rechargementSecondes: 1.2 },
  { id: 'fa-harmattan', nom: 'Fusil d\'assaut « Harmattan »', categorie: 'fusil-assaut', emplacement: 'principale', xpRequise: 0, description: 'Polyvalent, efficace à moyenne distance.', degats: 5, cadence: 7, precision: 6, portee: 6, chargeur: 30, rechargementSecondes: 2 },
  { id: 'fp-baobab', nom: 'Fusil à pompe « Baobab »', categorie: 'fusil-pompe', emplacement: 'principale', xpRequise: 300, description: 'Redoutable dans les ruelles et les bâtiments.', degats: 9, cadence: 2, precision: 3, portee: 2, chargeur: 7, rechargementSecondes: 3 },
  { id: 'sn-faucon', nom: 'Fusil de précision « Faucon »', categorie: 'sniper', emplacement: 'principale', xpRequise: 600, description: 'Pour les tirs à très longue distance, avec lunette.', degats: 10, cadence: 1, precision: 10, portee: 10, chargeur: 5, rechargementSecondes: 3 },
  { id: 'mt-tonnerre', nom: 'Mitrailleuse « Tonnerre »', categorie: 'mitrailleuse', emplacement: 'principale', xpRequise: 1000, description: 'Tir de suppression pour tenir une position.', degats: 6, cadence: 9, precision: 4, portee: 7, chargeur: 100, rechargementSecondes: 4.5 },
  { id: 'lr-foudre', nom: 'Lance-roquettes « Foudre »', categorie: 'lance-roquettes', emplacement: 'principale', xpRequise: 1800, description: 'Contre les pick-up, blindés et hélicoptères.', degats: 10, cadence: 1, precision: 5, portee: 8, chargeur: 1, rechargementSecondes: 3.5 },
  { id: 'pa-dune', nom: 'Pistolet mitrailleur « Dune »', categorie: 'pistolet', emplacement: 'secondaire', xpRequise: 1400, description: 'Arme secondaire à tir rapide.', degats: 3, cadence: 9, precision: 4, portee: 3, chargeur: 25, rechargementSecondes: 1.6 },
];

export const GRENADES: Equipement[] = [
  { id: 'gr-frag', nom: 'Grenade à fragmentation', xpRequise: 0, description: 'Dégâts de zone. Attention aux civils.' },
  { id: 'gr-fumee', nom: 'Grenade fumigène', xpRequise: 200, description: 'Masque vos mouvements quelques secondes.' },
  { id: 'gr-flash', nom: 'Grenade assourdissante', xpRequise: 700, description: 'Étourdit sans blesser : idéale pour les otages.' },
];

export const ACCESSOIRES: Equipement[] = [
  { id: 'acc-lampe', nom: 'Lampe tactique', xpRequise: 150, description: 'Éclaire les missions de nuit.' },
  { id: 'acc-poignee', nom: 'Poignée avant', xpRequise: 250, description: 'Réduit le recul.' },
  { id: 'acc-silencieux', nom: 'Silencieux', xpRequise: 400, description: 'Tirs discrets pour l\'infiltration.' },
  { id: 'acc-lunette', nom: 'Lunette x4', xpRequise: 500, description: 'Zoom renforcé en visée.' },
  { id: 'acc-chargeur', nom: 'Chargeur étendu', xpRequise: 800, description: '+50 % de munitions par chargeur.' },
];

export const TENUES: Equipement[] = [
  { id: 'tenue-sahel', nom: 'Camouflage sahélien', xpRequise: 0, description: 'Sable, ocre et kaki : la tenue de base de la force commune.' },
  { id: 'tenue-faso', nom: 'Camouflage vert-ocre', xpRequise: 0, description: 'Vert, ocre et brun : le camouflage des troupes en défilé.' },
  { id: 'tenue-laterite', nom: 'Camouflage latérite', xpRequise: 300, description: 'Tons rouge-brun des pistes de latérite.' },
  { id: 'tenue-nuit', nom: 'Tenue de nuit', xpRequise: 900, description: 'Bleu-gris sombre pour les opérations nocturnes.' },
  { id: 'tenue-desert', nom: 'Tenue désert', xpRequise: 1500, description: 'Pour les dunes du Nord, de Tombouctou et d\'Agadez.' },
  { id: 'tenue-savane', nom: 'Tenue savane', xpRequise: 2400, description: 'Verte et ocre pour la savane et la forêt de l\'Est.' },
  { id: 'tenue-honneur', nom: 'Tenue d\'honneur', xpRequise: 6500, description: 'Réservée au grade de Général.' },
];

export const MAX_ACCESSOIRES = 2;

/** Débloqué par l'XP, ou acheté avec l'argent du jeu. */
export function estDebloque(objet: { id?: string; xpRequise: number }, xp: number, achats: readonly string[] = []): boolean {
  return xp >= objet.xpRequise || (!!objet.id && achats.includes(objet.id));
}

/** Objets réservés à un grade : ils ne s'achètent pas. */
const NON_ACHETABLES = new Set(['tenue-honneur']);

/** Prix en argent du jeu pour débloquer un objet avant d'avoir l'XP (null : pas à vendre). */
export function prixArgent(objet: { id: string; xpRequise: number }): number | null {
  if (objet.xpRequise <= 0 || NON_ACHETABLES.has(objet.id)) return null;
  return Math.round((objet.xpRequise * 1.5) / 50) * 50 + 100;
}

/** Améliorations d'arme payées en diamants : coût du niveau suivant (1 à 3). */
export const COUT_AMELIORATION = [3, 6, 10] as const;
export const NIVEAU_MAX_AMELIORATION = 3;

/** Effet d'un niveau d'amélioration : dégâts, chargeur, rechargement. */
export function effetAmelioration(niveau: number): { degats: number; chargeur: number; rechargement: number } {
  const n = Math.max(0, Math.min(NIVEAU_MAX_AMELIORATION, niveau));
  return { degats: 1 + 0.08 * n, chargeur: 1 + 0.1 * n, rechargement: 1 - 0.08 * n };
}

/** Promotion express : diamants pour passer au grade suivant. */
export const COUT_PROMOTION = 12;

export function arme(id: string): Arme | undefined {
  return ARMES.find((a) => a.id === id);
}
