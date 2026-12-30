// Musique des menus et de l'intro : « Patrie Debout », morceau orchestral
// original (cuivres, cordes, djembé, tambour d'aisselle, balafon), rangé dans
// le jeu (assets/audio/musique-menu.mp3) et joué en boucle.
// Si le fichier ne peut pas être lu, le téléphone joue à la place une
// musique composée en direct (djembé, balafon, kora sur gamme pentatonique).
import { contexteAudio, volumeMusiqueActuel } from './audio';

const FICHIER = './assets/audio/musique-menu.mp3';
/** Volume de base du morceau (il est déjà fort et mixé). */
const NIVEAU = 0.55;

let piste: HTMLAudioElement | null = null;
let pisteEnPanne = false;
/** Multiplicateur temporaire (voix off de l'intro par-dessus la musique). */
let attenuation = 1;
let fondu: ReturnType<typeof setInterval> | null = null;

function lirePiste(): HTMLAudioElement | null {
  if (pisteEnPanne || typeof Audio === 'undefined') return null;
  if (!piste) {
    piste = new Audio(FICHIER);
    piste.loop = true;
    piste.preload = 'auto';
    piste.addEventListener('error', () => {
      pisteEnPanne = true;
      piste = null;
    });
  }
  return piste;
}

const volumeVoulu = () => Math.max(0, Math.min(1, NIVEAU * volumeMusiqueActuel() * attenuation));

function arreterFondu() {
  if (fondu) clearInterval(fondu);
  fondu = null;
}

/** Amène doucement le volume de la piste vers sa valeur voulue. */
function ajusterVolume(duree = 0.6) {
  const p = piste;
  if (!p) return;
  arreterFondu();
  const cible = volumeVoulu();
  const depart = p.volume;
  const pas = Math.max(1, Math.round((duree * 1000) / 40));
  let i = 0;
  fondu = setInterval(() => {
    i++;
    p.volume = Math.max(0, Math.min(1, depart + ((cible - depart) * i) / pas));
    if (i >= pas) arreterFondu();
  }, 40);
}

/** Atténue (voix off) ou rétablit la musique : 1 = normal. */
export function attenuerMusique(facteur: number, duree = 0.6) {
  attenuation = facteur;
  if (piste && !piste.paused) ajusterVolume(duree);
  if (sortie) sortie.gain.setTargetAtTime(0.5 * volumeMusiqueActuel() * attenuation, sortie.context.currentTime, duree / 3);
}

/**
 * Lance la musique (sans effet si elle joue déjà ; le volume suit les réglages).
 * `depuis` : position de départ en secondes (`recaler` : même si elle joue déjà).
 * Renvoie false si le navigateur
 * refuse le son tant que le joueur n'a pas touché l'écran.
 */
export async function demarrerMusique(depuis?: number, recaler = false): Promise<boolean> {
  if (volumeMusiqueActuel() <= 0) return true;
  const p = lirePiste();
  if (!p) {
    demarrerSynthe();
    return true;
  }
  if (!p.paused) {
    if (recaler && depuis !== undefined) {
      try {
        p.currentTime = depuis;
      } catch {
        /* position impossible : on continue */
      }
    }
    ajusterVolume();
    return true;
  }
  if (depuis !== undefined) {
    try {
      p.currentTime = depuis;
    } catch {
      /* pas encore chargée : elle partira du début */
    }
  }
  p.volume = 0;
  try {
    await p.play();
    ajusterVolume(1.2);
    return true;
  } catch (e) {
    if ((e as DOMException)?.name === 'NotAllowedError') return false;
    pisteEnPanne = true;
    piste = null;
    demarrerSynthe();
    return true;
  }
}

export function arreterMusique(duree = 0.5) {
  arreterSynthe();
  const p = piste;
  if (!p || p.paused) return;
  arreterFondu();
  const depart = p.volume;
  const pas = Math.max(1, Math.round((duree * 1000) / 40));
  let i = 0;
  fondu = setInterval(() => {
    i++;
    p.volume = Math.max(0, depart * (1 - i / pas));
    if (i >= pas) {
      arreterFondu();
      p.pause();
    }
  }, 40);
}

export const musiqueEnCours = () => (!!piste && !piste.paused) || minuterie !== null;

// ---------- musique de secours, composée en direct ----------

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

function demarrerSynthe() {
  const c = contexteAudio();
  if (!c || minuterie || volumeMusiqueActuel() <= 0) return;
  sortie = c.createGain();
  sortie.gain.value = 0.5 * volumeMusiqueActuel() * attenuation;
  sortie.connect(c.destination);
  prochain = c.currentTime + 0.1;
  pas = 0;
  minuterie = setInterval(() => {
    if (!sortie) return;
    sortie.gain.value = 0.5 * volumeMusiqueActuel() * attenuation;
    while (prochain < c.currentTime + 0.25) {
      jouerPas(c, prochain, pas++);
      prochain += TEMPS;
    }
  }, 60);
}

function arreterSynthe() {
  if (minuterie) clearInterval(minuterie);
  minuterie = null;
  if (sortie) {
    const s = sortie;
    s.gain.setTargetAtTime(0, s.context.currentTime, 0.1);
    setTimeout(() => s.disconnect(), 600);
  }
  sortie = null;
}
