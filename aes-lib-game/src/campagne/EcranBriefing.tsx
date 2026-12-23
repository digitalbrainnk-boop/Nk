import { Ecran, Section } from '../interface/Composants';
import { Drapeau } from '../interface/Drapeaux';
import { Etoiles, IconeAlerte, IconeCadenas, IconeCarte, IconeVille, PastilleEtat } from '../interface/Icones';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { ARMES, GRENADES, estDebloque } from '../combat/armes';
import { SOLDATS, nomComplet } from '../escouade/soldats';
import { Portrait } from '../escouade/Portrait';
import { sonClic } from '../sons/audio';
import { CAMPAGNE, contreAttaqueActive, etatVille, infoVille, ORDRE_PAYS, paysOuvert } from './moteur';
import type { Mission, Phase } from './types';
import { unitesDe } from '../ennemis/unites';
import { adresseMission, missionJouable } from '../combat/modes';

const METEO: Record<string, string> = { clair: 'Ciel clair', harmattan: 'Harmattan', tempete: 'Tempête de sable', pluie: 'Pluie' };

function CarteMission({ phase, mission, faite, bloquee, quetesFaites, etoiles }: { phase: Phase; mission: Mission; faite: boolean; bloquee: boolean; quetesFaites: string[]; etoiles: number }) {
  const xp = phase === 'phase1' ? CAMPAGNE.xp.phase1 : CAMPAGNE.xp.phase2;
  return (
    <Section titre={phase === 'phase1' ? `Phase 1 · reprendre la zone · +${xp} XP` : `Phase 2 · sécuriser · +${xp} XP`} className={faite ? '' : bloquee ? '' : 'accent'}>
      <div className="ligne" style={{ justifyContent: 'space-between' }}>
        <h3>{mission.titre}</h3>
        {faite ? <Etoiles n={etoiles} /> : bloquee ? <span className="puce"><IconeCadenas width={14} /> Après la phase 1</span> : null}
      </div>
      <div className="ligne" style={{ margin: '6px 0' }}>
        <span className="puce">{CAMPAGNE.typesMission[mission.type] ?? mission.type}</span>
        <span className="puce">{mission.lieu}</span>
        {mission.meteo ? <span className="puce">{METEO[mission.meteo]}</span> : null}
        {mission.nuit ? <span className="puce">De nuit</span> : null}
      </div>
      <p>{mission.briefing}</p>
      {mission.ennemis.map((e) => (
        <p key={e} className="tres-petit texte-2">
          <strong>{CAMPAGNE.factions[e]?.nom ?? e}</strong> : {unitesDe(e)
            .map((u) => u.nom.toLowerCase() + (u.boss ? ' (chef)' : ''))
            .join(', ')}
          .
        </p>
      ))}
      <div className="titre-section" style={{ marginTop: 8 }}>
        Quêtes secondaires · +{CAMPAGNE.xp.quete} XP chacune
      </div>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {mission.quetes.map((q) => (
          <li key={q.id}>
            {quetesFaites.includes(`${phase}:${q.id}`) ? '✓ ' : ''}
            {q.texte}
          </li>
        ))}
      </ul>
      <p className="tres-petit texte-2" style={{ marginTop: 6 }}>
        Note sur 3 étoiles : temps, précision, civils protégés. Toucher un civil ou un ennemi qui se rend fait perdre des points ; trop de fautes = mission échouée.
      </p>
    </Section>
  );
}

export function EcranBriefing({ villeId }: { villeId: string }) {
  const { sauvegarde, modifier } = useJoueur();
  let info;
  try {
    info = infoVille(villeId);
  } catch {
    return (
      <Ecran titre="Briefing" parent="campagne">
        <p className="erreur">Ville inconnue.</p>
      </Ecran>
    );
  }
  const { ville, pays, principale, index } = info;
  const c = sauvegarde.campagne;
  const etat = etatVille(c, ville.id);
  const p = c.villes[ville.id];
  const contre = contreAttaqueActive(c, ville.id);
  const xp = sauvegarde.xp;

  let raisonVerrou = '';
  if (etat === 'verrouillee') {
    const precedent = CAMPAGNE.pays[ORDRE_PAYS.indexOf(pays.id) - 1];
    if (!paysOuvert(c, pays.id) && precedent) raisonVerrou = `Libère d'abord toutes les villes principales de ${precedent.nom}.`;
    else if (principale) raisonVerrou = `Libère d'abord ${pays.principales[index - 1]?.nom ?? 'la ville précédente'}.`;
    else raisonVerrou = `Ville secondaire : elle s'ouvre après la libération de ${ville.apres ? infoVille(ville.apres).ville.nom : 'la ville principale'}.`;
  }

  return (
    <Ecran titre={`Briefing · ${ville.nom}`} parent="campagne">
      <Section className="accent">
        <div className="ligne" style={{ justifyContent: 'space-between' }}>
          <div className="ligne">
            <Drapeau pays={pays.id} className="drapeau-mini" />
            <strong>{pays.nom}</strong>
            <span className="puce">{principale ? `Ville principale n° ${index + 1}` : 'Ville secondaire (facultative)'}</span>
          </div>
          <PastilleEtat etat={etat} contreAttaque={contre} />
        </div>
        <p className="tres-petit texte-2" style={{ marginTop: 6 }}>
          {ville.lat.toFixed(3)}° N, {Math.abs(ville.lon).toFixed(3)}° {ville.lon < 0 ? 'O' : 'E'} · {pays.armee}
        </p>
        <div className="ligne" style={{ marginTop: 8 }}>
          <button className="bouton" onClick={() => naviguer('carte', ville.id)}>
            <IconeCarte width={18} /> Carte
          </button>
          <button className="bouton" onClick={() => naviguer('ville', ville.id)}>
            <IconeVille width={18} /> Plan de la ville
          </button>
        </div>
      </Section>

      {raisonVerrou ? (
        <p className="info">
          <IconeCadenas width={16} /> {raisonVerrou}
        </p>
      ) : null}
      {contre ? (
        <Section titre={`Contre-attaque · +${CAMPAGNE.xp.defense} XP`}>
          <p>
            <IconeAlerte width={16} /> L'ennemi tente de reprendre {ville.nom}. La ville reste libérée et le pays suivant reste ouvert, mais il faut défendre la population.
          </p>
        </Section>
      ) : null}

      <CarteMission phase="phase1" mission={ville.missions.phase1} faite={!!p?.phase1} bloquee={false} quetesFaites={p?.quetes ?? []} etoiles={p?.etoiles.phase1 ?? 0} />
      <CarteMission phase="phase2" mission={ville.missions.phase2} faite={!!p?.phase2} bloquee={!p?.phase1} quetesFaites={p?.quetes ?? []} etoiles={p?.etoiles.phase2 ?? 0} />

      <Section titre="Soldat joué et coéquipiers IA">
        <div className="ligne" style={{ gap: 6 }}>
          {SOLDATS.map((s) => {
            const role = s.id === sauvegarde.escouade.principal ? 'Joué' : sauvegarde.escouade.coequipiers.includes(s.id) ? 'IA' : '';
            return (
              <button
                key={s.id}
                className={`soldat-carte ${role ? 'selectionne' : ''}`}
                style={{ width: 78, padding: 4, alignItems: 'center' }}
                onClick={() => {
                  sonClic();
                  modifier((sv) => {
                    if (sv.escouade.principal === s.id) return sv;
                    const ancien = sv.escouade.principal;
                    let co = sv.escouade.coequipiers.filter((x) => x !== s.id);
                    if (co.length < 2) co = [...co, ancien];
                    return { ...sv, escouade: { principal: s.id, coequipiers: co.slice(0, 2) } };
                  });
                }}
                aria-label={`Jouer ${nomComplet(s)}`}
              >
                {role ? <span className={`badge-equipe ${role === 'IA' ? 'ia' : ''}`}>{role}</span> : null}
                <Portrait soldat={s} petit />
                <span className="tres-petit">{s.nom}</span>
              </button>
            );
          })}
        </div>
        <p className="tres-petit texte-2">Touche un soldat pour le jouer. Les coéquipiers IA se choisissent dans l'Escouade.</p>
      </Section>

      <Section titre="Armes">
        <div className="colonne">
          <label className="etiquette" htmlFor="arme-principale">
            Arme principale
          </label>
          <select
            id="arme-principale"
            className="champ"
            value={sauvegarde.armurerie.principale}
            onChange={(e) => modifier((s) => ({ ...s, armurerie: { ...s.armurerie, principale: e.target.value } }))}
          >
            {ARMES.filter((a) => a.emplacement === 'principale').map((a) => (
              <option key={a.id} value={a.id} disabled={!estDebloque(a, xp, sauvegarde.economie.achats)}>
                {a.nom}
                {estDebloque(a, xp, sauvegarde.economie.achats) ? '' : ` — ${a.xpRequise} XP`}
              </option>
            ))}
          </select>
          <label className="etiquette" htmlFor="arme-secondaire">
            Arme secondaire
          </label>
          <select
            id="arme-secondaire"
            className="champ"
            value={sauvegarde.armurerie.secondaire}
            onChange={(e) => modifier((s) => ({ ...s, armurerie: { ...s.armurerie, secondaire: e.target.value } }))}
          >
            {ARMES.filter((a) => a.emplacement === 'secondaire').map((a) => (
              <option key={a.id} value={a.id} disabled={!estDebloque(a, xp, sauvegarde.economie.achats)}>
                {a.nom}
                {estDebloque(a, xp, sauvegarde.economie.achats) ? '' : ` — ${a.xpRequise} XP`}
              </option>
            ))}
          </select>
          <label className="etiquette" htmlFor="grenade">
            Grenades
          </label>
          <select id="grenade" className="champ" value={sauvegarde.armurerie.grenade} onChange={(e) => modifier((s) => ({ ...s, armurerie: { ...s.armurerie, grenade: e.target.value } }))}>
            {GRENADES.map((g) => (
              <option key={g.id} value={g.id} disabled={!estDebloque(g, xp, sauvegarde.economie.achats)}>
                {g.nom}
                {estDebloque(g, xp, sauvegarde.economie.achats) ? '' : ` — ${g.xpRequise} XP`}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section titre="Lancer la mission">
        {etat === 'verrouillee' ? (
          <p className="info">
            <IconeCadenas width={16} /> Ville verrouillée : {raisonVerrou}
          </p>
        ) : missionJouable(ville.id, 'phase1') ? (
          <div className="colonne">
            <button
              className={`bouton plein ${!p?.phase1 ? 'principal' : ''}`}
              onClick={() => {
                sonClic();
                naviguer('mission', adresseMission(ville.id, 'phase1'));
              }}
            >
              {p?.phase1 ? 'Rejouer' : 'Jouer'} la phase 1 : {ville.missions.phase1.titre}
            </button>
            <button
              className={`bouton plein ${p?.phase1 && !p?.phase2 ? 'principal' : ''}`}
              disabled={!p?.phase1}
              onClick={() => {
                sonClic();
                naviguer('mission', adresseMission(ville.id, 'phase2'));
              }}
            >
              {p?.phase1 ? (p?.phase2 ? 'Rejouer' : 'Jouer') : 'Verrouillée —'} la phase 2 : {ville.missions.phase2.titre}
            </button>
            {!p?.phase1 ? <p className="tres-petit texte-2">La phase 2 s'ouvre quand la phase 1 est réussie.</p> : null}
            {!sauvegarde.tutorielFait ? (
              <button
                className="bouton plein discret"
                onClick={() => {
                  sonClic();
                  naviguer('entrainement');
                }}
              >
                Conseillé d'abord : Entraînement (2 minutes)
              </button>
            ) : null}
          </div>
        ) : (
          <div className="colonne">
            <p className="info">
              Le combat de {ville.nom} arrive à l'<strong>étape 3</strong> (reste du Burkina) ou plus tard pour les autres pays. Seule Ouagadougou est jouable pour l'instant.
            </p>
            <button
              className="bouton plein"
              onClick={() => {
                sonClic();
                naviguer('rapide');
              }}
            >
              Jouer une Opération rapide en attendant
            </button>
          </div>
        )}
      </Section>
    </Ecran>
  );
}
