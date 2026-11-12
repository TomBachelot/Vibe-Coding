import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

// Le client Supabase est simulé : on vérifie quand la session est renouvelée, et que les nouveaux cookies repartent
const getClaims = vi.fn();
let cookiesAEcrire: { name: string; value: string; options: object }[] = [];
const createServerClient = vi.fn((_adresse: string, _cle: string, options: { cookies: { setAll: (c: typeof cookiesAEcrire, h: Record<string, string>) => void } }) => ({
  auth: {
    getClaims: async () => {
      if (cookiesAEcrire.length) options.cookies.setAll(cookiesAEcrire, { "Cache-Control": "private, no-store" });
      return getClaims();
    },
  },
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: (...a: Parameters<typeof createServerClient>) => createServerClient(...a) }));

import { config, proxy } from "../src/proxy";

const requete = (cookie?: string, chemin = "/annonces") =>
  new NextRequest(`https://vibe-coding-virid-five.vercel.app${chemin}`, { headers: cookie ? { cookie } : {} });

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://pcskebjfnmyqedocflmm.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  cookiesAEcrire = [];
  createServerClient.mockClear();
  getClaims.mockReset();
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });
});

describe("proxy : la session reste ouverte d'une page à l'autre", () => {
  test("visiteur sans session : rien n'est appelé, la page part telle quelle", async () => {
    const reponse = await proxy(requete());
    expect(createServerClient).not.toHaveBeenCalled();
    expect(reponse.headers.get("x-middleware-next")).toBe("1");
  });

  test("session présente : elle est vérifiée, et les cookies renouvelés repartent vers le navigateur, sans mise en cache", async () => {
    cookiesAEcrire = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "nouveau", options: { path: "/", sameSite: "lax" } }];
    const reponse = await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=ancien"));
    expect(createServerClient).toHaveBeenCalledTimes(1);
    expect(reponse.cookies.get("sb-pcskebjfnmyqedocflmm-auth-token")?.value).toBe("nouveau");
    expect(reponse.headers.get("cache-control")).toBe("private, no-store");
  });

  test("Supabase injoignable : la page s'affiche quand même", async () => {
    getClaims.mockRejectedValue(new TypeError("fetch failed"));
    const reponse = await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=ancien"));
    expect(reponse.headers.get("x-middleware-next")).toBe("1");
  });

  test("il ne tourne pas pour les fichiers du site (scripts, styles, images, vidéos, polices, icônes)", () => {
    const motif = new RegExp(`^${config.matcher[0]}$`);
    for (const chemin of ["/_next/static/chunks/a.js", "/_next/image", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/photo.webp", "/videos/etudiants-entraide.mp4", "/police.woff2"]) {
      expect(motif.test(chemin), chemin).toBe(false);
    }
    for (const chemin of ["/", "/annonces", "/connexion", "/auth/confirmer"]) expect(motif.test(chemin), chemin).toBe(true);
  });
});

// Accueil complet (08/11, ton choix) : la landing « / » reste celle des visiteurs ; un compte connecté arrive sur
// /accueil. La décision suit la session vérifiée par Supabase, jamais la seule présence d'un cookie.
describe("proxy : un compte connecté qui ouvre « / » arrive sur l'accueil complet", () => {
  test("compte connecté sur « / » : redirection vers /accueil, avec les cookies renouvelés", async () => {
    cookiesAEcrire = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "nouveau", options: { path: "/", sameSite: "lax" } }];
    const reponse = await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=ancien", "/"));
    expect(reponse.status).toBe(307);
    expect(new URL(reponse.headers.get("location") ?? "").pathname).toBe("/accueil");
    expect(reponse.cookies.get("sb-pcskebjfnmyqedocflmm-auth-token")?.value).toBe("nouveau");
    expect(reponse.headers.get("cache-control")).toBe("private, no-store");
  });

  test("visiteur sur « / » : la landing, sans rien appeler", async () => {
    const reponse = await proxy(requete(undefined, "/"));
    expect(createServerClient).not.toHaveBeenCalled();
    expect(reponse.headers.get("x-middleware-next")).toBe("1");
  });

  test("cookie présent mais session refusée ou Supabase injoignable : la landing, pas de redirection", async () => {
    getClaims.mockResolvedValueOnce({ data: null, error: { message: "jeton expiré" } });
    expect((await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=vieux", "/"))).headers.get("x-middleware-next")).toBe("1");
    getClaims.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=vieux", "/"))).headers.get("x-middleware-next")).toBe("1");
  });

  test("les autres pages ne sont jamais redirigées", async () => {
    for (const chemin of ["/annonces", "/accueil", "/profil", "/?campus=paris"]) {
      const reponse = await proxy(requete("sb-pcskebjfnmyqedocflmm-auth-token=ancien", chemin));
      if (chemin.startsWith("/?")) expect(reponse.status, chemin).toBe(307);
      else expect(reponse.headers.get("x-middleware-next"), chemin).toBe("1");
    }
  });
});

