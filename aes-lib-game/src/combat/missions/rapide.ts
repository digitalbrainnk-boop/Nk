// Opération rapide : un quartier généré au hasard (concessions, marché,
// terrains vagues) et un objectif court : élimination, sauvetage d'otages
// ou défense. Le décor suit la ville choisie (latérite, sahel, désert…).
import { Vector3 } from 'three';
import { paletteDuDecor, type Constructeur } from '../moteur/constructeur';
import type { DefinitionMission } from '../moteur/mission';
import type { Moteur } from '../moteur/moteur';
import type { Agent } from '../moteur/agents';
import type { Point3 } from '../moteur/monde';
import { NOMS_RAPIDE, type ConfigRapide } from '../modes';

const BLOC = 22;
const RUE = 8;
const N = 4;
const TAILLE = N * BLOC + (N + 1) * RUE; // 128
const MIN = -TAILLE / 2;

function origineBloc(i: number) {
  return MIN + RUE + i * (BLOC + RUE);
}

export function missionRapide(cfg: ConfigRapide): DefinitionMission {
  let s = cfg.graine >>> 0 || 1;
  const alea = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  // Plan des blocs : 0 concession, 1 marché, 2 terrain vague, 3 place centrale
  const plan: number[][] = [];
  for (let i = 0; i < N; i++) {
    plan.push([]);
    for (let j = 0; j < N; j++) plan[i].push(alea() < 0.62 ? 0 : alea() < 0.5 ? 1 : 2);
  }
  plan[1][1] = 3;
  const blocOtages = { i: 2 + Math.floor(alea() * 2), j: 2 + Math.floor(alea() * 2) };
  plan[blocOtages.i][blocOtages.j] = 0;
  const depart = { x: MIN + RUE / 2, y: 0, z: -MIN - RUE / 2 };
  const positionsEnnemis: Point3[] = [];
  const ennemis: Agent[] = [];
  let otages: Agent[] = [];
  let vague = 0;
  let pause = 12;
  const centrePlace = { x: origineBloc(1) + BLOC / 2, y: 0, z: origineBloc(1) + BLOC / 2 };

  function construire(c: Constructeur) {
    // rues
    for (let k = 0; k <= N; k++) {
      const a = MIN + k * (BLOC + RUE);
      c.route(a, MIN, a + RUE, -MIN);
      c.route(MIN, a, -MIN, a + RUE);
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x0 = origineBloc(i);
        const z0 = origineBloc(j);
        const x1 = x0 + BLOC;
        const z1 = z0 + BLOC;
        const type = plan[i][j];
        if (type === 0) {
          const cote = (['n', 's', 'e', 'o'] as const)[Math.floor(alea() * 4)];
          c.enceinte(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 1.9, c.choix(c.palette.murs), [{ cote, pos: 0.3 + alea() * 0.4, largeur: 3 }]);
          const opp = cote === 'n' ? 's' : cote === 's' ? 'n' : cote === 'e' ? 'o' : 'e';
          c.maison(x0 + 4, z0 + 4, x0 + 13, z0 + 11, { portes: [{ cote: opp === 'n' ? 's' : 'e', pos: 0.5 }, { cote: 'n', pos: 0.3 }], cloison: alea() < 0.5 });
          if (alea() < 0.7) c.maison(x0 + 12, z0 + 14, x1 - 3, z1 - 3, { portes: [{ cote: 'o', pos: 0.5 }] });
          c.caisse(x0 + 4, z1 - 4, 1);
          if (alea() < 0.5) c.baril(x1 - 4, z0 + 4);
          if (alea() < 0.6) c.arbre(x0 + 17, z0 + 6, 0.9);
          c.sacs(x0 + 8, z0 + 15, 3, 'x');
          c.cour(x0 + 0.7, z0 + 0.7, x1 - 0.7, z1 - 0.7, { rural: c.palette.acacia });
        } else if (type === 1) {
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (alea() < 0.8) c.etal(x0 + 4 + a * 7, z0 + 4 + b * 7);
          c.arbre(x0 + BLOC / 2, z0 + BLOC / 2, 1.2);
        } else if (type === 2) {
          // terrain vague : parfois un marigot d'eau claire
          const mare = alea() < 0.55;
          if (mare) c.marigot(x0 + 14, z0 + 13, 3.4 + alea(), 2.3 + alea() * 0.6);
          for (let k = 0; k < 3; k++) {
            const ax = x0 + 3 + alea() * (BLOC - 6);
            const az = z0 + 3 + alea() * (BLOC - 6);
            if (mare && Math.abs(ax - x0 - 14) < 6 && Math.abs(az - z0 - 13) < 5) continue;
            c.arbre(ax, az, 0.8 + alea() * 0.5);
          }
          c.epave(x0 + 7, z0 + 12, alea() < 0.5 ? 'x' : 'z');
          c.caisse(x0 + 15, z0 + 6, 1.1);
          c.buisson(x0 + 18, z0 + 18);
          c.mur(x0 + 2, z1 - 3, x0 + 12, z1 - 3, 0, 1.1, 0.35, c.choix(c.palette.murs), [], 'couvert');
          // troupeau qui pâture sur le terrain vague
          c.zonesAnimaux.push({ x: x0 + BLOC / 2, z: z0 + BLOC / 2, r: 7, especes: alea() < 0.5 ? ['vache', 'vache', 'mouton', 'mouton', 'mouton'] : ['ane', 'chevre', 'chevre', 'mouton', 'vache'] });
        } else {
          // place centrale : citerne, sacs de sable, petit marché
          c.citerne(x0 + 4, z0 + 4);
          c.sacs(x0 + 11, z0 + 8, 4, 'x');
          c.sacs(x0 + 11, z0 + 15, 4, 'x');
          c.sacs(x0 + 6, z0 + 11.5, 3, 'z');
          c.sacs(x0 + 16, z0 + 11.5, 3, 'z');
          c.etal(x0 + 18, z0 + 4);
          c.arbre(x0 + 18, z0 + 18, 1.2);
          c.caisse(x0 + 11, z0 + 11.5, 1);
        }
        if (type !== 3) {
          for (let k = 0; k < 2; k++) positionsEnnemis.push({ x: x0 + 6 + alea() * (BLOC - 12), y: 0, z: z0 + 6 + alea() * (BLOC - 12) });
        }
      }
    for (const [x, z] of [[MIN + 2, -MIN - 12], [MIN + 12, -MIN - 2]]) c.epave(x, z, 'x', 0x5a6040);
    // une moto garée au bord de la rue, juste devant le point de départ
    c.placesMotos.push({ x: depart.x + 2.4, z: depart.z - 6, yaw: 0.15 });
    // ligne électrique le long de la route ouest
    c.ligneElectrique(MIN - 1.7, MIN + 6, MIN - 1.7, -MIN - 6);
    c.horizon(TAILLE / 2 + 30);
    return { depart, yaw: 0 }; // regard le long de la rue ouest
  }

  const titre = `${NOMS_RAPIDE[cfg.type]} · ${cfg.ville}`;

  return {
    id: `rapide.${cfg.type}.${cfg.graine}`,
    titre,
    lieu: `Quartier généré, ${cfg.ville}`,
    ambiance: cfg.ambiance,
    palette: paletteDuDecor(cfg.decor),
    limites: { x0: MIN - 2, z0: MIN - 2, x1: -MIN + 2, z1: -MIN + 2 },
    parSecondes: cfg.type === 'defense' ? 330 : 360,
    pays: cfg.pays,
    espacementNav: 1.8,
    quetes: [],
    construire,
    demarrer(m: Moteur) {
      // mélange des positions et choix du nombre d'ennemis
      positionsEnnemis.sort(() => alea() - 0.5);
      const refuges = [depart, { x: -MIN - 4, y: 0, z: MIN + 4 }];
      for (let k = 0; k < 4; k++) {
        const p = positionsEnnemis[positionsEnnemis.length - 1 - k];
        m.ajouterCivil({ x: p.x + 2, y: 0, z: p.z + 2 }, { zone: { x: p.x, z: p.z, r: 5 }, refuges });
      }
      if (cfg.type === 'elimination') {
        for (const p of positionsEnnemis.slice(0, 12)) ennemis.push(m.ajouterEnnemi('fantassin', p, { zone: { x: p.x, z: p.z, r: 5 } }));
        const pc = positionsEnnemis[12];
        ennemis.push(m.ajouterEnnemi('chef', pc, { zone: { x: pc.x, z: pc.z, r: 3 } }));
        m.objectif('Neutralisez les ennemis du quartier', `${ennemis.length} ennemis signalés`);
        m.radio('QG', `Opération rapide à ${cfg.ville} : nettoyez le quartier, protégez les habitants.`);
      } else if (cfg.type === 'otages') {
        const x0 = origineBloc(blocOtages.i);
        const z0 = origineBloc(blocOtages.j);
        otages = [0, 1, 2].map((k) => m.ajouterOtage({ x: x0 + 6 + k * 1.4, y: 0, z: z0 + 7.5 }, depart, Math.PI));
        for (const [dx, dz] of [[8, 9], [5, 14], [16, 6], [10, 17]]) ennemis.push(m.ajouterEnnemi('fantassin', { x: x0 + dx, y: 0, z: z0 + dz }, { sentinelle: true }));
        for (const p of positionsEnnemis.slice(0, 6)) ennemis.push(m.ajouterEnnemi('fantassin', p, { zone: { x: p.x, z: p.z, r: 5 } }));
        m.objectif('Libérez les 3 otages', 'Ils sont retenus dans une concession à l’est');
        m.marqueur({ x: x0 + 8, y: 1, z: z0 + 8 });
        m.radio('QG', 'Trois habitants sont retenus. Libérez-les : ils rejoindront votre point de départ.');
      } else {
        m.objectif('Rejoignez la place centrale', 'Préparez la défense');
        m.marqueur({ ...centrePlace, y: 1 });
        m.radio('QG', 'Tenez la place centrale : trois vagues ennemies sont annoncées.');
      }
    },
    mettreAJour(m: Moteur, dt: number) {
      const vivants = ennemis.filter((a) => a.vivant && !a.rendu);
      if (cfg.type === 'elimination') {
        m.detailObjectif(`${vivants.length} ennemi${vivants.length > 1 ? 's' : ''} restant${vivants.length > 1 ? 's' : ''}`);
        // les derniers ennemis sont signalés sur la carte
        if (vivants.length <= 3) for (const a of vivants) a.revele = m.temps + 1;
        m.marqueur(vivants.length <= 3 && vivants[0] ? { x: vivants[0].pos.x, y: vivants[0].pos.y + 1.5, z: vivants[0].pos.z } : null);
        if (!vivants.length) m.terminer(true, 'Quartier sécurisé.');
      } else if (cfg.type === 'otages') {
        const sauves = otages.filter((o) => o.parti).length;
        const perdus = otages.filter((o) => !o.vivant).length;
        const libres = otages.filter((o) => !o.estRetenu).length;
        m.detailObjectif(`Libérés : ${libres}/3 · à l’abri : ${sauves}`);
        if (libres === 3) {
          m.objectif('Couvrez l’évacuation des otages', 'Ils rejoignent le point de départ');
          m.marqueur({ ...depart, y: 1 });
        }
        if (perdus > 0 && sauves + perdus === 3) m.terminer(sauves > 0, sauves > 0 ? 'Évacuation terminée, avec des pertes.' : 'Les otages n’ont pas pu être sauvés.');
        else if (sauves === 3) m.terminer(true, 'Les trois otages sont à l’abri.');
      } else {
        const surPlace = new Vector3(centrePlace.x, 0, centrePlace.z).distanceTo(m.joueur.pos) < 16;
        if (vague === 0) {
          // la première vague part quand le joueur est sur la place, ou après 45 s
          if (!surPlace && pause > 11 && m.temps < 45) return;
          pause -= dt;
          m.detailObjectif(`Première vague dans ${Math.ceil(pause)} s`);
          if (pause <= 0) {
            vague = 1;
            m.marqueur(null);
            apparition(m, 5);
          }
          return;
        }
        m.detailObjectif(`Vague ${vague}/3 · ${vivants.length} ennemi${vivants.length > 1 ? 's' : ''}`);
        if (!vivants.length) {
          if (vague === 3) {
            m.terminer(true, 'La place a tenu : trois vagues repoussées.');
            return;
          }
          vague++;
          m.radio('QG', `Vague ${vague - 1} repoussée. La suivante arrive !`);
          apparition(m, vague === 2 ? 7 : 9);
        }
        m.objectif(`Défendez la place : vague ${vague}/3`, '');
      }
    },
  };

  function apparition(m: Moteur, n: number) {
    const bords = [
      { x: MIN + 3, z: 0 },
      { x: -MIN - 3, z: 0 },
      { x: 0, z: MIN + 3 },
      { x: -MIN - 3, z: MIN + 3 },
      { x: MIN + 3, z: MIN + 3 },
    ];
    for (let k = 0; k < n; k++) {
      const b = bords[k % bords.length];
      const a = m.ajouterEnnemi(k === n - 1 && vague === 3 ? 'chef' : 'fantassin', { x: b.x + (alea() - 0.5) * 6, y: 0, z: b.z + (alea() - 0.5) * 6 });
      a.alerte = true;
      a.derniereVue.set(centrePlace.x, 0, centrePlace.z);
      a.tempsVue = m.temps - 8;
      ennemis.push(a);
    }
  }
}
