import { useRef, useState } from 'react';
import { Barre, Confirmation, Ecran, Section } from '../interface/Composants';
import { Drapeau } from '../interface/Drapeaux';
import { IconeCamera } from '../interface/Icones';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { arme } from '../combat/armes';
import { sonClic, sonDeblocage } from '../sons/audio';
import { Portrait } from './Portrait';
import { Recadrage } from './Recadrage';
import { NOMS_PAYS, nomComplet, SOLDATS } from './soldats';

export function EcranSoldat({ soldatId }: { soldatId: string }) {
  const { sauvegarde, modifier, photos, changerPhoto, notifier } = useJoueur();
  const s = SOLDATS.find((x) => x.id === soldatId);
  const entree = useRef<HTMLInputElement>(null);
  const [aRecadrer, setARecadrer] = useState<File | null>(null);
  const [confirmerOrigine, setConfirmerOrigine] = useState(false);

  if (!s) {
    return (
      <Ecran titre="Soldat" parent="escouade">
        <p className="erreur">Ce soldat n'existe pas.</p>
        <button className="bouton" onClick={() => naviguer('escouade', undefined, true)}>
          Voir l'escouade
        </button>
      </Ecran>
    );
  }
  const { principal, coequipiers } = sauvegarde.escouade;
  const estChef = principal === s.id;
  const estIA = coequipiers.includes(s.id);
  const favorite = arme(s.armeFavorite);

  function jouerAvec() {
    modifier((sv) => {
      const ancien = sv.escouade.principal;
      let co = sv.escouade.coequipiers.filter((c) => c !== s!.id);
      if (sv.escouade.coequipiers.includes(s!.id)) co = [...co, ancien];
      return { ...sv, escouade: { principal: s!.id, coequipiers: co.slice(0, 2) } };
    });
    sonDeblocage();
    notifier(`${nomComplet(s!)} mène l'escouade.`);
  }

  function basculerCoequipier() {
    modifier((sv) => {
      const co = sv.escouade.coequipiers;
      if (co.includes(s!.id)) {
        // il faut toujours 2 coéquipiers : on prend le premier soldat libre
        const remplacant = SOLDATS.find((x) => x.id !== s!.id && x.id !== sv.escouade.principal && !co.includes(x.id))!;
        return { ...sv, escouade: { ...sv.escouade, coequipiers: co.map((c) => (c === s!.id ? remplacant.id : c)) } };
      }
      return { ...sv, escouade: { ...sv.escouade, coequipiers: [co[1], s!.id] } };
    });
    sonClic();
  }

  return (
    <Ecran titre={nomComplet(s)} parent="escouade">
      <div style={{ maxWidth: 340, width: '100%', margin: '0 auto' }}>
        <Portrait soldat={s} />
      </div>
      <div className="ligne" style={{ justifyContent: 'center' }}>
        <input
          ref={entree}
          type="file"
          accept="image/*"
          className="cache"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setARecadrer(f);
            e.target.value = '';
          }}
        />
        <button className="bouton principal" onClick={() => entree.current?.click()}>
          <IconeCamera width={20} /> {photos[s.id] ? 'Remplacer la photo' : 'Importer une photo'}
        </button>
        {photos[s.id] ? (
          <button className="bouton" onClick={() => setConfirmerOrigine(true)}>
            Image d'origine
          </button>
        ) : null}
      </div>

      <Section titre="Identité">
        <div className="ligne">
          <Drapeau pays={s.pays} className="drapeau-mini" titre={NOMS_PAYS[s.pays]} />
          <strong>{NOMS_PAYS[s.pays]}</strong>
          <span className="puce">{s.role}</span>
        </div>
        <p className="texte-2">{s.bio}</p>
        <p className="tres-petit texte-2">Tenue : camouflage sahélien · drapeau du pays sur l'épaule.</p>
      </Section>

      <Section titre="Compétence spéciale">
        <h3 style={{ color: 'var(--ambre)' }}>{s.competence.nom}</h3>
        <p>{s.competence.description}</p>
        <p className="tres-petit texte-2">Rechargement : {s.competence.rechargeSecondes} secondes.</p>
      </Section>

      <Section titre="Aptitudes">
        <div className="colonne">
          {(
            [
              ['Vie', s.stats.vie],
              ['Vitesse', s.stats.vitesse],
              ['Précision', s.stats.precision],
              ['Endurance', s.stats.endurance],
            ] as const
          ).map(([nom, v]) => (
            <div className="jauge" key={nom}>
              <span>{nom}</span>
              <Barre valeur={v / 10} label={nom} />
            </div>
          ))}
        </div>
        {favorite ? <p className="petit texte-2" style={{ marginTop: 8 }}>Arme favorite : {favorite.nom}</p> : null}
      </Section>

      <Section titre="Rôle en mission">
        <div className="colonne">
          <button className={`bouton ${estChef ? 'vert' : 'principal'} plein`} onClick={jouerAvec} disabled={estChef}>
            {estChef ? '✓ Soldat joué' : 'Jouer avec ce soldat'}
          </button>
          {!estChef ? (
            <button className={`bouton plein ${estIA ? 'vert' : ''}`} onClick={basculerCoequipier}>
              {estIA ? '✓ Coéquipier IA (toucher pour retirer)' : 'Prendre comme coéquipier IA'}
            </button>
          ) : null}
        </div>
      </Section>

      {aRecadrer ? (
        <Recadrage
          fichier={aRecadrer}
          onAnnuler={() => setARecadrer(null)}
          onValider={async (photo) => {
            await changerPhoto(s.id, photo);
            setARecadrer(null);
            notifier(`Photo enregistrée sur ce téléphone (${Math.round(photo.size / 1024)} Ko).`);
          }}
        />
      ) : null}
      {confirmerOrigine ? (
        <Confirmation
          titre="Revenir à l'image d'origine ?"
          message="La photo importée pour ce soldat sera supprimée de ce téléphone."
          libelle="Supprimer ma photo"
          danger
          onFermer={() => setConfirmerOrigine(false)}
          onValider={async () => {
            await changerPhoto(s.id, null);
            setConfirmerOrigine(false);
            notifier("Image d'origine rétablie.");
          }}
        />
      ) : null}
    </Ecran>
  );
}
