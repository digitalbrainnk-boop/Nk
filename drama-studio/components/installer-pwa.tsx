"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// Bouton « Installer l'application » (Chrome Android).
export function InstallerPwa() {
  const [evenement, setEvenement] = useState<InstallEvent | null>(null);
  const [vientDEtreInstallee, setInstallee] = useState(false);
  const modeApplication = useSyncExternalStore(abonnerModeAffichage, estEnModeApplication, () => false);
  const installee = modeApplication || vientDEtreInstallee;

  useEffect(() => {
    const surProposition = (e: Event) => {
      e.preventDefault();
      setEvenement(e as InstallEvent);
    };
    const surInstallation = () => {
      setInstallee(true);
      setEvenement(null);
    };
    window.addEventListener("beforeinstallprompt", surProposition);
    window.addEventListener("appinstalled", surInstallation);
    return () => {
      window.removeEventListener("beforeinstallprompt", surProposition);
      window.removeEventListener("appinstalled", surInstallation);
    };
  }, []);

  if (installee) {
    return <p className="text-sm text-vert">L&apos;application est installée sur ce téléphone.</p>;
  }

  if (!evenement) {
    return (
      <p className="text-sm text-doux">
        Dans Chrome : menu ⋮ → « Ajouter à l&apos;écran d&apos;accueil » (ou « Installer
        l&apos;application »).
      </p>
    );
  }

  return (
    <button
      type="button"
      className="btn-sombre"
      onClick={async () => {
        await evenement.prompt();
        const choix = await evenement.userChoice;
        if (choix.outcome === "accepted") setInstallee(true);
        setEvenement(null);
      }}
    >
      Installer l&apos;application
    </button>
  );
}

const REQUETE_STANDALONE = "(display-mode: standalone)";

function abonnerModeAffichage(rappel: () => void) {
  const media = window.matchMedia(REQUETE_STANDALONE);
  media.addEventListener("change", rappel);
  return () => media.removeEventListener("change", rappel);
}

function estEnModeApplication() {
  return window.matchMedia(REQUETE_STANDALONE).matches;
}
