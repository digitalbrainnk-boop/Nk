// « Jouer » : choix du mode (campagne, opération rapide, survie, entraînement),
// de la difficulté et du commandant qui dirige les missions à la radio.
import type { ReactNode } from 'react';
import { EcranCod } from './Composants';
import { IconeBouclier, IconeBriefing, IconeCible, IconeDiamant, IconePiece, IconeSurvie } from './Icones';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { sonClic } from '../sons/audio';
import { paysLiberes, prochaineVillePrincipale, progressionGlobale } from '../campagne/moteur';
import type { Difficulte } from '../campagne/types';
import type { Commandant } from '../comptes/sauvegarde';

const DIFFICULTES: { id: Difficulte; nom: string; detail: string }[] = [
  { id: 'recrue', nom: 'Recrue', detail: 'Ennemis moins précis, plus de fautes permises' },
  { id: 'soldat', nom: 'Soldat', detail: 'Équilibré' },
  { id: 'veteran', nom: 'Vétéran', detail: 'Ennemis rusés et résistants' },
];

export const COMMANDANTS: { id: Commandant; nom: string; detail: string }[] = [
  { id: 'qg', nom: 'QG de la force commune', detail: 'Officier de liaison fictif' },
  { id: 'traore', nom: 'Capitaine Ibrahim Traoré', detail: 'Président du Faso, chef suprême des armées : il dirige vos missions' },
];

/** Monnaies affichées en haut à droite des écrans. */
export function Monnaies() {
  const { sauvegarde } = useJoueur();
  return (
    <div className="cod-monnaies">
      <button
        className="accueil-monnaie"
        aria-label={`Argent : ${sauvegarde.economie.argent}. Boutique`}
        onClick={() => {
          sonClic();
          naviguer('boutique');
        }}
      >
        <IconePiece width={20} height={20} /> {sauvegarde.economie.argent.toLocaleString('fr-FR')}
      </button>
      <button
        className="accueil-monnaie"
        aria-label={`Diamants : ${sauvegarde.economie.diamants}. Boutique`}
        onClick={() => {
          sonClic();
          naviguer('boutique');
        }}
      >
        <IconeDiamant width={20} height={20} /> {sauvegarde.economie.diamants}
      </button>
    </div>
  );
}

function Mode({ nom, detail, vers, param, icone, etiquette, principal, fond }: { nom: string; detail: ReactNode; vers: string; param?: string; icone: ReactNode; etiquette?: string; principal?: boolean; fond: string }) {
  return (
    <button
      className={`mode ${principal ? 'principal' : ''}`}
      style={{ ['--fond-mode' as string]: fond }}
      onClick={() => {
        sonClic();
        naviguer(vers, param);
      }}
    >
      {etiquette ? <span className="etiquette-mode">{etiquette}</span> : null}
      {icone}
      <span className="nom">{nom}</span>
      <span className="detail">{detail}</span>
    </button>
  );
}

export function EcranJouer() {
  const { sauvegarde, modifier } = useJoueur();
  const prochaine = prochaineVillePrincipale(sauvegarde.campagne);
  const global = progressionGlobale(sauvegarde.campagne);

  return (
    <EcranCod titre="Jouer" droite={<Monnaies />}>
      <div className="modes">
        <Mode
          principal
          nom="Campagne"
          etiquette={prochaine ? 'Continuer' : 'Terminée'}
          detail={
            <>
              {prochaine ? `Prochaine ville : ${prochaine.nom}` : 'Toutes les villes principales sont libérées'}
              <br />
              {global} % · {paysLiberes(sauvegarde.campagne).length}/4 pays libérés
            </>
          }
          vers={prochaine ? 'briefing' : 'campagne'}
          param={prochaine?.id}
          icone={<IconeBriefing className="icone-mode" />}
          fond="linear-gradient(135deg, #5b3a1c, #1c140c)"
        />
        <Mode nom="Opération rapide" detail="Mission courte dans un quartier au hasard" vers="rapide" icone={<IconeCible className="icone-mode" />} fond="linear-gradient(135deg, #3f4a2a, #141a10)" />
        <Mode nom="Survie" detail={`Vagues d'ennemis · record ${sauvegarde.survie.record}`} vers="survie" icone={<IconeSurvie className="icone-mode" />} fond="linear-gradient(135deg, #5a1f1a, #1a0b09)" />
        <Mode
          nom="Entraînement"
          etiquette={sauvegarde.tutorielFait ? undefined : 'Conseillé'}
          detail={sauvegarde.tutorielFait ? 'Tutoriel terminé ✓ · rejouable' : 'Tutoriel de 2 minutes (+100 argent, +2 diamants)'}
          vers="entrainement"
          icone={<IconeBouclier className="icone-mode" />}
          fond="linear-gradient(135deg, #24384a, #0c141b)"
        />
      </div>
      <div className="ligne" style={{ marginTop: 8 }}>
        <button
          className="bouton"
          onClick={() => {
            sonClic();
            naviguer('campagne');
          }}
        >
          Toutes les villes de la campagne
        </button>
        <button
          className="bouton"
          onClick={() => {
            sonClic();
            naviguer('repos');
          }}
        >
          Base avancée (repos)
        </button>
      </div>

      <section className="carte-ui" style={{ marginTop: 10 }}>
        <div className="titre-section">Difficulté</div>
        <div className="choix-ligne" role="radiogroup" aria-label="Difficulté">
          {DIFFICULTES.map((d) => (
            <button
              key={d.id}
              role="radio"
              aria-checked={sauvegarde.difficulte === d.id}
              className={`choix ${sauvegarde.difficulte === d.id ? 'actif' : ''}`}
              onClick={() => {
                sonClic();
                modifier((s) => ({ ...s, difficulte: d.id }));
              }}
            >
              <strong>{d.nom}</strong>
              <small>{d.detail}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="carte-ui" style={{ marginTop: 10 }}>
        <div className="titre-section">Qui dirige vos missions ?</div>
        <div className="choix-ligne" role="radiogroup" aria-label="Commandant des missions">
          {COMMANDANTS.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={sauvegarde.commandant === c.id}
              className={`choix ${sauvegarde.commandant === c.id ? 'actif' : ''}`}
              onClick={() => {
                sonClic();
                modifier((s) => ({ ...s, commandant: c.id }));
              }}
            >
              <strong>{c.nom}</strong>
              <small>{c.detail}</small>
            </button>
          ))}
        </div>
        <p className="tres-petit texte-2" style={{ marginTop: 6 }}>
          Les messages radio du jeu sont des ordres tactiques inventés pour cette fiction : ce ne sont pas des paroles réelles. Aucune photo ni aucun portrait d'une personne réelle n'est utilisé.
        </p>
      </section>
    </EcranCod>
  );
}
