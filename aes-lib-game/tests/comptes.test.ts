import { describe, expect, it } from 'vitest';
import {
  changerPin,
  compteActif,
  connecter,
  creerCompte,
  deconnecter,
  ErreurCompte,
  listerComptes,
  supprimerCompte,
} from '../src/comptes/comptes';
import { hacherPin, verifierPin } from '../src/comptes/crypto';
import { chargerSauvegarde, enregistrerSauvegarde } from '../src/comptes/sauvegarde';

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return e instanceof ErreurCompte ? e.code : String(e);
  }
};

describe('comptes joueurs', () => {
  it('crée un compte et le connecte', async () => {
    const c = await creerCompte('Awa', '1234');
    expect(c.pseudo).toBe('Awa');
    expect(compteActif()?.id).toBe(c.id);
  });

  it('refuse un pseudo de moins de 2 caractères et un PIN de moins de 4', async () => {
    expect(await code(creerCompte('A', '1234'))).toBe('pseudo-court');
    expect(await code(creerCompte('Awa', '123'))).toBe('pin-court');
    expect(await code(creerCompte('<script>', '1234'))).toBe('pseudo-caracteres');
  });

  it('ne stocke jamais le PIN en clair', async () => {
    await creerCompte('Issa', '987654');
    const tout = Object.keys(localStorage)
      .map((k) => localStorage.getItem(k))
      .join('\n');
    expect(tout).not.toContain('987654');
    expect(tout).toContain('PBKDF2-SHA256');
  });

  it('utilise un sel différent pour deux PIN identiques', async () => {
    const a = await hacherPin('0000', 20_000);
    const b = await hacherPin('0000', 20_000);
    expect(a.sel).not.toBe(b.sel);
    expect(a.hash).not.toBe(b.hash);
    expect(await verifierPin('0000', a)).toBe(true);
    expect(await verifierPin('0001', a)).toBe(false);
  });

  it('connecte avec le bon PIN et refuse un mauvais PIN', async () => {
    await creerCompte('Moussa', 'abcd');
    deconnecter();
    expect(compteActif()).toBeNull();
    expect(await code(connecter('moussa', 'abce'))).toBe('pin-faux');
    expect(await code(connecter('Inconnu', 'abcd'))).toBe('inconnu');
    const c = await connecter('MOUSSA', 'abcd');
    expect(compteActif()?.id).toBe(c.id);
  });

  it('bloque après 5 mauvais PIN puis débloque après le délai', async () => {
    await creerCompte('Fati', '5555');
    const t0 = Date.now();
    for (let i = 0; i < 5; i++) expect(await code(connecter('Fati', '0000', t0))).toBe('pin-faux');
    expect(await code(connecter('Fati', '5555', t0 + 1000))).toBe('bloque');
    expect(await code(connecter('Fati', '5555', t0 + 31_000))).toBe('ok');
  });

  it('refuse deux comptes avec le même pseudo (sans tenir compte des majuscules)', async () => {
    await creerCompte('Ali', '1111');
    expect(await code(creerCompte('ALI', '2222'))).toBe('pseudo-pris');
  });

  it('garde des sauvegardes séparées pour plusieurs comptes', async () => {
    const a = await creerCompte('Joueur A', '1111');
    const b = await creerCompte('Joueur B', '2222');
    const sa = chargerSauvegarde(a.id);
    enregistrerSauvegarde(a.id, { ...sa, xp: 500 });
    expect(chargerSauvegarde(a.id).xp).toBe(500);
    expect(chargerSauvegarde(b.id).xp).toBe(0);
    expect(listerComptes()).toHaveLength(2);
  });

  it('change le PIN et supprime un compte avec sa sauvegarde', async () => {
    const c = await creerCompte('Sali', '1234');
    await changerPin(c.id, '1234', '4321');
    deconnecter();
    expect(await code(connecter('Sali', '1234'))).toBe('pin-faux');
    await connecter('Sali', '4321');
    await supprimerCompte(c.id, '4321');
    expect(listerComptes()).toHaveLength(0);
    expect(localStorage.getItem(`aes-lib.sauvegarde.${c.id}`)).toBeNull();
  });
});
