import { describe, expect, it } from 'vitest';
import { Monde, type Boite, type Sol } from '../src/combat/moteur/monde';
import { armeCombat, degatsADistance, degatsExplosion } from '../src/combat/moteur/armesCombat';
import { noter } from '../src/combat/notation';
import { appliquerResultat, XP_ENTRAINEMENT, XP_RAPIDE_BASE, XP_RAPIDE_ETOILE } from '../src/combat/resultat';
import { adresseMission, adresseRapide, lireModeCampagne, lireModeRapide, missionJouable } from '../src/combat/modes';
import { sauvegardeParDefaut } from '../src/comptes/sauvegarde';
import type { ResultatCombat } from '../src/combat/moteur/mission';

const mur = (x0: number, z0: number, x1: number, z1: number, h = 3): Boite => ({ x0, y0: 0, z0, x1, y1: h, z1, genre: 'mur', actif: true });

/** Petit monde : un mur au milieu (x 4..5) avec une porte (z 4..6). */
function petitMonde(sols: Sol[] = []) {
  const boites = [mur(4, -10, 5, 4), mur(4, 6, 5, 20)];
  const m = new Monde({ x0: -10, z0: -10, x1: 20, z1: 20 }, boites, sols);
  m.construireNavigation(1, []);
  m.construireCouverts();
  return m;
}

const resultat = (o: Partial<ResultatCombat> = {}): ResultatCombat => ({
  succes: true,
  raison: '',
  duree: 200,
  parSecondes: 540,
  tirs: 100,
  touches: 50,
  eliminations: 10,
  captures: 0,
  fautes: 0,
  civilsSauves: 3,
  quetes: ['q1', 'q2'],
  quetesEchouees: [],
  ...o,
});

describe('Monde : collisions, tirs et chemins', () => {
  it('empêche de traverser un mur et laisse passer par la porte', () => {
    const m = petitMonde();
    const p = { x: 4.2, z: 0 };
    m.collision(p, 0.35, 0.4, 1.7);
    expect(p.x).toBeLessThanOrEqual(4 - 0.34);
    const porte = { x: 4.5, z: 5 };
    m.collision(porte, 0.35, 0.4, 1.7);
    expect(porte.x).toBeCloseTo(4.5);
  });

  it('arrête un tir sur le mur et voit à travers la porte', () => {
    const m = petitMonde();
    const t = m.rayon(0, 1.5, 0, 1, 0, 0, 50);
    expect(t?.t).toBeCloseTo(4, 3);
    expect(t?.nx).toBe(-1);
    expect(m.visible({ x: 0, y: 1.5, z: 0 }, { x: 10, y: 1.5, z: 0 })).toBe(false);
    expect(m.visible({ x: 0, y: 1.5, z: 5 }, { x: 10, y: 1.5, z: 5 })).toBe(true);
  });

  it('trouve un chemin qui passe par la porte', () => {
    const m = petitMonde();
    const c = m.chemin({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 });
    expect(c).not.toBeNull();
    expect(c!.some((p) => p.x > 3.8 && p.x < 5.2 && p.z > 4 && p.z < 6)).toBe(true);
  });

  it('place des couverts le long des murs', () => {
    const m = petitMonde();
    expect(m.couverts.length).toBeGreaterThan(4);
  });

  it('monte un étage par une rampe', () => {
    const sols: Sol[] = [
      { x0: 0, z0: 0, x1: 2, z1: 4, y: 3, rampe: { axe: 'z', y0: 0, y1: 3 } },
      { x0: -5, z0: 4, x1: 5, z1: 10, y: 3 },
    ];
    const m = new Monde({ x0: -10, z0: -10, x1: 20, z1: 20 }, [], sols);
    expect(m.hauteurSol(1, 2, 2)).toBeCloseTo(1.5, 1);
    expect(m.hauteurSol(0, 6, 3.5)).toBe(3);
    expect(m.hauteurSol(0, 6, 1)).toBe(0); // sous la dalle : le sol de base
  });
});

describe('Armes', () => {
  it('le chargeur grande capacité augmente le chargeur de 50 %', () => {
    const base = armeCombat('fa-harmattan');
    const grand = armeCombat('fa-harmattan', ['acc-chargeur']);
    expect(grand.chargeur).toBe(Math.round(base.chargeur * 1.5));
  });

  it('le silencieux réduit le bruit, la poignée le recul', () => {
    const base = armeCombat('fa-harmattan');
    expect(armeCombat('fa-harmattan', ['acc-silencieux']).bruit).toBeLessThan(base.bruit);
    expect(armeCombat('fa-harmattan', ['acc-poignee']).recul).toBeLessThan(base.recul);
  });

  it('les dégâts baissent au-delà de la portée, jamais sous 40 %', () => {
    const a = armeCombat('fa-harmattan');
    expect(degatsADistance(a, 5)).toBe(a.degats);
    expect(degatsADistance(a, 10_000)).toBeCloseTo(a.degats * 0.4);
  });

  it('une explosion fait moins de dégâts au bord et rien au-delà', () => {
    expect(degatsExplosion(200, 6, 0)).toBe(200);
    expect(degatsExplosion(200, 6, 3)).toBeLessThan(200);
    expect(degatsExplosion(200, 6, 7)).toBe(0);
  });

  it('une arme inconnue retombe sur le fusil d\'assaut', () => {
    expect(armeCombat('inconnue').categorie).toBe('fusil-assaut');
  });
});

describe('Notation sur 3 étoiles', () => {
  it('donne une étoile pour le temps, la précision et les civils', () => {
    expect(noter({ duree: 100, parSecondes: 200, tirs: 10, touches: 5, fautes: 0 }).etoiles).toBe(3);
    expect(noter({ duree: 300, parSecondes: 200, tirs: 10, touches: 5, fautes: 0 }).etoiles).toBe(2);
    expect(noter({ duree: 100, parSecondes: 200, tirs: 10, touches: 3, fautes: 0 }).etoiles).toBe(2);
    expect(noter({ duree: 100, parSecondes: 200, tirs: 10, touches: 5, fautes: 1 }).etoiles).toBe(2);
    expect(noter({ duree: 300, parSecondes: 200, tirs: 0, touches: 0, fautes: 2 }).etoiles).toBe(0);
  });
});

describe('Résultat d\'un combat sur la sauvegarde', () => {
  it('phase 1 d\'Ouagadougou : +60 XP + 20 par quête, ville en stabilisation', () => {
    const s = sauvegardeParDefaut();
    const r = appliquerResultat(s, { genre: 'campagne', ville: 'ouagadougou', phase: 'phase1' }, resultat(), { alea: () => 0.99 });
    expect(r.xp).toBe(100);
    expect(r.sauvegarde.xp).toBe(100);
    expect(r.sauvegarde.campagne.villes.ouagadougou.phase1).toBe(true);
    expect(r.sauvegarde.campagne.villes.ouagadougou.etoiles.phase1).toBe(3);
    expect(r.sauvegarde.stats.missions).toBe(1);
    expect(r.sauvegarde.stats.tirs).toBe(100);
    expect(r.evenements.some((e) => e.type === 'ville-stabilisee')).toBe(true);
  });

  it('phase 2 : +100 XP et Ouagadougou libérée ; rejouer ne redonne pas l\'XP', () => {
    let s = appliquerResultat(sauvegardeParDefaut(), { genre: 'campagne', ville: 'ouagadougou', phase: 'phase1' }, resultat({ quetes: [] }), { alea: () => 0.99 }).sauvegarde;
    const r2 = appliquerResultat(s, { genre: 'campagne', ville: 'ouagadougou', phase: 'phase2' }, resultat({ quetes: ['q1'] }), { alea: () => 0.99 });
    expect(r2.xp).toBe(120);
    expect(r2.evenements.some((e) => e.type === 'ville-liberee')).toBe(true);
    s = r2.sauvegarde;
    const r3 = appliquerResultat(s, { genre: 'campagne', ville: 'ouagadougou', phase: 'phase2' }, resultat({ quetes: ['q1'] }), { alea: () => 0.99 });
    expect(r3.xp).toBe(0);
  });

  it('un échec ne donne ni XP ni progression, mais compte les tirs', () => {
    const r = appliquerResultat(sauvegardeParDefaut(), { genre: 'campagne', ville: 'ouagadougou', phase: 'phase1' }, resultat({ succes: false }));
    expect(r.xp).toBe(0);
    expect(r.sauvegarde.campagne.villes.ouagadougou).toBeUndefined();
    expect(r.sauvegarde.stats.missions).toBe(0);
    expect(r.sauvegarde.stats.tirs).toBe(100);
  });

  it('une phase 2 jouée avant la phase 1 est refusée proprement', () => {
    const r = appliquerResultat(sauvegardeParDefaut(), { genre: 'campagne', ville: 'ouagadougou', phase: 'phase2' }, resultat());
    expect(r.erreur).toBeTruthy();
    expect(r.xp).toBe(0);
  });

  it('Opération rapide : 30 XP + 10 par étoile, sans toucher la campagne', () => {
    const s = sauvegardeParDefaut();
    const r = appliquerResultat(s, { genre: 'rapide' }, resultat({ fautes: 1 }));
    expect(r.xp).toBe(XP_RAPIDE_BASE + 2 * XP_RAPIDE_ETOILE);
    expect(r.sauvegarde.campagne).toEqual(s.campagne);
  });

  it('Entraînement : +20 XP la première fois seulement', () => {
    const r1 = appliquerResultat(sauvegardeParDefaut(), { genre: 'entrainement' }, resultat());
    expect(r1.xp).toBe(XP_ENTRAINEMENT);
    expect(r1.sauvegarde.tutorielFait).toBe(true);
    const r2 = appliquerResultat(r1.sauvegarde, { genre: 'entrainement' }, resultat());
    expect(r2.xp).toBe(0);
  });
});

describe('Adresses des missions', () => {
  it('lit et écrit les adresses de campagne et d\'Opération rapide', () => {
    expect(lireModeCampagne(adresseMission('ouagadougou', 'phase2'))).toEqual({ genre: 'campagne', ville: 'ouagadougou', phase: 'phase2' });
    expect(lireModeCampagne('ville-inconnue-phase1')).toBeNull();
    const m = lireModeRapide(adresseRapide({ type: 'otages', moment: 'nuit', meteo: 'pluie', graine: 42, ville: 'ouagadougou' }));
    expect(m && m.genre === 'rapide' && m.config.ambiance).toEqual({ moment: 'nuit', meteo: 'pluie' });
    expect(lireModeRapide('otages-nuit-neige-42-ouagadougou')).toBeNull();
    expect(/^[a-z0-9-]+$/.test(adresseRapide({ type: 'defense', moment: 'aube', meteo: 'tempete', graine: 7, ville: 'ouagadougou' }))).toBe(true);
  });

  it('seules les deux missions d\'Ouagadougou sont jouables à l\'étape 2', () => {
    expect(missionJouable('ouagadougou', 'phase1')).toBe(true);
    expect(missionJouable('ouagadougou', 'phase2')).toBe(true);
    expect(missionJouable('bobo-dioulasso', 'phase1')).toBe(false);
  });
});
