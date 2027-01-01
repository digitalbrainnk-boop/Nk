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
  /** Mitrailleuse lourde de tourelle : plus grave, plus longue. */
  lourde: { freq: 1050, duree: 0.3, grave: 62, gain: 0.82 },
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

// ---------- objets, soutiens, moto, animaux ----------

/** Ouverture d'un coffre : grincement du bois puis petit carillon (plus brillant pour l'or). */
export function sonCoffre(rarete: 'bronze' | 'argent' | 'or') {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.5);
  bruit(c, d, t, 0.25, 600, 'bandpass', 0.25, 4);
  const notes = rarete === 'or' ? [880, 1108, 1318, 1760] : rarete === 'argent' ? [784, 988, 1175] : [659, 831];
  notes.forEach((f, i) => ton(c, d, t + 0.18 + i * 0.09, f, f, 0.5, 0.18, 'triangle'));
}

/** Ramassage (munitions, arme). */
export function sonRamasser() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.45);
  bruit(c, d, t, 0.05, 3000, 'highpass', 0.4);
  ton(c, d, t + 0.04, 900, 1400, 0.08, 0.2, 'square');
  bruit(c, d, t + 0.12, 0.06, 2200, 'bandpass', 0.35, 3);
}

/** Sifflement d'un missile qui arrive. */
export function sonSifflement(s: Spatial = {}) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, s, 0.4);
  ton(c, d, t, 2400, 600, 1.1, 0.12, 'sine');
  bruit(c, d, t, 1.1, 1800, 'bandpass', 0.08, 6);
}

/** Avion de transport qui passe au-dessus (grondement qui enfle puis s'éloigne). */
/** Passage d'un avion de chasse : grondement qui enfle, sifflement des réacteurs, puis s'éloigne. */
export function sonChasseur(duree = 6) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * volumeEffetsActuel(), t + duree * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  g.connect(sortie!);
  const src = c.createBufferSource();
  src.buffer = bruitBlanc;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(2600, t + duree * 0.5);
  f.frequency.exponentialRampToValueAtTime(350, t + duree);
  src.connect(f).connect(g);
  src.start(t);
  src.stop(t + duree + 0.1);
  // sifflement des turbines (effet Doppler : aigu puis grave)
  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(1500, t);
  o.frequency.linearRampToValueAtTime(1250, t + duree * 0.5);
  o.frequency.linearRampToValueAtTime(700, t + duree);
  const og = c.createGain();
  og.gain.value = 0.025;
  const of = c.createBiquadFilter();
  of.type = 'bandpass';
  of.frequency.value = 1200;
  o.connect(of).connect(og).connect(g);
  o.start(t);
  o.stop(t + duree + 0.1);
}

export function sonAvion(duree = 7) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + duree * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  g.connect(sortie!);
  const src = c.createBufferSource();
  src.buffer = bruitBlanc;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 380;
  src.connect(f).connect(g);
  src.start(t);
  src.stop(t + duree + 0.1);
  for (const fr of [62, 93, 124]) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(fr * 1.04, t);
    o.frequency.linearRampToValueAtTime(fr * 0.96, t + duree);
    const og = c.createGain();
    og.gain.value = 0.05;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + duree + 0.1);
  }
}

/** Radio de la base (bip court avant un appel de soutien). */
export function sonAppelSoutien() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.35);
  ton(c, d, t, 1200, 1200, 0.07, 0.25, 'square');
  ton(c, d, t + 0.11, 1600, 1600, 0.07, 0.25, 'square');
}

/** Moteur de moto continu : vitesse 0 (ralenti) à 1 (plein gaz). */
let moteurMoto: { o1: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode } | null = null;
export function demarrerMoto() {
  const c = prepare();
  if (!c || moteurMoto) return;
  const g = c.createGain();
  g.gain.value = 0.0001;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 600;
  const o1 = c.createOscillator();
  o1.type = 'sawtooth';
  o1.frequency.value = 38;
  const o2 = c.createOscillator();
  o2.type = 'square';
  o2.frequency.value = 76;
  const g2 = c.createGain();
  g2.gain.value = 0.35;
  o1.connect(f);
  o2.connect(g2).connect(f);
  f.connect(g).connect(sortie!);
  o1.start();
  o2.start();
  g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.3);
  moteurMoto = { o1, o2, g, f };
}
export function reglerMoto(regime: number) {
  const c = contexteAudio();
  if (!c || !moteurMoto) return;
  const r = Math.max(0, Math.min(1, regime));
  const t = c.currentTime;
  moteurMoto.o1.frequency.setTargetAtTime(38 + r * 95, t, 0.08);
  moteurMoto.o2.frequency.setTargetAtTime(76 + r * 190, t, 0.08);
  moteurMoto.f.frequency.setTargetAtTime(500 + r * 1600, t, 0.1);
  moteurMoto.g.gain.setTargetAtTime((0.14 + r * 0.12) * volumeEffetsActuel(), t, 0.1);
}
export function arreterMoto() {
  const c = contexteAudio();
  if (!c || !moteurMoto) return;
  const m = moteurMoto;
  moteurMoto = null;
  m.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
  setTimeout(() => {
    try {
      m.o1.stop();
      m.o2.stop();
    } catch {
      /* déjà arrêté */
    }
  }, 600);
}

/** Cris d'animaux (chèvre, mouton, poule, âne, vache), synthétisés. */
export function sonAnimal(espece: 'chevre' | 'mouton' | 'poule' | 'ane' | 'vache', s: Spatial = {}) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, s, 0.25);
  const vibrato = (f0: number, f1: number, duree: number, freqVib: number, type: OscillatorType, gain: number, debut = 0) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t + debut);
    o.frequency.linearRampToValueAtTime(f1, t + debut + duree);
    const lfo = c.createOscillator();
    lfo.frequency.value = freqVib;
    const lg = c.createGain();
    lg.gain.value = f0 * 0.06;
    lfo.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = f0 * 3;
    f.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t + debut);
    g.gain.exponentialRampToValueAtTime(gain, t + debut + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0008, t + debut + duree);
    o.connect(f).connect(g).connect(d);
    o.start(t + debut);
    lfo.start(t + debut);
    o.stop(t + debut + duree + 0.05);
    lfo.stop(t + debut + duree + 0.05);
  };
  if (espece === 'chevre') vibrato(420, 380, 0.55, 22, 'sawtooth', 0.3);
  else if (espece === 'mouton') vibrato(260, 230, 0.7, 14, 'sawtooth', 0.3);
  else if (espece === 'poule') for (let i = 0; i < 3; i++) vibrato(900 + i * 60, 700, 0.09, 40, 'square', 0.18, i * 0.13);
  else if (espece === 'ane') {
    vibrato(520, 480, 0.35, 8, 'sawtooth', 0.32);
    vibrato(180, 160, 0.45, 6, 'sawtooth', 0.32, 0.38);
  } else vibrato(130, 110, 1.1, 5, 'sawtooth', 0.35);
}

/** Porte de réfrigérateur : décollement du joint, puis léger ronronnement du moteur. */
export function sonFrigo(ouvre: boolean) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.4);
  if (ouvre) {
    bruit(c, d, t, 0.07, 700, 'lowpass', 0.5, 0.7, 5);
    ton(c, d, t + 0.05, 95, 92, 0.9, 0.06, 'sawtooth');
  } else {
    bruit(c, d, t, 0.09, 380, 'lowpass', 0.8, 0.7, 6);
    ton(c, d, t, 70, 45, 0.12, 0.25);
  }
}

/** Manger ou boire : bouchées ou gorgées. */
export function sonManger(boire: boolean) {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.35);
  for (let i = 0; i < 3; i++) {
    const ti = t + i * 0.32;
    if (boire) ton(c, d, ti, 260, 140, 0.16, 0.35);
    else bruit(c, d, ti, 0.08, 1800 + Math.random() * 600, 'bandpass', 0.5, 2.5, 4);
  }
}

/** Froissement de tissu (se changer, se coucher). */
export function sonTissu() {
  const c = prepare();
  if (!c) return;
  const t = c.currentTime;
  const d = bus(c, {}, 0.35);
  for (let i = 0; i < 4; i++) bruit(c, d, t + i * 0.14, 0.12, 2600 + Math.random() * 1500, 'bandpass', 0.35, 1.2, 2);
}
