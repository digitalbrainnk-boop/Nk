// Répliques radio. Le français est la langue principale ; quelques répliques
// sont en mooré (mos), bambara (bm) et haoussa (ha), toujours sous-titrées.
// ⚠️ À faire vérifier par des locuteurs natifs avant la version finale.
import type { EntreeRadio } from '../campagne/types';

export interface Replique {
  code: 'mos' | 'bm' | 'ha';
  langue: string;
  texte: string;
  traduction: string;
}

export const REPLIQUES: Replique[] = [
  { code: 'mos', langue: 'Mooré', texte: 'Ne y yibeogo !', traduction: 'Bonjour ! (le matin)' },
  { code: 'mos', langue: 'Mooré', texte: 'Barka !', traduction: 'Merci !' },
  { code: 'mos', langue: 'Mooré', texte: 'Laafi bala.', traduction: 'Tout va bien (la paix seulement).' },
  { code: 'bm', langue: 'Bambara', texte: 'Aw ni ce !', traduction: 'Salut à vous tous ! / Merci à vous !' },
  { code: 'bm', langue: 'Bambara', texte: 'I ka kɛnɛ wa ?', traduction: 'Tu vas bien ?' },
  { code: 'bm', langue: 'Bambara', texte: 'An ka taa !', traduction: 'Allons-y !' },
  { code: 'ha', langue: 'Haoussa', texte: 'Sannu !', traduction: 'Salut !' },
  { code: 'ha', langue: 'Haoussa', texte: 'Mu tafi !', traduction: 'Allons-y !' },
  { code: 'ha', langue: 'Haoussa', texte: 'Na gode.', traduction: 'Merci.' },
  { code: 'ha', langue: 'Haoussa', texte: 'Yi hankali !', traduction: 'Faites attention !' },
];

const LANGUE_PAR_PAYS: Record<string, Replique['code']> = { bf: 'mos', mali: 'bm', niger: 'ha' };

/** Une réplique locale adaptée au pays (aucune pour le Soudan). */
export function repliquePour(pays: string, indice: number): Replique | undefined {
  const code = LANGUE_PAR_PAYS[pays];
  if (!code) return undefined;
  const liste = REPLIQUES.filter((r) => r.code === code);
  return liste[Math.abs(indice) % liste.length];
}

export function messageRadio(texte: string, date: Date, pays?: string, indice = 0): EntreeRadio {
  const r = pays ? repliquePour(pays, indice) : undefined;
  return {
    date: date.toISOString(),
    texte,
    ...(r ? { langue: { code: r.code, texte: `${r.texte} (${r.traduction})` } } : {}),
  };
}
