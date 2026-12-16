import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getUtilisateur } from "@/lib/auth/session";
import { formatDuree, libelleEtape, LANGUES, UNIVERS } from "@/lib/libelles";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes projets" };

export default function PageProjets() {
  return (
    <div className="space-y-6">
      <div>
        <p className="etiquette">Studio</p>
        <h1 className="mt-1 font-titre text-4xl font-bold">Mes projets</h1>
      </div>

      <Link href="/projets/nouveau" className="btn-or">
        <span className="text-2xl leading-none">+</span> Nouveau projet
      </Link>

      <Suspense fallback={<Squelette />}>
        <ListeProjets />
      </Suspense>
    </div>
  );
}

type Projet = {
  id: string;
  titre: string | null;
  univers: string;
  pays: string | null;
  langue: string;
  duree_sec: number;
  nb_scenes: number;
  etape: number;
  statut: string;
  updated_at: string;
};

async function ListeProjets() {
  await getUtilisateur();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("id, titre, univers, pays, langue, duree_sec, nb_scenes, etape, statut, updated_at")
    .neq("statut", "archive")
    .order("updated_at", { ascending: false })
    .returns<Projet[]>();

  if (error) {
    const tablesAbsentes = error.code === "42P01" || error.code === "PGRST205";
    return (
      <div className="carte space-y-2 p-5 text-sm">
        <p className="etiquette text-rouge">Base de données</p>
        <p>
          {tablesAbsentes
            ? "Les tables ne sont pas encore créées dans Supabase. Applique la migration du dossier supabase/migrations (voir le README)."
            : `Impossible de charger tes projets : ${error.message}`}
        </p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="carte flex flex-col items-center gap-3 px-6 py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-or-sombre/60 font-titre text-3xl text-or">
          1
        </div>
        <p className="font-titre text-2xl">Aucun projet pour l&apos;instant</p>
        <p className="text-doux">
          Crée ton premier micro-drama : choisis un univers, une langue et une durée.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {data.map((p) => (
        <li key={p.id}>
          <Link href={`/projets/${p.id}`} className="carte flex gap-4 p-3 transition active:scale-[0.99]">
            <Affiche univers={p.univers} />
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-1">
              <p className="truncate font-titre text-xl">{p.titre || "Sans titre"}</p>
              <p className="text-sm text-doux">
                {UNIVERS[p.univers]}
                {p.pays ? ` · ${p.pays}` : ""} · {LANGUES[p.langue]} · {formatDuree(p.duree_sec)}
              </p>
              <p className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-surface-2 px-3 py-1 text-xs text-or-clair">
                {p.statut === "termine" ? "Terminé" : `Étape ${p.etape} · ${libelleEtape(p.etape)}`}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Miniature provisoire (la vraie arrive à l'étape 8)
function Affiche({ univers }: { univers: string }) {
  const teintes: Record<string, string> = {
    coreen: "from-[#3b2a4a] to-[#141418]",
    africain: "from-[#5a3a1c] to-[#141418]",
    fruits: "from-[#2f4a24] to-[#141418]",
  };
  return (
    <div
      className={`flex aspect-[9/16] w-16 shrink-0 items-end justify-center rounded-xl bg-gradient-to-b ${teintes[univers] ?? teintes.coreen} pb-2 text-[10px] font-semibold tracking-widest text-or uppercase`}
    >
      {UNIVERS[univers]?.slice(0, 3)}
    </div>
  );
}

function Squelette() {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {[0, 1].map((i) => (
        <li key={i} className="carte flex h-[136px] animate-pulse gap-4 p-3">
          <div className="w-16 rounded-xl bg-surface-2" />
          <div className="flex-1 space-y-3 py-2">
            <div className="h-5 w-3/4 rounded bg-surface-2" />
            <div className="h-4 w-1/2 rounded bg-surface-2" />
          </div>
        </li>
      ))}
    </ul>
  );
}
