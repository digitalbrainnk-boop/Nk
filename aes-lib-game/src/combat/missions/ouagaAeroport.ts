// Ouagadougou — phase 2 : « Sécuriser l'aéroport » (défense par vagues,
// harmattan). Tenir la piste et le terminal pendant trois vagues, protéger
// la tour de contrôle, détruire les deux pick-up armés, puis laisser l'avion
// de ravitaillement se poser. Aéroport fictif, plan inventé.
import { Vector3 } from 'three';
import { fenetre, porte, PALETTES, type Constructeur } from '../moteur/constructeur';
import { creerAvionCargo, creerObjet } from '../moteur/modeles';
import type { DefinitionMission } from '../moteur/mission';
import type { Moteur } from '../moteur/moteur';
import type { Agent } from '../moteur/agents';
import type { Pickup } from '../moteur/vehicules';
import type { Cible, SourceDegats } from '../moteur/types';

const ENTREES = [
  { x: -20, z: 84 },
  { x: 38, z: 84 },
  { x: -72, z: 84 },
  { x: -98, z: 40 },
  { x: 98, z: 30 },
];

class Tour implements Cible {
  readonly id = 9000;
  readonly camp = 'allie' as const;
  readonly pos = new Vector3(4, 9, 2);
  vie = 1400;
  vieMax = 1400;
  accroupi = false;
  vitesse = 0;
  get vivant() {
    return this.vie > 0;
  }
  get ciblable() {
    return this.vie > 0;
  }
  yeux(v: Vector3) {
    return v.set(4, 17.5, 2);
  }
  centre(v: Vector3) {
    return v.set(4, 12, 2);
  }
  subir(d: number, s: SourceDegats) {
    if (s.joueur) return;
    this.vie = Math.max(0, this.vie - d);
  }
}

export function missionAeroport(): DefinitionMission {
  const tour = new Tour();
  let vague = 0;
  let pause = 14;
  let ennemis: Agent[] = [];
  const pickups: Pickup[] = [];
  let aSpawner: { type: 'fantassin' | 'chef'; entree: number; dans: number }[] = [];
  let atterrissage = -1;
  let tourDetruiteSignalee = false;
  let prochainRavitaillement = 0;

  function construire(c: Constructeur) {
    // Piste et tarmac
    c.revetement(-240, -72, 240, -50, 0.04, 0xd8d4ce, 'goudron');
    for (let x = -230; x < 230; x += 18) c.sur('lisse', () => c.t.boite(x, 0.04, -61.3, x + 9, 0.05, -60.7, c.couleur(0xe8e4da, 0.01)));
    c.revetement(-75, -50, 65, -4, 0.035, 0xc8c4bc, 'beton');
    c.revetement(-6, -50, 6, -40, 0.04, 0xe0dcd6, 'goudron');
    c.revetement(-62, 14, 16, 50, 0.035, 0xe8e2da, 'goudron');
    c.route(-24, 50, -16, 90);
    c.route(30, 50, 42, 90);
    // Avions garés (fictifs) : couverts
    for (const [x, z] of [[-40, -28], [34, -32]]) {
      c.bloc(x - 7, 0.8, z - 1.2, x + 7, 3, z + 1.2, 0xd8d8d0, 'mur');
      c.bloc(x - 1.5, 2, z - 8, x + 1.5, 2.3, z + 8, 0xb8b8b0, null);
      c.bloc(x - 0.3, 0, z - 0.3, x + 0.3, 0.8, z + 0.3, 0x3a3a3a, 'couvert');
    }
    // Terminal : x -55..-15, z -5..12
    const h = 5.2;
    const mur = 0xd6cbb4;
    c.mur(-55, 12, -15, 12, 0, h, 0.3, mur, [porte(10, 2.4), porte(30, 2.4), ...[4, 16, 20, 24, 36].map((x) => fenetre(x, 2.2))]);
    c.mur(-55, -5, -15, -5, 0, h, 0.3, mur, [porte(20, 2.6), ...[5, 10, 30, 35].map((x) => fenetre(x, 2.2))]);
    c.mur(-55, -5, -55, 12, 0, h, 0.3, mur, [fenetre(8, 2)]);
    c.mur(-15, -5, -15, 12, 0, h, 0.3, mur, [porte(9, 1.6)]);
    c.bloc(-55.3, h, -5.3, -14.7, h + 0.35, 12.3, 0x9a9088, 'sol');
    c.sols.push({ x0: -55.3, z0: -5.3, x1: -14.7, z1: 12.3, y: h + 0.35 });
    for (let x = -50; x <= -20; x += 7.5) c.bloc(x - 0.35, 0, 3, x + 0.35, h, 3.7, 0xcfc4ae, 'mur');
    for (let x = -48; x <= -24; x += 8) c.bloc(x, 0, -1, x + 4, 1.1, 0.2, 0x7a6a58, 'couvert');
    c.revetement(-54.8, -4.8, -15.2, 11.8, 0.03, 0xb8ae9c, 'beton');
    // Tour de contrôle (fictive)
    c.maison(0, -2, 8, 6, { hauteur: 4, portes: [{ cote: 's', pos: 0.5 }], couleur: 0xd8d0c0 });
    c.bloc(2.5, 4.2, 0.5, 5.5, 16, 3.5, 0xd8d0c0, 'mur');
    c.bloc(1, 16, -1, 7, 16.4, 5, 0x9a9a9a, null);
    c.bloc(1.1, 16.4, -0.9, 6.9, 18.6, 4.9, 0x23343e, null);
    c.bloc(0.8, 18.6, -1.2, 7.2, 19, 5.2, 0x9a9a9a, null);
    c.antenne(4, 2, 3, 19);
    // Hangar (refuge des civils)
    c.mur(25, -42, 55, -42, 0, 8, 0.4, 0xa8a8a0);
    c.mur(25, -42, 25, -16, 0, 8, 0.4, 0xa8a8a0, [porte(20, 2.2)]);
    c.mur(55, -42, 55, -16, 0, 8, 0.4, 0xa8a8a0);
    c.bloc(24.8, 8, -42.2, 55.2, 8.4, -15.8, 0x8a8a84, null);
    c.caisse(40, -30, 1.2);
    c.caisse(42, -30, 1.2);
    // Côté ville : parking, sacs de sable, murets
    for (const [x, z] of [[-50, 30], [-38, 34], [-26, 28], [-8, 36], [4, 30], [-44, 42], [-14, 44]]) c.epave(x, z, x % 2 ? 'x' : 'z');
    c.sacs(-44, 18, 5, 'x');
    c.sacs(-28, 18, 5, 'x');
    c.sacs(-12, 20, 4, 'x');
    c.sacs(8, 12, 4, 'x');
    c.sacs(-60, 8, 4, 'z');
    c.mur(-62, 50, -30, 50, 0, 1.1, 0.4, 0xb8a888, [], 'couvert');
    c.mur(-10, 50, 16, 50, 0, 1.1, 0.4, 0xb8a888, [], 'couvert');
    for (const [x, z] of [[-60, 22], [12, 22], [-64, 46], [20, 46], [60, 30], [-80, 20], [70, 10]]) c.arbre(x, z, 1);
    c.citerne(66, 40);
    c.caisse(-35, 15.5, 1.2);
    c.caisse(-33.6, 15.5, 1.2);
    // Clôture d'enceinte (avec portail et brèches)
    const cloture = (ax: number, az: number, bx: number, bz: number, trous: { c: number; l: number }[]) => c.mur(ax, az, bx, bz, 0, 2.4, 0.1, 0x8a8a86, trous.map((t) => ({ centre: t.c, largeur: t.l, bas: 0, haut: 3 })));
    cloture(-105, 62, 105, 62, [
      { c: 85, l: 10 },
      { c: 143, l: 8 },
      { c: 33, l: 8 },
    ]);
    cloture(-105, -80, -105, 62, [{ c: 120, l: 8 }]);
    cloture(105, -80, 105, 62, [{ c: 110, l: 8 }]);
    // Quartier au-delà de la clôture
    for (let x = -100; x <= 100; x += 16) {
      if (Math.abs(x + 20) < 9 || Math.abs(x - 38) < 9 || Math.abs(x + 72) < 7) continue;
      c.maison(x - 5, 70, x + 5, 78, { portes: [{ cote: 's', pos: 0.5 }] });
    }
    // troupeaux près du quartier et moto de service près du départ
    c.zonesAnimaux.push({ x: -50, z: 65, r: 5, especes: ['vache', 'vache', 'mouton', 'mouton'] }, { x: 60, z: 65, r: 5, especes: ['chevre', 'chevre', 'poule', 'ane'] });
    c.placesMotos.push({ x: -26.5, z: 19, yaw: Math.PI / 2 });
    c.horizon(150);
    return { depart: { x: -30, y: 0, z: 16 }, yaw: Math.PI };
  }

  function lancerVague(m: Moteur, n: number) {
    vague = n;
    const compo = n === 1 ? 7 : n === 2 ? 9 : 11;
    aSpawner = [];
    for (let i = 0; i < compo; i++) aSpawner.push({ type: 'fantassin', entree: i % (n === 1 ? 3 : 5), dans: i * 1.6 });
    if (n === 3) aSpawner.push({ type: 'chef', entree: 0, dans: 6 });
    if (n >= 2) {
      const trajet =
        n === 2
          ? [
              { x: -20, y: 0, z: 96 },
              { x: -20, y: 0, z: 60 },
              { x: -20, y: 0, z: 40 },
              { x: -16, y: 0, z: 30 },
            ]
          : [
              { x: 38, y: 0, z: 96 },
              { x: 38, y: 0, z: 56 },
              { x: 22, y: 0, z: 36 },
              { x: 10, y: 0, z: 27 },
            ];
      const p = m.ajouterPickup(trajet);
      pickups.push(p);
      m.radio('QG', 'Pick-up armé en approche ! Visez le tireur ou détruisez le véhicule.', undefined, 4);
    }
    m.objectif(`Vague ${n}/3 : défendez le terminal`, '');
    m.radio('QG', n === 1 ? 'Première vague : ils arrivent par le portail nord et la brèche ouest.' : `Vague ${n} ! Tenez la ligne.`);
  }

  return {
    id: 'ouagadougou.phase2',
    titre: 'Sécuriser l’aéroport',
    lieu: 'Aéroport (fictif), Ouagadougou',
    ambiance: { meteo: 'harmattan', moment: 'jour' },
    palette: PALETTES.laterite,
    limites: { x0: -110, z0: -82, x1: 110, z1: 100 },
    parSecondes: 480,
    pays: 'bf',
    espacementNav: 2,
    quetes: [
      { id: 'q1', texte: 'Protéger la tour de contrôle' },
      { id: 'q2', texte: 'Détruire les 2 pick-up armés' },
    ],
    construire,
    demarrer(m: Moteur) {
      m.ciblesExtra.push(tour);
      const refuges = [
        { x: 38, y: 0, z: -36 },
        { x: 46, y: 0, z: -34 },
        { x: 33, y: 0, z: -38 },
      ];
      for (const [x, z] of [[-40, 6], [-30, 8], [-22, 6], [-46, 2], [-26, 1]]) m.ajouterCivil({ x, y: 0, z }, { zone: { x, z, r: 4 }, refuges });
      const caisse = creerObjet(0x4a5a3a, 0.9);
      caisse.position.set(-34.3, 0.81, 15.5);
      m.ajouterObjet(caisse);
      m.ajouterInteraction({
        pos: new Vector3(-34.3, 1, 15.5),
        rayon: 2.4,
        libelle: 'Munitions',
        actif: () => m.temps > prochainRavitaillement,
        action: () => {
          m.ravitailler();
          prochainRavitaillement = m.temps + 20;
          m.radio('Logistique', 'Munitions et grenades complétées.', undefined, 2.5);
        },
      });
      m.objectif('Préparez la défense du terminal', 'Ravitaillez-vous à la caisse verte');
      m.marqueur({ x: -34.3, y: 1.5, z: 15.5 });
      m.radio('QG', 'Le Front des Ombres veut empêcher l’avion de ravitaillement de se poser. Tenez l’aéroport pendant trois vagues.', undefined, 6);
      m.radio('QG', 'Les agents de l’aéroport s’abritent dans le hangar. Protégez aussi la tour de contrôle.', undefined, 5);
      m.quete('q1', true);
    },
    mettreAJour(m: Moteur, dt: number) {
      // tour de contrôle
      const chefVivant = ennemis.find((a) => a.type === 'chef' && a.vivant && !a.rendu);
      m.barre = chefVivant ? { nom: 'Chef de zone', valeur: chefVivant.vie / chefVivant.vieMax } : tour.vie < tour.vieMax ? { nom: 'Tour de contrôle', valeur: tour.vie / tour.vieMax } : null;
      if (!tour.vivant && !tourDetruiteSignalee) {
        tourDetruiteSignalee = true;
        m.quete('q1', false);
        m.exploser(new Vector3(4, 17, 2), 0, 6, false);
        m.radio('QG', 'La tour de contrôle est hors service… L’avion se posera à vue.', undefined, 5);
      }
      if (atterrissage >= 0) {
        atterrissage += dt;
        if (atterrissage > 9) m.terminer(true, 'L’avion de ravitaillement s’est posé. L’aéroport est sécurisé.');
        return;
      }
      // apparition échelonnée
      for (const s of aSpawner) s.dans -= dt;
      const prets = aSpawner.filter((s) => s.dans <= 0);
      aSpawner = aSpawner.filter((s) => s.dans > 0);
      for (const s of prets) {
        const e = ENTREES[s.entree];
        const a = m.ajouterEnnemi(s.type, { x: e.x + (Math.random() - 0.5) * 4, y: 0, z: e.z + (Math.random() - 0.5) * 4 });
        a.alerte = true;
        a.derniereVue.set(-30 + (Math.random() - 0.5) * 30, 0, 14);
        a.tempsVue = m.temps - 8;
        ennemis.push(a);
      }
      const vivants = ennemis.filter((a) => a.vivant && !a.rendu).length + pickups.filter((p) => p.vivant && p.tireurVivant).length;
      if (vague === 0) {
        pause -= dt;
        m.detailObjectif(`Première vague dans ${Math.ceil(pause)} s`);
        if (pause <= 0) {
          m.marqueur(null);
          lancerVague(m, 1);
        }
        return;
      }
      if (vivants > 0 || aSpawner.length) {
        m.detailObjectif(`${vivants} ennemi${vivants > 1 ? 's' : ''} en approche`);
        return;
      }
      // vague terminée
      if (vague < 3) {
        if (pause <= 0) {
          pause = 18;
          ennemis = ennemis.filter((a) => a.vivant);
          m.radio('QG', `Vague ${vague} repoussée ! Ravitaillez-vous, la suivante arrive.`);
          m.objectif(`Vague ${vague} repoussée`, '');
        }
        pause -= dt;
        m.detailObjectif(`Vague ${vague + 1} dans ${Math.max(0, Math.ceil(pause))} s`);
        if (pause <= 0) lancerVague(m, vague + 1);
        return;
      }
      // fin : l'avion se pose
      atterrissage = 0;
      m.quete('q2', pickups.length === 2 && pickups.every((p) => !p.vivant));
      if (!pickups.every((p) => !p.vivant)) m.quete('q2', false);
      m.objectif('L’avion de ravitaillement se pose', 'Regardez vers la piste');
      m.radio('Tour', 'Avion de ravitaillement, piste dégagée, vous pouvez atterrir.', undefined, 5);
      m.radio('QG', 'Aéroport sécurisé. Ouagadougou est libérée !', undefined, 5);
      m.hisserDrapeau({ x: -35, y: 5.55, z: 2 }, 5);
      const avion = creerAvionCargo();
      avion.rotation.y = Math.PI;
      let t = 0;
      avion.position.set(230, 40, -61);
      m.animer(avion, (d) => {
        t += d;
        const k = Math.min(1, t / 9);
        avion.position.x = 230 - 300 * k;
        avion.position.y = Math.max(0, 40 * (1 - k * 1.6));
        avion.rotation.z = avion.position.y > 0 ? 0.06 : 0;
        return t < 12;
      });
    },
  };
}
