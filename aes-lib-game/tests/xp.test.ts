import { describe, expect, it } from 'vitest';
import { avancementGrade, GRADES, gradePourXp, gradeSuivant, medaillesObtenues, precision } from '../src/comptes/grades';
import { etatCampagneInitial, terminerMission, CAMPAGNE } from '../src/campagne/moteur';
import type { ResultatMission } from '../src/campagne/types';

const reussite = (quetes: string[] = [], etoiles = 2): ResultatMission => ({ etoiles, quetesReussies: quetes, tirs: 10, touches: 6, fautes: 0, dureeSecondes: 120 });
const sansHasard = { difficulte: 'soldat' as const, alea: () => 0.99 };

describe('XP et grades', () => {
  it('suit les 6 grades dans l\'ordre', () => {
    expect(GRADES.map((g) => g.nom)).toEqual(['Soldat', 'Sergent', 'Capitaine', 'Commandant', 'Colonel', 'Général']);
    expect(gradePourXp(0).nom).toBe('Soldat');
    expect(gradePourXp(299).nom).toBe('Soldat');
    expect(gradePourXp(300).nom).toBe('Sergent');
    expect(gradePourXp(1000).nom).toBe('Capitaine');
    expect(gradePourXp(99999).nom).toBe('Général');
    expect(gradeSuivant(99999)).toBeNull();
    expect(avancementGrade(150)).toBeCloseTo(0.5);
    expect(avancementGrade(99999)).toBe(1);
  });

  it('donne +60 XP en phase 1, +100 XP en phase 2 et +20 par quête', () => {
    let e = etatCampagneInitial();
    const b1 = terminerMission(e, 'ouagadougou', 'phase1', reussite(['q1']), sansHasard);
    expect(b1.xp).toBe(CAMPAGNE.xp.phase1 + CAMPAGNE.xp.quete);
    expect(b1.xp).toBe(80);
    e = b1.etat;
    const b2 = terminerMission(e, 'ouagadougou', 'phase2', reussite(['q1', 'q2']), sansHasard);
    expect(b2.xp).toBe(100 + 40);
  });

  it('ne redonne pas l\'XP d\'une phase ou d\'une quête déjà faite', () => {
    let e = terminerMission(etatCampagneInitial(), 'ouagadougou', 'phase1', reussite(['q1']), sansHasard).etat;
    const rejoue = terminerMission(e, 'ouagadougou', 'phase1', reussite(['q1', 'q2'], 3), sansHasard);
    expect(rejoue.xp).toBe(20); // seule la quête q2 est nouvelle
    e = rejoue.etat;
    expect(e.villes.ouagadougou.etoiles.phase1).toBe(3);
  });

  it('ignore une quête inventée', () => {
    const b = terminerMission(etatCampagneInitial(), 'ouagadougou', 'phase1', reussite(['triche']), sansHasard);
    expect(b.xp).toBe(60);
  });

  it('calcule la précision et les médailles', () => {
    expect(precision({ missions: 0, tirs: 0, touches: 0, fautes: 0, tempsJeuSecondes: 0 })).toBe(0);
    expect(precision({ missions: 1, tirs: 200, touches: 160, fautes: 0, tempsJeuSecondes: 0 })).toBe(80);
    const stats = { missions: 1, tirs: 200, touches: 160, fautes: 0, tempsJeuSecondes: 0 };
    let e = terminerMission(etatCampagneInitial(), 'ouagadougou', 'phase1', reussite([], 3), sansHasard).etat;
    e = terminerMission(e, 'ouagadougou', 'phase2', reussite(), sansHasard).etat;
    const m = medaillesObtenues({ campagne: e, stats });
    expect(m).toContain('premiere-liberation');
    expect(m).toContain('mission-parfaite');
    expect(m).toContain('tireur-elite');
    expect(m).not.toContain('etoile-faso');
  });
});
