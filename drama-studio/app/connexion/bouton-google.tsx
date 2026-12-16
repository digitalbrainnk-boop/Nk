"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function BoutonGoogle({ suite }: { suite: string }) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function connecter() {
    setEnCours(true);
    setErreur(null);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?suite=${encodeURIComponent(suite)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setErreur(
        error.message.includes("provider is not enabled")
          ? "La connexion Google n'est pas encore activée dans Supabase (Authentication → Sign In / Providers → Google)."
          : error.message,
      );
      setEnCours(false);
    }
    // Sinon le navigateur part vers Google.
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={connecter} disabled={enCours} className="btn-or">
        {enCours ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-noir/30 border-t-noir" />
        ) : (
          <IconeGoogle />
        )}
        {enCours ? "Ouverture de Google…" : "Continuer avec Google"}
      </button>
      {erreur && <p className="rounded-2xl bg-rouge/10 p-4 text-sm text-rouge">{erreur}</p>}
    </div>
  );
}

function IconeGoogle() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
      <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
        <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
      </svg>
    </span>
  );
}
