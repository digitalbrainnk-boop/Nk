// Photos des soldats importées par le joueur : gardées dans IndexedDB,
// sur le téléphone uniquement, séparées par compte.

const BASE = 'aes-lib-game';
const MAGASIN = 'photos';
let promesseBase: Promise<IDBDatabase> | null = null;
const memoire = new Map<string, Blob>(); // secours si IndexedDB est indisponible

function ouvrir(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB indisponible'));
  promesseBase ??= new Promise((ok, ko) => {
    const req = indexedDB.open(BASE, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(MAGASIN)) req.result.createObjectStore(MAGASIN);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => {
      promesseBase = null;
      ko(req.error);
    };
  });
  return promesseBase;
}

const cle = (compteId: string, soldatId: string) => `${compteId}:${soldatId}`;

async function transaction<T>(mode: IDBTransactionMode, action: (m: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  return new Promise((ok, ko) => {
    const tx = db.transaction(MAGASIN, mode);
    const req = action(tx.objectStore(MAGASIN));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = () => ko(tx.error);
    tx.onabort = () => ko(tx.error);
  });
}

export async function lirePhoto(compteId: string, soldatId: string): Promise<Blob | null> {
  try {
    const r = await transaction('readonly', (m) => m.get(cle(compteId, soldatId)) as IDBRequest<Blob | undefined>);
    return r ?? null;
  } catch {
    return memoire.get(cle(compteId, soldatId)) ?? null;
  }
}

export async function ecrirePhoto(compteId: string, soldatId: string, photo: Blob): Promise<void> {
  try {
    await transaction('readwrite', (m) => m.put(photo, cle(compteId, soldatId)));
  } catch {
    memoire.set(cle(compteId, soldatId), photo);
  }
}

export async function supprimerPhoto(compteId: string, soldatId: string): Promise<void> {
  memoire.delete(cle(compteId, soldatId));
  try {
    await transaction('readwrite', (m) => m.delete(cle(compteId, soldatId)));
  } catch {
    /* rien */
  }
}

export async function photosDuCompte(compteId: string): Promise<Record<string, Blob>> {
  const out: Record<string, Blob> = {};
  for (const [k, v] of memoire) if (k.startsWith(compteId + ':')) out[k.slice(compteId.length + 1)] = v;
  try {
    const db = await ouvrir();
    await new Promise<void>((ok, ko) => {
      const tx = db.transaction(MAGASIN, 'readonly');
      const req = tx.objectStore(MAGASIN).openCursor(IDBKeyRange.bound(compteId + ':', compteId + ':\uffff'));
      req.onsuccess = () => {
        const c = req.result;
        if (c) {
          out[String(c.key).slice(compteId.length + 1)] = c.value as Blob;
          c.continue();
        }
      };
      tx.oncomplete = () => ok();
      tx.onerror = () => ko(tx.error);
    });
  } catch {
    /* on garde ce qui est en mémoire */
  }
  return out;
}

export async function supprimerPhotosCompte(compteId: string): Promise<void> {
  const photos = await photosDuCompte(compteId);
  await Promise.all(Object.keys(photos).map((s) => supprimerPhoto(compteId, s)));
}

// ---------- conversions pour l'export dans un fichier ----------
export function blobVersDataUrl(b: Blob): Promise<string> {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(r.error);
    r.readAsDataURL(b);
  });
}

export function dataUrlVersBlob(url: string): Blob {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!m) throw new Error('Image invalide dans la sauvegarde.');
  const bin = atob(m[2]);
  const octets = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
  return new Blob([octets], { type: m[1] });
}
