import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cheminPublic } from "@/lib/auth/chemins";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseConfigure } from "@/lib/env";

// Rafraîchit la session Supabase à chaque requête et renvoie vers
// /connexion quand personne n'est connecté.
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Configuration pas encore terminée : on laisse passer pour que
  // l'écran de connexion explique quelles variables ajouter.
  if (!supabaseConfigure()) {
    if (cheminPublic(pathname)) return NextResponse.next({ request });
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([cle, valeur]) =>
          response.headers.set(cle, valeur),
        );
      },
    },
  });

  // Ne rien mettre entre createServerClient et getClaims (risque de
  // déconnexions aléatoires, d'après la documentation Supabase).
  const { data } = await supabase.auth.getClaims();
  const connecte = Boolean(data?.claims?.sub);

  // Les routes API répondent elles-mêmes 401 : pas de redirection.
  if (pathname.startsWith("/api/")) return response;

  if (!connecte && !cheminPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("suite", pathname + request.nextUrl.search);
    return redirigerAvecCookies(url, response);
  }

  if (connecte && pathname === "/connexion") {
    const url = request.nextUrl.clone();
    url.pathname = "/projets";
    url.search = "";
    return redirigerAvecCookies(url, response);
  }

  return response;
}

// Une redirection doit garder les cookies de session rafraîchis.
function redirigerAvecCookies(url: URL, source: NextResponse) {
  const redirection = NextResponse.redirect(url);
  source.cookies.getAll().forEach((c) => redirection.cookies.set(c));
  return redirection;
}
