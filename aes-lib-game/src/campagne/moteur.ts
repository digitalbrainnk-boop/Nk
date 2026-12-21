// Moteur de campagne : règles de déblocage, missions terminées, XP,
// contre-attaques. Fonctions pures (aucun accès au stockage) pour être testées.
import donnees from './campagne.json';
import { messageRadio } from '../sons/repliques';
import type {
  DonneesCampagne,
  Difficulte,
  EtatCampagne,
  EtatVille,
  Evenement,
  IdPays,
  PaysCampagne,
  Phase,
  ProgressionVille,
  ResultatMission,
  VilleCampagne,
} from './types';

export const CAMPAGNE = donnees as unknown as DonneesCampagne;
export const ORDRE_PAYS: IdPays[] = CAMPAGNE.pays.map((p) => p.id);
const JOURNAL_MAX = 60;

export function etatCampagneInitial(): EtatCampagne {
  return { villes: {}, liptako: {}, journal: [] };
}

export interface InfoVille {
  ville: VilleCampagne;
  pays: PaysCampagne;
  principale: boolean;
  index: number;
}

const INDEX: Map<string, InfoVille> = new Map();
for (const pays of CAMPAGNE.pays) {
  pays.principales.forEach((ville, index) => INDEX.set(ville.id, { ville, pays, principale: true, index }));
  pays.secondaires.forEach((ville, index) => INDEX.set(ville.id, { ville, pays, principale: false, index }));
}

export function infoVille(id: string): InfoVille {
  const info = INDEX.get(id);
  if (!info) throw new Error(`Ville inconnue : ${id}`);
  return info;
}
export function toutesLesVilles(): InfoVille[] {
  return [...INDEX.values()];
}
export function pays(id: IdPays): PaysCampagne {
  const p = CAMPAGNE.pays.find((x) => x.id === id);
  if (!p) throw new Error(`Pays inconnu : ${id}`);
  return p;
}

function progression(etat: EtatCampagne, id: string): ProgressionVille {
  return etat.villes[id] ?? { phase1: false, phase2: false, etoiles: {}, quetes: [] };
}

export function estLiberee(etat: EtatCampagne, id: string): boolean {
  return progression(etat, id).phase2;
}

/** Toutes les villes PRINCIPALES du pays sont libérées. */
export function paysLibere(etat: EtatCampagne, id: IdPays): boolean {
  return pays(id).principales.every((v) => estLiberee(etat, v.id));
}

/** Un pays s'ouvre seulement quand le pays précédent est entièrement libéré. */
export function paysOuvert(etat: EtatCampagne, id: IdPays): boolean {
  const i = ORDRE_PAYS.indexOf(id);
  if (i <= 0) return i === 0;
  return paysLibere(etat, ORDRE_PAYS[i - 1]);
}

export function villeOuverte(etat: EtatCampagne, id: string): boolean {
  const { pays: p, principale, index, ville } = infoVille(id);
  if (!paysOuvert(etat, p.id)) return false;
  if (principale) return index === 0 || estLiberee(etat, p.principales[index - 1].id);
  return !!ville.apres && estLiberee(etat, ville.apres);
}

export function etatVille(etat: EtatCampagne, id: string): EtatVille {
  if (!villeOuverte(etat, id)) {
    // Une ville déjà libérée ne se reverrouille jamais (même après une contre-attaque).
    return estLiberee(etat, id) ? 'liberee' : 'verrouillee';
  }
  const p = progression(etat, id);
  if (p.phase2) return 'liberee';
  if (p.phase1) return 'stabilisation';
  return 'a_liberer';
}

/** Prochaine phase à jouer, ou null si la ville est verrouillée ou déjà libérée. */
export function prochainePhase(etat: EtatCampagne, id: string): Phase | null {
  const e = etatVille(etat, id);
  if (e === 'a_liberer') return 'phase1';
  if (e === 'stabilisation') return 'phase2';
  return null;
}

export function contreAttaqueActive(etat: EtatCampagne, id: string): boolean {
  return !!progression(etat, id).contreAttaque;
}

export interface Bilan {
  etat: EtatCampagne;
  xp: number;
  evenements: Evenement[];
}

export interface OptionsMission {
  difficulte: Difficulte;
  /** Générateur aléatoire entre 0 et 1 (remplaçable dans les tests). */
  alea?: () => number;
  maintenant?: Date;
}

const CHANCE_CONTRE_ATTAQUE: Record<Difficulte, number> = { recrue: 0.1, soldat: 0.2, veteran: 0.3 };

function cloner(etat: EtatCampagne): EtatCampagne {
  return {
    villes: Object.fromEntries(
      Object.entries(etat.villes).map(([k, v]) => [k, { ...v, etoiles: { ...v.etoiles }, quetes: [...v.quetes] }]),
    ),
    liptako: { ...etat.liptako },
    journal: [...etat.journal],
  };
}

function ajouterRadio(etat: EtatCampagne, texte: string, quand: Date, paysId?: string) {
  etat.journal.unshift(messageRadio(texte, quand, paysId, etat.journal.length));
  if (etat.journal.length > JOURNAL_MAX) etat.journal.length = JOURNAL_MAX;
}

function bornerEtoiles(n: number) {
  return Math.max(0, Math.min(3, Math.round(n)));
}

/**
 * Termine une mission (phase 1 ou 2) d'une ville. Lève une erreur si la
 * mission n'est pas jouable (ville verrouillée, phase 2 avant la phase 1).
 * Rejouer une mission améliore les étoiles et donne l'XP des quêtes pas
 * encore réussies, mais ne redonne pas l'XP de la phase.
 */
export function terminerMission(
  etatAvant: EtatCampagne,
  villeId: string,
  phase: Phase,
  resultat: ResultatMission,
  options: OptionsMission,
): Bilan {
  const info = infoVille(villeId);
  if (!villeOuverte(etatAvant, villeId) && !estLiberee(etatAvant, villeId)) {
    throw new Error(`${info.ville.nom} est verrouillée.`);
  }
  const avant = progression(etatAvant, villeId);
  if (phase === 'phase2' && !avant.phase1) throw new Error('La phase 2 demande d\'abord la phase 1.');

  const quand = options.maintenant ?? new Date();
  const etat = cloner(etatAvant);
  const p: ProgressionVille = { ...avant, etoiles: { ...avant.etoiles }, quetes: [...avant.quetes] };
  const evenements: Evenement[] = [];
  let xp = 0;

  if (!avant[phase]) xp += CAMPAGNE.xp[phase];
  const quetesValides = new Set(info.ville.missions[phase].quetes.map((q) => q.id));
  for (const q of resultat.quetesReussies) {
    const cle = `${phase}:${q}`;
    if (quetesValides.has(q) && !p.quetes.includes(cle)) {
      p.quetes.push(cle);
      xp += CAMPAGNE.xp.quete;
    }
  }
  p.etoiles[phase] = Math.max(p.etoiles[phase] ?? 0, bornerEtoiles(resultat.etoiles));

  const paysAvant = paysLibere(etatAvant, info.pays.id);
  p[phase] = true;
  etat.villes[villeId] = p;

  if (!avant.phase1 && phase === 'phase1') {
    evenements.push({ type: 'ville-stabilisee', ville: villeId });
    ajouterRadio(etat, `${info.ville.nom} : zone reprise, stabilisation en cours.`, quand, info.pays.id);
  }
  if (!avant.phase2 && phase === 'phase2') {
    evenements.push({ type: 'ville-liberee', ville: villeId });
    ajouterRadio(etat, `${info.ville.nom} est libérée ! Le drapeau est levé.`, quand, info.pays.id);
    if (!paysAvant && paysLibere(etat, info.pays.id)) {
      evenements.push({ type: 'pays-libere', pays: info.pays.id });
      ajouterRadio(etat, `${info.pays.nom} : toutes les villes principales sont libérées.`, quand, info.pays.id);
      const suivant = ORDRE_PAYS[ORDRE_PAYS.indexOf(info.pays.id) + 1];
      if (suivant) {
        evenements.push({ type: 'pays-ouvert', pays: suivant });
        ajouterRadio(etat, `Nouvelle zone d'opérations ouverte : ${pays(suivant).nom}.`, quand);
      }
    }
  }

  // Contre-attaque possible sur une AUTRE ville déjà libérée du même pays.
  const alea = options.alea ?? Math.random;
  const dejaUne = [...info.pays.principales, ...info.pays.secondaires].some((v) => etat.villes[v.id]?.contreAttaque);
  if (!dejaUne) {
    const cibles = [...info.pays.principales, ...info.pays.secondaires].filter(
      (v) => v.id !== villeId && estLiberee(etat, v.id),
    );
    if (cibles.length && alea() < CHANCE_CONTRE_ATTAQUE[options.difficulte]) {
      const cible = cibles[Math.min(cibles.length - 1, Math.floor(alea() * cibles.length))];
      etat.villes[cible.id] = { ...progression(etat, cible.id), contreAttaque: true };
      evenements.push({ type: 'contre-attaque', ville: cible.id });
      ajouterRadio(etat, `Alerte : contre-attaque ennemie sur ${cible.nom} ! Renforts demandés.`, quand, info.pays.id);
    }
  }

  if (xp > 0) evenements.unshift({ type: 'xp', gain: xp });
  return { etat, xp, evenements };
}

/** Mission de défense contre une contre-attaque : la ville reste libérée quoi qu'il arrive. */
export function repousserContreAttaque(etatAvant: EtatCampagne, villeId: string, options: { maintenant?: Date } = {}): Bilan {
  const info = infoVille(villeId);
  const avant = progression(etatAvant, villeId);
  if (!avant.contreAttaque) throw new Error(`Aucune contre-attaque à ${info.ville.nom}.`);
  const etat = cloner(etatAvant);
  etat.villes[villeId] = {
    ...avant,
    contreAttaque: false,
    contreAttaquesRepoussees: (avant.contreAttaquesRepoussees ?? 0) + 1,
  };
  ajouterRadio(etat, `${info.ville.nom} : contre-attaque repoussée. Secteur sécurisé.`, options.maintenant ?? new Date(), info.pays.id);
  const xp = CAMPAGNE.xp.defense;
  return { etat, xp, evenements: [{ type: 'xp', gain: xp }, { type: 'contre-attaque-repoussee', ville: villeId }] };
}

export function operationLiptakoOuverte(etat: EtatCampagne, id: string): boolean {
  const op = CAMPAGNE.liptako.find((o) => o.id === id);
  return !!op && estLiberee(etat, op.apres);
}

/** Opérations communes Liptako-Gourma (facultatives). */
export function terminerLiptako(
  etatAvant: EtatCampagne,
  id: string,
  quetesReussies: string[],
  options: { maintenant?: Date } = {},
): Bilan {
  const op = CAMPAGNE.liptako.find((o) => o.id === id);
  if (!op) throw new Error(`Opération inconnue : ${id}`);
  if (!operationLiptakoOuverte(etatAvant, id)) throw new Error('Opération encore verrouillée.');
  const etat = cloner(etatAvant);
  let xp = 0;
  const evenements: Evenement[] = [];
  if (!etat.liptako[id]) {
    etat.liptako[id] = true;
    xp += CAMPAGNE.xp.liptako + quetesReussies.filter((q) => op.quetes.some((x) => x.id === q)).length * CAMPAGNE.xp.quete;
    evenements.push({ type: 'liptako', operation: id });
    ajouterRadio(etat, `${op.titre} : opération commune réussie. Les trois armées avancent ensemble.`, options.maintenant ?? new Date());
  }
  if (xp) evenements.unshift({ type: 'xp', gain: xp });
  return { etat, xp, evenements };
}

export interface ProgressionPays {
  pays: IdPays;
  ouvert: boolean;
  libere: boolean;
  principalesLiberees: number;
  principalesTotal: number;
  secondairesLiberees: number;
  secondairesTotal: number;
  /** Pourcentage des phases terminées (principales + secondaires). */
  pourcentage: number;
}

function phasesFaites(etat: EtatCampagne, villes: VilleCampagne[]) {
  return villes.reduce((n, v) => n + (progression(etat, v.id).phase1 ? 1 : 0) + (progression(etat, v.id).phase2 ? 1 : 0), 0);
}

export function progressionPays(etat: EtatCampagne, id: IdPays): ProgressionPays {
  const p = pays(id);
  const toutes = [...p.principales, ...p.secondaires];
  return {
    pays: id,
    ouvert: paysOuvert(etat, id),
    libere: paysLibere(etat, id),
    principalesLiberees: p.principales.filter((v) => estLiberee(etat, v.id)).length,
    principalesTotal: p.principales.length,
    secondairesLiberees: p.secondaires.filter((v) => estLiberee(etat, v.id)).length,
    secondairesTotal: p.secondaires.length,
    pourcentage: Math.round((phasesFaites(etat, toutes) / (toutes.length * 2)) * 100),
  };
}

export function progressionGlobale(etat: EtatCampagne): number {
  const toutes = CAMPAGNE.pays.flatMap((p) => [...p.principales, ...p.secondaires]);
  return Math.round((phasesFaites(etat, toutes) / (toutes.length * 2)) * 100);
}

export function paysLiberes(etat: EtatCampagne): IdPays[] {
  return ORDRE_PAYS.filter((id) => paysLibere(etat, id));
}

/** Prochaine ville principale à libérer (pour le bouton « Continuer »). */
export function prochaineVillePrincipale(etat: EtatCampagne): VilleCampagne | null {
  for (const id of ORDRE_PAYS) {
    if (!paysOuvert(etat, id)) return null;
    const v = pays(id).principales.find((x) => !estLiberee(etat, x.id));
    if (v) return v;
  }
  return null;
}

export function nombreVillesLiberees(etat: EtatCampagne): { principales: number; secondaires: number } {
  let principales = 0;
  let secondaires = 0;
  for (const info of INDEX.values()) {
    if (estLiberee(etat, info.ville.id)) {
      if (info.principale) principales++;
      else secondaires++;
    }
  }
  return { principales, secondaires };
}

export function meilleuresEtoiles(etat: EtatCampagne): number {
  return Object.values(etat.villes).reduce(
    (m, v) => Math.max(m, v.etoiles.phase1 ?? 0, v.etoiles.phase2 ?? 0),
    0,
  );
}
