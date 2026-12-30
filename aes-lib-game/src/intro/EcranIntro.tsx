// Intro au lancement du jeu :
// 1. un viseur se dessine, des balles l'entourent, trois tirs fissurent la vitre ;
// 2. le titre AES LIB GAME claque et se répète, comme dans les jeux de guerre ;
// 3. une voix off rend hommage au Burkina Faso (sous-titres, cartes aux vraies
//    frontières, photos, drapeau qui flotte, musique orchestrale) ;
// 4. le jeu continue (connexion ou menu). « Passer » est toujours visible.
import { useCallback, useEffect, useRef, useState } from 'react';
import { chargerAES } from '../carte/donnees';
import { contexteAudio, reglerSons, vibrer } from '../sons/audio';
import { chargerBruitages, jouerBruitage, type NomBruitage } from '../sons/bruitages';
import { arreterMusique, attenuerMusique, demarrerMusique } from '../sons/musique';
import { dessinerCarte, dessinerDrapeau, dessinerImpact, dessinerViseur, HEURE_TITRE, nouvelImpact, Particules, preparerCartes, TIRS, type Cartes, type Impact } from './dessins';
import { DEBUT_VOIX, DEPART_MUSIQUE, DUREE_INTRO, IMAGES_INTRO, phraseA, TABLEAUX, tableauA } from './scenario';
import './intro.css';

export interface ReglagesSon {
  muet?: boolean;
  volumeMusique: number;
  volumeEffets: number;
  vibrations: boolean;
}

interface Props {
  /** Appelé à la fin de l'intro ou quand le joueur la passe. */
  onFin: () => void;
  /** Réglages du compte actif (sinon réglages par défaut). */
  reglages: ReglagesSon | null;
  /** Un compte est ouvert : la musique continue ensuite dans le menu. */
  garderMusique: boolean;
}

type Etat = 'chargement' | 'attente' | 'lecture';

const BRUITAGES: NomBruitage[] = ['viseur', 'tir', 'rafale', 'douilles', 'whoosh', 'impact', 'explosion'];
const ECHOS = 'AES LIB GAME ✦ '.repeat(8);

export function EcranIntro({ onFin, reglages, garderMusique }: Props) {
  const toile = useRef<HTMLCanvasElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<Etat>('chargement');
  const [phase, setPhase] = useState<'titre' | 'recit'>('titre');
  const [titreVisible, setTitreVisible] = useState(false);
  const [tableau, setTableau] = useState(-1);
  /** Secondes déjà écoulées du tableau quand il apparaît (0 en lecture normale). */
  const [ecoule, setEcoule] = useState(0);
  const [phrase, setPhrase] = useState<string | null>(null);
  const [tampon, setTampon] = useState<string | null>(null);
  const termine = useRef(false);
  const sources = useRef<AudioBufferSourceNode[]>([]);
  const voix = useRef<HTMLAudioElement | null>(null);
  const cartes = useRef<Cartes | null>(null);

  const fermer = useCallback(() => {
    if (termine.current) return;
    termine.current = true;
    for (const s of sources.current) {
      try {
        s.stop();
      } catch {
        /* déjà terminé */
      }
    }
    voix.current?.pause();
    attenuerMusique(1, 1.2);
    if (!garderMusique) arreterMusique(1.5);
    onFin();
  }, [garderMusique, onFin]);

  // Préparation : réglages du son, voix, bruitages, images, carte.
  useEffect(() => {
    reglerSons(reglages ?? { volumeEffets: 0.8, volumeMusique: 0.6, vibrations: true });
    const v = new Audio('./assets/audio/voix-intro.mp3');
    v.preload = 'auto';
    voix.current = v;
    for (const n of IMAGES_INTRO) new Image().src = `./assets/intro/${n}.webp`;
    new Image().src = './assets/intro/logo.webp';
    chargerAES()
      .then((d) => {
        cartes.current = preparerCartes(d);
      })
      .catch(() => {
        /* sans carte : le fond reste sombre, la voix continue */
      });
    let annule = false;
    void (async () => {
      const c = contexteAudio();
      await Promise.race([chargerBruitages(BRUITAGES), new Promise((r) => setTimeout(r, 2500))]);
      if (c && c.state !== 'running') await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 400))]);
      if (annule) return;
      // Sans geste du joueur, certains navigateurs coupent le son : on attend un toucher.
      setEtat(c && c.state !== 'running' ? 'attente' : 'lecture');
    })();
    return () => {
      annule = true;
      v.pause();
      v.src = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lecture : une seule boucle d'animation pilote le canevas, les sons et l'affichage.
  useEffect(() => {
    if (etat !== 'lecture') return;
    const canevas = toile.current;
    const conteneur = boite.current;
    if (!canevas || !conteneur) return;
    const c = canevas.getContext('2d');
    if (!c) return;
    const ctxAudio = contexteAudio();
    if (ctxAudio && ctxAudio.state !== 'running') void ctxAudio.resume();
    void demarrerMusique(DEPART_MUSIQUE, true);
    attenuerMusique(1, 0.2);

    // Pour les essais : ?introT=40 démarre l'intro à la 40e seconde.
    const depart = typeof window !== 'undefined' ? Math.max(0, Number(new URLSearchParams(window.location.search).get('introT')) || 0) : 0;
    // bruitages de l'ouverture, calés sur l'horloge audio
    const base = (ctxAudio?.currentTime ?? 0) + 0.05 - depart;
    const prevoir = (nom: NomBruitage, quand: number, volume = 1, vitesse = 1) => {
      if (quand < depart) return;
      const s = jouerBruitage(nom, { quand: base + quand, volume, vitesse });
      if (s) sources.current.push(s);
    };
    prevoir('viseur', 0, 0.7);
    TIRS.forEach((q, i) => prevoir(i === 1 ? 'rafale' : 'tir', q, 0.9));
    prevoir('douilles', 2.75, 0.6);
    prevoir('whoosh', 2.85, 0.8);
    prevoir('impact', HEURE_TITRE - 0.04, 1);
    prevoir('whoosh', DEBUT_VOIX - 0.7, 0.6, 0.85);
    // explosions lointaines sous la voix (convoi, front)
    prevoir('explosion', DEBUT_VOIX + 48.6, 0.35, 0.8);
    prevoir('explosion', DEBUT_VOIX + 55.3, 0.45, 0.9);
    prevoir('impact', DEBUT_VOIX + 61.6, 0.75, 0.9);

    let l = 0;
    let h = 0;
    let echelle = 1;
    const dimensionner = () => {
      l = conteneur.clientWidth;
      h = conteneur.clientHeight;
      echelle = Math.min(1.5, window.devicePixelRatio || 1);
      canevas.width = Math.round(l * echelle);
      canevas.height = Math.round(h * echelle);
    };
    dimensionner();
    window.addEventListener('resize', dimensionner);

    const particules = new Particules();
    const impacts: Impact[] = [];
    let tirsFaits = depart > 3 ? TIRS.length : 0;
    let titreFait = depart > HEURE_TITRE + 1;
    if (titreFait) setTitreVisible(true);
    let flash = 0;
    let secousse = 0;
    let braisesProchaines = 0;

    // horloge : d'abord celle du téléphone, puis celle de la voix (sous-titres exacts)
    let t0 = performance.now() - depart * 1000;
    let mode: 'perf' | 'attenteVoix' | 'voix' = 'perf';
    let voixLancee = false;
    let debutAttente = 0;
    let T = 0;
    let dernier = performance.now();
    let tableauCourant = -1;
    let phraseCourante: string | null = null;
    let tamponCourant: string | null = null;
    let phaseCourante: 'titre' | 'recit' = 'titre';
    let attenuee = false;
    let relevee = false;
    let pauseDepuis = 0;
    const v = voix.current;

    const surVisibilite = () => {
      if (document.visibilityState === 'hidden') {
        pauseDepuis = performance.now();
        v?.pause();
        arreterMusique(0.2);
      } else if (pauseDepuis) {
        t0 += performance.now() - pauseDepuis;
        pauseDepuis = 0;
        if (mode === 'voix') void v?.play().catch(() => undefined);
        void demarrerMusique();
      }
    };
    document.addEventListener('visibilitychange', surVisibilite);

    let id = 0;
    const image = (maintenant: number) => {
      id = requestAnimationFrame(image);
      if (termine.current || pauseDepuis) return;
      const dt = Math.min(0.05, (maintenant - dernier) / 1000);
      dernier = maintenant;

      // --- horloge ---
      if (mode === 'perf') {
        T = (maintenant - t0) / 1000;
        if (T >= DEBUT_VOIX && v && !voixLancee && v.src) {
          voixLancee = true;
          mode = 'attenteVoix';
          debutAttente = maintenant;
          if (T > DEBUT_VOIX + 0.5) {
            try {
              v.currentTime = T - DEBUT_VOIX;
            } catch {
              /* pas encore chargée */
            }
          } else T = DEBUT_VOIX;
          void v.play().catch(() => {
            mode = 'perf';
            t0 = performance.now() - T * 1000;
          });
        }
      } else if (mode === 'attenteVoix') {
        if (v && !v.paused && v.currentTime > 0.02) mode = 'voix';
        else if (maintenant - debutAttente > 2500) {
          mode = 'perf';
          t0 = maintenant - T * 1000;
        }
      }
      if (mode === 'voix' && v) {
        if (v.ended) {
          mode = 'perf';
          t0 = maintenant - T * 1000;
        } else T = Math.max(T, DEBUT_VOIX + v.currentTime);
      }
      if (T >= DUREE_INTRO) {
        fermer();
        return;
      }
      const tv = T - DEBUT_VOIX;

      // --- événements de l'ouverture ---
      while (tirsFaits < TIRS.length && T >= TIRS[tirsFaits] + 0.09) {
        const R = Math.min(l, h) * 0.3;
        const a = Math.random() * Math.PI * 2;
        const d = R * (0.12 + Math.random() * 0.35);
        const x = l / 2 + Math.cos(a) * d;
        const y = h / 2 + Math.sin(a) * d;
        impacts.push(nouvelImpact(x, y, R * 0.035));
        particules.gerbe(x, y, 26, 380);
        flash = 0.45;
        secousse = 9;
        vibrer(35);
        tirsFaits++;
      }
      if (!titreFait && T >= HEURE_TITRE) {
        titreFait = true;
        flash = 0.9;
        secousse = 16;
        particules.gerbe(l / 2, h / 2, 90, 760, '255, 220, 140');
        vibrer([60, 30, 90]);
        setTitreVisible(true);
      }
      const phaseVoulue = T >= DEBUT_VOIX - 0.35 ? 'recit' : 'titre';
      if (phaseVoulue !== phaseCourante) {
        phaseCourante = phaseVoulue;
        setPhase(phaseVoulue);
      }
      if (!attenuee && T >= DEBUT_VOIX - 0.5) {
        attenuee = true;
        attenuerMusique(0.32, 1.2);
      }
      if (attenuee && !relevee && tv >= 61.5) {
        relevee = true;
        attenuerMusique(0.85, 0.8);
      }

      // --- textes ---
      if (phaseCourante === 'recit') {
        const ti = tableauA(tv);
        if (ti !== tableauCourant) {
          tableauCourant = ti;
          setEcoule(Math.max(0, tv - TABLEAUX[ti].debut));
          setTableau(ti);
        }
        const p = phraseA(tv)?.texte ?? null;
        if (p !== phraseCourante) {
          phraseCourante = p;
          setPhrase(p);
        }
        const tb = TABLEAUX[ti];
        let tp: string | null = null;
        for (const x of tb.tampons ?? []) if (tv >= x.quand) tp = x.texte;
        if (tp !== tamponCourant) {
          tamponCourant = tp;
          setTampon(tp);
          if (tp) vibrer(25);
        }
      }

      // --- dessin ---
      particules.avancer(dt);
      flash = Math.max(0, flash - dt * 3.2);
      secousse = Math.max(0, secousse - dt * 40);
      c.setTransform(echelle, 0, 0, echelle, 0, 0);
      c.clearRect(0, 0, l, h);
      if (secousse > 0) c.translate((Math.random() - 0.5) * secousse, (Math.random() - 0.5) * secousse);

      if (phaseCourante === 'titre') {
        const g = c.createRadialGradient(l / 2, h / 2, 0, l / 2, h / 2, Math.max(l, h) * 0.75);
        g.addColorStop(0, '#1b1410');
        g.addColorStop(1, '#000');
        c.fillStyle = g;
        c.fillRect(-20, -20, l + 40, h + 40);
        dessinerViseur(c, l, h, T, false);
        const fondu = T > HEURE_TITRE ? Math.max(0, 1 - (T - HEURE_TITRE) / 1.2) : 1;
        for (const im of impacts) dessinerImpact(c, im, fondu);
      } else {
        const tb = TABLEAUX[tableauCourant] ?? TABLEAUX[0];
        const k = Math.max(0, Math.min(1, (tv - tb.debut) / (tb.fin - tb.debut)));
        if (tb.genre === 'carte-afrique' || tb.genre === 'carte-aes') {
          if (cartes.current) dessinerCarte(c, l, h, cartes.current, tb.genre === 'carte-aes' ? 'aes' : 'afrique', k, T);
          else {
            c.fillStyle = '#05080b';
            c.fillRect(0, 0, l, h);
          }
        } else if (tb.genre === 'noir' || tb.genre === 'braises') {
          c.fillStyle = '#000';
          c.fillRect(-20, -20, l + 40, h + 40);
          if (tb.genre === 'noir' && tb.titre) {
            const g = c.createRadialGradient(l / 2, h / 2, 0, l / 2, h / 2, h * 0.6);
            g.addColorStop(0, 'rgba(120, 20, 10, 0.35)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = g;
            c.fillRect(0, 0, l, h);
          }
        } else if (tb.genre === 'drapeau') {
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#0d0f12');
          g.addColorStop(1, '#030405');
          c.fillStyle = g;
          c.fillRect(-20, -20, l + 40, h + 40);
          const fl = Math.min(l * 0.46, h * 1.0);
          dessinerDrapeau(c, l * 0.07, h * 0.18, fl, fl * 0.62, T, 0.95 * Math.min(1, (tv - tb.debut) * 1.5));
        }
        if (tb.drapeau) {
          const fl = Math.min(l * 0.3, h * 0.45);
          dessinerDrapeau(c, l * 0.64, h * 0.12, fl, fl * 0.62, T, Math.min(1, Math.max(0, (tv - tb.debut - 6.6) * 1.2)));
        }
        if (tb.genre === 'braises' || tb.braises) {
          braisesProchaines -= dt;
          if (braisesProchaines <= 0) {
            particules.braises(l, h, 3);
            braisesProchaines = 0.06;
          }
        }
      }
      particules.dessiner(c);
      if (flash > 0) {
        c.setTransform(echelle, 0, 0, echelle, 0, 0);
        c.fillStyle = `rgba(255, 244, 220, ${flash})`;
        c.fillRect(0, 0, l, h);
      }
    };
    id = requestAnimationFrame(image);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', dimensionner);
      document.removeEventListener('visibilitychange', surVisibilite);
    };
  }, [etat, fermer]);

  const tb = tableau >= 0 ? TABLEAUX[tableau] : null;
  const imageActive = phase === 'recit' && tb?.genre === 'image' ? tb.image : null;
  const finale = phase === 'recit' && tableau === TABLEAUX.length - 1;

  return (
    <div className="intro" ref={boite}>
      <div className="intro-images" aria-hidden="true">
        {IMAGES_INTRO.map((n) => (
          <img
            key={n}
            className={`intro-img ${imageActive === n ? 'actif' : ''}`}
            src={`./assets/intro/${n}.webp`}
            alt=""
            style={tb && imageActive === n ? ({ '--duree': `${(tb.fin - tb.debut + 1.5).toFixed(1)}s` } as React.CSSProperties) : undefined}
          />
        ))}
      </div>
      <canvas ref={toile} className="intro-toile" aria-hidden="true" />

      {phase === 'titre' && titreVisible ? (
        <div className="intro-echos" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`intro-echo-ligne ${i % 2 ? 'inverse' : ''}`}>
              <span>{ECHOS}</span>
              <span>{ECHOS}</span>
            </div>
          ))}
        </div>
      ) : null}

      {(phase === 'titre' && titreVisible) || finale ? (
        <div className={`intro-logo-bloc ${finale ? 'finale' : ''}`}>
          {[0, 1, 2].map((i) => (
            <img key={i} className="intro-logo-echo" src="./assets/intro/logo.webp" alt="" aria-hidden="true" style={{ animationDelay: `${0.15 + i * 0.7}s` }} />
          ))}
          <img className="intro-logo" src="./assets/intro/logo.webp" alt="AES LIB GAME" />
          <div className="intro-logo-reflet" aria-hidden="true" style={{ WebkitMaskImage: 'url(./assets/intro/logo.webp)', maskImage: 'url(./assets/intro/logo.webp)' }} />
          {phase === 'titre' ? <p className="intro-devise">Burkina Faso · Mali · Niger — Alliance des États du Sahel</p> : null}
          {finale ? <p className="intro-avertissement">Hommage au Burkina Faso. Les combats et les ennemis de ce jeu sont imaginaires.</p> : null}
        </div>
      ) : null}

      {phase === 'recit' && tb && !finale && (tb.titre || tb.sousTitre) ? (
        <div key={tableau} className={`intro-titres genre-${tb.genre} ${tb.barre ? 'avec-barre' : ''}`} style={{ '--ecoule': `${ecoule.toFixed(2)}s` } as React.CSSProperties}>
          {tb.barre ? (
            <p className="intro-barre">
              <s>{tb.barre}</s>
              <strong>Burkina Faso</strong>
            </p>
          ) : null}
          {tb.titre ? <h2 className="intro-grand">{tb.titre}</h2> : null}
          {tb.sousTitre ? <p className="intro-petit">{tb.sousTitre}</p> : null}
        </div>
      ) : null}

      {tampon ? (
        <div key={tampon} className="intro-tampon">
          {tampon}
        </div>
      ) : null}

      {phrase ? (
        <p className="intro-sous-titre" aria-live="polite">
          <span>{phrase}</span>
        </p>
      ) : null}

      <div className="intro-voile" aria-hidden="true" />

      {etat === 'attente' ? (
        <button
          className="intro-commencer"
          onClick={() => {
            const c = contexteAudio();
            void c?.resume();
            setEtat('lecture');
          }}
        >
          <span className="cercle" aria-hidden="true" />
          Touchez l'écran pour commencer
        </button>
      ) : null}
      {etat === 'chargement' ? <p className="intro-charge">Chargement…</p> : null}

      <button className="intro-passer" onClick={fermer}>
        Passer <span aria-hidden="true">▸▸</span>
      </button>
    </div>
  );
}

export default EcranIntro;
