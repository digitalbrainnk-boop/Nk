// Sons 100 % originaux, fabriqués en direct par le téléphone (Web Audio) :
// aucun fichier audio externe, rien à télécharger.

let ctx: AudioContext | null = null;
let volumeEffets = 0.8;
let volumeMusique = 0.6;
let vibrationsActives = true;

export function contexteAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  ctx ??= new C();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function reglerSons(r: { volumeEffets: number; volumeMusique: number; vibrations: boolean; muet?: boolean }) {
  volumeEffets = r.muet ? 0 : r.volumeEffets;
  volumeMusique = r.muet ? 0 : r.volumeMusique;
  vibrationsActives = r.vibrations;
}
export const volumeMusiqueActuel = () => volumeMusique;
export const volumeEffetsActuel = () => volumeEffets;

export function vibrer(motif: number | number[]) {
  if (!vibrationsActives || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(motif);
  } catch {
    /* certains navigateurs refusent */
  }
}

function note(freq: number, debut: number, duree: number, type: OscillatorType, gain: number, sortie?: AudioNode) {
  const c = contexteAudio();
  if (!c || volumeEffets <= 0) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, debut);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * volumeEffets), debut + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  o.connect(g).connect(sortie ?? c.destination);
  o.start(debut);
  o.stop(debut + duree + 0.02);
}

export function sonClic() {
  const c = contexteAudio();
  if (!c) return;
  note(880, c.currentTime, 0.06, 'triangle', 0.15);
}

export function sonErreur() {
  const c = contexteAudio();
  if (!c) return;
  note(220, c.currentTime, 0.12, 'square', 0.12);
  note(165, c.currentTime + 0.12, 0.18, 'square', 0.12);
  vibrer([60, 40, 60]);
}

/** Bip radio + souffle, pour les messages du QG. */
export function sonRadio() {
  const c = contexteAudio();
  if (!c || volumeEffets <= 0) return;
  const t = c.currentTime;
  const tampon = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate);
  const d = tampon.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const bruit = c.createBufferSource();
  bruit.buffer = tampon;
  const filtre = c.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.value = 1800;
  const g = c.createGain();
  g.gain.value = 0.08 * volumeEffets;
  bruit.connect(filtre).connect(g).connect(c.destination);
  bruit.start(t);
  note(1320, t + 0.02, 0.08, 'sine', 0.18);
  note(990, t + 0.12, 0.1, 'sine', 0.18);
  vibrer(30);
}

/** Petit air de balafon (gamme pentatonique) pour un déblocage. */
export function sonDeblocage() {
  const c = contexteAudio();
  if (!c) return;
  const t = c.currentTime;
  [392, 440, 523.25, 587.33, 783.99].forEach((f, i) => {
    note(f, t + i * 0.09, 0.35, 'triangle', 0.22);
    note(f * 4, t + i * 0.09, 0.05, 'sine', 0.05);
  });
  vibrer([40, 60, 80]);
}
