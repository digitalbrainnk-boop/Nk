// Bruitages du combat, synthétisés en direct (Web Audio) : tirs, explosions,
// rechargement, impacts, pas, vent. Création originale, aucun fichier audio.
import { contexteAudio, volumeEffetsActuel } from './audio';

let bruitBlanc: AudioBuffer | null = null;
let sortie: GainNode | null = null;
let vent: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let dernierPas = 0;

function prepare(): AudioContext | null {
  const c = contexteAudio();
  if (!c) return null;
  if (!bruitBlanc) {
    bruitBlanc = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = bruitBlanc.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (!sortie) {
    sortie = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    sortie.connect(comp).connect(c.destination);
  }
  sortie.gain.value = volumeEffetsActuel();
  return c;
}

interface Spatial {
  /** -1 (gauche) à 1 (droite). */
  pan?: number;
  /** Distance en mètres (atténuation). */
  distance?: number;
}

function attenuation(d = 0) {
  return 1 / (1 + d * 0.06);
}

function bus(c: AudioContext, s: Spatial, gain: number): AudioNode {
  const g = c.createGain();
  g.gain.value = gain * attenuation(s.distance);
  if (s.pan !== undefined && c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, s.pan));
    g.connect(p).connect(sortie!);
  } else g.connect(sortie!);
  return g;
}

function bruit(c: AudioContext, dest: AudioNode, t: number, duree: number, freq: number, type: BiquadFilterType, gain: number, q = 0.8, decroissance = 3) {
  const src = c.createBufferSource();
  src.buffer = bruitBlanc;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + duree);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 1.5, duree + 0.05);
  void decroissance;
}

function ton(c: AudioContext, dest: AudioNode, t: number, f0: number, f1: number, duree: number, gain: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + duree);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + duree + 0.02);
}

const PROFILS: Record<string, { freq: number; duree: number; grave: number; gain: number }> = {
  pistolet: { freq: 2600, duree: 0.12, grave: 160, gain: 0.5 },
  'fusil-assaut': { freq: 1900, duree: 0.16, grave: 120, gain: 0.55 },
  'fusil-pompe': { freq: 1100, duree: 0.32, grave: 80, gain: 0.8 },
  sniper: { freq: 2300, duree: 0.45, grave: 70, gain: 0.85 },
  mitrailleuse: { freq: 1600, duree: 0.17, grave: 100, gain: 0.55 },
  'lance-roquettes': { freq: 700, duree: 0.6, grave: 60, gain: 0.6 },
  ennemi: { freq: 1500, duree: 0.15, grave: 110, gain: 0.45 },
};

export function sonTir(categorie: string, s: Spatial = {}, silencieux = false) {
  const c = prepare();
  if (!c || volumeEffetsActuel() <= 0) return;
  const p = PROFILS[categorie] ?? PROFILS['fusil-assaut'];
  const t = c.currentTime;
  const d = bus(c, s, silencieux ? 0.35 : 1);
  if (silencieux) {
    bruit(c, d, t, 0.08, 900, 'bandpass', 0.5, 1.5);
    return;
  }
  bruit(c, d, t, p.duree, p.freq, 'lowpass', p.gain);
  bruit(c, d, t, p.duree * 0.4, 5200, 'highpass', p.gain * 0.35);
  ton(c, d, t, p.grave * 2, p.grave * 0.5, p.duree * 0.9, p.gain * 0.9);
  if ((s.distance ?? 0) > 30) bruit(c, d, t + 0.05, p.duree * 2, 500, 'lowpass', p.gain * 0.25);
}

export function sonExplosion(s: Spatial = {}) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, s, 1.2);
  bruit(c, d, t, 1.4, 380, 'lowpass', 1.0, 0.7);
  bruit(c, d, t, 0.25, 2400, 'bandpass', 0.4);
  ton(c, d, t, 90, 28, 1.1, 1.0);
}

export function sonRechargement() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.6);
  bruit(c, d, t, 0.05, 3200, 'bandpass', 0.5, 3);
  bruit(c, d, t + 0.35, 0.06, 2200, 'bandpass', 0.6, 3);
  bruit(c, d, t + 0.7, 0.07, 2800, 'bandpass', 0.7, 3);
}

export function sonVide() {
  const c = prepare();
  if (!c) return;
  bruit(c, bus(c, {}, 0.5), c.currentTime, 0.03, 3800, 'bandpass', 0.6, 4);
}

export function sonToucheEnnemi(tete = false) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.35);
  ton(c, d, t, tete ? 1900 : 1300, tete ? 1700 : 1150, 0.06, 0.5, 'square');
}

export function sonImpact(s: Spatial = {}) {
  const c = prepare();
  if (!c) return;
  bruit(c, bus(c, s, 0.25), c.currentTime, 0.06, 3000 + Math.random() * 2000, 'bandpass', 0.5, 2);
}

export function sonDegats() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.7);
  ton(c, d, t, 140, 60, 0.18, 0.8);
  bruit(c, d, t, 0.1, 700, 'lowpass', 0.4);
}

export function sonPas(vitesse: number) {
  const c = prepare();
  if (!c) return;
  const intervalle = vitesse > 5 ? 0.3 : 0.45;
  if (c.currentTime - dernierPas < intervalle) return;
  dernierPas = c.currentTime;
  bruit(c, bus(c, {}, 0.12), c.currentTime, 0.07, 500 + Math.random() * 200, 'lowpass', 0.6);
}

export function sonLancer() {
  const c = prepare();
  if (!c) return;
  bruit(c, bus(c, {}, 0.3), c.currentTime, 0.18, 1200, 'bandpass', 0.4, 0.6);
}

export function sonCompetence() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.4);
  [523.25, 659.25, 783.99].forEach((f, i) => ton(c, d, t + i * 0.07, f, f, 0.25, 0.4, 'triangle'));
}

export function sonObjectif() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.45);
  [392, 523.25, 659.25, 783.99].forEach((f, i) => ton(c, d, t + i * 0.1, f, f, 0.35, 0.45, 'triangle'));
}

export function sonMoteur(s: Spatial = {}) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, s, 0.35);
  ton(c, d, t, 70, 75, 0.4, 0.5, 'sawtooth');
}

/** Vent continu (harmattan, tempête) : intensité 0 à 1. */
export function demarrerVent(force: number) {
  const c = prepare();
  if (!c || vent || force <= 0) return;
  const source = c.createBufferSource();
  source.buffer = bruitBlanc;
  source.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 500 + force * 500;
  const gain = c.createGain();
  gain.gain.value = 0.05 + force * 0.12;
  source.connect(f).connect(gain).connect(sortie!);
  source.start();
  vent = { source, gain };
}

export function arreterVent() {
  if (!vent) return;
  try {
    vent.source.stop();
  } catch {
    /* déjà arrêté */
  }
  vent = null;
}
