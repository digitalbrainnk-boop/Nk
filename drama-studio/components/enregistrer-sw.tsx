"use client";

import { useEffect } from "react";

// Enregistre le service worker (application installable sur Android).
export function EnregistrerServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Pas bloquant : l'appli marche aussi sans service worker.
      });
  }, []);
  return null;
}
