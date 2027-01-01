// Sauvegarde d'un compte (progression, réglages, escouade, armurerie).
// Stockée dans le localStorage du téléphone, une clé par compte.
import { etatCampagneInitial } from '../campagne/moteur';
import type { Difficulte, EtatCampagne } from '../campagne/types';
import { ACCESSOIRES, ARMES, GRENADES, MAX_ACCESSOIRES, TENUES } from '../combat/armes';
import { SOLDATS } from '../escouade/soldats';
import type { StatsJoueur } from './grades';
import { lireJSON, ecrireJSON, supprimerCle } from './stockage';

export type Graphismes = 'bas' | 'moyen' | 'eleve';
export type BoutonCombat = 'tirer' | 'viser' | 'recharger' | 'grenade' | 'accroupir' | 'competence';

export interface Reglages {
  /** Sensibilité de la visée (0,3 à 3). */
  sensibilite: number;
  /** Taille des boutons de combat en % (60 à 150). */
  tailleBoutons: number;
  /** Position des boutons de combat, en % de l'écran (paysage). */
  dispositionBoutons: Record<BoutonCombat, { x: number; y: number }>;
  volumeMusique: number;
  volumeEffets: number;
  vibrations: boolean;
  graphismes: Graphismes;
  /** Bouton son du menu : coupe musique et effets sans perdre les volumes. */
  muet: boolean;
}

export type Commandant = 'qg' | 'traore';

/** Monnaies et achats (aucun argent réel : tout se gagne en jouant). */
export interface Economie {
  argent: number;
  diamants: number;
  /** Objets achetés avant d'avoir l'XP requise (armes, grenades, accessoires, tenues). */
  achats: string[];
  /** Niveau d'amélioration de chaque arme (0 à 3), payé en diamants. */
  ameliorations: Record<string, number>;
  /** Coffres ouverts depuis le début (statistique). */
  coffres: number;
}

export interface Sauvegarde {
  version: 1;
  majLe: string;
  xp: number;
  stats: StatsJoueur;
  difficulte: Difficulte;
  campagne: EtatCampagne;
  escouade: { principal: string; coequipiers: string[] };
  armurerie: { principale: string; secondaire: string; grenade: string; accessoires: string[]; tenue: string };
  survie: { record: number };
  reglages: Reglages;
  tutorielFait: boolean;
  economie: Economie;
  /** Qui dirige les missions à la radio. */
  commandant: Commandant;
  /** Forme gagnée au repos à la base (0 à 100), utilisée au début de la mission suivante. */
  forme: number;
}

export function economieParDefaut(): Economie {
  return { argent: 250, diamants: 3, achats: [], ameliorations: {}, coffres: 0 };
}

export const DISPOSITION_DEFAUT: Reglages['dispositionBoutons'] = {
  tirer: { x: 87, y: 70 },
  viser: { x: 73, y: 86 },
  recharger: { x: 95, y: 46 },
  grenade: { x: 82, y: 47 },
  accroupir: { x: 64, y: 88 },
  competence: { x: 71, y: 63 },
};

/** Disposition par défaut de l'étape 1 (remplacée : elle chevauchait la mini-carte en paysage). */
const DISPOSITION_ETAPE1: Reglages['dispositionBoutons'] = {
  tirer: { x: 88, y: 66 },
  viser: { x: 76, y: 80 },
  recharger: { x: 92, y: 40 },
  grenade: { x: 78, y: 50 },
  accroupir: { x: 64, y: 84 },
  competence: { x: 66, y: 60 },
};

export function reglagesParDefaut(): Reglages {
  return {
    sensibilite: 1,
    tailleBoutons: 100,
    dispositionBoutons: structuredClone(DISPOSITION_DEFAUT),
    volumeMusique: 0.6,
    volumeEffets: 0.8,
    vibrations: true,
    graphismes: 'moyen',
    muet: false,
  };
}

export function sauvegardeParDefaut(): Sauvegarde {
  return {
    version: 1,
    majLe: new Date().toISOString(),
    xp: 0,
    stats: { missions: 0, tirs: 0, touches: 0, fautes: 0, tempsJeuSecondes: 0 },
    difficulte: 'soldat',
    campagne: etatCampagneInitial(),
    escouade: { principal: 'zongo', coequipiers: ['sawadogo', 'zara'] },
    armurerie: { principale: 'fa-harmattan', secondaire: 'pa-sahel', grenade: 'gr-frag', accessoires: [], tenue: 'tenue-sahel' },
    survie: { record: 0 },
    reglages: reglagesParDefaut(),
    tutorielFait: false,
    economie: economieParDefaut(),
    commandant: 'qg',
    forme: 0,
  };
}

const cle = (compteId: string) => `aes-lib.sauvegarde.${compteId}`;

export function chargerSauvegarde(compteId: string): Sauvegarde {
  const brut = lireJSON<unknown>(cle(compteId));
  if (!brut) return sauvegardeParDefaut();
  try {
    return validerSauvegarde(brut);
  } catch {
    return sauvegardeParDefaut();
  }
}

export function enregistrerSauvegarde(compteId: string, s: Sauvegarde): void {
  ecrireJSON(cle(compteId), { ...s, majLe: new Date().toISOString() });
}

export function supprimerSauvegarde(compteId: string): void {
  supprimerCle(cle(compteId));
}

/** Remet la campagne à zéro. Les réglages, l'escouade et le record de survie sont gardés. */
export function reinitialiserCampagne(s: Sauvegarde): Sauvegarde {
  const neuf = sauvegardeParDefaut();
  return {
    ...neuf,
    reglages: s.reglages,
    escouade: s.escouade,
    survie: s.survie,
    difficulte: s.difficulte,
    tutorielFait: s.tutorielFait,
    economie: s.economie,
    commandant: s.commandant,
  };
}

// ---------- validation (import de fichier, ancienne version) ----------
const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const nombre = (x: unknown, defaut: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : defaut;
const texte = (x: unknown, autorises: string[], defaut: string) => (typeof x === 'string' && autorises.includes(x) ? x : defaut);

/**
 * Vérifie et nettoie une sauvegarde venant d'un fichier ou d'une ancienne
 * version. Lève une erreur si ce n'est pas une sauvegarde du jeu.
 */
export function validerSauvegarde(brut: unknown): Sauvegarde {
  if (!estObjet(brut) || brut.version !== 1 || !estObjet(brut.campagne)) {
    throw new Error("Ce fichier n'est pas une sauvegarde AES LIB GAME valide.");
  }
  const d = sauvegardeParDefaut();
  const st = estObjet(brut.stats) ? brut.stats : {};
  const camp = brut.campagne;
  const villes: EtatCampagne['villes'] = {};
  if (estObjet(camp.villes)) {
    for (const [id, v] of Object.entries(camp.villes)) {
      if (!estObjet(v) || !/^[a-z0-9-]{1,40}$/.test(id)) continue;
      const etoiles = estObjet(v.etoiles) ? v.etoiles : {};
      villes[id] = {
        phase1: v.phase1 === true,
        phase2: v.phase2 === true && v.phase1 === true,
        etoiles: {
          ...(typeof etoiles.phase1 === 'number' ? { phase1: nombre(etoiles.phase1, 0, 0, 3) } : {}),
          ...(typeof etoiles.phase2 === 'number' ? { phase2: nombre(etoiles.phase2, 0, 0, 3) } : {}),
        },
        quetes: Array.isArray(v.quetes) ? v.quetes.filter((q): q is string => typeof q === 'string' && q.length < 40) : [],
        ...(v.contreAttaque === true ? { contreAttaque: true } : {}),
        ...(typeof v.contreAttaquesRepoussees === 'number' ? { contreAttaquesRepoussees: nombre(v.contreAttaquesRepoussees, 0, 0, 999) } : {}),
      };
    }
  }
  const liptako: Record<string, boolean> = {};
  if (estObjet(camp.liptako)) for (const [k, v] of Object.entries(camp.liptako)) if (v === true) liptako[k] = true;
  const journal = Array.isArray(camp.journal)
    ? camp.journal
        .filter((e): e is { date: string; texte: string } => estObjet(e) && typeof e.date === 'string' && typeof e.texte === 'string')
        .slice(0, 60)
        .map((e) => ({ date: e.date, texte: e.texte.slice(0, 300) }))
    : [];

  const idsSoldats = SOLDATS.map((s) => s.id);
  const esc = estObjet(brut.escouade) ? brut.escouade : {};
  const principal = texte(esc.principal, idsSoldats, d.escouade.principal);
  let coequipiers = Array.isArray(esc.coequipiers)
    ? esc.coequipiers.filter((c): c is string => typeof c === 'string' && idsSoldats.includes(c) && c !== principal)
    : [];
  coequipiers = [...new Set(coequipiers)].slice(0, 2);
  for (const id of idsSoldats) if (coequipiers.length < 2 && id !== principal && !coequipiers.includes(id)) coequipiers.push(id);

  const arm = estObjet(brut.armurerie) ? brut.armurerie : {};
  const reg = estObjet(brut.reglages) ? brut.reglages : {};
  const disp = estObjet(reg.dispositionBoutons) ? reg.dispositionBoutons : {};
  const dispositionBoutons = structuredClone(DISPOSITION_DEFAUT);
  for (const b of Object.keys(dispositionBoutons) as BoutonCombat[]) {
    const p = disp[b];
    if (estObjet(p)) dispositionBoutons[b] = { x: nombre(p.x, dispositionBoutons[b].x, 0, 100), y: nombre(p.y, dispositionBoutons[b].y, 0, 100) };
  }
  // jamais déplacés par le joueur : on passe à la nouvelle disposition par défaut
  const ancienne = (Object.keys(DISPOSITION_ETAPE1) as BoutonCombat[]).every((b) => dispositionBoutons[b].x === DISPOSITION_ETAPE1[b].x && dispositionBoutons[b].y === DISPOSITION_ETAPE1[b].y);
  if (ancienne) Object.assign(dispositionBoutons, structuredClone(DISPOSITION_DEFAUT));

  return {
    version: 1,
    majLe: typeof brut.majLe === 'string' ? brut.majLe : d.majLe,
    xp: Math.round(nombre(brut.xp, 0, 0, 10_000_000)),
    stats: {
      missions: nombre(st.missions, 0),
      tirs: nombre(st.tirs, 0),
      touches: Math.min(nombre(st.touches, 0), nombre(st.tirs, 0)),
      fautes: nombre(st.fautes, 0),
      tempsJeuSecondes: nombre(st.tempsJeuSecondes, 0),
    },
    difficulte: texte(brut.difficulte, ['recrue', 'soldat', 'veteran'], d.difficulte) as Difficulte,
    campagne: { villes, liptako, journal },
    escouade: { principal, coequipiers },
    armurerie: {
      principale: texte(arm.principale, ARMES.filter((a) => a.emplacement === 'principale').map((a) => a.id), d.armurerie.principale),
      secondaire: texte(arm.secondaire, ARMES.filter((a) => a.emplacement === 'secondaire').map((a) => a.id), d.armurerie.secondaire),
      grenade: texte(arm.grenade, GRENADES.map((g) => g.id), d.armurerie.grenade),
      accessoires: Array.isArray(arm.accessoires)
        ? [...new Set(arm.accessoires.filter((a): a is string => typeof a === 'string' && ACCESSOIRES.some((x) => x.id === a)))].slice(0, MAX_ACCESSOIRES)
        : [],
      tenue: texte(arm.tenue, TENUES.map((t) => t.id), d.armurerie.tenue),
    },
    survie: { record: nombre(estObjet(brut.survie) ? brut.survie.record : 0, 0) },
    reglages: {
      sensibilite: nombre(reg.sensibilite, d.reglages.sensibilite, 0.3, 3),
      tailleBoutons: nombre(reg.tailleBoutons, d.reglages.tailleBoutons, 60, 150),
      dispositionBoutons,
      volumeMusique: nombre(reg.volumeMusique, d.reglages.volumeMusique, 0, 1),
      volumeEffets: nombre(reg.volumeEffets, d.reglages.volumeEffets, 0, 1),
      vibrations: typeof reg.vibrations === 'boolean' ? reg.vibrations : d.reglages.vibrations,
      graphismes: texte(reg.graphismes, ['bas', 'moyen', 'eleve'], d.reglages.graphismes) as Graphismes,
      muet: reg.muet === true,
    },
    tutorielFait: brut.tutorielFait === true,
    economie: validerEconomie(brut.economie),
    commandant: texte(brut.commandant, ['qg', 'traore'], 'qg') as Commandant,
    forme: Math.round(nombre(brut.forme, 0, 0, 100)),
  };
}

const IDS_ACHETABLES = () => new Set([...ARMES, ...GRENADES, ...ACCESSOIRES, ...TENUES].map((o) => o.id));

function validerEconomie(brut: unknown): Economie {
  const d = economieParDefaut();
  if (!estObjet(brut)) return d;
  const ids = IDS_ACHETABLES();
  const armes = new Set(ARMES.map((a) => a.id));
  const ameliorations: Record<string, number> = {};
  if (estObjet(brut.ameliorations)) {
    for (const [id, n] of Object.entries(brut.ameliorations)) if (armes.has(id) && typeof n === 'number') ameliorations[id] = Math.round(nombre(n, 0, 0, 3));
  }
  return {
    argent: Math.round(nombre(brut.argent, d.argent, 0, 99_999_999)),
    diamants: Math.round(nombre(brut.diamants, d.diamants, 0, 999_999)),
    achats: Array.isArray(brut.achats) ? [...new Set(brut.achats.filter((a): a is string => typeof a === 'string' && ids.has(a)))] : [],
    ameliorations,
    coffres: Math.round(nombre(brut.coffres, 0, 0, 1_000_000)),
  };
}
