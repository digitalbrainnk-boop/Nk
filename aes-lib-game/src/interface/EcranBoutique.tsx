// Boutique : l'argent du jeu débloque armes et équipements avant l'XP requise ;
// les diamants améliorent les armes et donnent une promotion express.
// Tout se gagne en jouant (missions, ennemis neutralisés, coffres) : aucun achat réel.
import { useState } from 'react';
import { EcranCod } from './Composants';
import { Monnaies } from './EcranJouer';
import { IconeDiamant, IconePiece } from './Icones';
import { useJoueur } from './joueur';
import { naviguer } from './navigation';
import { sonClic, sonDeblocage, sonErreur } from '../sons/audio';
import { ACCESSOIRES, ARMES, COUT_AMELIORATION, COUT_PROMOTION, effetAmelioration, estDebloque, GRENADES, NIVEAU_MAX_AMELIORATION, prixArgent, TENUES, type Equipement } from '../combat/armes';
import { acheterObjet, ameliorerArme, niveauArme, promotionExpress, type Resultat } from '../comptes/economie';
import { gradePourXp, gradeSuivant } from '../comptes/grades';

type Onglet = 'armes' | 'equipement' | 'ameliorations' | 'promotion';

export function EcranBoutique() {
  const { sauvegarde, modifier, notifier } = useJoueur();
  const [onglet, setOnglet] = useState<Onglet>('armes');
  const eco = sauvegarde.economie;
  const xp = sauvegarde.xp;

  const appliquer = (r: Resultat) => {
    if (r.ok) {
      sonDeblocage();
      modifier(() => r.sauvegarde);
      notifier(r.message);
    } else {
      sonErreur();
      notifier(r.erreur);
    }
  };

  const article = (o: Equipement | (typeof ARMES)[number], detail: string) => {
    const possede = estDebloque(o, xp, eco.achats);
    const prix = prixArgent(o);
    return (
      <div className="article" key={o.id}>
        <span className="nom">{o.nom}</span>
        <span className="tres-petit texte-2">{detail}</span>
        {possede ? (
          <span className="pastille-possede">{eco.achats.includes(o.id) && xp < o.xpRequise ? 'Acheté ✓' : 'Débloqué ✓'}</span>
        ) : prix === null ? (
          <span className="tres-petit">Réservé : {o.xpRequise} XP</span>
        ) : (
          <>
            <span className="tres-petit texte-2">Gratuit à {o.xpRequise} XP, ou tout de suite :</span>
            <button
              className={`bouton ${eco.argent >= prix ? 'principal' : ''}`}
              onClick={() => {
                sonClic();
                appliquer(acheterObjet(sauvegarde, o.id));
              }}
            >
              <IconePiece width={18} height={18} /> {prix.toLocaleString('fr-FR')}
            </button>
          </>
        )}
      </div>
    );
  };

  const suivant = gradeSuivant(xp);

  return (
    <EcranCod titre="Boutique" droite={<Monnaies />}>
      <div className="onglets-cod" role="tablist" aria-label="Rayons">
        {(
          [
            ['armes', 'Armes'],
            ['equipement', 'Équipement'],
            ['ameliorations', 'Améliorations'],
            ['promotion', 'Promotion'],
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

      {onglet === 'armes' ? <div className="articles">{ARMES.map((a) => article(a, a.description))}</div> : null}

      {onglet === 'equipement' ? (
        <div className="articles">
          {GRENADES.map((g) => article(g, `Grenade · ${g.description}`))}
          {ACCESSOIRES.map((a) => article(a, `Accessoire · ${a.description}`))}
          {TENUES.map((t) => article(t, `Tenue · ${t.description}`))}
        </div>
      ) : null}

      {onglet === 'ameliorations' ? (
        <>
          <p className="petit texte-2">Chaque niveau : +8 % de dégâts, +10 % de munitions par chargeur, rechargement 8 % plus rapide. Payé en diamants.</p>
          <div className="articles">
            {ARMES.map((a) => {
              const n = niveauArme(sauvegarde, a.id);
              const possede = estDebloque(a, xp, eco.achats);
              const e = effetAmelioration(n);
              return (
                <div className="article" key={a.id}>
                  <span className="nom">{a.nom}</span>
                  <span className="niveaux" aria-label={`Niveau ${n} sur ${NIVEAU_MAX_AMELIORATION}`}>
                    {Array.from({ length: NIVEAU_MAX_AMELIORATION }, (_, i) => (
                      <i key={i} className={i < n ? 'ok' : ''} />
                    ))}
                  </span>
                  <span className="tres-petit texte-2">
                    Niveau {n} : dégâts ×{e.degats.toFixed(2)}, chargeur ×{e.chargeur.toFixed(1)}
                  </span>
                  {!possede ? (
                    <button
                      className="bouton"
                      onClick={() => {
                        sonClic();
                        setOnglet('armes');
                      }}
                    >
                      Débloquer d'abord
                    </button>
                  ) : n >= NIVEAU_MAX_AMELIORATION ? (
                    <span className="pastille-possede">Niveau maximal ✓</span>
                  ) : (
                    <button
                      className={`bouton ${eco.diamants >= COUT_AMELIORATION[n] ? 'principal' : ''}`}
                      onClick={() => {
                        sonClic();
                        appliquer(ameliorerArme(sauvegarde, a.id));
                      }}
                    >
                      Niveau {n + 1} · <IconeDiamant width={18} height={18} /> {COUT_AMELIORATION[n]}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      {onglet === 'promotion' ? (
        <section className="carte-ui">
          <div className="titre-section">Promotion express</div>
          <p>
            Grade actuel : <strong>{gradePourXp(xp).nom}</strong> ({xp} XP).
            {suivant ? (
              <>
                {' '}
                Grade suivant : <strong>{suivant.nom}</strong> à {suivant.xp} XP.
              </>
            ) : (
              ' Vous avez le grade le plus élevé.'
            )}
          </p>
          <p className="petit texte-2">La promotion vous fait passer directement au grade suivant : son XP débloque les armes et tenues de ce grade. Les villes de la campagne restent à libérer dans l'ordre.</p>
          {suivant ? (
            <button
              className={`bouton ${eco.diamants >= COUT_PROMOTION ? 'principal' : ''}`}
              onClick={() => {
                sonClic();
                appliquer(promotionExpress(sauvegarde));
              }}
            >
              Passer {suivant.nom} · <IconeDiamant width={18} height={18} /> {COUT_PROMOTION}
            </button>
          ) : null}
        </section>
      ) : null}

      <section className="carte-ui" style={{ marginTop: 10 }}>
        <div className="titre-section">Gagner de l'argent et des diamants</div>
        <ul className="petit" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Mission réussie : 150 + 50 par étoile (opération rapide : 80 + 30 par étoile).</li>
          <li>Chaque ennemi neutralisé : +10.</li>
          <li>Coffres surprise cachés dans les missions : bronze, argent ou or (les coffres en or donnent des diamants).</li>
          <li>Mission à 3 étoiles : +1 diamant. Premier entraînement : +2 diamants.</li>
        </ul>
        <button
          className="bouton"
          style={{ marginTop: 8 }}
          onClick={() => {
            sonClic();
            naviguer('armurerie');
          }}
        >
          Équiper à l'armurerie
        </button>
      </section>
    </EcranCod>
  );
}
