import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase simulé : on vérifie que la session est fermée, et seulement à la demande du site lui-même
const signOut = vi.fn();
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { signOut } }) }));

import * as route from "../src/app/auth/deconnexion/route";

const requete = (origine?: string) =>
  new Request("https://vibe-coding-virid-five.vercel.app/auth/deconnexion", {
    method: "POST",
    headers: origine ? { origin: origine } : {},
  });

beforeEach(() => {
  signOut.mockReset();
  signOut.mockResolvedValue({ error: null });
});

describe("déconnexion", () => {
  test("ferme la session, puis ramène à l'accueil (303 : la page suivante est chargée normalement)", async () => {
    const reponse = await route.POST(requete("https://vibe-coding-virid-five.vercel.app"));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(reponse.status).toBe(303);
    expect(new URL(reponse.headers.get("location")!).pathname).toBe("/");
  });

  test("demandée depuis un autre site : refusée, la session reste", async () => {
    const reponse = await route.POST(requete("https://exemple-pirate.com"));
    expect(signOut).not.toHaveBeenCalled();
    expect(reponse.status).toBe(403);
  });

  test("seulement par un envoi (POST) : un lien ouvert ou préchargé ne déconnecte pas", () => {
    expect("GET" in route).toBe(false);
  });

  test("Supabase injoignable : retour à l'accueil quand même, jamais de page blanche", async () => {
    signOut.mockRejectedValue(new TypeError("fetch failed"));
    const reponse = await route.POST(requete("https://vibe-coding-virid-five.vercel.app"));
    expect(reponse.status).toBe(303);
  });
});
