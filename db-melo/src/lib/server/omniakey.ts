// Relais OmniaKey (omniakey.com) : compose à la place de Kie quand Kie est en panne, en maintenance ou à
// court de crédit. Même musique (Suno v6), autre fournisseur ; DB.Mélo garde son format Kie partout ailleurs.
//   POST /v1/media/tasks  { model: "suno-v6", type: "audio", operation: "generate",
//                           input: { lyrics } (ou { prompt } en instrumental), parameters: { title, style } }
//        + en-tête Idempotency-Key (obligatoire)                       → { id, status: "queued" }
//   GET  /v1/media/tasks/:id → { status: queued | processing | succeeded | failed | canceled, assets[].url, error }
//   GET  /v1/models          → modèles accessibles (lecture gratuite, sert au test de la clé)
// Un seul morceau par demande : deux demandes pour les deux versions d'une composition.
// Les liens audio signés ne durent qu'une heure : l'audio est désigné par « omniakey:<tâche>/<n> » et
// relu au moment du téléchargement (OmniaKey garde les tâches 3 jours ; DB.Mélo en garde une copie).
import { randomUUID } from "node:crypto";
import type { KieGenerationRequest, KieRecordInfo, KieSunoTrack } from "../types";
import { config } from "./env";
import { KieError } from "./kie-error";

/** Préfixe des numéros de tâche et des adresses audio OmniaKey (« omniakey:id1+id2 », « omniakey:id/0 »). */
export const OMNIAKEY_PREFIX = "omniakey:";
export const isOmniaKey = (value: string) => value.startsWith(OMNIAKEY_PREFIX);

interface OmniaKeyTask {
  id: string;
  status?: string;
  assets?: { url?: string; mime_type?: string; kind?: string }[] | null;
  error?: { code?: string; message?: string; detail?: string; reason?: string } | null;
}

const MESSAGES: Record<number, string> = {
  401: "Clé OmniaKey refusée : vérifie OMNIAKEY_API_KEY.",
  402: "Crédit OmniaKey insuffisant : recharge ton compte OmniaKey.",
  429: "Trop de demandes envoyées à OmniaKey : réessaie dans une minute.",
};

async function omnia<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const key = config.omniaKeyKey();
  if (!key) throw new KieError("Clé OmniaKey manquante (OMNIAKEY_API_KEY).", 401);
  let res: Response;
  try {
    res = await fetch(`${config.omniaKeyBase()}${path}`, {
      method: init.method ?? "GET",
      redirect: "manual",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new KieError(`Impossible de joindre OmniaKey : ${(e as Error).message}`);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new KieError(MESSAGES[res.status] ?? `OmniaKey : ${data.error?.message ?? `erreur ${res.status}`}`, res.status);
  return data;
}

/**
 * Lance la composition chez OmniaKey : `takes` demandes (un morceau chacune), pour autant de versions.
 * Renvoie un numéro de tâche « omniakey:id1+id2 ». Si seule la première passe, la chanson aura une version.
 */
export async function startOmniaKeyTask(req: KieGenerationRequest, takes = 2): Promise<string> {
  const body = {
    model: config.omniaKeyModel(),
    type: "audio",
    operation: "generate",
    // Paroles du client en mode personnalisé ; en instrumental, le style sert de description.
    input: req.instrumental ? { prompt: req.style } : { lyrics: req.prompt },
    parameters: { title: req.title, style: req.style, ...(req.instrumental ? { instrumental: true } : {}) },
  };
  const batch = randomUUID();
  const ids: string[] = [];
  for (let i = 0; i < Math.max(1, takes); i++) {
    try {
      // Même clé pour une même demande : un nouvel essai ne lance jamais une seconde tâche payante.
      const task = await omnia<OmniaKeyTask>("/media/tasks", { method: "POST", body, idempotencyKey: `dbmelo-${batch}-${i}` });
      if (!task?.id) throw new KieError("OmniaKey n'a pas renvoyé de numéro de tâche.");
      ids.push(task.id);
    } catch (e) {
      if (!ids.length) throw e;
      break;
    }
  }
  return `${OMNIAKEY_PREFIX}${ids.join("+")}`;
}

const getTask = (id: string) => omnia<OmniaKeyTask>(`/media/tasks/${encodeURIComponent(id)}`);
const audioOf = (t: OmniaKeyTask) => (t.assets ?? []).findIndex((a) => !!a?.url && (a.kind === "audio" || /audio/.test(a.mime_type ?? "")));

/** État des compositions OmniaKey d'une tâche DB.Mélo, au format Kie que le reste de l'application comprend. */
export async function getOmniaKeyTask(taskId: string): Promise<KieRecordInfo> {
  const ids = taskId.slice(OMNIAKEY_PREFIX.length).split("+").filter(Boolean);
  const tasks = await Promise.all(ids.map(getTask));
  const sunoData: KieSunoTrack[] = [];
  tasks.forEach((t, i) => {
    const n = t.status === "succeeded" ? audioOf(t) : -1;
    if (n >= 0) sunoData.push({ id: ids[i], audioUrl: `${OMNIAKEY_PREFIX}${ids[i]}/${n}` });
  });
  const running = tasks.some((t) => t.status === "queued" || t.status === "processing" || !t.status);
  if (running) return { taskId, status: sunoData.length ? "FIRST_SUCCESS" : "PENDING", response: { taskId, sunoData } };
  if (sunoData.length) return { taskId, status: "SUCCESS", response: { taskId, sunoData } };

  const error = tasks.find((t) => t.error)?.error;
  const text = [error?.code, error?.reason, error?.message, error?.detail].filter(Boolean).join(" ");
  const sensitive = /sensitive|moderat|policy|inappropri|unsafe|content_filter/i.test(text);
  return {
    taskId,
    status: sensitive ? "SENSITIVE_WORD_ERROR" : "GENERATE_AUDIO_FAILED",
    errorMessage: error?.detail || error?.message || "OmniaKey n'a pas pu composer la chanson.",
  };
}

/** Lien de téléchargement frais (valable une heure) pour une adresse audio « omniakey:<tâche>/<n> ». */
export async function freshOmniaKeyUrl(ref: string): Promise<string> {
  const [id, index] = ref.slice(OMNIAKEY_PREFIX.length).split("/");
  const url = (await getTask(id)).assets?.[Number(index) || 0]?.url;
  if (!url) throw new KieError("Le morceau OmniaKey n'est plus disponible.");
  return url;
}

/** Clé et accès à Suno : lecture gratuite de la liste des modèles. */
export async function omniaKeyModels(): Promise<string[]> {
  const list = await omnia<{ data?: { id?: string }[] }>("/models");
  return (list.data ?? []).map((m) => m.id ?? "").filter(Boolean);
}
