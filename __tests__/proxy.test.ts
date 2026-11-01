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

const requete = (cookie?: string) =>
  new NextRequest("https://vibe-coding-virid-five.vercel.app/annonces", { headers: cookie ? { cookie } : {} });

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

  test("il ne tourne pas pour les fichiers du site (scripts, styles, images, polices, icônes)", () => {
    const motif = new RegExp(`^${config.matcher[0]}$`);
    for (const chemin of ["/_next/static/chunks/a.js", "/_next/image", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/photo.webp", "/police.woff2"]) {
      expect(motif.test(chemin), chemin).toBe(false);
    }
    for (const chemin of ["/", "/annonces", "/connexion", "/auth/confirmer"]) expect(motif.test(chemin), chemin).toBe(true);
  });
});
