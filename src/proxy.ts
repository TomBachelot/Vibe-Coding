import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Garde la session ouverte d'une page à l'autre (guide Supabase « Server-Side Auth for Next.js ») : quand le
// jeton de session expire, Supabase le renouvelle ici et les nouveaux cookies repartent vers le navigateur.
// Visiteur sans session : rien n'est appelé. Supabase injoignable : la page s'affiche quand même.
export async function proxy(requete: NextRequest) {
  const adresse = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clePublique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!adresse || !clePublique || !requete.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next();

  let reponse = NextResponse.next({ request: requete });
  try {
    const supabase = createServerClient(adresse, clePublique, {
      cookies: {
        getAll() {
          return requete.cookies.getAll();
        },
        setAll(aEcrire, entetes) {
          aEcrire.forEach(({ name, value }) => requete.cookies.set(name, value));
          reponse = NextResponse.next({ request: requete });
          aEcrire.forEach(({ name, value, options }) => reponse.cookies.set(name, value, options));
          // Une réponse qui pose des cookies de session n'est jamais mise en cache
          Object.entries(entetes ?? {}).forEach(([cle, valeur]) => reponse.headers.set(cle, valeur));
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    // Accueil complet (08/11) : la landing « / » est celle des visiteurs ; un compte connecté (session vérifiée)
    // arrive sur /accueil. Les cookies renouvelés et l'interdiction de mise en cache suivent la redirection.
    if (requete.nextUrl.pathname === "/" && typeof data?.claims?.sub === "string") {
      const redirection = NextResponse.redirect(new URL("/accueil", requete.url));
      reponse.cookies.getAll().forEach((cookie) => redirection.cookies.set(cookie));
      const cache = reponse.headers.get("cache-control");
      if (cache) redirection.headers.set("cache-control", cache);
      return redirection;
    }
  } catch {
    return NextResponse.next();
  }
  return reponse;
}

// Ni les fichiers du site (scripts, styles), ni les images, vidéos, polices et icônes
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm|woff2?)$).*)"],
};
