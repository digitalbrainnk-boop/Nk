// Bruitages enregistrés (assets/audio) : tir, rafale, douilles, impact de
// titre, souffle, explosion lointaine, champ de bataille lointain, viseur.
// Ils sont décodés une fois puis joués avec Web Audio, au millième de seconde
// près (synchronisation de l'intro et du menu animé).
import { contexteAudio, volumeEffetsActuel } from './audio';

export type NomBruitage = 'tir' | 'rafale' | 'douilles' | 'impact' | 'whoosh' | 'explosion' | 'ambiance' | 'viseur';

const tampons = new Map<NomBruitage, AudioBuffer>();
const enCours = new Map<NomBruitage, Promise<AudioBuffer | null>>();

function charger(nom: NomBruitage): Promise<AudioBuffer | null> {
  const deja = tampons.get(nom);
  if (deja) return Promise.resolve(deja);
  let p = enCours.get(nom);
  if (!p) {
    const c = contexteAudio();
    if (!c) return Promise.resolve(null);
    p = fetch(`./assets/audio/${nom}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((octets) => c.decodeAudioData(octets))
      .then((t) => {
        tampons.set(nom, t);
        return t;
      })
      .catch(() => {
        enCours.delete(nom);
        return null;
      });
    enCours.set(nom, p);
  }
  return p;
}

/** Prépare des bruitages (sans les jouer). */
export async function chargerBruitages(noms: NomBruitage[]): Promise<void> {
  await Promise.all(noms.map(charger));
}

export interface OptionsBruitage {
  /** Heure de départ dans l'horloge audio (par défaut : tout de suite). */
  quand?: number;
  volume?: number;
  /** Vitesse de lecture (1 = normale ; < 1 plus grave et plus long). */
  vitesse?: number;
  /** Gauche (-1) ↔ droite (1). */
  pan?: number;
  /** Coupe les aigus (Hz) pour un son lointain. */
  lointain?: number;
}

/** Joue un bruitage déjà chargé (rien s'il ne l'est pas encore) ; renvoie la source pour pouvoir l'arrêter. */
export function jouerBruitage(nom: NomBruitage, o: OptionsBruitage = {}): AudioBufferSourceNode | null {
  const c = contexteAudio();
  const t = tampons.get(nom);
  const v = volumeEffetsActuel() * (o.volume ?? 1);
  if (!c || !t || v <= 0) return null;
  const s = c.createBufferSource();
  s.buffer = t;
  s.playbackRate.value = o.vitesse ?? 1;
  let noeud: AudioNode = s;
  if (o.lointain) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lointain;
    noeud.connect(f);
    noeud = f;
  }
  const g = c.createGain();
  g.gain.value = v;
  noeud.connect(g);
  noeud = g;
  if (o.pan && c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, o.pan));
    noeud.connect(p);
    noeud = p;
  }
  noeud.connect(c.destination);
  s.start(Math.max(c.currentTime, o.quand ?? 0));
  return s;
}

/** Heure actuelle de l'horloge audio (0 si le son n'est pas disponible). */
export function maintenantAudio(): number {
  return contexteAudio()?.currentTime ?? 0;
}
