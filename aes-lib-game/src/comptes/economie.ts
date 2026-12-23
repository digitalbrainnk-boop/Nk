// Dépenses de l'argent et des diamants du jeu (aucun argent réel).
// Fonctions pures : elles renvoient la nouvelle sauvegarde ou une erreur lisible.
import { ACCESSOIRES, ARMES, COUT_AMELIORATION, COUT_PROMOTION, estDebloque, GRENADES, NIVEAU_MAX_AMELIORATION, prixArgent, TENUES } from '../combat/armes';
import { gradeSuivant } from './grades';
import type { Sauvegarde } from './sauvegarde';

export type Resultat = { ok: true; sauvegarde: Sauvegarde; message: string } | { ok: false; erreur: string };

const TOUT = () => [...ARMES, ...GRENADES, ...ACCESSOIRES, ...TENUES];

export function objetAchetable(id: string) {
  return TOUT().find((o) => o.id === id);
}

/** Achète un objet avec l'argent du jeu (avant d'avoir l'XP requise). */
export function acheterObjet(s: Sauvegarde, id: string): Resultat {
  const o = objetAchetable(id);
  if (!o) return { ok: false, erreur: 'Objet inconnu.' };
  if (estDebloque(o, s.xp, s.economie.achats)) return { ok: false, erreur: `${o.nom} est déjà débloqué.` };
  const prix = prixArgent(o);
  if (prix === null) return { ok: false, erreur: `${o.nom} ne s'achète pas : il faut le mériter (${o.xpRequise} XP).` };
  if (s.economie.argent < prix) return { ok: false, erreur: `Il manque ${prix - s.economie.argent} d'argent pour ${o.nom}. Gagnez-en en mission et dans les coffres.` };
  return {
    ok: true,
    sauvegarde: { ...s, economie: { ...s.economie, argent: s.economie.argent - prix, achats: [...s.economie.achats, id] } },
    message: `${o.nom} acheté pour ${prix} d'argent.`,
  };
}

export function niveauArme(s: Sauvegarde, id: string): number {
  return s.economie.ameliorations[id] ?? 0;
}

/** Améliore une arme d'un niveau avec des diamants (dégâts, chargeur, rechargement). */
export function ameliorerArme(s: Sauvegarde, id: string): Resultat {
  const a = ARMES.find((x) => x.id === id);
  if (!a) return { ok: false, erreur: 'Arme inconnue.' };
  if (!estDebloque(a, s.xp, s.economie.achats)) return { ok: false, erreur: `Débloquez d'abord ${a.nom}.` };
  const n = niveauArme(s, id);
  if (n >= NIVEAU_MAX_AMELIORATION) return { ok: false, erreur: `${a.nom} est déjà au niveau maximal.` };
  const cout = COUT_AMELIORATION[n];
  if (s.economie.diamants < cout) return { ok: false, erreur: `Il manque ${cout - s.economie.diamants} diamant(s). Les coffres en or et les missions à 3 étoiles en donnent.` };
  return {
    ok: true,
    sauvegarde: { ...s, economie: { ...s.economie, diamants: s.economie.diamants - cout, ameliorations: { ...s.economie.ameliorations, [id]: n + 1 } } },
    message: `${a.nom} amélioré au niveau ${n + 1}.`,
  };
}

/** Promotion express : des diamants pour atteindre le grade suivant. */
export function promotionExpress(s: Sauvegarde): Resultat {
  const g = gradeSuivant(s.xp);
  if (!g) return { ok: false, erreur: 'Vous avez déjà le grade maximal.' };
  if (s.economie.diamants < COUT_PROMOTION) return { ok: false, erreur: `Il manque ${COUT_PROMOTION - s.economie.diamants} diamant(s) pour la promotion.` };
  return {
    ok: true,
    sauvegarde: { ...s, xp: g.xp, economie: { ...s.economie, diamants: s.economie.diamants - COUT_PROMOTION } },
    message: `Promotion : vous êtes maintenant ${g.nom} !`,
  };
}
