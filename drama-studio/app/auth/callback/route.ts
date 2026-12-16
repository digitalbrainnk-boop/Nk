import { NextResponse, type NextRequest } from "next/server";
import { cheminSur } from "@/lib/auth/chemins";
import { createClient } from "@/lib/supabase/server";

// Retour de Google : on échange le code contre une session Supabase.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const suite = cheminSur(searchParams.get("suite"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(suite, origin));
    return erreur(origin, error.message);
  }

  return erreur(
    origin,
    searchParams.get("error_description") ?? "La connexion avec Google a été interrompue.",
  );
}

function erreur(origin: string, message: string) {
  const url = new URL("/connexion", origin);
  url.searchParams.set("erreur", message.slice(0, 300));
  return NextResponse.redirect(url);
}
