// Fonctions prévues mais désactivées en V1. Passer la variable à « true » pour activer.
export const flags = {
  phoneLogin: process.env.NEXT_PUBLIC_PHONE_LOGIN === 'true',
  /** Met en avant les annonces is_sponsored, avec une mention « Sponsorisé ». */
  sponsoredListings: process.env.NEXT_PUBLIC_FLAG_SPONSORED === 'true',
  /** Réservé : abonnements agences. Aucun écran en V1. */
  agencyPlans: process.env.NEXT_PUBLIC_FLAG_AGENCY_PLANS === 'true',
  /** Réservé : Mobile Money et cartes. Aucun écran en V1 : l'application n'encaisse rien. */
  payments: process.env.NEXT_PUBLIC_FLAG_PAYMENTS === 'true',
}
