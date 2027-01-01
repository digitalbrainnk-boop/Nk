// Crédits : équipe, sources des cartes et licences, bibliothèques, répliques locales.
import { useEffect, useState } from 'react';
import { CAMPAGNE } from '../campagne/moteur';
import { REPLIQUES } from '../sons/repliques';
import { Ecran, Embleme, Section } from './Composants';

interface Rapport {
  genereLe: string;
  sources: { nom: string; licence: string; url: string; depot: string }[];
  ecarts: string[];
  controles: string[];
}

const BIBLIOTHEQUES = [
  { nom: 'React', licence: 'MIT', role: 'interface' },
  { nom: 'd3-geo, d3-zoom, d3-selection, d3-transition', licence: 'ISC', role: 'projection et zoom de la carte' },
  { nom: 'topojson-client / topojson-server / topojson-simplify', licence: 'ISC', role: 'cartes compactes hors connexion' },
  { nom: 'Vite', licence: 'MIT', role: 'fabrication de l’application' },
  { nom: 'Three.js', licence: 'MIT', role: 'rendu 3D des missions' },
  { nom: 'ez-tree (Daniel Greenheck, © 2024)', licence: 'MIT', role: 'algorithme des arbres, feuillages, terre et herbe' },
  { nom: 'Textures d’écorce Poly Haven (bark_brown_02, bark_willow_02)', licence: 'CC0', role: 'écorces des arbres' },
  { nom: 'ara3d (Ara 3D Gen)', licence: 'MIT', role: 'fabrication des personnages réalistes' },
  { nom: 'Données MakeHuman (Data Collection AB, J. Palmius, J. Hauquier)', licence: 'CC0', role: 'corps, visages, vêtements et cheveux des personnages' },
  { nom: 'CMU Graphics Lab Motion Capture Database', licence: 'utilisation libre', role: 'animations des personnages (capture de mouvement)' },
  { nom: 'meshoptimizer (Arseny Kapoulkine)', licence: 'MIT', role: 'allègement des personnages, blindés et motos pour téléphone' },
  { nom: 'Natural Earth', licence: 'domaine public', role: 'cartes de l’Afrique et de l’AES dans l’intro' },
  { nom: 'Photos de terrain du Burkina Faso (fournies par l’auteur du jeu)', licence: 'avec autorisation', role: 'sol de latérite, gravillons et goudron' },
  { nom: 'Capacitor', licence: 'MIT', role: 'application Android (APK)' },
  { nom: '@capacitor/app', licence: 'MIT', role: 'bouton « Fermer le jeu » de l’APK' },
  { nom: 'Police Teko (Indian Type Foundry), via @fontsource/teko', licence: 'SIL OFL 1.1', role: 'titres et boutons du menu' },
  { nom: 'TypeScript', licence: 'Apache 2.0', role: 'langage' },
];

export function EcranCredits() {
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    fetch('./assets/cartes/rapport-cartes.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`erreur ${r.status}`))))
      .then(setRapport)
      .catch((e: Error) => setErreur(e.message));
  }, []);

  return (
    <Ecran titre="Crédits">
      <Section className="accent">
        <div className="ligne" style={{ flexWrap: 'nowrap', gap: 14 }}>
          <Embleme taille={64} />
          <div>
            <strong style={{ fontSize: '1.1rem' }}>AES LIB GAME</strong>
            <div className="petit texte-2">Jeu de tir de reconquête territoriale. Version {__AES_BUILD__}.</div>
          </div>
        </div>
        <p className="petit">
          Conception, programmation, illustrations des soldats, emblème et icônes : créations originales réalisées pour ce jeu. Pendant les missions, la musique
          (djembé, balafon, kora) et les sons d’armes sont générés en direct par le téléphone.
        </p>
        <p className="petit">
          Intro et menu : musique « Patrie Debout », voix off, bruitages, images de l’intro, fond animé du menu (tiré de l’image fournie par le créateur du jeu),
          blindés et motos 3D réalistes, armes 3D (fusil, fusil à pompe, fusil de précision, mitrailleuse, pistolet, lance-roquettes), avion de chasse de la
          frappe aérienne et image de la base au repos : créés pour ce jeu avec des outils d’intelligence artificielle, puis retouchés et allégés pour le
          téléphone. Ce sont des modèles génériques : aucune marque, aucun logo, aucun insigne national sur l’avion et aucune personne réelle n’y figurent.
          Cartes de l’intro : données Natural Earth (domaine public).
        </p>
        <p className="petit">
          Animaux domestiques, portails peints, coffres, avion de transport, missiles, pick-up ennemis, mitrailleuse lourde sur trépied, sacs de sable,
          bouclier balistique et mobilier des maisons (frigo, lit, armoire, table et plats) : modèles originaux construits pour ce jeu (aucun véhicule ou
          appareil réel reproduit). Musique de fête de la base (djembé, balafon) : générée en direct par le téléphone.
        </p>
        <p className="petit texte-2">
          Le capitaine Ibrahim Traoré peut être choisi comme commandant à la radio : c’est une fiction, sans image ni voix de lui ; il ne donne que des consignes
          générales de prudence et de protection des civils.
        </p>
      </Section>

      <Section titre="Avertissement">
        <p className="petit">{CAMPAGNE.avertissement}</p>
        <p className="petit texte-2">
          Les factions ennemies sont inventées : {Object.values(CAMPAGNE.factions)
            .map((f) => f.nom)
            .join(', ')}
          . Le jeu ne vise aucun peuple, aucune ethnie et aucune religion. Aucun vrai site militaire n'est représenté.
        </p>
      </Section>

      <Section titre="Cartes : sources et licences">
        {erreur ? <p className="erreur">Rapport des cartes illisible ({erreur}).</p> : null}
        {rapport ? (
          <div className="colonne">
            {rapport.sources.map((s) => (
              <div key={s.nom} className="objet">
                <div>
                  <strong>{s.nom}</strong>
                  <div className="petit">Licence : {s.licence}</div>
                  <div className="tres-petit texte-2">
                    {s.url} · {s.depot}
                  </div>
                </div>
              </div>
            ))}
            <p className="tres-petit texte-2">
              Les contours viennent uniquement de ces données (aucun tracé à la main), simplifiés pour le téléphone. Cartes générées le{' '}
              {new Date(rapport.genereLe).toLocaleDateString('fr-FR')}. Les plans de ville sont schématiques (non géographiques).
            </p>
          </div>
        ) : !erreur ? (
          <p className="petit texte-2">Chargement…</p>
        ) : null}
      </Section>

      {rapport ? (
        <Section titre="Écarts connus dans les données">
          <ul className="petit" style={{ margin: 0, paddingLeft: 18 }}>
            {rapport.ecarts.map((e) => (
              <li key={e} style={{ marginBottom: 6 }}>
                {e}
              </li>
            ))}
          </ul>
          <div className="titre-section" style={{ marginTop: 10 }}>
            Contrôles automatiques
          </div>
          <ul className="tres-petit texte-2" style={{ margin: 0, paddingLeft: 18 }}>
            {rapport.controles.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section titre="Répliques en langues locales (à vérifier)">
        <p className="tres-petit texte-2">Toujours sous-titrées en français. Elles doivent être relues par des locuteurs natifs.</p>
        <table className="tableau">
          <thead>
            <tr>
              <th>Langue</th>
              <th>Réplique</th>
              <th>Sens</th>
            </tr>
          </thead>
          <tbody>
            {REPLIQUES.map((r) => (
              <tr key={r.code + r.texte}>
                <td>{r.langue}</td>
                <td>
                  <em>{r.texte}</em>
                </td>
                <td className="texte-2">{r.traduction}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section titre="Bibliothèques libres">
        <table className="tableau">
          <tbody>
            {BIBLIOTHEQUES.map((b) => (
              <tr key={b.nom}>
                <td>{b.nom}</td>
                <td className="texte-2">{b.role}</td>
                <td>{b.licence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section titre="Vie privée">
        <p className="petit">
          Tout reste sur ce téléphone : comptes, progression et photos de l'escouade. Le code PIN n'est jamais enregistré en clair (empreinte PBKDF2-SHA-256 avec sel).
          Aucune publicité, aucun traceur, aucun achat.
        </p>
      </Section>
    </Ecran>
  );
}
