// Musique des menus, composée et jouée en direct par le téléphone :
// djembé (tons graves et claqués), balafon (notes boisées) et kora
// (cordes pincées), sur une gamme pentatonique. Création originale.
import { contexteAudio, volumeMusiqueActuel } from './audio';

const TEMPO = 96;
const TEMPS = 60 / TEMPO / 2; // croches
// Rythme de djembé sur 16 croches : B = basse, T = ton, C = claqué, . = silence
const DJEMBE = 'B.TCB.TT.CB.T.CT';
// Gamme pentatonique (ré) pour le balafon et la kora
const GAMME = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
const BALAFON: (number | null)[] = [0, null, 2, 3, null, 2, 0, null, 4, null, 3, 2, null, 3, 4, null];
const KORA: number[][] = [
  [0, 4, 7, 4],
  [2, 5, 7, 5],
  [1, 4, 6, 4],
  [0, 3, 5, 7],
];

let minuterie: ReturnType<typeof setInterval> | null = null;
let prochain = 0;
let pas = 0;
let sortie: GainNode | null = null;

function bruitBref(c: AudioContext, t: number, freq: number, duree: number, gain: number) {
  const tampon = c.createBuffer(1, Math.floor(c.sampleRate * duree), c.sampleRate);
  const d = tampon.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const s = c.createBufferSource();
  s.buffer = tampon;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.value = gain;
  s.connect(f).connect(g).connect(sortie!);
  s.start(t);
}

function frappe(c: AudioContext, t: number, f0: number, f1: number, duree: number, gain: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + duree);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(sortie!);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function jouerPas(c: AudioContext, t: number, i: number) {
  const coup = DJEMBE[i % 16];
  if (coup === 'B') frappe(c, t, 110, 55, 0.35, 0.6);
  if (coup === 'T') {
    frappe(c, t, 260, 200, 0.15, 0.25);
    bruitBref(c, t, 1200, 0.06, 0.15);
  }
  if (coup === 'C') bruitBref(c, t, 3000, 0.08, 0.35);

  const b = BALAFON[i % 16];
  if (b !== null && Math.floor(i / 16) % 4 !== 3) {
    const f = GAMME[b] * 2;
    frappe(c, t, f, f, 0.28, 0.12, 'triangle');
    frappe(c, t, f * 3.9, f * 3.9, 0.04, 0.03);
    bruitBref(c, t, f * 2, 0.02, 0.05);
  }
  if (i % 4 === 0) {
    const accord = KORA[Math.floor(i / 16) % 4];
    const n = accord[(i / 4) % 4];
    const f = GAMME[n];
    // corde pincée : fondamentale + harmoniques qui s'éteignent vite
    frappe(c, t, f, f * 0.998, 1.2, 0.08, 'triangle');
    frappe(c, t, f * 2, f * 2, 0.5, 0.03, 'sine');
  }
}

export function demarrerMusique() {
  const c = contexteAudio();
  if (!c || minuterie || volumeMusiqueActuel() <= 0) return;
  sortie = c.createGain();
  sortie.gain.value = 0.5 * volumeMusiqueActuel();
  sortie.connect(c.destination);
  prochain = c.currentTime + 0.1;
  pas = 0;
  minuterie = setInterval(() => {
    if (!sortie) return;
    sortie.gain.value = 0.5 * volumeMusiqueActuel();
    while (prochain < c.currentTime + 0.25) {
      jouerPas(c, prochain, pas++);
      prochain += TEMPS;
    }
  }, 60);
}

export function arreterMusique() {
  if (minuterie) clearInterval(minuterie);
  minuterie = null;
  if (sortie) {
    const s = sortie;
    s.gain.setTargetAtTime(0, s.context.currentTime, 0.1);
    setTimeout(() => s.disconnect(), 600);
  }
  sortie = null;
}

export const musiqueEnCours = () => minuterie !== null;
