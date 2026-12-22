import type { ReactNode } from 'react';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { Barre, Embleme, Insigne } from './Composants';
import {
  IconeArmurerie,
  IconeBouclier,
  IconeBriefing,
  IconeCible,
  IconeCampagne,
  IconeCarte,
  IconeCredits,
  IconeEscouade,
  IconeProfil,
  IconeReglages,
  IconeSurvie,
} from './Icones';
import { avancementGrade, gradePourXp, gradeSuivant } from '../comptes/grades';
import { paysLiberes, prochaineVillePrincipale, progressionGlobale } from '../campagne/moteur';
import { sonClic } from '../sons/audio';
import { Portrait } from '../escouade/Portrait';
import { soldat } from '../escouade/soldats';

function Tuile({ nom, detail, icone, vers, pastille }: { nom: string; detail: string; icone: ReactNode; vers: string; pastille?: string }) {
  return (
    <button
      className="tuile"
      onClick={() => {
        sonClic();
        naviguer(vers);
      }}
    >
      {pastille ? <span className="pastille">{pastille}</span> : null}
      {icone}
      <span>
        <span className="nom">{nom}</span>
        <br />
        <span className="detail">{detail}</span>
      </span>
    </button>
  );
}

export function EcranMenu() {
  const { compte, sauvegarde } = useJoueur();
  const grade = gradePourXp(sauvegarde.xp);
  const suivant = gradeSuivant(sauvegarde.xp);
  const prochaine = prochaineVillePrincipale(sauvegarde.campagne);
  const global = progressionGlobale(sauvegarde.campagne);
  const chef = soldat(sauvegarde.escouade.principal);

  return (
    <div className="ecran">
      <div className="menu-titre">
        <Embleme taille={72} />
        <h1>AES LIB GAME</h1>
        <div className="sous-titre">Burkina Faso · Mali · Niger · Soudan</div>
      </div>

      <main className="contenu">
        <section className="carte-ui accent">
          <div className="joueur">
            <Portrait soldat={chef} petit />
            <div className="espace">
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{compte.pseudo}</div>
              <div className="ligne petit">
                <Insigne niveau={grade.insigne} /> {grade.nom} · {sauvegarde.xp} XP
              </div>
              <Barre valeur={avancementGrade(sauvegarde.xp)} label="Progression vers le grade suivant" />
              <div className="tres-petit texte-2" style={{ marginTop: 4 }}>
                {suivant ? `${suivant.xp - sauvegarde.xp} XP avant ${suivant.nom}` : 'Grade maximal atteint'}
              </div>
            </div>
          </div>
          <div className="ligne" style={{ marginTop: 12 }}>
            <span className="puce">Campagne {global} %</span>
            <span className="puce">Pays libérés {paysLiberes(sauvegarde.campagne).length}/4</span>
          </div>
          {prochaine ? (
            <button
              className="bouton principal plein"
              style={{ marginTop: 12 }}
              onClick={() => {
                sonClic();
                naviguer('briefing', prochaine.id);
              }}
            >
              <IconeBriefing width={20} /> Continuer : {prochaine.nom}
            </button>
          ) : (
            <p className="succes" style={{ marginTop: 12 }}>
              Toutes les villes principales sont libérées. Bravo, {grade.nom} !
            </p>
          )}
        </section>

        <nav className="grille-menu" aria-label="Menu principal">
          <Tuile nom="Campagne" detail="Progression, villes, journal radio" icone={<IconeCampagne />} vers="campagne" />
          <Tuile nom="Opération rapide" detail="Mission courte, quartier au hasard" icone={<IconeCible />} vers="rapide" />
          <Tuile nom="Entraînement" detail={sauvegarde.tutorielFait ? 'Tutoriel terminé ✓' : 'Tutoriel de 2 minutes'} icone={<IconeBouclier />} vers="entrainement" pastille={sauvegarde.tutorielFait ? undefined : 'Conseillé'} />
          <Tuile nom="Carte" detail="4 pays, régions, villes" icone={<IconeCarte />} vers="carte" />
          <Tuile nom="Survie" detail="Meilleurs scores" icone={<IconeSurvie />} vers="survie" pastille="Étape 5" />
          <Tuile nom="Escouade" detail="6 soldats, photos" icone={<IconeEscouade />} vers="escouade" />
          <Tuile nom="Armurerie" detail="Armes, accessoires, tenues" icone={<IconeArmurerie />} vers="armurerie" />
          <Tuile nom="Profil" detail="Grade, médailles, sauvegarde" icone={<IconeProfil />} vers="profil" />
          <Tuile nom="Réglages" detail="Son, boutons, graphismes" icone={<IconeReglages />} vers="reglages" />
          <Tuile nom="Crédits" detail="Sources des cartes, licences" icone={<IconeCredits />} vers="credits" />
        </nav>
        <p className="avertissement-fiction">
          Fiction dans un futur proche : aucun vrai dirigeant, aucune vraie victime, aucune vraie attaque. Version {__AES_BUILD__}.
        </p>
      </main>
    </div>
  );
}
