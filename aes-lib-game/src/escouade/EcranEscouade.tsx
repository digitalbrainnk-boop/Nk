import { Ecran, Section } from '../interface/Composants';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { sonClic } from '../sons/audio';
import { Portrait } from './Portrait';
import { NOMS_PAYS, nomComplet, SOLDATS } from './soldats';

export function EcranEscouade() {
  const { sauvegarde } = useJoueur();
  const { principal, coequipiers } = sauvegarde.escouade;
  return (
    <Ecran titre="Escouade">
      <Section titre="Équipe de mission">
        <p className="petit texte-2">
          En mission, tu joues <strong>1 soldat</strong> accompagné de <strong>2 coéquipiers IA</strong> (ordres : suivre, tenir, attaquer). Touche un soldat pour voir sa
          fiche, changer sa photo ou le choisir.
        </p>
      </Section>
      <div className="grille-soldats">
        {SOLDATS.map((s) => {
          const estChef = s.id === principal;
          const estIA = coequipiers.includes(s.id);
          return (
            <button
              key={s.id}
              className={`soldat-carte ${estChef || estIA ? 'selectionne' : ''}`}
              onClick={() => {
                sonClic();
                naviguer('soldat', s.id);
              }}
            >
              {estChef ? <span className="badge-equipe">Joué</span> : estIA ? <span className="badge-equipe ia">Coéquipier IA</span> : null}
              <Portrait soldat={s} />
              <div>
                <div style={{ fontWeight: 800 }}>{nomComplet(s)}</div>
                <div className="role">{s.role}</div>
                <div className="tres-petit texte-2">{NOMS_PAYS[s.pays]}</div>
              </div>
            </button>
          );
        })}
      </div>
    </Ecran>
  );
}
