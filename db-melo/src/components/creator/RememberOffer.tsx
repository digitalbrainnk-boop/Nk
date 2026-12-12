"use client";

import { useEffect } from "react";

/** Offre choisie sur l'accueil (/studio?offre=video) : présélectionnée au moment du paiement. */
export function RememberOffer() {
  useEffect(() => {
    const offer = new URLSearchParams(window.location.search).get("offre");
    if (!offer) return;
    try {
      sessionStorage.setItem("dbmelo-offre", offer);
    } catch {}
  }, []);
  return null;
}
