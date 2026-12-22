// Opération rapide : choisir un type d'opération, une ville débloquée,
// le moment de la journée et la météo, puis jouer tout de suite.
import { useState } from 'react';
import { Ecran, Section } from '../interface/Composants';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { sonClic } from '../sons/audio';
import { CAMPAGNE, estLiberee, villeOuverte } from '../campagne/moteur';
import { adresseRapide, METEOS, MOMENTS, NOMS_RAPIDE, TYPES_RAPIDE, type TypeRapide } from './modes';
import { XP_RAPIDE_BASE, XP_RAPIDE_ETOILE } from './resultat';
import type { Meteo, Moment } from './moteur/ambiance';

const DESCRIPTIONS: Record<TypeRapide, string> = {
  elimination: 'Neutraliser un groupe ennemi caché dans un quartier, chef compris.',
  otages: 'Libérer trois habitants retenus et couvrir leur retour.',
  defense: 'Tenir la place centrale pendant trois vagues.',
};
const NOMS_MOMENT: Record<Moment, string> = { jour: 'Jour', aube: 'Aube', nuit: 'Nuit' };
const NOMS_METEO: Record<Meteo, string> = { clair: 'Ciel clair', harmattan: 'Harmattan', pluie: 'Pluie', tempete: 'Tempête de sable' };

export function EcranOperationRapide() {
  const { sauvegarde } = useJoueur();
  const villes = CAMPAGNE.pays.flatMap((p) => [...p.principales, ...p.secondaires].filter((v) => villeOuverte(sauvegarde.campagne, v.id) || estLiberee(sauvegarde.campagne, v.id)).map((v) => ({ v, p })));
  const [type, setType] = useState<TypeRapide>('elimination');
  const [ville, setVille] = useState(villes[0]?.v.id ?? 'ouagadougou');
  const [moment, setMoment] = useState<Moment>('jour');
  const [meteo, setMeteo] = useState<Meteo>('clair');

  const lancer = (aleatoire = false) => {
    sonClic();
    const choix = aleatoire
      ? {
          type: TYPES_RAPIDE[Math.floor(Math.random() * TYPES_RAPIDE.length)],
          ville: villes[Math.floor(Math.random() * villes.length)]?.v.id ?? ville,
          moment: MOMENTS[Math.floor(Math.random() * MOMENTS.length)],
          meteo: METEOS[Math.floor(Math.random() * METEOS.length)],
        }
      : { type, ville, moment, meteo };
    naviguer('rapide-jeu', adresseRapide({ ...choix, graine: Math.floor(Math.random() * 1e9) }));
  };

  return (
    <Ecran titre="Opération rapide">
      <p className="texte-2 petit">
        Une mission courte dans un quartier généré au hasard : +{XP_RAPIDE_BASE} XP, plus {XP_RAPIDE_ETOILE} XP par étoile. Elle ne change pas la campagne.
      </p>
      <Section titre="Type d'opération">
        <div className="colonne">
          {TYPES_RAPIDE.map((t) => (
            <button key={t} className={`bouton plein ${type === t ? 'principal' : ''}`} style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setType(t)} aria-pressed={type === t}>
              <span>
                <strong>{NOMS_RAPIDE[t]}</strong>
                <br />
                <span className="tres-petit">{DESCRIPTIONS[t]}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>
      <Section titre="Lieu et ambiance">
        <div className="colonne">
          <label className="etiquette" htmlFor="rapide-ville">
            Ville (débloquée dans la campagne)
          </label>
          <select id="rapide-ville" className="champ" value={ville} onChange={(e) => setVille(e.target.value)}>
            {villes.map(({ v, p }) => (
              <option key={v.id} value={v.id}>
                {v.nom} — {p.nom}
              </option>
            ))}
          </select>
          <div className="etiquette">Moment</div>
          <div className="ligne">
            {MOMENTS.map((m) => (
              <button key={m} className={`bouton ${moment === m ? 'principal' : ''}`} onClick={() => setMoment(m)} aria-pressed={moment === m}>
                {NOMS_MOMENT[m]}
              </button>
            ))}
          </div>
          <div className="etiquette">Météo</div>
          <div className="ligne">
            {METEOS.map((m) => (
              <button key={m} className={`bouton ${meteo === m ? 'principal' : ''}`} onClick={() => setMeteo(m)} aria-pressed={meteo === m}>
                {NOMS_METEO[m]}
              </button>
            ))}
          </div>
        </div>
      </Section>
      <div className="colonne" style={{ marginTop: 6 }}>
        <button className="bouton principal plein" onClick={() => lancer()}>
          Lancer l'opération
        </button>
        <button className="bouton plein" onClick={() => lancer(true)}>
          Tout au hasard
        </button>
        <button
          className="bouton plein discret"
          onClick={() => {
            sonClic();
            naviguer('entrainement');
          }}
        >
          Entraînement (tutoriel de 2 minutes){sauvegarde.tutorielFait ? ' ✓' : ''}
        </button>
      </div>
    </Ecran>
  );
}
