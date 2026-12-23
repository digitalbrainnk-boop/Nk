// Armurerie : tout se débloque avec l'XP gagnée en jouant, ou plus tôt à la
// boutique avec l'argent du jeu (aucun achat réel).
import { useState } from 'react';
import { ACCESSOIRES, ARMES, estDebloque, GRENADES, MAX_ACCESSOIRES, TENUES, type Arme, type Equipement } from '../combat/armes';
import { gradePourXp } from '../comptes/grades';
import { Barre, Ecran, Section } from './Composants';
import { IconeCadenas } from './Icones';
import { useJoueur } from './joueur';
import { sonClic, sonErreur } from '../sons/audio';

type Onglet = 'armes' | 'grenades' | 'accessoires' | 'tenues';
const ONGLETS: { id: Onglet; nom: string }[] = [
  { id: 'armes', nom: 'Armes' },
  { id: 'grenades', nom: 'Grenades' },
  { id: 'accessoires', nom: 'Accessoires' },
  { id: 'tenues', nom: 'Tenues' },
];

const CATEGORIES: Record<Arme['categorie'], string> = {
  pistolet: 'Arme de poing',
  'fusil-assaut': "Fusil d'assaut",
  'fusil-pompe': 'Fusil à pompe',
  sniper: 'Fusil de précision',
  mitrailleuse: 'Mitrailleuse',
  'lance-roquettes': 'Lance-roquettes',
};

export function EcranArmurerie() {
  const { sauvegarde, modifier, notifier } = useJoueur();
  const [onglet, setOnglet] = useState<Onglet>('armes');
  const xp = sauvegarde.xp;
  const achats = sauvegarde.economie.achats;
  const a = sauvegarde.armurerie;

  const verrou = (o: { xpRequise: number }) => (
    <span className="puce verrou">
      <IconeCadenas width={12} height={12} /> {o.xpRequise} XP ({gradePourXp(o.xpRequise).nom})
    </span>
  );

  const equiperArme = (arme: Arme) => {
    if (!estDebloque(arme, xp, achats)) {
      sonErreur();
      notifier(`Il faut ${arme.xpRequise} XP pour débloquer cette arme, ou l'acheter à la boutique.`);
      return;
    }
    sonClic();
    modifier((s) => ({ ...s, armurerie: { ...s.armurerie, [arme.emplacement]: arme.id } }));
    notifier(`${arme.nom} équipé.`);
  };

  const equiperSimple = (champ: 'grenade' | 'tenue', o: Equipement) => {
    if (!estDebloque(o, xp, achats)) {
      sonErreur();
      notifier(`Il faut ${o.xpRequise} XP pour débloquer cet objet, ou l'acheter à la boutique.`);
      return;
    }
    sonClic();
    modifier((s) => ({ ...s, armurerie: { ...s.armurerie, [champ]: o.id } }));
    notifier(`${o.nom} équipé.`);
  };

  const basculerAccessoire = (o: Equipement) => {
    if (!estDebloque(o, xp, achats)) {
      sonErreur();
      notifier(`Il faut ${o.xpRequise} XP pour débloquer cet accessoire, ou l'acheter à la boutique.`);
      return;
    }
    const present = a.accessoires.includes(o.id);
    if (!present && a.accessoires.length >= MAX_ACCESSOIRES) {
      sonErreur();
      notifier(`${MAX_ACCESSOIRES} accessoires maximum : retire-en un d'abord.`);
      return;
    }
    sonClic();
    modifier((s) => ({
      ...s,
      armurerie: { ...s.armurerie, accessoires: present ? s.armurerie.accessoires.filter((x) => x !== o.id) : [...s.armurerie.accessoires, o.id] },
    }));
  };

  return (
    <Ecran titre="Armurerie">
      <Section className="accent">
        <div className="ligne">
          <div className="espace">
            <div className="tres-petit texte-2">Ton XP</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--ambre)' }}>{xp} XP</div>
          </div>
          <div className="petit texte-2" style={{ maxWidth: 260 }}>
            Tout se débloque en jouant. Aucun achat, aucun argent réel.
          </div>
        </div>
        <div className="petit" style={{ marginTop: 8 }}>
          Équipement actuel : <strong>{ARMES.find((x) => x.id === a.principale)?.nom}</strong> + <strong>{ARMES.find((x) => x.id === a.secondaire)?.nom}</strong>,{' '}
          {GRENADES.find((g) => g.id === a.grenade)?.nom.toLowerCase()}.
        </div>
      </Section>

      <div className="onglets" role="tablist" aria-label="Catégories">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            role="tab"
            className="onglet"
            aria-selected={onglet === o.id}
            onClick={() => {
              sonClic();
              setOnglet(o.id);
            }}
          >
            {o.nom}
          </button>
        ))}
      </div>

      {onglet === 'armes' ? (
        <>
          {(['principale', 'secondaire'] as const).map((emp) => (
            <Section key={emp} titre={emp === 'principale' ? 'Arme principale' : 'Arme secondaire'}>
              <div className="colonne">
                {ARMES.filter((x) => x.emplacement === emp).map((arme) => {
                  const ok = estDebloque(arme, xp, achats);
                  const equipe = a[emp] === arme.id;
                  return (
                    <div key={arme.id} className={`objet ${equipe ? 'equipe' : ''} ${ok ? '' : 'bloque'}`}>
                      <div className="espace colonne" style={{ gap: 6 }}>
                        <div className="ligne">
                          <strong className="espace">{arme.nom}</strong>
                          {ok ? null : verrou(arme)}
                        </div>
                        <div className="tres-petit texte-2">
                          {CATEGORIES[arme.categorie]} · chargeur {arme.chargeur} · rechargement {arme.rechargementSecondes.toLocaleString('fr-FR')} s
                        </div>
                        <div className="petit">{arme.description}</div>
                        {(
                          [
                            ['Dégâts', arme.degats],
                            ['Cadence', arme.cadence],
                            ['Précision', arme.precision],
                            ['Portée', arme.portee],
                          ] as const
                        ).map(([nom, v]) => (
                          <div key={nom} className="jauge">
                            <span>{nom}</span>
                            <Barre valeur={v / 10} label={`${nom} ${v} sur 10`} />
                          </div>
                        ))}
                        {equipe ? (
                          <div className="etat liberee" style={{ justifyContent: 'center', padding: 10 }}>
                            ✓ Équipée
                          </div>
                        ) : (
                          <button className={`bouton ${ok ? 'principal' : ''}`} onClick={() => equiperArme(arme)}>
                            {ok ? 'Équiper' : `Bloquée — ${arme.xpRequise} XP`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          ))}
        </>
      ) : null}

      {onglet === 'grenades' || onglet === 'tenues' ? (
        <Section titre={onglet === 'grenades' ? 'Grenades' : 'Tenues (camouflage)'}>
          <div className="colonne">
            {(onglet === 'grenades' ? GRENADES : TENUES).map((o) => {
              const champ = onglet === 'grenades' ? 'grenade' : 'tenue';
              const ok = estDebloque(o, xp, achats);
              const equipe = a[champ] === o.id;
              return (
                <div key={o.id} className={`objet ${equipe ? 'equipe' : ''} ${ok ? '' : 'bloque'}`}>
                  {onglet === 'tenues' ? <span className={`echantillon-tenue ${o.id}`} aria-hidden="true" /> : null}
                  <div className="espace colonne" style={{ gap: 6 }}>
                    <div className="ligne">
                      <strong className="espace">{o.nom}</strong>
                      {ok ? null : verrou(o)}
                    </div>
                    <div className="petit texte-2">{o.description}</div>
                    {equipe ? (
                      <div className="etat liberee" style={{ justifyContent: 'center', padding: 10 }}>
                        ✓ Équipé
                      </div>
                    ) : (
                      <button className={`bouton ${ok ? 'principal' : ''}`} onClick={() => equiperSimple(champ, o)}>
                        {ok ? 'Équiper' : `Bloqué — ${o.xpRequise} XP`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      ) : null}

      {onglet === 'accessoires' ? (
        <Section titre={`Accessoires (${a.accessoires.length}/${MAX_ACCESSOIRES})`}>
          <div className="colonne">
            {ACCESSOIRES.map((o) => {
              const ok = estDebloque(o, xp, achats);
              const equipe = a.accessoires.includes(o.id);
              return (
                <div key={o.id} className={`objet ${equipe ? 'equipe' : ''} ${ok ? '' : 'bloque'}`}>
                  <div className="espace colonne" style={{ gap: 6 }}>
                    <div className="ligne">
                      <strong className="espace">{o.nom}</strong>
                      {ok ? null : verrou(o)}
                    </div>
                    <div className="petit texte-2">{o.description}</div>
                    <button className={`bouton ${equipe ? 'vert' : ok ? 'principal' : ''}`} onClick={() => basculerAccessoire(o)}>
                      {equipe ? 'Retirer' : ok ? 'Installer' : `Bloqué — ${o.xpRequise} XP`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      ) : null}
    </Ecran>
  );
}
