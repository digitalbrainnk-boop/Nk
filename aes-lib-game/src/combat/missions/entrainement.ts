// Entraînement : tutoriel guidé d'environ 2 minutes sur un terrain de tir.
// Chaque étape apprend un geste ; l'étape suivante ne s'ouvre qu'une fois
// le geste réussi. Aucun ennemi réel : cibles et mannequin.
import { Vector3 } from 'three';
import { PALETTES, type Constructeur } from '../moteur/constructeur';
import { creerCible, creerHumain, styleCivil } from '../moteur/modeles';
import type { DefinitionMission } from '../moteur/mission';
import type { CibleEntrainement, Moteur } from '../moteur/moteur';

interface Etape {
  titre: string;
  tactile: string;
  clavier: string;
  marqueur?: { x: number; y: number; z: number };
  debut?: (m: Moteur) => void;
  fini: (m: Moteur) => boolean;
}

export function missionEntrainement(): DefinitionMission {
  let i = -1;
  let attente = 0;
  let yaw0 = 0;
  let pitch0 = 0;
  let compte0 = 0;
  const cibles: CibleEntrainement[] = [];
  let mannequinLibere = false;

  function poserCible(m: Moteur, x: number, z: number) {
    const { groupe, panneau } = creerCible();
    groupe.position.set(x, 0, z);
    m.ajouterObjet(groupe);
    const c: CibleEntrainement = {
      pos: new Vector3(x, 0, z),
      rayon: 0.48,
      hauteur: 1.35,
      touchee: false,
      surTouche: () => {
        let t = 0;
        m.animer(groupe, (dt) => {
          t += dt;
          panneau.rotation.x = Math.min(Math.PI / 2, t * 6);
          return t < 0.4;
        });
      },
    };
    cibles.push(c);
    m.ciblesEntrainement.push(c);
    return c;
  }
  const restantes = () => cibles.filter((c) => !c.touchee).length;

  const etapes: Etape[] = [
    {
      titre: 'Avancez jusqu’au repère',
      tactile: 'Joystick à gauche de l’écran (posez le pouce n’importe où à gauche).',
      clavier: 'Touches Z Q S D (ou W A S D / flèches).',
      marqueur: { x: 0, y: 1, z: 6 },
      fini: (m) => m.joueur.pos.distanceTo(new Vector3(0, 0, 6)) < 2.5,
    },
    {
      titre: 'Regardez autour de vous',
      tactile: 'Glissez le doigt sur la moitié droite de l’écran.',
      clavier: 'Bougez la souris (cliquez d’abord dans le jeu).',
      debut: (m) => {
        yaw0 = m.joueur.yaw;
        pitch0 = m.joueur.pitch;
      },
      fini: (m) => Math.abs(m.joueur.yaw - yaw0) + Math.abs(m.joueur.pitch - pitch0) > 1.4,
    },
    {
      titre: 'Abattez les 3 cibles',
      tactile: 'Bouton TIRER (gardez-le appuyé pour une rafale).',
      clavier: 'Clic gauche.',
      marqueur: { x: 0, y: 1.4, z: -6 },
      debut: (m) => {
        for (const x of [-3, 0, 3]) poserCible(m, x, -6);
      },
      fini: () => restantes() === 0,
    },
    {
      titre: 'Visez et touchez la cible lointaine',
      tactile: 'Bouton VISER, puis TIRER.',
      clavier: 'Clic droit pour viser, clic gauche pour tirer.',
      marqueur: { x: 0, y: 1.4, z: -32 },
      debut: (m) => {
        compte0 = m.compteurs.viseeTouche;
        poserCible(m, 0, -32);
      },
      fini: (m) => restantes() === 0 && m.compteurs.viseeTouche > compte0,
    },
    {
      titre: 'Rechargez votre arme',
      tactile: 'Bouton RECHARGER.',
      clavier: 'Touche R.',
      debut: (m) => (compte0 = m.compteurs.rechargements),
      fini: (m) => m.compteurs.rechargements > compte0,
    },
    {
      titre: 'Accroupissez-vous derrière le muret',
      tactile: 'Allez au repère puis bouton S’ACCROUPIR.',
      clavier: 'Allez au repère puis touche C (ou Ctrl).',
      marqueur: { x: 6, y: 0.5, z: 1.2 },
      fini: (m) => m.accroupi && m.joueur.pos.distanceTo(new Vector3(6, 0, 1.2)) < 2.6,
    },
    {
      titre: 'Lancez une grenade sur le groupe de cibles',
      tactile: 'Bouton GRENADE (elle part là où vous regardez, en cloche).',
      clavier: 'Touche G.',
      marqueur: { x: 6, y: 1.4, z: -14 },
      debut: (m) => {
        for (const [x, z] of [[5, -14], [7, -14], [6, -15.5]]) poserCible(m, x, z);
        m.grenades = Math.max(m.grenades, 3);
        compte0 = m.compteurs.grenades;
      },
      fini: (m) => m.compteurs.grenades > compte0 && restantes() <= 1,
    },
    {
      titre: 'Utilisez la compétence de votre soldat',
      tactile: 'Bouton rond COMPÉTENCE (se recharge ensuite).',
      clavier: 'Touche F (ou Q).',
      debut: (m) => (compte0 = m.compteurs.competences),
      fini: (m) => m.compteurs.competences > compte0,
    },
    {
      titre: 'Donnez un ordre à vos coéquipiers',
      tactile: 'Boutons SUIVRE / TENIR / ATTAQUER en haut à droite.',
      clavier: 'Touches 3 (suivre), 4 (tenir), 5 (attaquer).',
      debut: (m) => (compte0 = m.compteurs.suivre + m.compteurs.tenir + m.compteurs.attaquer),
      fini: (m) => m.compteurs.suivre + m.compteurs.tenir + m.compteurs.attaquer > compte0,
    },
    {
      titre: 'Libérez le mannequin attaché',
      tactile: 'Approchez-vous puis bouton d’action (au-dessus de TIRER).',
      clavier: 'Approchez-vous puis touche E (ou Espace).',
      marqueur: { x: -7, y: 1, z: -2 },
      fini: () => mannequinLibere,
    },
  ];

  function passer(m: Moteur) {
    i++;
    if (i >= etapes.length) {
      m.objectif('Entraînement terminé', 'Vous êtes prêt pour le terrain.');
      m.marqueur(null);
      m.radio('Instructeur', 'Excellent ! Vous êtes prêt. Bonne chance sur le terrain.', undefined, 4);
      m.terminer(true, 'Entraînement terminé.', 3);
      return;
    }
    const e = etapes[i];
    e.debut?.(m);
    m.objectif(`${i + 1}/${etapes.length} · ${e.titre}`, '');
    m.marqueur(e.marqueur ?? null);
    attente = 0.6;
  }

  return {
    id: 'entrainement',
    titre: 'Entraînement',
    lieu: 'Terrain de tir de la force commune',
    ambiance: { meteo: 'clair', moment: 'jour' },
    palette: PALETTES.laterite,
    limites: { x0: -24, z0: -44, x1: 24, z1: 22 },
    parSecondes: 150,
    pays: 'bf',
    entrainement: true,
    quetes: [],
    construire(c: Constructeur) {
      c.enceinte(-22, -42, 22, 20, 2.4, 0xc9a27a, []);
      // pas de tir
      c.route(-2, -40, 2, 18);
      c.mur(3, 0.5, 9, 0.5, 0, 1.0, 0.4, 0xb8a888, [], 'couvert');
      c.sacs(-10, -20, 4, 'x');
      c.caisse(12, -24, 1.2);
      c.caisse(-14, -8, 1.2);
      c.baril(10, 10);
      c.baril(-12, 12);
      for (const [x, z] of [[-18, -36], [18, -36], [-18, 14], [18, 14]]) c.arbre(x, z, 1);
      c.maison(-12, -6, -4, 2, { portes: [{ cote: 'e', pos: 0.5 }], hauteur: 3 });
      // moto pour apprendre à conduire, poules et chèvre près de la maison
      c.placesMotos.push({ x: 6, z: 11.5, yaw: 0.25 });
      c.zonesAnimaux.push({ x: -8, z: 6, r: 2.6, especes: ['poule', 'poule', 'chevre'] });
      c.horizon(70);
      return { depart: { x: 0, y: 0, z: 15 }, yaw: 0 };
    },
    demarrer(m: Moteur) {
      // mannequin attaché (otage factice)
      const modele = creerHumain(styleCivil(() => 0.3));
      modele.racine.position.set(-7, 0, -2);
      modele.racine.rotation.y = Math.PI / 2;
      m.ajouterObjet(modele.racine);
      let pose: 'agenouille' | 'normal' = 'agenouille';
      m.animer(modele.racine, (dt) => {
        modele.animer(dt, 0, false, pose, 0);
        return true;
      });
      m.ajouterInteraction({
        pos: new Vector3(-7, 0.8, -2),
        rayon: 2,
        libelle: 'Libérer',
        actif: () => i === etapes.length - 1 && !mannequinLibere,
        action: () => {
          mannequinLibere = true;
          pose = 'normal';
        },
      });
      m.radio('Instructeur', 'Bienvenue sur le terrain de tir. Suivez les consignes affichées en haut de l’écran.', undefined, 5);
      passer(m);
    },
    mettreAJour(m: Moteur, dt: number) {
      if (i < 0 || i >= etapes.length) return;
      if (attente > 0) {
        attente -= dt;
        return;
      }
      const e = etapes[i];
      m.detailObjectif(m.controles.e.clavier ? e.clavier : e.tactile);
      if (e.fini(m)) {
        m.radio('Instructeur', ['Bien.', 'Parfait.', 'Très bien.', 'C’est ça.'][i % 4], undefined, 1.6);
        passer(m);
      }
    },
  };
}
