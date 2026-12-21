import { useState } from 'react';
import { Anneau, Barre, Ecran, Section } from '../interface/Composants';
import { Drapeau } from '../interface/Drapeaux';
import { Etoiles, IconeCadenas, IconeCarte, IconeRadio, PastilleEtat } from '../interface/Icones';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { sonClic } from '../sons/audio';
import {
  CAMPAGNE,
  contreAttaqueActive,
  etatVille,
  operationLiptakoOuverte,
  ORDRE_PAYS,
  paysLiberes,
  prochaineVillePrincipale,
  progressionGlobale,
  progressionPays,
  infoVille,
} from './moteur';
import type { Difficulte, IdPays, VilleCampagne } from './types';

const DIFFICULTES: { id: Difficulte; nom: string; detail: string }[] = [
  { id: 'recrue', nom: 'Recrue', detail: 'Ennemis moins précis, contre-attaques rares' },
  { id: 'soldat', nom: 'Soldat', detail: 'Équilibré' },
  { id: 'veteran', nom: 'Vétéran', detail: 'Ennemis rusés, contre-attaques fréquentes' },
];

function LigneVille({ ville, numero }: { ville: VilleCampagne; numero?: number }) {
  const { sauvegarde } = useJoueur();
  const c = sauvegarde.campagne;
  const etat = etatVille(c, ville.id);
  const p = c.villes[ville.id];
  const etoiles = Math.max(p?.etoiles.phase1 ?? 0, p?.etoiles.phase2 ?? 0);
  const mission = etat === 'stabilisation' ? ville.missions.phase2 : ville.missions.phase1;
  return (
    <button
      className="ville-ligne"
      onClick={() => {
        sonClic();
        naviguer('briefing', ville.id);
      }}
    >
      <span className="numero">{numero ?? '·'}</span>
      <span className="espace">
        <span className="nom">{ville.nom}</span>
        <br />
        <span className="mission">{etat === 'verrouillee' ? 'Verrouillée' : etat === 'liberee' ? 'Ville libérée' : mission.titre}</span>
      </span>
      <span className="colonne" style={{ alignItems: 'flex-end', gap: 4 }}>
        <PastilleEtat etat={etat} contreAttaque={contreAttaqueActive(c, ville.id)} />
        {etoiles ? <Etoiles n={etoiles} /> : null}
      </span>
    </button>
  );
}

export function EcranCampagne({ paysInitial }: { paysInitial?: string }) {
  const { sauvegarde, modifier } = useJoueur();
  const c = sauvegarde.campagne;
  const prochaine = prochaineVillePrincipale(c);
  const defaut = (ORDRE_PAYS.includes(paysInitial as IdPays) ? paysInitial : prochaine ? infoVille(prochaine.id).pays.id : 'soudan') as IdPays;
  const [ongletPays, setOngletPays] = useState<IdPays>(defaut);
  const pays = CAMPAGNE.pays.find((p) => p.id === ongletPays)!;
  const prog = progressionPays(c, pays.id);
  const operations = CAMPAGNE.liptako.filter((o) => o.armees.includes(pays.id) && pays.id !== 'soudan');

  return (
    <Ecran titre="Campagne">
      <Section className="accent">
        <div className="ligne" style={{ flexWrap: 'nowrap', gap: 14 }}>
          <Anneau pourcentage={progressionGlobale(c)} label="Progression globale" />
          <div className="espace colonne" style={{ gap: 6 }}>
            <strong>Progression globale</strong>
            <span className="petit texte-2">Pays libérés : {paysLiberes(c).length} / 4</span>
            {prochaine ? (
              <button className="bouton principal" onClick={() => naviguer('briefing', prochaine.id)}>
                Prochaine mission : {prochaine.nom}
              </button>
            ) : (
              <span className="succes">Campagne principale terminée !</span>
            )}
          </div>
        </div>
      </Section>

      <Section titre="Difficulté">
        <div className="onglets" role="radiogroup" aria-label="Difficulté">
          {DIFFICULTES.map((d) => (
            <button
              key={d.id}
              role="radio"
              aria-checked={sauvegarde.difficulte === d.id}
              aria-selected={sauvegarde.difficulte === d.id}
              className="onglet"
              onClick={() => {
                sonClic();
                modifier((s) => ({ ...s, difficulte: d.id }));
              }}
            >
              {d.nom}
            </button>
          ))}
        </div>
        <p className="tres-petit texte-2">{DIFFICULTES.find((d) => d.id === sauvegarde.difficulte)?.detail}</p>
      </Section>

      <div className="onglets" role="tablist" aria-label="Pays">
        {CAMPAGNE.pays.map((p) => {
          const pp = progressionPays(c, p.id);
          return (
            <button key={p.id} role="tab" className="onglet" aria-selected={ongletPays === p.id} onClick={() => (sonClic(), setOngletPays(p.id))}>
              <Drapeau pays={p.id} className="drapeau-mini" titre={p.nom} />
              {p.nom}
              {!pp.ouvert ? <IconeCadenas width={16} titre="Verrouillé" /> : null}
            </button>
          );
        })}
      </div>

      <Section titre={pays.nom}>
        {!prog.ouvert ? (
          <p className="info">
            <IconeCadenas width={16} /> Pays verrouillé : libère d'abord toutes les villes principales de{' '}
            {CAMPAGNE.pays[ORDRE_PAYS.indexOf(pays.id) - 1]?.nom}.
          </p>
        ) : null}
        <div className="ligne petit" style={{ justifyContent: 'space-between' }}>
          <span>
            Villes principales : {prog.principalesLiberees}/{prog.principalesTotal}
          </span>
          <span>
            Secondaires : {prog.secondairesLiberees}/{prog.secondairesTotal}
          </span>
          <strong style={{ color: 'var(--ambre)' }}>{prog.pourcentage} %</strong>
        </div>
        <Barre valeur={prog.pourcentage / 100} verte={prog.libere} label={`Progression ${pays.nom}`} />
        <p className="tres-petit texte-2" style={{ marginTop: 6 }}>
          Les villes principales s'ouvrent dans l'ordre. Elles doivent toutes être libérées pour ouvrir le pays suivant. Les secondaires sont facultatives.
        </p>
        <div className="liste-villes" style={{ marginTop: 10 }}>
          {pays.principales.map((v, i) => (
            <LigneVille key={v.id} ville={v} numero={i + 1} />
          ))}
        </div>
        <div className="titre-section" style={{ marginTop: 14 }}>
          Villes secondaires (facultatives)
        </div>
        <div className="liste-villes">
          {pays.secondaires.map((v) => (
            <LigneVille key={v.id} ville={v} />
          ))}
        </div>
        <button className="bouton plein" style={{ marginTop: 12 }} onClick={() => naviguer('carte', pays.principales[0].id)}>
          <IconeCarte width={20} /> Voir {pays.nom} sur la carte
        </button>
      </Section>

      {operations.length ? (
        <Section titre="Zone spéciale Liptako-Gourma">
          <p className="petit texte-2">Missions communes aux trois armées (Burkina Faso, Mali, Niger), dans la zone des trois frontières. Facultatives, +150 XP.</p>
          <div className="liste-villes">
            {operations.map((o) => {
              const ouverte = operationLiptakoOuverte(c, o.id);
              const faite = !!c.liptako[o.id];
              return (
                <div key={o.id} className="ville-ligne" style={{ cursor: 'default' }}>
                  <span className="numero">LG</span>
                  <span className="espace">
                    <span className="nom">{o.titre}</span>
                    <br />
                    <span className="mission">{ouverte ? o.briefing : `S'ouvre après la libération de ${infoVille(o.apres).ville.nom}.`}</span>
                  </span>
                  <PastilleEtat etat={faite ? 'liberee' : ouverte ? 'a_liberer' : 'verrouillee'} />
                </div>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Section titre="Journal radio">
        {c.journal.length === 0 ? (
          <p className="petit texte-2">Aucun message pour l'instant.</p>
        ) : (
          <div className="radio">
            {c.journal.slice(0, 20).map((m, i) => (
              <div className="radio-ligne" key={i}>
                <div className="date">
                  <IconeRadio width={12} /> {new Date(m.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
                <div>{m.texte}</div>
                {m.langue ? <div className="langue">« {m.langue.texte} »</div> : null}
              </div>
            ))}
          </div>
        )}
      </Section>
    </Ecran>
  );
}
