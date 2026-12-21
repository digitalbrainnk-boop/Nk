import { describe, expect, it } from 'vitest';
import {
  CAMPAGNE,
  etatCampagneInitial,
  etatVille,
  operationLiptakoOuverte,
  paysOuvert,
  pays,
  progressionGlobale,
  progressionPays,
  prochainePhase,
  prochaineVillePrincipale,
  repousserContreAttaque,
  terminerLiptako,
  terminerMission,
} from '../src/campagne/moteur';
import type { EtatCampagne, IdPays, ResultatMission } from '../src/campagne/types';
import type { OptionsMission } from '../src/campagne/moteur';

const ok: ResultatMission = { etoiles: 2, quetesReussies: [], tirs: 10, touches: 5, fautes: 0, dureeSecondes: 100 };
const calme = { difficulte: 'soldat' as const, alea: () => 0.99 };

function liberer(e: EtatCampagne, id: string, opts: OptionsMission = calme): EtatCampagne {
  e = terminerMission(e, id, 'phase1', ok, opts).etat;
  return terminerMission(e, id, 'phase2', ok, opts).etat;
}
function libererPays(e: EtatCampagne, p: IdPays): EtatCampagne {
  for (const v of pays(p).principales) e = liberer(e, v.id);
  return e;
}

describe('déblocage strict de la campagne', () => {
  it('a 4 pays dans le bon ordre avec les bonnes villes principales', () => {
    expect(CAMPAGNE.pays.map((p) => p.id)).toEqual(['bf', 'mali', 'niger', 'soudan']);
    expect(pays('bf').principales.map((v) => v.nom)).toEqual([
      'Ouagadougou', 'Koudougou', 'Bobo-Dioulasso', 'Kaya', 'Ouahigouya', "Fada N'Gourma", 'Dori', 'Tenkodogo', 'Gaoua',
    ]);
    expect(pays('mali').principales.map((v) => v.nom)).toEqual(['Bamako', 'Ségou', 'Mopti', 'Gao', 'Tombouctou']);
    expect(pays('niger').principales.map((v) => v.nom)).toEqual(['Niamey', 'Tillabéri', 'Tahoua', 'Agadez']);
    expect(pays('soudan').principales.map((v) => v.nom)).toEqual(['Khartoum', 'Omdurman', 'Port-Soudan', 'El-Fasher']);
    expect(pays('bf').secondaires).toHaveLength(8);
    expect(pays('mali').secondaires).toHaveLength(5);
    expect(pays('niger').secondaires).toHaveLength(4);
    expect(pays('soudan').secondaires).toHaveLength(4);
  });

  it('au départ : seule Ouagadougou est à libérer, le reste est verrouillé', () => {
    const e = etatCampagneInitial();
    expect(etatVille(e, 'ouagadougou')).toBe('a_liberer');
    expect(etatVille(e, 'koudougou')).toBe('verrouillee');
    expect(etatVille(e, 'ziniare')).toBe('verrouillee');
    expect(etatVille(e, 'bamako')).toBe('verrouillee');
    expect(paysOuvert(e, 'bf')).toBe(true);
    expect(paysOuvert(e, 'mali')).toBe(false);
  });

  it('passe de rouge (à libérer) à orange (stabilisation) puis vert (libérée)', () => {
    let e = etatCampagneInitial();
    e = terminerMission(e, 'ouagadougou', 'phase1', ok, calme).etat;
    expect(etatVille(e, 'ouagadougou')).toBe('stabilisation');
    expect(prochainePhase(e, 'ouagadougou')).toBe('phase2');
    expect(etatVille(e, 'koudougou')).toBe('verrouillee'); // pas encore libérée
    e = terminerMission(e, 'ouagadougou', 'phase2', ok, calme).etat;
    expect(etatVille(e, 'ouagadougou')).toBe('liberee');
    expect(etatVille(e, 'koudougou')).toBe('a_liberer');
    expect(etatVille(e, 'ziniare')).toBe('a_liberer'); // secondaire ouverte par Ouagadougou
  });

  it('refuse une ville verrouillée et la phase 2 avant la phase 1', () => {
    const e = etatCampagneInitial();
    expect(() => terminerMission(e, 'koudougou', 'phase1', ok, calme)).toThrow();
    expect(() => terminerMission(e, 'ouagadougou', 'phase2', ok, calme)).toThrow();
    expect(() => terminerMission(e, 'bamako', 'phase1', ok, calme)).toThrow();
  });

  it('ouvre le Mali seulement quand TOUTES les villes principales du Burkina sont libérées', () => {
    let e = etatCampagneInitial();
    const bf = pays('bf').principales;
    for (const v of bf.slice(0, -1)) e = liberer(e, v.id);
    expect(paysOuvert(e, 'mali')).toBe(false);
    expect(etatVille(e, 'bamako')).toBe('verrouillee');
    // Gaoua en stabilisation seulement : toujours fermé
    e = terminerMission(e, 'gaoua', 'phase1', ok, calme).etat;
    expect(paysOuvert(e, 'mali')).toBe(false);
    const fin = terminerMission(e, 'gaoua', 'phase2', ok, calme);
    expect(fin.evenements).toContainEqual({ type: 'pays-libere', pays: 'bf' });
    expect(fin.evenements).toContainEqual({ type: 'pays-ouvert', pays: 'mali' });
    expect(etatVille(fin.etat, 'bamako')).toBe('a_liberer');
    expect(etatVille(fin.etat, 'segou')).toBe('verrouillee');
  });

  it('les villes secondaires sont facultatives', () => {
    let e = libererPays(etatCampagneInitial(), 'bf');
    expect(progressionPays(e, 'bf').secondairesLiberees).toBe(0);
    expect(paysOuvert(e, 'mali')).toBe(true);
    e = libererPays(e, 'mali');
    e = libererPays(e, 'niger');
    expect(paysOuvert(e, 'soudan')).toBe(true);
    e = libererPays(e, 'soudan');
    expect(prochaineVillePrincipale(e)).toBeNull();
    expect(progressionGlobale(e)).toBe(Math.round((22 / 43) * 100));
  });

  it('une contre-attaque ne reverrouille ni la ville ni le pays suivant', () => {
    let e = libererPays(etatCampagneInitial(), 'bf');
    // force une contre-attaque en libérant une secondaire avec un hasard à 0
    e = terminerMission(e, 'ziniare', 'phase1', ok, { difficulte: 'veteran', alea: () => 0 }).etat;
    const attaquee = Object.entries(e.villes).find(([, v]) => v.contreAttaque)?.[0];
    expect(attaquee).toBeDefined();
    expect(etatVille(e, attaquee!)).toBe('liberee');
    expect(paysOuvert(e, 'mali')).toBe(true);
    const b = repousserContreAttaque(e, attaquee!);
    expect(b.xp).toBe(CAMPAGNE.xp.defense);
    expect(b.etat.villes[attaquee!].contreAttaque).toBe(false);
    expect(b.etat.villes[attaquee!].contreAttaquesRepoussees).toBe(1);
  });

  it('pas plus d\'une contre-attaque à la fois par pays', () => {
    let e = etatCampagneInitial();
    const toujours = { difficulte: 'veteran' as const, alea: () => 0 };
    e = liberer(e, 'ouagadougou', toujours);
    e = liberer(e, 'koudougou', toujours);
    e = liberer(e, 'bobo-dioulasso', toujours);
    const actives = Object.values(e.villes).filter((v) => v.contreAttaque).length;
    expect(actives).toBe(1);
  });

  it('les opérations Liptako-Gourma s\'ouvrent après Dori, Gao et Tillabéri', () => {
    let e = etatCampagneInitial();
    expect(operationLiptakoOuverte(e, 'lg-1')).toBe(false);
    expect(() => terminerLiptako(e, 'lg-1', [])).toThrow();
    for (const v of pays('bf').principales.slice(0, 7)) e = liberer(e, v.id);
    expect(operationLiptakoOuverte(e, 'lg-1')).toBe(true);
    const b = terminerLiptako(e, 'lg-1', ['q1']);
    expect(b.xp).toBe(CAMPAGNE.xp.liptako + CAMPAGNE.xp.quete);
    expect(terminerLiptako(b.etat, 'lg-1', ['q1', 'q2']).xp).toBe(0);
  });

  it('écrit dans le journal radio', () => {
    const e = liberer(etatCampagneInitial(), 'ouagadougou');
    expect(e.journal[0].texte).toContain('Ouagadougou est libérée');
    expect(e.journal[0].langue?.code).toBe('mos');
  });
});
