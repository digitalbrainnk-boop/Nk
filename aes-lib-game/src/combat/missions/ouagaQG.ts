// Ouagadougou — phase 1 : « Reprendre le QG ».
// Le QG de la force commune (bâtiment fictif à 3 niveaux) est occupé par le
// Front des Ombres. Cour, rez-de-chaussée, 1er étage (civils retenus, salle
// radio) puis toit (chef de zone) : on hisse le drapeau à la fin.
import { Vector3 } from 'three';
import { fenetre, porte, PALETTES, type Constructeur } from '../moteur/constructeur';
import { creerObjet } from '../moteur/modeles';
import type { DefinitionMission } from '../moteur/mission';
import type { Moteur } from '../moteur/moteur';
import type { Agent } from '../moteur/agents';

const Y1 = 3.4;
const Y2 = 6.8;
const MUR = 0xd9c7a2;
const MUR_INT = 0xe6dccb;
const SOL_INT = 0x8f8270;

export function missionQG(): DefinitionMission {
  const groupes: Record<'cour' | 'rdc' | 'etage' | 'toit', Agent[]> = { cour: [], rdc: [], etage: [], toit: [] };
  let otages: Agent[] = [];
  let etape = 0;
  let registres = { pris: false, detruits: false, mesh: null as null | ReturnType<typeof creerObjet> };
  let chef: Agent | null = null;
  let drapeauHisse = false;
  let finDans = -1;
  const restants = (g: Agent[]) => g.filter((a) => a.vivant && !a.rendu).length;

  function construire(c: Constructeur) {
    // --- rue et quartier autour ---
    c.route(-60, 46, 60, 56);
    c.route(-4, 24, 4, 46);
    c.route(-60, -45, -50, 70);
    for (let x = -56; x <= 56; x += 14) {
      if (Math.abs(x) < 8) continue;
      c.maison(x - 5, 60, x + 4, 68, { portes: [{ cote: 'n', pos: 0.5 }] });
    }
    c.maison(36, 28, 48, 40, { portes: [{ cote: 's', pos: 0.4 }], cloison: true });
    c.maison(-50, 28, -38, 40, { portes: [{ cote: 's', pos: 0.6 }], cloison: true });
    c.maison(38, -20, 50, -6, { portes: [{ cote: 'o', pos: 0.5 }] });
    for (const [x, z] of [[-44, 50], [-26, 50], [24, 51], [44, 50], [-36, 18], [40, 14], [-44, -30], [44, -34], [20, 40], [-22, 40]]) c.arbre(x, z, 1.1);
    c.epave(-8, 52, 'x', 0x5a6040); // véhicule de la force commune (couvert)
    c.epave(18, 50, 'x');
    c.epave(-30, 53, 'x');
    c.lampadaire(10, 46);
    c.lampadaire(-14, 46);
    c.citerne(-46, -10);
    // motos garées au bord de la rue, animaux du quartier
    c.placesMotos.push({ x: 5.2, z: 50.5, yaw: Math.PI / 2 }, { x: -20, z: 47.6, yaw: -Math.PI / 2 });
    c.zonesAnimaux.push({ x: -30, z: 57.5, r: 4, especes: ['chevre', 'chevre', 'mouton', 'poule'] }, { x: 30, z: 57.5, r: 4, especes: ['chevre', 'poule', 'poule'] });
    c.horizon(115);

    // --- enceinte du QG ---
    c.enceinte(-32, -32, 32, 26, 2.6, 0xc9a77e, [{ cote: 's', pos: 0.5, largeur: 6 }]);
    // poste de garde
    c.maison(8, 17, 14, 23, { hauteur: 3, portes: [{ cote: 'o', pos: 0.5 }] });
    // couverts de la cour
    c.sacs(-10, 16, 4, 'x');
    c.sacs(12, 9, 4, 'x');
    c.sacs(-20, 4, 4, 'z');
    c.sacs(22, -4, 3.5, 'z');
    c.sacs(-4, 12, 3, 'x');
    c.epave(-22, 16, 'z', 0x6a6a50);
    c.epave(22, 10, 'z', 0x3a4a5a);
    c.caisse(-26, 22, 1.1);
    c.caisse(-24.6, 22, 1.1);
    c.caisse(26, 20, 1.1);
    c.baril(27.5, 20.5);
    c.baril(-27, -20);
    c.caisse(-26, -24, 1.1);
    c.arbre(-24, -10, 1);
    c.arbre(25, -22, 1);

    // --- bâtiment principal : x -16..16, z -14..6 ---
    const x0 = -16;
    const x1 = 16;
    const z0 = -14;
    const z1 = 6;
    const ep = 0.3;
    for (const y of [0, Y1]) {
      const h = Y1;
      const sud = [4, 10, 22, 28].map((cx) => fenetre(cx, 1.3));
      if (y === 0) sud.push(porte(16, 2.4));
      c.mur(x0, z1, x1, z1, y, h, ep, MUR, sud);
      c.mur(x0, z0, x1, z0, y, h, ep, MUR, [6, 13, 19, 26].map((cx) => fenetre(cx, 1.3)));
      c.mur(x0, z0 + ep / 2, x0, z1 - ep / 2, y, h, ep, MUR, [fenetre(4, 1.2), fenetre(14, 1.2)]);
      c.mur(x1, z0 + ep / 2, x1, z1 - ep / 2, y, h, ep, MUR, y === 0 ? [porte(6, 1.4), fenetre(15, 1.2)] : [fenetre(5, 1.2), fenetre(15, 1.2)]);
    }
    // parapet du toit
    for (const [ax, az, bx, bz] of [
      [x0, z1, x1, z1],
      [x0, z0, x1, z0],
      [x0, z0, x0, z1],
      [x1, z0, x1, z1],
    ]) c.mur(ax, az, bx, bz, Y2, 1.0, ep, MUR, [], 'couvert');
    // sols
    c.revetement(x0, z0, x1, z1, 0.04, SOL_INT, 'beton');
    c.dalle(x0, z0, x1, z1, Y1, SOL_INT, [{ x0: -15.85, z0: -11, x1: -13.5, z1: -1 }]);
    c.dalle(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, Y2, 0x8a7a68, [{ x0: 13.5, z0: -11, x1: 15.85, z1: -1 }]);
    // escaliers
    c.escalier(-15.8, -13.6, -11, -1, 'z', 0, Y1, -1, 0x9a8a74);
    c.escalier(13.6, 15.8, -11, -1, 'z', Y1, Y2, 1, 0x9a8a74);
    // garde-corps du toit autour de la trémie
    c.mur(13.5, -11, 13.5, -1, Y2, 1.0, 0.12, 0x6a6a6a, [], 'couvert');
    c.mur(13.5, -11, 15.85, -11, Y2, 1.0, 0.12, 0x6a6a6a, [], 'couvert');

    // RDC : cloisons
    const h = Y1 - 0.25;
    c.mur(-6, -3, -6, 6 - ep / 2, 0, h, 0.2, MUR_INT, [porte(4.5, 1.3)]);
    c.mur(6, -3, 6, 6 - ep / 2, 0, h, 0.2, MUR_INT, [porte(4.5, 1.3)]);
    c.mur(-13.4, -3, 16 - ep / 2, -3, 0, h, 0.2, MUR_INT, [porte(4.4, 1.3), porte(13.4, 2.0), porte(24.4, 1.3)]);
    c.mur(-13.4, -14 + ep / 2, -13.4, -3, 0, h, 0.2, MUR_INT, []);
    c.mur(4, -14 + ep / 2, 4, -3, 0, h, 0.2, MUR_INT, [porte(5.5, 1.3)]);
    // mobilier RDC (couverts)
    c.bloc(-4, 0, -10, 2, 0.95, -8.6, 0x6a5a48, 'couvert');
    c.bloc(-11, 0, -7, -8, 0.95, -5.8, 0x6a5a48, 'couvert');
    c.bloc(8, 0, -11, 12, 0.95, -9.8, 0x6a5a48, 'couvert');
    c.bloc(-2.5, 0, 2, 2.5, 1.05, 3, 0x5a4a3a, 'couvert'); // accueil
    c.caisse(-10, 3, 1);
    c.caisse(11, 2, 1);
    for (const px of [-8, 0, 8]) c.bloc(px - 0.3, 0, -12.5, px + 0.3, h, -11.9, 0xcfc2a8, 'mur');

    // 1er étage : couloir nord, salles
    c.mur(-13.5, -11, 13.5, -11, Y1, h, 0.2, MUR_INT, [porte(6.5, 1.3), porte(13.5, 1.3), porte(20.5, 1.3)]);
    c.mur(-13.5, -11, -13.5, 6 - ep / 2, Y1, h, 0.2, MUR_INT, []);
    c.mur(13.5, -11, 13.5, 6 - ep / 2, Y1, h, 0.2, MUR_INT, []);
    c.mur(-2, -11, -2, 6 - ep / 2, Y1, h, 0.2, MUR_INT, [porte(9, 1.3)]);
    c.mur(5, -11, 5, 6 - ep / 2, Y1, h, 0.2, MUR_INT, [porte(11, 1.3)]);
    // mobilier 1er étage
    c.bloc(-11, Y1, 2, -7, Y1 + 0.95, 3, 0x6a5a48, 'couvert');
    c.bloc(0, Y1, -6, 3.5, Y1 + 0.95, -4.8, 0x6a5a48, 'couvert');
    c.bloc(8, Y1, -8, 12, Y1 + 0.95, -6.8, 0x4a5058, 'couvert'); // table radio
    c.bloc(11, Y1, 1, 13, Y1 + 1.8, 2, 0x3a4048, 'mur'); // baie radio
    c.caisse(-4, 3, 1, Y1);
    c.caisse(8, 3, 1, Y1);

    // Toit : citerne, antenne, sacs, mât
    c.bloc(-12, Y2, -11, -8, Y2 + 1.6, -7, 0xb0a898, 'mur');
    c.antenne(10, -10, 6, Y2);
    c.sacs(-4, 3.2, 3, 'x', Y2);
    c.sacs(6, 3.2, 3, 'x', Y2);
    c.sacs(-6, -6, 3, 'z', Y2);
    c.sacs(9, -2.5, 3, 'z', Y2);
    c.caisse(2, -9, 1, Y2);
    c.bloc(-0.06, Y2, 1.94, 0.06, Y2 + 6, 2.06, 0xd0d0d0, null); // mât

    return { depart: { x: 0, y: 0, z: 60 }, yaw: 0 };
  }

  return {
    id: 'ouagadougou.phase1',
    titre: 'Reprendre le QG',
    lieu: 'QG de commandement, Ouagadougou',
    ambiance: { meteo: 'clair', moment: 'jour' },
    palette: PALETTES.laterite,
    limites: { x0: -62, z0: -48, x1: 62, z1: 72 },
    parSecondes: 540,
    pays: 'bf',
    quetes: [
      { id: 'q1', texte: 'Récupérer les registres radio intacts' },
      { id: 'q2', texte: 'Aucun civil blessé' },
    ],
    construire,
    demarrer(m: Moteur) {
      const E = (g: keyof typeof groupes, type: 'fantassin' | 'chef', x: number, y: number, z: number, o: { r?: number; sentinelle?: boolean; yaw?: number } = {}) => {
        const a = m.ajouterEnnemi(type, { x, y, z }, { zone: o.r ? { x, z, r: o.r } : undefined, sentinelle: o.sentinelle, yaw: o.yaw ?? 0 });
        groupes[g].push(a);
        return a;
      };
      // Cour
      E('cour', 'fantassin', -10, 0, 14.5, { r: 4, yaw: Math.PI });
      E('cour', 'fantassin', 12, 0, 7.5, { r: 3, yaw: Math.PI });
      E('cour', 'fantassin', -18.5, 0, 4, { r: 4, yaw: 0 });
      E('cour', 'fantassin', 20.5, 0, -4, { r: 3, yaw: Math.PI / 2 });
      E('cour', 'fantassin', 11, 3.22, 20, { sentinelle: true, yaw: -Math.PI / 2 });
      E('cour', 'fantassin', -4, 0, 10.5, { sentinelle: true, yaw: Math.PI });
      // Rez-de-chaussée
      E('rdc', 'fantassin', 0, 0, 0, { r: 3, yaw: Math.PI });
      E('rdc', 'fantassin', -10, 0, 1, { sentinelle: true, yaw: Math.PI / 2 });
      E('rdc', 'fantassin', 10, 0, 0, { sentinelle: true, yaw: -Math.PI / 2 });
      E('rdc', 'fantassin', -2, 0, -7, { r: 3 });
      E('rdc', 'fantassin', 9, 0, -8, { sentinelle: true, yaw: Math.PI });
      // 1er étage
      E('etage', 'fantassin', -8, Y1, -5, { sentinelle: true, yaw: Math.PI });
      E('etage', 'fantassin', -4.5, Y1, -1, { sentinelle: true, yaw: -Math.PI / 2 });
      E('etage', 'fantassin', 2, Y1, -12.5, { r: 4, yaw: -Math.PI / 2 });
      E('etage', 'fantassin', 9, Y1, -3, { sentinelle: true, yaw: Math.PI });
      // Toit
      chef = E('toit', 'chef', 0, Y2, -4, { sentinelle: true, yaw: Math.PI });
      E('toit', 'fantassin', -5, Y2, 4.5, { sentinelle: true, yaw: Math.PI });
      E('toit', 'fantassin', 6, Y2, 4.5, { sentinelle: true, yaw: Math.PI });
      E('toit', 'fantassin', -7.5, Y2, -6, { sentinelle: true, yaw: Math.PI / 2 });
      // Civils retenus (1er étage, salle ouest)
      const sortie = { x: 0, y: 0, z: 30 };
      otages = [m.ajouterOtage({ x: -9, y: Y1, z: -7 }, sortie, Math.PI), m.ajouterOtage({ x: -6, y: Y1, z: -8.5 }, sortie, 0.4), m.ajouterOtage({ x: -11, y: Y1, z: -2 }, sortie, -0.6)];
      // Passants dans la rue, qui fuient dans les maisons
      const refuges = [
        { x: 42, y: 0, z: 34 },
        { x: -44, y: 0, z: 34 },
        { x: -1, y: 0, z: 64 },
      ];
      for (const [x, z] of [[-20, 50], [26, 47], [34, 52]]) m.ajouterCivil({ x, y: 0, z }, { zone: { x, z, r: 6 }, refuges });
      // Registres radio (quête 1)
      const reg = creerObjet(0x2f5d7a, 0.45);
      reg.position.set(10, Y1 + 0.95, -7.4);
      m.ajouterObjet(reg);
      registres = { pris: false, detruits: false, mesh: reg };
      m.ajouterInteraction({
        pos: new Vector3(10, Y1 + 1, -7.4),
        rayon: 2.2,
        libelle: 'Prendre les registres',
        actif: () => !registres.pris && !registres.detruits,
        action: () => {
          registres.pris = true;
          m.retirerObjet(reg);
          m.quete('q1', true);
          m.radio('QG', 'Registres radio récupérés. Excellent travail.');
        },
      });
      // Mât du toit : hisser le drapeau
      m.ajouterInteraction({
        pos: new Vector3(0, Y2 + 1, 2),
        rayon: 2.4,
        libelle: 'Hisser le drapeau',
        actif: () => etape === 4 && !drapeauHisse,
        action: () => {
          drapeauHisse = true;
          m.hisserDrapeau({ x: 0, y: Y2, z: 2 }, 6, false);
          m.radio('QG', 'Le drapeau flotte sur le QG ! Ouagadougou respire.', undefined, 5);
          m.objectif('QG repris', 'Le drapeau du Burkina Faso est levé.');
          m.marqueur(null);
          finDans = 4;
        },
      });
      m.objectif('Entrez dans l’enceinte du QG', 'Neutralisez les gardes de la cour');
      m.marqueur({ x: 0, y: 1, z: 26 });
      m.radio('QG', 'Ici le QG de la force commune. Le Front des Ombres tient notre QG. Reprenez-le, étage par étage.', undefined, 6);
      m.radio('QG', 'Du personnel civil est retenu au 1er étage : ne les touchez pas.', undefined, 5);
      m.quete('q2', true);
    },
    mettreAJour(m: Moteur, dt: number) {
      const enRdc = (n: number) => `${n} ennemi${n > 1 ? 's' : ''} restant${n > 1 ? 's' : ''}`;
      if (finDans > 0) {
        finDans -= dt;
        if (finDans <= 0) {
          if (!registres.pris && !registres.detruits) m.quete('q1', false);
          m.terminer(true, 'Le QG de la force commune est repris.');
        }
        return;
      }
      if (etape === 0) {
        const n = restants(groupes.cour);
        m.detailObjectif(`Gardes de la cour : ${enRdc(n)}`);
        if (m.joueur.pos.z < 24 && m.joueur.pos.z > -32) m.objectif('Nettoyez la cour du QG', enRdc(n));
        if (n === 0) {
          etape = 1;
          m.objectif('Rez-de-chaussée : reprenez le hall', enRdc(restants(groupes.rdc)));
          m.marqueur({ x: 0, y: 1, z: 6 });
          m.radio('QG', 'Cour sécurisée. Entrez par la grande porte, au sud.');
        }
      } else if (etape === 1) {
        const n = restants(groupes.rdc);
        m.detailObjectif(enRdc(n));
        if (m.joueur.pos.z < 5) m.marqueur(null);
        if (n === 0) {
          etape = 2;
          m.objectif('1er étage : libérez les 3 civils', 'Escalier ouest, puis salle de gauche');
          m.marqueur({ x: -14.7, y: 1, z: -1.5 });
          m.radio('QG', 'Rez-de-chaussée repris. Montez au 1er étage par l’escalier ouest.');
        }
      } else if (etape === 2) {
        const libres = otages.filter((o) => !o.estRetenu || !o.vivant).length;
        const n = restants(groupes.etage);
        m.detailObjectif(`Civils libérés : ${otages.filter((o) => !o.estRetenu && o.vivant).length}/3 · ${enRdc(n)}`);
        if (m.joueur.pos.y > Y1 - 0.3) m.marqueur(otages.find((o) => o.estRetenu) ? { x: -8, y: Y1 + 1, z: -5 } : null);
        if (libres === 3 && n === 0) {
          etape = 3;
          m.objectif('Toit : neutralisez le chef de zone', 'Escalier est, au bout du couloir nord');
          m.marqueur({ x: 14.7, y: Y1 + 1, z: -12.5 });
          m.radio('QG', 'Les civils sont en route vers la sortie. Le chef de zone est sur le toit.');
          if (!registres.pris) m.radio('QG', 'N’oubliez pas les registres radio dans la salle est.', undefined, 4);
        }
      } else if (etape === 3) {
        const n = restants(groupes.toit);
        if (chef) m.barre = chef.vivant ? { nom: 'Chef de zone', valeur: Math.max(0, chef.vie / chef.vieMax) } : null;
        m.detailObjectif(enRdc(n));
        if (m.joueur.pos.y > Y2 - 0.3) m.marqueur(null);
        if (n === 0) {
          etape = 4;
          m.barre = null;
          m.objectif('Hissez le drapeau sur le toit', 'Approchez du mât');
          m.marqueur({ x: 0, y: Y2 + 1.5, z: 2 });
          m.radio('Capitaine Zongo', 'Toit sécurisé. Laafi bala.', 'Mooré : « Laafi bala. » (Tout va bien.)', 5);
        }
      }
    },
    surEvenement(m: Moteur, e) {
      if (e.type === 'touche' && e.source.joueur && e.agent.camp === 'civil') m.quete('q2', false);
      if (e.type === 'renforts' && e.agent === chef) {
        // renforts depuis l'escalier est
        for (let i = 0; i < 2; i++) {
          const a = m.ajouterEnnemi('fantassin', { x: 14.7, y: Y1, z: -13 + i * 0.8 }, { alerte: true });
          groupes.toit.push(a);
        }
      }
    },
    surExplosion(m: Moteur, pos: Vector3) {
      if (!registres.pris && !registres.detruits && pos.distanceTo(new Vector3(10, Y1 + 1, -7.4)) < 4.5) {
        registres.detruits = true;
        if (registres.mesh) m.retirerObjet(registres.mesh);
        m.quete('q1', false);
        m.radio('QG', 'Les registres radio ont été détruits par l’explosion…', undefined, 4);
      }
    },
  };
}
