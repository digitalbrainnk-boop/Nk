// Menu principal façon jeu de tir mobile : l'image d'accueil fournie par le
// joueur, avec de vrais boutons posés exactement sur ceux dessinés dans
// l'image (Jouer, Classement, Paramètres, Aide, Quitter, son), un bandeau
// joueur (grade, argent, diamants) et une barre d'onglets en bas.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { Insigne, Modale } from './Composants';
import { IconeArmurerie, IconeBoutique, IconeCarte, IconeCredits, IconeDiamant, IconeEscouade, IconeLivre, IconePiece, IconeProfil } from './Icones';
import { avancementGrade, gradePourXp } from '../comptes/grades';
import { reglerSons, sonClic } from '../sons/audio';
import { arreterMusique } from '../sons/musique';

/** Taille de l'image d'accueil (pixels) : les zones des boutons y sont mesurées. */
const L = 1672;
const H = 941;
const zone = (x0: number, y0: number, x1: number, y1: number): CSSProperties => ({
  left: `${(x0 / L) * 100}%`,
  top: `${(y0 / H) * 100}%`,
  width: `${((x1 - x0) / L) * 100}%`,
  height: `${((y1 - y0) / H) * 100}%`,
});

const ZONES = {
  jouer: zone(1287, 497, 1650, 583),
  classement: zone(1281, 602, 1633, 667),
  parametres: zone(1281, 677, 1633, 742),
  aide: zone(1281, 752, 1633, 817),
  quitter: zone(1281, 827, 1633, 893),
  son: zone(1566, 18, 1648, 96),
};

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

export function EcranMenu() {
  const { compte, sauvegarde, modifier, deconnexion } = useJoueur();
  const [quitter, setQuitter] = useState(false);
  const grade = gradePourXp(sauvegarde.xp);
  const muet = sauvegarde.reglages.muet;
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
      <div className="accueil-flou" aria-hidden="true" style={{ backgroundImage: 'url(./assets/menu/accueil-flou.webp)' }} />
      <div className="accueil-scene">
        <img className="accueil-image" src="./assets/menu/accueil.webp" alt="AES Lib Game : soldats du Burkina Faso, du Mali et du Niger, blindés, hélicoptère, drones et monument de l'AES" draggable={false} />

        <button className="accueil-zone jouer" style={ZONES.jouer} aria-label="Jouer" onClick={aller('jouer')} />
        <button className="accueil-zone" style={ZONES.classement} aria-label="Classement" onClick={aller('classement')} />
        <button className="accueil-zone" style={ZONES.parametres} aria-label="Paramètres" onClick={aller('reglages')} />
        <button className="accueil-zone" style={ZONES.aide} aria-label="Aide" onClick={aller('aide')} />
        <button
          className="accueil-zone quitter"
          style={ZONES.quitter}
          aria-label="Quitter"
          onClick={() => {
            sonClic();
            setQuitter(true);
          }}
        />
        <button className={`accueil-zone son ${muet ? 'muet' : ''}`} style={ZONES.son} aria-label={muet ? 'Activer le son' : 'Couper le son'} aria-pressed={muet} onClick={basculerSon} />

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
