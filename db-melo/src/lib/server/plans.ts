// Offres réellement proposées : « Chanson + vidéo lyrique » seulement si le serveur sait créer les
// vidéos (ffmpeg) et, avec Chariow, si son produit à 2 500 F est renseigné.
import { ACTIVE_PLANS, type Plan } from "../constants";
import { config } from "./env";
import { videoEngine } from "./video";

export async function videoPlanStatus(): Promise<{ ok: boolean; reason?: string }> {
  const c = config.chariow();
  if (c.apiKey && c.productId && !c.productIdVideo) return { ok: false, reason: "produit Chariow « Chanson + vidéo » non renseigné (CHARIOW_PRODUCT_ID_VIDEO)" };
  return videoEngine();
}

export async function availablePlans(): Promise<Plan[]> {
  const video = ACTIVE_PLANS.some((p) => p.id === "video") ? await videoPlanStatus() : { ok: false };
  return ACTIVE_PLANS.filter((p) => p.id !== "video" || video.ok);
}
