import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { cheminSur } from "@/lib/auth/chemins";
import { supabaseConfigure, variablesManquantes } from "@/lib/env";
import { BoutonGoogle } from "./bouton-google";

export const metadata: Metadata = { title: "Connexion" };

export default function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-col items-center text-center">
        <Logo className="h-24 w-24 drop-shadow-[0_10px_30px_rgba(214,168,92,0.35)]" />
        <p className="etiquette mt-8">Studio de micro-dramas</p>
        <h1 className="mt-3 font-titre text-5xl leading-tight font-bold">
          DB Drama
          <br />
          <span className="text-or">Studio</span>
        </h1>
        <p className="mt-6 max-w-xs text-lg leading-relaxed text-doux">
          De l&apos;idée au clip vertical : titres, histoire, personnages, scènes et vidéos, prêts
          pour CapCut.
        </p>
      </div>

      <div className="mt-12 space-y-4">
        <Suspense fallback={<div className="btn-or opacity-60">Continuer avec Google</div>}>
          <Connexion searchParams={searchParams} />
        </Suspense>
        <p className="text-center text-sm text-doux">
          Tes projets et tes clés restent privés : toi seul y as accès.
        </p>
      </div>
    </main>
  );
}

async function Connexion({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const params = await searchParams;
  const texte = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const erreur = texte(params.erreur);
  const suite = cheminSur(texte(params.suite));

  if (!supabaseConfigure()) {
    return (
      <div className="carte space-y-3 p-5 text-sm">
        <p className="etiquette">Configuration à terminer</p>
        <p className="text-texte">
          Ajoute ces variables dans Vercel (Settings → Environment Variables), puis redéploie :
        </p>
        <ul className="space-y-1 font-mono text-or-clair">
          {variablesManquantes().map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <>
      {erreur && (
        <p role="alert" className="rounded-2xl bg-rouge/10 p-4 text-sm text-rouge">
          {erreur}
        </p>
      )}
      <BoutonGoogle suite={suite} />
    </>
  );
}
