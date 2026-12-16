// Libellés français affichés dans l'interface.

export const UNIVERS: Record<string, string> = {
  coreen: "Coréen",
  africain: "Africain",
  fruits: "Fruits",
};

export const STYLES: Record<string, string> = {
  realiste: "Réaliste",
  "3d": "3D",
};

export const LANGUES: Record<string, string> = {
  fr: "Français",
  en: "Anglais",
  hi: "Hindi",
};

// Étapes 0 à 8 du stepper
export const ETAPES = [
  "Univers et style",
  "Titres",
  "Histoire",
  "Personnages",
  "Découpage des scènes",
  "Prompts vidéo",
  "Images des personnages",
  "Vidéos des scènes",
  "Pack de publication",
] as const;

export function libelleEtape(etape: number): string {
  return ETAPES[etape] ?? "Terminé";
}

export function formatDuree(secondes: number): string {
  const m = Math.floor(secondes / 60);
  const s = secondes % 60;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m} min ${String(s).padStart(2, "0")}`;
}
