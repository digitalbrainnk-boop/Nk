// Relais SongAPI (songapi.dev) : compose à la place de Kie quand Kie est en panne, en maintenance ou à
// court de crédit. Même musique (Suno), autre fournisseur ; DB.Mélo garde son format Kie partout ailleurs.
//   POST /v1/generate          { lyrics, style, title, model, vocal_gender, instrumental, … } → { id, env, status }
//   GET  /v1/generations/:id   → { status: queued | processing | complete | failed, clips[], error }
// Format relevé sur l'API elle-même (messages de validation et composition d'essai en bac à sable).
import type { KieGenerationRequest, KieRecordInfo, KieSunoModel, KieSunoTrack } from "../types";
import { config } from "./env";
import { KieError } from "./kie-error";

/** Préfixe des numéros de tâche SongAPI, pour suivre chaque chanson chez le bon fournisseur. */
export const SONGAPI_PREFIX = "songapi:";
export const isSongApiTask = (taskId: string) => taskId.startsWith(SONGAPI_PREFIX);

type SongApiModel = "v3.5" | "v4" | "v4.5" | "v4.5-plus" | "v4.5-all" | "v5" | "v5.5";

/** SongAPI s'arrête à v5.5 : les modèles V6 de Kie y passent sur le plus récent disponible. */
export function songApiModel(model: KieSunoModel): SongApiModel {
  if (model.startsWith("V6")) return "v5.5";
  const map: Record<string, SongApiModel> = { V5: "v5", V4_5PLUS: "v4.5-plus", V4_5: "v4.5", V4: "v4", V3_5: "v3.5" };
  return map[model] ?? "v5";
}

interface SongApiClip {
  id: string;
  title?: string | null;
  tags?: string | null;
  lyrics?: string | null;
  audio_url?: string | null;
  image_url?: string | null;
  duration_secs?: number | null;
}

interface SongApiGeneration {
  id: string;
  env?: string;
  status?: string;
  clips?: SongApiClip[] | null;
  error?: string | { message?: string } | null;
}

const MESSAGES: Record<number, string> = {
  401: "Clé SongAPI refusée : vérifie SONGAPI_API_KEY.",
  402: "Crédit SongAPI insuffisant : recharge ton compte SongAPI.",
  429: "Trop de demandes envoyées à SongAPI : réessaie dans une minute.",
};

async function songapi<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const key = config.songApiKey();
  if (!key) throw new KieError("Clé SongAPI manquante (SONGAPI_API_KEY).", 401);
  let res: Response;
  try {
    res = await fetch(`${config.songApiBase()}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new KieError(`Impossible de joindre SongAPI : ${(e as Error).message}`);
  }
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; error?: unknown };
  if (!res.ok) {
    const detail = typeof data.message === "string" ? data.message : typeof data.error === "string" ? data.error : `erreur ${res.status}`;
    throw new KieError(MESSAGES[res.status] ?? `SongAPI : ${detail}`, res.status);
  }
  return data;
}

/** Lance la composition chez SongAPI ; renvoie un numéro de tâche préfixé « songapi: ». */
export async function startSongApiTask(req: KieGenerationRequest): Promise<string> {
  const body: Record<string, unknown> = {
    title: req.title,
    style: req.style,
    model: songApiModel(req.model),
    instrumental: req.instrumental,
  };
  // En mode personnalisé, Kie reçoit les paroles dans `prompt` ; SongAPI les attend dans `lyrics`.
  if (req.instrumental) body.prompt = req.style;
  else body.lyrics = req.prompt;
  if (req.vocalGender) body.vocal_gender = req.vocalGender;
  if (req.negativeTags) body.negative_tags = req.negativeTags;
  if (typeof req.styleWeight === "number") body.style_weight = req.styleWeight;

  const data = await songapi<SongApiGeneration>("/generate", { method: "POST", body });
  if (!data?.id) throw new KieError("SongAPI n'a pas renvoyé de numéro de tâche.");
  // Une clé de test (« sandbox ») renvoie des morceaux d'exemple : jamais livrés à un client.
  if (data.env === "sandbox" && !config.songApiAllowSandbox()) {
    throw new KieError("Clé SongAPI de test (bac à sable) : saisis la clé de production pour le relais.", 401);
  }
  return `${SONGAPI_PREFIX}${data.id}`;
}

function errorText(error: SongApiGeneration["error"]): string | null {
  if (!error) return null;
  return typeof error === "string" ? error : (error.message ?? null);
}

/** État d'une composition SongAPI, au format Kie que le reste de DB.Mélo comprend. */
export async function getSongApiTask(taskId: string): Promise<KieRecordInfo> {
  const id = taskId.slice(SONGAPI_PREFIX.length);
  const data = await songapi<SongApiGeneration>(`/generations/${encodeURIComponent(id)}`);
  const status = String(data.status ?? "queued").toLowerCase();
  const sunoData: KieSunoTrack[] = (data.clips ?? [])
    .filter((c) => c?.id && c.audio_url)
    .map((c) => ({
      id: c.id,
      audioUrl: c.audio_url as string,
      imageUrl: c.image_url ?? undefined,
      title: c.title ?? undefined,
      tags: c.tags ?? undefined,
      duration: c.duration_secs ?? undefined,
    }));
  const message = errorText(data.error);
  if (["failed", "error", "canceled", "cancelled"].includes(status) || (message && status !== "complete")) {
    const sensitive = /sensitive|moderat|policy|inappropri|refus/i.test(message ?? "");
    return { taskId, status: sensitive ? "SENSITIVE_WORD_ERROR" : "GENERATE_AUDIO_FAILED", errorMessage: message ?? "SongAPI n'a pas pu composer la chanson." };
  }
  if (status === "complete" || status === "completed" || status === "succeeded") {
    return { taskId, status: "SUCCESS", response: { taskId, sunoData } };
  }
  return { taskId, status: sunoData.length ? "FIRST_SUCCESS" : "PENDING", response: { taskId, sunoData } };
}
