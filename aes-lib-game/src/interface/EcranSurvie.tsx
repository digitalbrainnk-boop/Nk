// Mode Survie : vagues d'ennemis sans fin, meilleur score par compte.
// Le mode jouable arrive à l'étape 5 ; cet écran montre déjà les records
// enregistrés sur ce téléphone.
import { listerComptes } from '../comptes/comptes';
import { chargerSauvegarde } from '../comptes/sauvegarde';
import { Ecran, Section } from './Composants';
import { IconeSurvie } from './Icones';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { sonClic } from '../sons/audio';

export function EcranSurvie() {
  const { compte, sauvegarde } = useJoueur();
  const classement = listerComptes()
    .map((c) => ({ pseudo: c.pseudo, id: c.id, record: c.id === compte.id ? sauvegarde.survie.record : chargerSauvegarde(c.id).survie.record }))
    .sort((a, b) => b.record - a.record);

  return (
    <Ecran titre="Survie">
      <Section className="accent">
        <div className="ligne" style={{ flexWrap: 'nowrap', gap: 14 }}>
          <IconeSurvie width={48} height={48} style={{ color: 'var(--or)', flex: '0 0 48px' }} />
          <div>
            <div className="tres-petit texte-2">Ton meilleur score</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--ambre)' }}>{sauvegarde.survie.record}</div>
          </div>
        </div>
        <p className="info" style={{ marginTop: 10 }}>
          Pas encore jouable : le mode Survie (vagues d'ennemis de plus en plus fortes) arrive à l'étape 5. Les records seront enregistrés ici, par compte.
        </p>
        <button
          className="bouton plein principal"
          onClick={() => {
            sonClic();
            naviguer('campagne');
          }}
        >
          Aller à la campagne en attendant
        </button>
      </Section>

      <Section titre="Records sur ce téléphone">
        <table className="tableau">
          <thead>
            <tr>
              <th>#</th>
              <th>Joueur</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {classement.map((c, i) => (
              <tr key={c.id} style={c.id === compte.id ? { color: 'var(--ambre)', fontWeight: 800 } : undefined}>
                <td>{i + 1}</td>
                <td>{c.pseudo}</td>
                <td>{c.record}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </Ecran>
  );
}
