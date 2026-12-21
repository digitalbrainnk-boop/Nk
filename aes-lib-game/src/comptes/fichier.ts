// Export et import de la sauvegarde dans un fichier (.json) que le joueur
// peut garder ou envoyer sur un autre téléphone.
import { empreinteValide, type EmpreintePin } from './crypto';
import { validerSauvegarde, type Sauvegarde } from './sauvegarde';
import { SOLDATS } from '../escouade/soldats';

export const FORMAT = 'aes-lib-game-sauvegarde';
const TAILLE_MAX_PHOTO = 2_500_000; // caractères base64 par photo
const TAILLE_MAX_FICHIER = 20_000_000;

export interface FichierSauvegarde {
  format: typeof FORMAT;
  version: 1;
  exporteLe: string;
  compte: { pseudo: string; empreinte: EmpreintePin };
  sauvegarde: Sauvegarde;
  /** Photos des soldats en data URL (JPEG compressé). */
  photos: Record<string, string>;
}

export function construireExport(pseudo: string, empreinte: EmpreintePin, sauvegarde: Sauvegarde, photos: Record<string, string>): string {
  const f: FichierSauvegarde = { format: FORMAT, version: 1, exporteLe: new Date().toISOString(), compte: { pseudo, empreinte }, sauvegarde, photos };
  return JSON.stringify(f);
}

export interface ImportLu {
  pseudo: string | null;
  empreinte: EmpreintePin | null;
  sauvegarde: Sauvegarde;
  photos: Record<string, string>;
}

export function lireImport(texte: string): ImportLu {
  if (texte.length > TAILLE_MAX_FICHIER) throw new Error('Fichier trop gros pour être une sauvegarde.');
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new Error("Ce fichier n'est pas lisible (JSON invalide).");
  }
  if (typeof brut !== 'object' || brut === null) throw new Error("Ce fichier n'est pas une sauvegarde AES LIB GAME.");
  const f = brut as Record<string, unknown>;
  if (f.format !== FORMAT || f.version !== 1) throw new Error("Ce fichier n'est pas une sauvegarde AES LIB GAME.");
  const sauvegarde = validerSauvegarde(f.sauvegarde);
  const compte = (typeof f.compte === 'object' && f.compte !== null ? f.compte : {}) as Record<string, unknown>;
  const photos: Record<string, string> = {};
  if (typeof f.photos === 'object' && f.photos !== null) {
    for (const [id, url] of Object.entries(f.photos as Record<string, unknown>)) {
      if (
        SOLDATS.some((s) => s.id === id) &&
        typeof url === 'string' &&
        url.length < TAILLE_MAX_PHOTO &&
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
      ) {
        photos[id] = url;
      }
    }
  }
  return {
    pseudo: typeof compte.pseudo === 'string' ? compte.pseudo : null,
    empreinte: empreinteValide(compte.empreinte) ? compte.empreinte : null,
    sauvegarde,
    photos,
  };
}

export function nomFichierExport(pseudo: string, date = new Date()): string {
  const propre = pseudo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 20) || 'joueur';
  return `aes-lib-game-${propre}-${date.toISOString().slice(0, 10)}.json`;
}
