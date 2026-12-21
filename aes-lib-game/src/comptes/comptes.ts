// Comptes joueurs locaux : plusieurs comptes par téléphone, chacun avec sa
// sauvegarde séparée. Pseudo (2 caractères min.) + code PIN (4 caractères min.).
import { hacherPin, verifierPin, empreinteValide, type EmpreintePin } from './crypto';
import { lireJSON, ecrireJSON } from './stockage';
import { enregistrerSauvegarde, sauvegardeParDefaut, supprimerSauvegarde, type Sauvegarde } from './sauvegarde';

export interface Compte {
  id: string;
  pseudo: string;
  empreinte: EmpreintePin;
  creeLe: string;
  dernierAcces: string;
}

interface Registre {
  version: 1;
  comptes: Compte[];
  actif: string | null;
  /** Essais de PIN ratés, pour bloquer les tentatives répétées. */
  echecs: Record<string, { nombre: number; bloqueJusqua: number }>;
}

export type CodeErreurCompte =
  | 'pseudo-court'
  | 'pseudo-long'
  | 'pseudo-caracteres'
  | 'pseudo-pris'
  | 'pin-court'
  | 'pin-long'
  | 'inconnu'
  | 'pin-faux'
  | 'bloque';

export class ErreurCompte extends Error {
  constructor(
    public code: CodeErreurCompte,
    message: string,
  ) {
    super(message);
  }
}

const CLE = 'aes-lib.registre';
export const PSEUDO_MIN = 2;
export const PSEUDO_MAX = 20;
export const PIN_MIN = 4;
export const PIN_MAX = 32;
const ESSAIS_AVANT_BLOCAGE = 5;

function lireRegistre(): Registre {
  const r = lireJSON<Registre>(CLE);
  if (!r || r.version !== 1 || !Array.isArray(r.comptes)) return { version: 1, comptes: [], actif: null, echecs: {} };
  return { ...r, echecs: r.echecs ?? {} };
}

function ecrireRegistre(r: Registre) {
  ecrireJSON(CLE, r);
}

const normaliser = (p: string) => p.trim().replace(/\s+/g, ' ');
const cleComparaison = (p: string) => normaliser(p).toLocaleLowerCase('fr');

export function validerPseudo(pseudo: string): string {
  const p = normaliser(pseudo);
  if ([...p].length < PSEUDO_MIN) throw new ErreurCompte('pseudo-court', `Le pseudo doit avoir au moins ${PSEUDO_MIN} caractères.`);
  if ([...p].length > PSEUDO_MAX) throw new ErreurCompte('pseudo-long', `Le pseudo doit avoir au plus ${PSEUDO_MAX} caractères.`);
  if (!/^[\p{L}\p{N} _.'-]+$/u.test(p)) {
    throw new ErreurCompte('pseudo-caracteres', 'Utilise seulement des lettres, des chiffres, des espaces et - _ . \'');
  }
  return p;
}

export function validerPin(pin: string): void {
  if ([...pin].length < PIN_MIN) throw new ErreurCompte('pin-court', `Le code PIN doit avoir au moins ${PIN_MIN} caractères.`);
  if ([...pin].length > PIN_MAX) throw new ErreurCompte('pin-long', `Le code PIN doit avoir au plus ${PIN_MAX} caractères.`);
}

function nouvelId(): string {
  const o = new Uint8Array(8);
  globalThis.crypto.getRandomValues(o);
  return 'c' + [...o].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function listerComptes(): { id: string; pseudo: string; dernierAcces: string }[] {
  return lireRegistre()
    .comptes.map(({ id, pseudo, dernierAcces }) => ({ id, pseudo, dernierAcces }))
    .sort((a, b) => b.dernierAcces.localeCompare(a.dernierAcces));
}

export function compteActif(): Compte | null {
  const r = lireRegistre();
  return r.comptes.find((c) => c.id === r.actif) ?? null;
}

export async function creerCompte(pseudo: string, pin: string, sauvegarde?: Sauvegarde): Promise<Compte> {
  const p = validerPseudo(pseudo);
  validerPin(pin);
  const r = lireRegistre();
  if (r.comptes.some((c) => cleComparaison(c.pseudo) === cleComparaison(p))) {
    throw new ErreurCompte('pseudo-pris', 'Ce pseudo existe déjà sur ce téléphone.');
  }
  const maintenant = new Date().toISOString();
  const compte: Compte = { id: nouvelId(), pseudo: p, empreinte: await hacherPin(pin), creeLe: maintenant, dernierAcces: maintenant };
  enregistrerSauvegarde(compte.id, sauvegarde ?? sauvegardeParDefaut());
  const r2 = lireRegistre();
  r2.comptes.push(compte);
  r2.actif = compte.id;
  ecrireRegistre(r2);
  return compte;
}

/** Ajoute un compte venant d'un fichier exporté (son empreinte de PIN est conservée). */
export function ajouterCompteImporte(pseudo: string, empreinte: unknown, sauvegarde: Sauvegarde): Compte {
  const p = validerPseudo(pseudo);
  if (!empreinteValide(empreinte)) throw new Error('Le fichier ne contient pas de code PIN valide.');
  const r = lireRegistre();
  if (r.comptes.some((c) => cleComparaison(c.pseudo) === cleComparaison(p))) {
    throw new ErreurCompte('pseudo-pris', 'Un compte avec ce pseudo existe déjà sur ce téléphone.');
  }
  const maintenant = new Date().toISOString();
  const compte: Compte = { id: nouvelId(), pseudo: p, empreinte, creeLe: maintenant, dernierAcces: maintenant };
  enregistrerSauvegarde(compte.id, sauvegarde);
  r.comptes.push(compte);
  ecrireRegistre(r);
  return compte;
}

function trouver(r: Registre, pseudoOuId: string): Compte | undefined {
  return r.comptes.find((c) => c.id === pseudoOuId) ?? r.comptes.find((c) => cleComparaison(c.pseudo) === cleComparaison(pseudoOuId));
}

async function controlerPin(r: Registre, compte: Compte, pin: string, maintenant: number): Promise<void> {
  const e = r.echecs[compte.id];
  if (e && e.bloqueJusqua > maintenant) {
    const s = Math.ceil((e.bloqueJusqua - maintenant) / 1000);
    throw new ErreurCompte('bloque', `Trop d'essais. Réessaie dans ${s} seconde${s > 1 ? 's' : ''}.`);
  }
  const ok = await verifierPin(pin, compte.empreinte);
  const r2 = lireRegistre();
  if (!ok) {
    const n = (r2.echecs[compte.id]?.nombre ?? 0) + 1;
    const blocage = n >= ESSAIS_AVANT_BLOCAGE ? 30_000 * 2 ** (n - ESSAIS_AVANT_BLOCAGE) : 0;
    r2.echecs[compte.id] = { nombre: n, bloqueJusqua: blocage ? maintenant + Math.min(blocage, 15 * 60_000) : 0 };
    ecrireRegistre(r2);
    throw new ErreurCompte('pin-faux', 'Code PIN incorrect.');
  }
  delete r2.echecs[compte.id];
  ecrireRegistre(r2);
}

export async function connecter(pseudoOuId: string, pin: string, maintenant = Date.now()): Promise<Compte> {
  const r = lireRegistre();
  const compte = trouver(r, pseudoOuId);
  if (!compte) throw new ErreurCompte('inconnu', 'Aucun compte avec ce pseudo sur ce téléphone.');
  await controlerPin(r, compte, pin, maintenant);
  const r2 = lireRegistre();
  const c = r2.comptes.find((x) => x.id === compte.id)!;
  c.dernierAcces = new Date(maintenant).toISOString();
  r2.actif = c.id;
  ecrireRegistre(r2);
  return c;
}

export function deconnecter(): void {
  const r = lireRegistre();
  r.actif = null;
  ecrireRegistre(r);
}

export async function changerPin(id: string, ancien: string, nouveau: string): Promise<void> {
  validerPin(nouveau);
  const r = lireRegistre();
  const compte = trouver(r, id);
  if (!compte) throw new ErreurCompte('inconnu', 'Compte introuvable.');
  await controlerPin(r, compte, ancien, Date.now());
  const r2 = lireRegistre();
  const c = r2.comptes.find((x) => x.id === id)!;
  c.empreinte = await hacherPin(nouveau);
  ecrireRegistre(r2);
}

/** Supprime un compte et sa sauvegarde (le PIN est redemandé). */
export async function supprimerCompte(id: string, pin: string): Promise<void> {
  const r = lireRegistre();
  const compte = trouver(r, id);
  if (!compte) throw new ErreurCompte('inconnu', 'Compte introuvable.');
  await controlerPin(r, compte, pin, Date.now());
  const r2 = lireRegistre();
  r2.comptes = r2.comptes.filter((c) => c.id !== id);
  delete r2.echecs[id];
  if (r2.actif === id) r2.actif = null;
  ecrireRegistre(r2);
  supprimerSauvegarde(id);
}

export function compteParId(id: string): Compte | null {
  return lireRegistre().comptes.find((c) => c.id === id) ?? null;
}
