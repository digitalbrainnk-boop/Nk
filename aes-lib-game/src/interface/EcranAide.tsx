// Aide : commandes, déroulement d'une mission, économie, soutiens et règles.
import { EcranCod } from './Composants';
import { Monnaies } from './EcranJouer';
import { naviguer } from './navigation';
import { sonClic } from '../sons/audio';

const SECTIONS: { titre: string; points: string[] }[] = [
  {
    titre: 'Se déplacer et viser',
    points: [
      'Pouce gauche : le joystick apparaît où vous touchez ; poussez à fond vers l’avant pour courir.',
      'Pouce droit : glissez pour regarder. Glisser sur le bouton TIR fait aussi tourner la vue.',
      'VISER zoome et rend le tir précis. ACCR. pour s’accroupir derrière un muret.',
      'Clavier : ZQSD/WASD, souris, R recharger, G grenade, F compétence, E action, V soutien, M carte, Échap pause.',
    ],
  },
  {
    titre: 'Munitions et armes',
    points: [
      'RECHARGER : remet un chargeur plein. Quand le chargeur est vide, le rechargement est automatique.',
      'Ramassez les chargeurs laissés par les ennemis en passant dessus.',
      'Caisses de munitions vertes : touchez « Munitions » pour tout remplir.',
      'Arme d’un ennemi au sol : touchez « Prendre » pour l’échanger contre votre arme principale.',
      'Touchez le cadre de l’arme (en bas) pour passer à l’arme secondaire.',
    ],
  },
  {
    titre: 'Moto',
    points: ['Approchez d’une moto et touchez « Monter ». Joystick : avant = accélérer, arrière = freiner, côtés = tourner.', 'Touchez « Descendre » pour reprendre le combat à pied.'],
  },
  {
    titre: 'Soutiens (bouton SOUTIEN)',
    points: [
      'Frappe de missiles : visez une zone dégagée, sans civils, puis confirmez. Les missiles tombent 4 secondes plus tard.',
      'Avion cargo : largue une caisse par parachute près de vous (munitions, grenades, soins).',
      'Renforts de la base : deux soldats arrivent et vous suivent.',
      'Chaque soutien se recharge après utilisation : le compteur s’affiche sur le bouton.',
    ],
  },
  {
    titre: 'Carte',
    points: ['Touchez la mini-carte en haut à droite pour voir tout le terrain : objectifs, coffres, caisses, motos et alliés.', 'Dans le menu, « Carte » montre les 4 pays ; le bouton « Vue d’ensemble » recadre tout le territoire.'],
  },
  {
    titre: 'Coffres surprise, argent et diamants',
    points: [
      'Des coffres sont cachés dans chaque mission : bronze, argent ou or. Touchez « Ouvrir le coffre ».',
      'Leur contenu est révélé à la fin de la mission : argent, et diamants pour les coffres en or.',
      'L’argent achète des armes et équipements à la boutique avant d’avoir l’XP.',
      'Les diamants améliorent les armes (3 niveaux) et donnent une promotion express au grade suivant.',
    ],
  },
  {
    titre: 'Règles d’engagement',
    points: [
      'Protégez les civils : un civil touché est une faute. Trop de fautes et la mission échoue.',
      'Les ennemis qui lèvent les mains se rendent : ne tirez pas.',
      'Soldats corrompus : uniforme sans drapeau et brassard rouge. Nos soldats portent le casque et le drapeau sur l’épaule.',
    ],
  },
];

export function EcranAide() {
  return (
    <EcranCod titre="Aide" droite={<Monnaies />}>
      <div className="articles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {SECTIONS.map((s) => (
          <section className="article" key={s.titre}>
            <span className="nom">{s.titre}</span>
            <ul className="petit" style={{ margin: 0, paddingLeft: 18 }}>
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="ligne" style={{ marginTop: 10 }}>
        <button
          className="bouton principal"
          onClick={() => {
            sonClic();
            naviguer('entrainement');
          }}
        >
          Lancer l’entraînement
        </button>
        <button
          className="bouton"
          onClick={() => {
            sonClic();
            naviguer('reglages');
          }}
        >
          Déplacer les boutons
        </button>
      </div>
    </EcranCod>
  );
}
