// Menu principal façon jeu de tir mobile : la scène de l'image d'accueil du
// joueur, animée en vidéo (explosions, tirs, drapeaux qui flottent, hélicoptère
// et drones), le logo AES LIB GAME, de vrais boutons (Jouer, Classement,
// Paramètres, Aide, Quitter, son), un bandeau joueur (grade, argent, diamants)
// et une barre d'onglets en bas. En graphismes « Bas », l'image reste fixe.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { Insigne, Modale } from './Composants';
import {
  IconeAide,
  IconeArmurerie,
  IconeBoutique,
  IconeCarte,
  IconeCredits,
  IconeDiamant,
  IconeEscouade,
  IconeJouer,
  IconeLivre,
  IconePiece,
  IconeProfil,
  IconeReglages,
  IconeSon,
  IconeSortie,
  IconeTrophee,
} from './Icones';
import { avancementGrade, gradePourXp } from '../comptes/grades';
import { reglerSons, sonClic } from '../sons/audio';
import { arreterMusique } from '../sons/musique';

const natif = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

function Onglet({ nom, icone, vers }: { nom: string; icone: ReactNode; vers: string }) {
  return (
    <button
      className="accueil-onglet"
      onClick={() => {
        sonClic();
        naviguer(vers);
      }}
    >
      {icone}
      <span>{nom}</span>
    </button>
  );
}

/** Vidéo de fond en boucle ; si elle ne peut pas jouer, l'image fixe reste affichée. */
export function FondAnime({ anime }: { anime: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [panne, setPanne] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v || !anime) return;
    v.muted = true;
    void v.play().catch(() => undefined);
    const vis = () => (document.visibilityState === 'hidden' ? v.pause() : void v.play().catch(() => undefined));
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [anime]);
  if (!anime || panne) return <img className="accueil-video" src="./assets/menu/fond.webp" alt="" aria-hidden="true" draggable={false} />;
  return (
    <video
      ref={video}
      className="accueil-video"
      src="./assets/menu/fond.mp4"
      poster="./assets/menu/fond.webp"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden="true"
      onError={() => setPanne(true)}
    />
  );
}

/** Braises qui montent devant la scène (quelques points, très léger). */
export const BRAISES = Array.from({ length: 14 }, (_, i) => ({
  gauche: (i * 37) % 100,
  retard: -((i * 1.37) % 7),
  duree: 6 + ((i * 2.3) % 5),
  taille: 2 + (i % 3),
}));

export function EcranMenu() {
  const { compte, sauvegarde, modifier, deconnexion } = useJoueur();
  const [quitter, setQuitter] = useState(false);
  const grade = gradePourXp(sauvegarde.xp);
  const muet = sauvegarde.reglages.muet;
  const anime = sauvegarde.reglages.graphismes !== 'bas';
  const eco = sauvegarde.economie;

  const aller = (vers: string) => () => {
    sonClic();
    naviguer(vers);
  };
  const basculerSon = () => {
    const r = { ...sauvegarde.reglages, muet: !muet };
    reglerSons(r);
    if (r.muet) arreterMusique();
    else sonClic();
    modifier((s) => ({ ...s, reglages: { ...s.reglages, muet: !s.reglages.muet } }));
  };

  return (
    <div className="accueil">
      <div className="accueil-scene">
        <FondAnime anime={anime} />
        <div className="accueil-ombre" aria-hidden="true" />
        {anime ? (
          <div className="accueil-braises" aria-hidden="true">
            {BRAISES.map((b, i) => (
              <i key={i} style={{ left: `${b.gauche}%`, animationDelay: `${b.retard}s`, animationDuration: `${b.duree}s`, width: b.taille, height: b.taille }} />
            ))}
          </div>
        ) : null}
        <div className="accueil-logo">
          <img src="./assets/intro/logo.webp" alt="AES LIB GAME" draggable={false} />
          <div className="accueil-logo-reflet" aria-hidden="true" style={{ WebkitMaskImage: 'url(./assets/intro/logo.webp)', maskImage: 'url(./assets/intro/logo.webp)' }} />
        </div>

        <nav className="accueil-menu" aria-label="Menu principal">
          <button className="accueil-bouton jouer" onClick={aller('jouer')}>
            <IconeJouer />
            <span>Jouer</span>
          </button>
          <button className="accueil-bouton" onClick={aller('classement')}>
            <IconeTrophee />
            <span>Classement</span>
          </button>
          <button className="accueil-bouton" onClick={aller('reglages')}>
            <IconeReglages />
            <span>Paramètres</span>
          </button>
          <button className="accueil-bouton" onClick={aller('aide')}>
            <IconeAide />
            <span>Aide</span>
          </button>
          <button
            className="accueil-bouton quitter"
            onClick={() => {
              sonClic();
              setQuitter(true);
            }}
          >
            <IconeSortie />
            <span>Quitter</span>
          </button>
        </nav>
        <button className={`accueil-son ${muet ? 'muet' : ''}`} aria-label={muet ? 'Activer le son' : 'Couper le son'} aria-pressed={muet} onClick={basculerSon}>
          <IconeSon muet={muet} />
        </button>

        <div className="accueil-joueur">
          <button className="accueil-profil" onClick={aller('profil')} aria-label={`Profil de ${compte.pseudo}`}>
            <Insigne niveau={grade.insigne} />
            <span className="texte">
              <strong>{compte.pseudo}</strong>
              <small>
                {grade.nom} · {sauvegarde.xp} XP
              </small>
              <span className="xp">
                <i style={{ width: `${Math.round(avancementGrade(sauvegarde.xp) * 100)}%` }} />
              </span>
            </span>
          </button>
          <button className="accueil-monnaie" onClick={aller('boutique')} aria-label={`Argent : ${eco.argent}. Ouvrir la boutique`}>
            <IconePiece width={20} height={20} /> {eco.argent.toLocaleString('fr-FR')}
          </button>
          <button className="accueil-monnaie" onClick={aller('boutique')} aria-label={`Diamants : ${eco.diamants}. Ouvrir la boutique`}>
            <IconeDiamant width={20} height={20} /> {eco.diamants}
          </button>
        </div>

        <nav className="accueil-barre" aria-label="Menu">
          <Onglet nom="Escouade" icone={<IconeEscouade />} vers="escouade" />
          <Onglet nom="Armes" icone={<IconeArmurerie />} vers="armurerie" />
          <Onglet nom="Boutique" icone={<IconeBoutique />} vers="boutique" />
          <Onglet nom="Carte" icone={<IconeCarte />} vers="carte" />
          <Onglet nom="Burkina" icone={<IconeLivre />} vers="burkina" />
          <Onglet nom="Profil" icone={<IconeProfil />} vers="profil" />
          <Onglet nom="Crédits" icone={<IconeCredits />} vers="credits" />
        </nav>
      </div>
      <p className="accueil-version">
        Fiction · v{__AES_BUILD__}
      </p>

      {quitter ? (
        <Modale titre="Quitter AES LIB GAME ?" onFermer={() => setQuitter(false)}>
          <p className="petit texte-2">Votre progression est déjà enregistrée sur ce téléphone.</p>
          <div className="colonne" style={{ marginTop: 10 }}>
            {natif() ? (
              <button
                className="bouton danger plein"
                onClick={async () => {
                  sonClic();
                  const { App } = await import('@capacitor/app');
                  await App.exitApp();
                }}
              >
                Fermer le jeu
              </button>
            ) : null}
            <button
              className={`bouton plein ${natif() ? '' : 'danger'}`}
              onClick={() => {
                sonClic();
                setQuitter(false);
                deconnexion();
              }}
            >
              {natif() ? 'Changer de compte' : 'Quitter (se déconnecter)'}
            </button>
            <button className="bouton plein" onClick={() => setQuitter(false)}>
              Annuler
            </button>
          </div>
        </Modale>
      ) : null}
    </div>
  );
}
