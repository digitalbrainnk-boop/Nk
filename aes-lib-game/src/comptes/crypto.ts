// Le code PIN n'est JAMAIS stocké : on garde seulement une empreinte
// PBKDF2-SHA256 avec un sel aléatoire propre à chaque compte (Web Crypto).

export const ITERATIONS_PIN = 120_000;

export interface EmpreintePin {
  algo: 'PBKDF2-SHA256';
  iterations: number;
  sel: string; // base64
  hash: string; // base64
}

function versBase64(octets: Uint8Array): string {
  let s = '';
  for (const o of octets) s += String.fromCharCode(o);
  return btoa(s);
}

function depuisBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Chiffrement indisponible : ouvre le jeu en HTTPS ou depuis l\'application installée.');
  }
  return globalThis.crypto.subtle;
}

async function deriver(pin: string, sel: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const cle = await subtle().importKey('raw', new TextEncoder().encode(pin.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations }, cle, 256);
  return new Uint8Array(bits);
}

export async function hacherPin(pin: string, iterations = ITERATIONS_PIN): Promise<EmpreintePin> {
  const sel = new Uint8Array(16);
  globalThis.crypto.getRandomValues(sel);
  const hash = await deriver(pin, sel, iterations);
  return { algo: 'PBKDF2-SHA256', iterations, sel: versBase64(sel), hash: versBase64(hash) };
}

/** Comparaison en temps constant pour ne rien révéler par la durée. */
function egaux(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifierPin(pin: string, e: EmpreintePin): Promise<boolean> {
  const calcule = await deriver(pin, depuisBase64(e.sel), e.iterations);
  return egaux(calcule, depuisBase64(e.hash));
}

export function empreinteValide(e: unknown): e is EmpreintePin {
  if (typeof e !== 'object' || e === null) return false;
  const x = e as Record<string, unknown>;
  return (
    x.algo === 'PBKDF2-SHA256' &&
    typeof x.iterations === 'number' &&
    x.iterations >= 10_000 &&
    x.iterations <= 5_000_000 &&
    typeof x.sel === 'string' &&
    /^[A-Za-z0-9+/=]{16,64}$/.test(x.sel) &&
    typeof x.hash === 'string' &&
    /^[A-Za-z0-9+/=]{40,64}$/.test(x.hash)
  );
}
