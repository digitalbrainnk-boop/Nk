import { describe, expect, it } from 'vitest';
import { creerCompte, ajouterCompteImporte, connecter, deconnecter, ErreurCompte } from '../src/comptes/comptes';
import { construireExport, lireImport, nomFichierExport } from '../src/comptes/fichier';
import {
  chargerSauvegarde,
  enregistrerSauvegarde,
  reinitialiserCampagne,
  sauvegardeParDefaut,
  validerSauvegarde,
} from '../src/comptes/sauvegarde';
import { ecrirePhoto, lirePhoto, photosDuCompte, supprimerPhotosCompte, dataUrlVersBlob } from '../src/comptes/photos';
import { etatCampagneInitial, terminerMission } from '../src/campagne/moteur';

const ok = { etoiles: 3, quetesReussies: ['q1'], tirs: 20, touches: 15, fautes: 0, dureeSecondes: 90 };

describe('sauvegarde', () => {
  it('enregistre puis recharge la progression', async () => {
    const c = await creerCompte('Awa', '1234');
    const s = sauvegardeParDefaut();
    s.xp = 240;
    s.campagne = terminerMission(etatCampagneInitial(), 'ouagadougou', 'phase1', ok, { difficulte: 'soldat', alea: () => 1 }).etat;
    enregistrerSauvegarde(c.id, s);
    const relue = chargerSauvegarde(c.id);
    expect(relue.xp).toBe(240);
    expect(relue.campagne.villes.ouagadougou.phase1).toBe(true);
  });

  it('réinitialise la campagne en gardant les réglages et le record de survie', () => {
    const s = sauvegardeParDefaut();
    s.xp = 999;
    s.survie.record = 42;
    s.reglages.sensibilite = 2;
    s.campagne.villes.ouagadougou = { phase1: true, phase2: true, etoiles: {}, quetes: [] };
    const r = reinitialiserCampagne(s);
    expect(r.xp).toBe(0);
    expect(r.campagne.villes).toEqual({});
    expect(r.survie.record).toBe(42);
    expect(r.reglages.sensibilite).toBe(2);
  });

  it('nettoie une sauvegarde abîmée ou trichée', () => {
    expect(() => validerSauvegarde({ n: 1 })).toThrow();
    const v = validerSauvegarde({
      version: 1,
      xp: -50,
      campagne: { villes: { ouagadougou: { phase1: false, phase2: true, etoiles: { phase1: 99 } } }, journal: 'x' },
      armurerie: { principale: 'arme-inexistante', accessoires: ['acc-lampe', 'acc-lampe', 'acc-silencieux', 'acc-lunette'] },
      reglages: { sensibilite: 50, graphismes: 'ultra' },
    });
    expect(v.xp).toBe(0);
    expect(v.campagne.villes.ouagadougou.phase2).toBe(false); // phase 2 impossible sans phase 1
    expect(v.campagne.villes.ouagadougou.etoiles.phase1).toBe(3);
    expect(v.armurerie.principale).toBe('fa-harmattan');
    expect(v.armurerie.accessoires).toEqual(['acc-lampe', 'acc-silencieux']);
    expect(v.reglages.sensibilite).toBe(3);
    expect(v.reglages.graphismes).toBe('moyen');
    expect(v.escouade.coequipiers).toHaveLength(2);
  });

  it('exporte puis importe un compte complet avec ses photos (le PIN reste valable)', async () => {
    const c = await creerCompte('Moussa', '2468');
    const s = sauvegardeParDefaut();
    s.xp = 700;
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==';
    const texte = construireExport(c.pseudo, c.empreinte, s, { zongo: photo, pirate: photo });
    expect(texte).not.toContain('2468');
    const lu = lireImport(texte);
    expect(lu.sauvegarde.xp).toBe(700);
    expect(Object.keys(lu.photos)).toEqual(['zongo']);
    // importer sur un « autre téléphone » : on vide le stockage
    localStorage.clear();
    const nouveau = ajouterCompteImporte(lu.pseudo!, lu.empreinte, lu.sauvegarde);
    deconnecter();
    const reconnecte = await connecter('Moussa', '2468');
    expect(reconnecte.id).toBe(nouveau.id);
    expect(chargerSauvegarde(nouveau.id).xp).toBe(700);
  });

  it('refuse un fichier qui n\'est pas une sauvegarde', () => {
    expect(() => lireImport('pas du json')).toThrow();
    expect(() => lireImport(JSON.stringify({ format: 'autre', version: 1 }))).toThrow();
  });

  it('refuse d\'importer un compte dont le pseudo existe déjà', async () => {
    const c = await creerCompte('Ali', '1111');
    const lu = lireImport(construireExport('Ali', c.empreinte, sauvegardeParDefaut(), {}));
    expect(() => ajouterCompteImporte(lu.pseudo!, lu.empreinte, lu.sauvegarde)).toThrow(ErreurCompte);
  });

  it('nomme le fichier d\'export sans caractères spéciaux', () => {
    expect(nomFichierExport('Zoé l\'Étoile', new Date('2026-12-21T10:00:00Z'))).toBe('aes-lib-game-Zoe-l-Etoile-2026-12-21.json');
  });

  it('garde les photos dans IndexedDB, séparées par compte', async () => {
    const blob = dataUrlVersBlob('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==');
    await ecrirePhoto('compteA', 'zongo', blob);
    await ecrirePhoto('compteB', 'zara', blob);
    expect(await lirePhoto('compteA', 'zongo')).not.toBeNull();
    expect(await lirePhoto('compteA', 'zara')).toBeNull();
    expect(Object.keys(await photosDuCompte('compteA'))).toEqual(['zongo']);
    await supprimerPhotosCompte('compteA');
    expect(await lirePhoto('compteA', 'zongo')).toBeNull();
    expect(await lirePhoto('compteB', 'zara')).not.toBeNull();
  });
});
