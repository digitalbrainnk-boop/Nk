import { describe, expect, it } from 'vitest';
import { sauvegardeParDefaut, validerSauvegarde } from '../src/comptes/sauvegarde';
import { acheterObjet, ameliorerArme, promotionExpress } from '../src/comptes/economie';
import { calculerGains, appliquerResultat } from '../src/combat/resultat';
import { armeCombat } from '../src/combat/moteur/armesCombat';
import { COUT_AMELIORATION, COUT_PROMOTION, estDebloque, prixArgent, ARMES } from '../src/combat/armes';
import { contenuCoffre, tirerRarete } from '../src/combat/moteur/objets';
import { gradeSuivant } from '../src/comptes/grades';
import type { ResultatCombat } from '../src/combat/moteur/mission';

const resultat = (o: Partial<ResultatCombat> = {}): ResultatCombat => ({
  succes: true,
  raison: '',
  duree: 200,
  parSecondes: 540,
  tirs: 100,
  touches: 50,
  eliminations: 4,
  captures: 0,
  fautes: 0,
  civilsSauves: 0,
  quetes: [],
  quetesEchouees: [],
  ...o,
});

describe('Économie : argent, diamants, coffres', () => {
  it('donne de l’argent de départ et quelques diamants', () => {
    const s = sauvegardeParDefaut();
    expect(s.economie.argent).toBeGreaterThan(0);
    expect(s.economie.diamants).toBeGreaterThan(0);
  });

  it('achète une arme verrouillée avec l’argent, puis la considère débloquée', () => {
    const pompe = ARMES.find((a) => a.id === 'fp-baobab')!;
    const prix = prixArgent(pompe)!;
    let s = sauvegardeParDefaut();
    expect(acheterObjet(s, 'fp-baobab').ok).toBe(false); // pas assez d'argent au départ
    s = { ...s, economie: { ...s.economie, argent: prix + 10 } };
    const r = acheterObjet(s, 'fp-baobab');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sauvegarde.economie.argent).toBe(10);
    expect(estDebloque(pompe, r.sauvegarde.xp, r.sauvegarde.economie.achats)).toBe(true);
    expect(acheterObjet(r.sauvegarde, 'fp-baobab').ok).toBe(false); // déjà débloqué
    expect(prixArgent({ id: 'tenue-honneur', xpRequise: 6500 })).toBeNull();
  });

  it('améliore une arme avec des diamants, jusqu’au niveau 3, et le moteur en tient compte', () => {
    let s = sauvegardeParDefaut();
    s = { ...s, economie: { ...s.economie, diamants: 100 } };
    for (let n = 0; n < 3; n++) {
      const r = ameliorerArme(s, 'fa-harmattan');
      expect(r.ok).toBe(true);
      if (r.ok) s = r.sauvegarde;
    }
    expect(s.economie.ameliorations['fa-harmattan']).toBe(3);
    expect(s.economie.diamants).toBe(100 - COUT_AMELIORATION.reduce((a, b) => a + b, 0));
    expect(ameliorerArme(s, 'fa-harmattan').ok).toBe(false);
    const base = armeCombat('fa-harmattan');
    const amelioree = armeCombat('fa-harmattan', [], 3);
    expect(amelioree.degats).toBeGreaterThan(base.degats);
    expect(amelioree.chargeur).toBeGreaterThan(base.chargeur);
    expect(amelioree.rechargement).toBeLessThan(base.rechargement);
  });

  it('promotion express : des diamants pour le grade suivant', () => {
    let s = sauvegardeParDefaut();
    expect(promotionExpress(s).ok).toBe(false);
    s = { ...s, economie: { ...s.economie, diamants: COUT_PROMOTION } };
    const r = promotionExpress(s);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.sauvegarde.xp).toBe(gradeSuivant(0)!.xp);
      expect(r.sauvegarde.economie.diamants).toBe(0);
    }
  });

  it('les coffres : 60 % bronze, 30 % argent, 10 % or ; l’or donne des diamants', () => {
    expect(tirerRarete(() => 0.05)).toBe('or');
    expect(tirerRarete(() => 0.3)).toBe('argent');
    expect(tirerRarete(() => 0.8)).toBe('bronze');
    for (const x of [0, 0.5, 0.999]) {
      const or = contenuCoffre('or', () => x);
      expect(or.diamants).toBeGreaterThanOrEqual(2);
      expect(or.argent).toBeGreaterThanOrEqual(250);
      const bronze = contenuCoffre('bronze', () => x);
      expect(bronze.diamants).toBe(0);
      expect(bronze.argent).toBeLessThan(or.argent);
    }
  });

  it('le bilan ajoute la mission, les éliminations et les coffres à la sauvegarde', () => {
    const s = sauvegardeParDefaut();
    const r = resultat({ butin: { coffres: [{ rarete: 'or', argent: 300, diamants: 2 }, { rarete: 'bronze', argent: 60, diamants: 0 }] } });
    const g = calculerGains(s, { genre: 'rapide', ville: 'Ouagadougou' } as never, r, 3);
    expect(g.lignes.some((l) => l.texte.includes('or'))).toBe(true);
    const issue = appliquerResultat(s, { genre: 'campagne', ville: 'ouagadougou', phase: 'phase1' }, r, { alea: () => 0.99 });
    expect(issue.sauvegarde.economie.argent).toBe(s.economie.argent + issue.gains.argent);
    expect(issue.sauvegarde.economie.diamants).toBe(s.economie.diamants + issue.gains.diamants);
    expect(issue.sauvegarde.economie.coffres).toBe(2);
    expect(issue.gains.argent).toBeGreaterThanOrEqual(360 + 4 * 10);
  });

  it('un échec rapporte une petite solde, et les coffres trouvés restent acquis', () => {
    const s = sauvegardeParDefaut();
    const issue = appliquerResultat(s, { genre: 'campagne', ville: 'ouagadougou', phase: 'phase1' }, resultat({ succes: false, butin: { coffres: [{ rarete: 'argent', argent: 140, diamants: 1 }] } }));
    expect(issue.gains.argent).toBeGreaterThan(140);
    expect(issue.gains.diamants).toBe(1);
  });

  it('valide une sauvegarde importée (montants négatifs, objets inconnus, niveaux hors limites)', () => {
    const s = sauvegardeParDefaut();
    const brut = JSON.parse(JSON.stringify({ ...s, economie: { argent: -50, diamants: 1e12, achats: ['fp-baobab', 'objet-pirate'], ameliorations: { 'fa-harmattan': 9, inconnu: 2 }, coffres: 3 }, commandant: 'traore' }));
    const v = validerSauvegarde(brut);
    expect(v.economie.argent).toBe(0);
    expect(v.economie.diamants).toBeLessThanOrEqual(1e7);
    expect(v.economie.achats).toEqual(['fp-baobab']);
    expect(v.economie.ameliorations['fa-harmattan']).toBe(3);
    expect(v.economie.ameliorations.inconnu).toBeUndefined();
    expect(v.commandant).toBe('traore');
    expect(validerSauvegarde({ ...JSON.parse(JSON.stringify(s)), commandant: 'autre' }).commandant).toBe('qg');
  });
});
