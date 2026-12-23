// Espace d'études « Burkina Faso » : faits vérifiés dans des médias et
// documents publics (sources et dates en bas de page). Informations
// arrêtées au 23 décembre 2026.
import { useState } from 'react';
import { EcranCod } from './Composants';
import { Monnaies } from './EcranJouer';
import { sonClic } from '../sons/audio';
import { Drapeau } from './Drapeaux';

const DATE_INFOS = '23 décembre 2026';

const FICHE: [string, string][] = [
  ['Capitale', 'Ouagadougou'],
  ['Surnom', '« Pays des hommes intègres »'],
  ['Superficie', 'environ 274 000 km²'],
  ['Population', 'environ 24,1 millions (estimation 2025, UNFPA)'],
  ['Langues', 'Langues nationales officielles ; le français est langue de travail (révision constitutionnelle du 30 décembre 2023)'],
  ['Devise', '« La Patrie ou la Mort, nous Vaincrons » (loi constitutionnelle du 29 octobre 2024 ; avant : « Unité – Progrès – Justice »)'],
  ['Hymne', 'Le Ditanyè, « chant de la victoire », écrit par Thomas Sankara (1984)'],
  ['Drapeau', 'Rouge et vert, étoile jaune au centre (depuis 1984)'],
  ['Monnaie', 'Franc CFA (UEMOA). Une monnaie de l’AES est un projet sans date de lancement.'],
  ['Fêtes', '11 décembre (fête nationale) · 5 août (indépendance, 1960)'],
  ['Organisation', '17 régions et 47 provinces (réforme du 2 juillet 2025)'],
  ['Alliances', 'Confédération des États du Sahel (AES) avec le Mali et le Niger'],
];

const DIRIGEANTS: { titre: string; nom: string; detail: string }[] = [
  {
    titre: 'Président du Faso, chef de l’État, chef suprême des armées',
    nom: 'Capitaine Ibrahim Traoré',
    detail:
      'Au pouvoir depuis le 30 septembre 2022. La charte de mai 2024 a fixé une période de 60 mois à partir du 2 juillet 2024. Il a proclamé la Révolution progressiste populaire le 1er avril 2025 ; la Charte de la Révolution (27 mars 2026) a mis fin à la « Transition » et l’Assemblée législative de transition est devenue l’Assemblée législative du peuple.',
  },
  {
    titre: 'Premier ministre',
    nom: 'Rimtalba Jean Emmanuel Ouédraogo',
    detail: 'Nommé en décembre 2024 ; gouvernement remanié le 12 janvier 2026 (22 ministères).',
  },
  {
    titre: 'Présidence tournante de la Confédération AES',
    nom: 'Capitaine Ibrahim Traoré (depuis le 23 décembre 2025)',
    detail: 'Désigné à Bamako pour un an, après le général Assimi Goïta (Mali). Le sommet de Ouagadougou du 23 décembre 2026 doit désigner la présidence suivante : la presse annonce le général Abdourahamane Tiani (Niger). Résultat à confirmer.',
  },
];

const REGIONS: [string, string][] = [
  ['Kadiogo', 'Ouagadougou'],
  ['Guiriko', 'Bobo-Dioulasso'],
  ['Bankui', 'Dédougou'],
  ['Djôrô', 'Gaoua'],
  ['Goulmou', 'Fada N’Gourma'],
  ['Kuilsé', 'Kaya'],
  ['Liptako', 'Dori'],
  ['Nando', 'Koudougou'],
  ['Nakambé', 'Tenkodogo'],
  ['Nazinon', 'Manga'],
  ['Oubri', 'Ziniaré'],
  ['Tannounyan', 'Banfora'],
  ['Yaadga', 'Ouahigouya'],
  ['Soum', 'Djibo (nouvelle)'],
  ['Sirba', 'Bogandé (nouvelle)'],
  ['Tapoa', 'Diapaga (nouvelle)'],
  ['Sourou', 'Tougan (nouvelle)'],
];

const FORCES: { nom: string; role: string }[] = [
  { nom: 'Armée de terre', role: 'Le cœur des opérations au sol : infanterie, blindés, artillerie, génie. Elle tient le terrain et escorte les convois.' },
  { nom: 'Armée de l’air', role: 'Avions, hélicoptères et drones : appui des troupes au sol, transport, évacuation des blessés et surveillance.' },
  { nom: 'Gendarmerie nationale', role: 'Force militaire chargée aussi de missions de police : sécurité des campagnes et des routes, police judiciaire, maintien de l’ordre.' },
  {
    nom: 'Bataillons d’intervention rapide (BIR)',
    role: 'Unités mobiles créées à partir d’août 2022 (1er et 2e BIR), puis multipliées dans tout le pays. Depuis janvier 2024, elles sont regroupées dans la Brigade spéciale d’intervention rapide (BSIR), une grande unité interarmées ; des Groupements d’intervention rapide (GIR) ont reçu de nouveaux chefs en octobre 2026.',
  },
  {
    nom: 'Volontaires pour la défense de la patrie (VDP)',
    role: 'Civils volontaires formés et équipés pour appuyer les forces armées. Créés par la loi du 21 janvier 2020, réorganisés par une loi de 2022 ; en mai 2026, 974 anciens VDP ont rejoint l’armée.',
  },
  { nom: 'Brigade nationale des sapeurs-pompiers', role: 'Pompiers au statut militaire : secours, incendies, protection des populations.' },
  { nom: 'Forces de réserve', role: 'Prévues par le statut des personnels des Forces armées nationales, mobilisables en renfort.' },
];

const CHRONOLOGIE: [string, string][] = [
  ['11 déc. 1958', 'Proclamation de la République de Haute-Volta (fête nationale le 11 décembre).'],
  ['5 août 1960', 'Indépendance de la Haute-Volta.'],
  ['4 août 1984', 'Sous Thomas Sankara, le pays devient le Burkina Faso : nouveau drapeau, hymne Ditanyè.'],
  ['31 oct. 2014', 'Insurrection populaire : fin du régime de Blaise Compaoré.'],
  ['30 sept. 2022', 'Le capitaine Ibrahim Traoré prend la tête du pays.'],
  ['16 sept. 2023', 'Le Burkina Faso, le Mali et le Niger créent l’Alliance des États du Sahel (pacte de défense).'],
  ['30 déc. 2023', 'Les langues nationales deviennent langues officielles ; le français, langue de travail.'],
  ['Janv. 2024', 'Les trois pays de l’AES annoncent leur retrait de la CEDEAO.'],
  ['6 juil. 2024', 'Traité de Niamey : naissance de la Confédération des États du Sahel.'],
  ['29 oct. 2024', 'Nouvelle devise : « La Patrie ou la Mort, nous Vaincrons ».'],
  ['1er avril 2025', 'Proclamation de la Révolution progressiste populaire.'],
  ['2 juil. 2025', 'Nouveau découpage : 17 régions aux noms endogènes, 47 provinces.'],
  ['23 déc. 2025', 'Ibrahim Traoré prend la présidence de la Confédération AES ; activation de la banque confédérale BCID-AES.'],
  ['27 mars 2026', 'Adoption de la Charte de la Révolution.'],
];

const SOURCES: [string, string][] = [
  ['APA News — présidence de l’AES (déc. 2025)', 'https://fr.apanews.net/diplomacy/aes-ibrahim-traore-prend-la-presidence-tournante-de-la-confederation/'],
  ['Burkina 24 — Traoré président de la Confédération AES', 'https://burkina24.com/?p=427656'],
  ['Bloomberg — transition prolongée jusqu’en 2029 (mai 2024)', 'https://www.bloomberg.com/news/articles/2024-05-25/burkina-faso-military-leader-set-to-stay-in-power-until-2029'],
  ['APA News — Charte de la Révolution (mars 2026)', 'https://fr.apanews.net/governance/burkina-le-parlement-adopte-la-charte-de-la-revolution/'],
  ['AllAfrica — gouvernement Ouédraogo II (janv. 2026)', 'https://fr.allafrica.com/stories/202601130085.html'],
  ['Sidwaya — 17 régions et 47 provinces (juil. 2025)', 'https://www.sidwaya.info/administration-du-territoire-le-burkina-faso-reorganise-en-47-provinces-et-17-regions/'],
  ['APA News — noms endogènes des régions', 'https://fr.apanews.net/news/burkina-faso-nouvelle-carte-administrative-et-noms-endogenes-adoptes/'],
  ['Burkina 24 — découpage administratif (juil. 2025)', 'https://burkina24.com/2025/07/02/nouveau-decoupage-administratif-le-burkina-faso-reorganise-en-47-provinces-et-17-regions-toponymes-endogenes-pour-les-circonscriptions-administratives/'],
  ['L’Économiste du Faso — nouvelle devise (nov. 2024)', 'https://leconomistedufaso.com/2024/11/11/constitution-du-burkina-faso-la-patrie-ou-la-mort-nous-vaincrons-nouvelle-devise/'],
  ['RTBF — révision constitutionnelle sur les langues (déc. 2023)', 'https://www.rtbf.be/article/le-burkina-revise-sa-constitution-le-francais-relegue-au-rang-de-langue-de-travail-11297268'],
  ['Al Jazeera — traité de la Confédération AES (juil. 2024)', 'https://www.aljazeera.com/news/2024/7/6/niger-mali-and-burkina-faso-military-leaders-sign-new-pact-rebuff-ecowas'],
  ['Burkina 24 — création des BIR', 'https://burkina24.com/?p=305563'],
  ['Burkina 24 — Groupements d’intervention rapide (oct. 2026)', 'https://burkina24.com/2026/10/14/burkina-faso-le-capitaine-ibrahim-traore-nomme-de-nouveaux-chefs-a-la-tete-des-groupements-dintervention-rapide-gir/'],
  ['Sidwaya — loi sur les VDP (janv. 2020)', 'https://www.sidwaya.info/2020/01/21/recrutement-de-volontaire-pour-la-defense-de-la-patrie-lassemblee-nationale-a-adopte-la-loi/'],
  ['AllAfrica — anciens VDP intégrés aux FAN (mai 2026)', 'https://fr.allafrica.com/stories/202605250603.html'],
  ['UNFPA — population 2025', 'https://www.unfpa.org/fr/data/world-population/BF'],
  ['Bénin Web TV — monnaie de l’AES et franc CFA', 'https://beninwebtv.bj/monnaie-aes-bassolma-bazie-rupture-franc-cfa/'],
  ['Mali 24 — sommet AES du 23 décembre 2026 à Ouagadougou', 'https://mali24.info/sommet-annuel-de-laes-ouagadougou-accueille-le-rendez-vous-du-23-decembre/'],
];

type Onglet = 'pays' | 'dirigeants' | 'forces' | 'regions' | 'histoire';

export function EcranBurkina() {
  const [onglet, setOnglet] = useState<Onglet>('pays');
  return (
    <EcranCod titre="Burkina Faso" droite={<Monnaies />}>
      <div className="ligne" style={{ marginBottom: 8 }}>
        <Drapeau pays="bf" className="drapeau-mini" />
        <span className="petit texte-2">Espace d’études · informations vérifiées au {DATE_INFOS}</span>
      </div>
      <div className="onglets-cod" role="tablist" aria-label="Rubriques">
        {(
          [
            ['pays', 'Le pays'],
            ['dirigeants', 'Dirigeants'],
            ['forces', 'Les forces'],
            ['regions', '17 régions'],
            ['histoire', 'Histoire'],
          ] as const
        ).map(([id, nom]) => (
          <button
            key={id}
            role="tab"
            aria-selected={onglet === id}
            className={onglet === id ? 'actif' : ''}
            onClick={() => {
              sonClic();
              setOnglet(id);
            }}
          >
            {nom}
          </button>
        ))}
      </div>

      {onglet === 'pays' ? (
        <section className="carte-ui">
          <div className="fiche">
            {FICHE.map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {onglet === 'dirigeants' ? (
        <section className="carte-ui">
          <div className="liste-forces">
            {DIRIGEANTS.map((d) => (
              <div key={d.titre}>
                <span className="tres-petit texte-2">{d.titre}</span>
                <h3>{d.nom}</h3>
                <p className="petit">{d.detail}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {onglet === 'forces' ? (
        <section className="carte-ui">
          <p className="petit texte-2">Forces armées nationales (FAN) et forces de sécurité : chacune a son rôle.</p>
          <div className="liste-forces">
            {FORCES.map((f) => (
              <div key={f.nom}>
                <h3>{f.nom}</h3>
                <p className="petit">{f.role}</p>
              </div>
            ))}
          </div>
          <p className="tres-petit texte-2" style={{ marginTop: 8 }}>
            Le droit de la guerre protège les civils. Des organisations de défense des droits humains ont signalé des abus contre des civils attribués à certaines unités et à des VDP : dans le jeu, toucher un civil est toujours une faute.
          </p>
        </section>
      ) : null}

      {onglet === 'regions' ? (
        <section className="carte-ui">
          <p className="petit texte-2">Depuis le 2 juillet 2025, les régions portent des noms en langues nationales (17 régions, 47 provinces). Région (chef-lieu) :</p>
          <div className="fiche">
            {REGIONS.map(([r, c]) => (
              <div key={r}>
                <span>{c}</span>
                <strong>{r}</strong>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {onglet === 'histoire' ? (
        <section className="carte-ui">
          <ul className="chronologie">
            {CHRONOLOGIE.map(([d, t]) => (
              <li key={d}>
                <b>{d}</b>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="carte-ui" style={{ marginTop: 10 }}>
        <div className="titre-section">Sources</div>
        <p className="tres-petit texte-2">
          Informations tirées de médias et de documents publics datés, pas de publications non vérifiées des réseaux sociaux (beaucoup d’images qui y circulent sont générées par IA). Les données peuvent changer : vérifiez les nouvelles récentes.
        </p>
        <ul className="source" style={{ margin: 0, paddingLeft: 18 }}>
          {SOURCES.map(([t, u]) => (
            <li key={u}>
              <a href={u} target="_blank" rel="noopener noreferrer">
                {t}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </EcranCod>
  );
}
