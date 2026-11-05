import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// Écran « Ton campus » (05/11) et son action. La règle (6 campus, chacun ne change que le sien, ses annonces le
// suivent) est prouvée dans la base (migration-campus.test.ts) ; ici, ce que l'écran demande et montre.
const MOI = "22222222-2222-4222-8222-222222222222";
const update = vi.fn();
const eq = vi.fn();
const select = vi.fn();
let reponse: { data: unknown; error: unknown } = { data: [{ id: MOI }], error: null };
let campusActuel: unknown = null;
vi.mock("../src/lib/supabase/serveur", () => ({
  creerClientServeur: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: MOI } }, error: null }) },
    from: () => ({
      update: (v: unknown) => {
        update(v);
        return { eq: (...a: unknown[]) => (eq(...a), { select: (...b: unknown[]) => (select(...b), Promise.resolve(reponse)) }) };
      },
    }),
    rpc: async () => ({ data: campusActuel, error: null }),
  }),
}));
let session: { id: string; prenom: string } | null = { id: MOI, prenom: "Léa" };
vi.mock("../src/lib/session", () => ({ lireSession: async () => session }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (c: string) => redirect(c), unstable_rethrow: (e: unknown) => {
  if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
} }));

import { choisirCampus } from "../src/app/campus/actions";
import * as page from "../src/app/campus/page";

const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) f.set(k, v);
  return f;
};
const essayer = async (champs: Record<string, string>) => {
  await expect(choisirCampus(formulaire(champs))).rejects.toThrow("NEXT_REDIRECT");
  return redirect.mock.calls.at(-1)?.[0];
};

beforeEach(() => {
  vi.clearAllMocks();
  reponse = { data: [{ id: MOI }], error: null };
  campusActuel = null;
  session = { id: MOI, prenom: "Léa" };
});
afterEach(cleanup);

describe("action « choisir mon campus »", () => {
  test("enregistre le campus choisi sur mon compte seulement, puis ramène à la page d'origine", async () => {
    expect(await essayer({ campus: "toulouse", suite: "/annonces/publier" })).toBe("/annonces/publier");
    expect(update).toHaveBeenCalledWith({ campus: "toulouse" });
    expect(eq).toHaveBeenCalledWith("id", MOI);
  });

  test("sans page d'origine : la liste des annonces ; une page d'origine vers un autre site est ignorée", async () => {
    expect(await essayer({ campus: "lille" })).toBe("/annonces");
    expect(await essayer({ campus: "lille", suite: "//pirate.example" })).toBe("/annonces");
  });

  test("campus hors de la liste : rien n'est enregistré, l'écran le redemande", async () => {
    for (const campus of ["", "berlin", "Paris"]) {
      expect(await essayer({ campus, suite: "/annonces" })).toBe("/campus?erreur=choix&suite=%2Fannonces");
    }
    expect(update).not.toHaveBeenCalled();
  });

  test("refus de la base ou réseau coupé : message clair, jamais une page blanche", async () => {
    reponse = { data: null, error: { message: "fetch failed" } };
    expect(await essayer({ campus: "nantes", suite: "/profil" })).toBe("/campus?erreur=reseau&suite=%2Fprofil");
    reponse = { data: [], error: null };
    expect(await essayer({ campus: "nantes", suite: "/profil" })).toBe("/campus?erreur=reseau&suite=%2Fprofil");
  });
});

describe("écran « Ton campus »", () => {
  const Choix = async (recherche: Record<string, string> = {}) => {
    const arbre = page.default({ searchParams: Promise.resolve(recherche) });
    // Le contenu est dans un Suspense : on rend directement la partie qui lit le compte
    const suspense = (arbre.props as { children: { props: { children: React.ReactElement } } }).children.props.children;
    const Composant = suspense.type as (p: unknown) => Promise<React.ReactElement>;
    return render(await Composant(suspense.props));
  };

  test("les 6 campus ESP · ESD, chacun un bouton qui envoie son choix ; la page d'origine est gardée", async () => {
    await Choix({ suite: "/annonces/publier" });
    const boutons = screen.getAllByRole("button");
    expect(boutons.map((b) => `${b.getAttribute("name")}=${b.getAttribute("value")}`)).toEqual(
      ["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"].map((c) => `campus=${c}`),
    );
    expect((document.querySelector("input[name=suite]") as HTMLInputElement).value).toBe("/annonces/publier");
  });

  test("campus déjà choisi : il est signalé, et on prévient que les annonces suivent", async () => {
    campusActuel = "bordeaux";
    await Choix();
    expect(screen.getByRole("button", { name: /Bordeaux/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/tes annonces te suivent/)).toBeDefined();
  });

  test("erreur renvoyée par l'action : message clair", async () => {
    await Choix({ erreur: "reseau" });
    expect(screen.getByRole("alert").textContent).toContain("n’a pas pu être enregistré");
  });

  test("sans compte : connexion d'abord, qui ramène ici", async () => {
    session = null;
    await expect(Choix()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/connexion?suite=%2Fcampus");
  });
});
