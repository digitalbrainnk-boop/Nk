// GET /api/sante : le site répond, et indique si l'hébergeur transmet l'adresse des visiteurs
// (limites par visiteur actives), et si l'offre vidéo lyrique est prête. Utilisé par le test de
// « dbmelo-cles » ; ne révèle aucune adresse.
import { NextResponse } from "next/server";
import { videoPlanStatus } from "@/lib/server/plans";
import { clientIp } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const video = await videoPlanStatus();
  return NextResponse.json(
    { ok: true, adresseVisiteur: clientIp(req) !== "local", videoLyrique: video.ok, ...(video.ok ? {} : { videoLyriqueRaison: video.reason }) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
