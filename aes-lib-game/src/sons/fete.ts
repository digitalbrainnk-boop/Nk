// Musique de fête à la base : djembé (basse, tonique, claqué), shaker et balafon,
// synthétisés en direct (Web Audio). Rythme original, aucun fichier audio.
import { contexteAudio, volumeEffetsActuel } from './audio';

let bruit: AudioBuffer | null = null;

function bruitBlanc(c: AudioContext) {
  if (!bruit) {
    bruit = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return bruit;
}

function frappe(c: AudioContext, sortie: AudioNode, t: number, f: number, duree: number, gain: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(f * 1.8, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  o.connect(g).connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function souffle(c: AudioContext, sortie: AudioNode, t: number, duree: number, freq: number, gain: number) {
  const s = c.createBufferSource();
  s.buffer = bruitBlanc(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  s.connect(f).connect(g).connect(sortie);
  s.start(t, Math.random() * 0.5);
  s.stop(t + duree + 0.02);
}

function lame(c: AudioContext, sortie: AudioNode, t: number, f: number, gain: number) {
  for (const [mult, type, g0] of [[1, 'sine', gain], [4, 'triangle', gain * 0.25]] as const) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f * mult;
    const g = c.createGain();
    g.gain.setValueAtTime(g0, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (mult === 1 ? 0.45 : 0.12));
    o.connect(g).connect(sortie);
    o.start(t);
    o.stop(t + 0.5);
  }
}

/** Joue environ `duree` secondes de musique ; renvoie une fonction qui l'arrête. */
export function jouerFete(duree = 9): () => void {
  const c = contexteAudio();
  if (!c) return () => {};
  const sortie = c.createGain();
  sortie.gain.value = 0.55 * volumeEffetsActuel();
  sortie.connect(c.destination);
  const t0 = c.currentTime + 0.06;
  const croche = 60 / 116 / 2;
  // B = basse, T = tonique, S = claqué, . = silence (16 croches)
  const djembe = 'B..TS.TSB.TTS.T.';
  const accomp = 'T.T..T.T.T.T..T.';
  // balafon : gamme pentatonique (demi-tons depuis sol)
  const melodie = [0, 3, 5, 7, 10, 7, 5, 3, 0, 5, 7, 10, 12, 10, 7, 5];
  for (let i = 0; i * croche < duree; i++) {
    const t = t0 + i * croche;
    const k = djembe[i % 16];
    if (k === 'B') frappe(c, sortie, t, 72, 0.38, 0.9);
    if (k === 'T') frappe(c, sortie, t, 190, 0.16, 0.5);
    if (k === 'S') souffle(c, sortie, t, 0.07, 2400, 0.7);
    if (accomp[i % 16] === 'T') frappe(c, sortie, t, 120, 0.12, 0.25);
    souffle(c, sortie, t, 0.05, 6500, i % 2 ? 0.12 : 0.22);
    if (i % 2 === 0) lame(c, sortie, t, 392 * Math.pow(2, melodie[(i / 2) % 16] / 12), 0.22);
  }
  let arrete = false;
  return () => {
    if (arrete) return;
    arrete = true;
    sortie.gain.cancelScheduledValues(c.currentTime);
    sortie.gain.setTargetAtTime(0, c.currentTime, 0.08);
    window.setTimeout(() => sortie.disconnect(), 600);
  };
}
