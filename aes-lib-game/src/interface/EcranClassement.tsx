// Classement des comptes de ce téléphone (XP, étoiles, survie, villes libérées).
import { useMemo, useState } from 'react';
import { EcranCod, Insigne } from './Composants';
import { Monnaies } from './EcranJouer';
import { useJoueur } from './joueur';
import { sonClic } from '../sons/audio';
import { listerComptes } from '../comptes/comptes';
import { chargerSauvegarde } from '../comptes/sauvegarde';
import { gradePourXp } from '../comptes/grades';
import { nombreVillesLiberees } from '../campagne/moteur';
import type { EtatCampagne } from '../campagne/types';

const totalEtoiles = (e: EtatCampagne) => Object.values(e.villes).reduce((t, v) => t + (v.etoiles.phase1 ?? 0) + (v.etoiles.phase2 ?? 0), 0);

type Critere = 'xp' | 'etoiles' | 'survie' | 'villes';

const CRITERES: { id: Critere; nom: string }[] = [
  { id: 'xp', nom: 'XP' },
  { id: 'etoiles', nom: 'Étoiles' },
  { id: 'villes', nom: 'Villes libérées' },
  { id: 'survie', nom: 'Survie' },
];

export function EcranClassement() {
  const { compte } = useJoueur();
  const [critere, setCritere] = useState<Critere>('xp');
  const lignes = useMemo(
    () =>
      listerComptes().map((c) => {
        const s = chargerSauvegarde(c.id);
        const v = nombreVillesLiberees(s.campagne);
        return { id: c.id, pseudo: c.pseudo, xp: s.xp, grade: gradePourXp(s.xp), etoiles: totalEtoiles(s.campagne), survie: s.survie.record, villes: v.principales + v.secondaires, missions: s.stats.missions };
      }),
    [],
  );
  const triees = [...lignes].sort((a, b) => b[critere] - a[critere] || b.xp - a.xp);

  return (
    <EcranCod titre="Classement" droite={<Monnaies />}>
      <div className="onglets-cod" role="tablist" aria-label="Trier par">
        {CRITERES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={critere === c.id}
            className={critere === c.id ? 'actif' : ''}
            onClick={() => {
              sonClic();
              setCritere(c.id);
            }}
          >
            {c.nom}
          </button>
        ))}
      </div>
      <section className="carte-ui">
        <table className="classement">
          <thead>
            <tr>
              <th>#</th>
              <th>Joueur</th>
              <th>Grade</th>
              <th>XP</th>
              <th>Étoiles</th>
              <th>Villes</th>
              <th>Survie</th>
            </tr>
          </thead>
          <tbody>
            {triees.map((l, i) => (
              <tr key={l.id} className={l.id === compte.id ? 'moi' : ''}>
                <td className={`rang r${i + 1}`}>{i + 1}</td>
                <td>
                  <strong>{l.pseudo}</strong>
                  {l.id === compte.id ? <span className="tres-petit texte-2"> (vous)</span> : null}
                  <div className="tres-petit texte-2">{l.missions} mission(s)</div>
                </td>
                <td>
                  <span className="ligne" style={{ gap: 4, flexWrap: 'nowrap' }}>
                    <Insigne niveau={l.grade.insigne} /> {l.grade.nom}
                  </span>
                </td>
                <td>{l.xp}</td>
                <td>{l.etoiles}</td>
                <td>{l.villes}</td>
                <td>{l.survie}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="tres-petit texte-2" style={{ marginTop: 8 }}>
          Classement des comptes créés sur ce téléphone. Créez un compte par joueur (Profil → changer de compte) pour vous mesurer entre amis.
        </p>
      </section>
    </EcranCod>
  );
}
