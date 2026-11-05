import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase et la redirection de Next sont simulés : on vérifie ce que l'action envoie et comment elle traduit les réponses
const signInWithPassword = vi.fn();
// Campus du compte (05/11) : par défaut, un campus est déjà choisi
const rpc = vi.fn();
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { signInWithPassword }, rpc }) }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import { seConnecter } from "../src/app/connexion/actions";
import { MESSAGE_IDENTIFIANTS } from "../src/lib/connexion";

const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
  return f;
};
const valide = { email: " Lea@Mail-ESD.com ", motDePasse: "Trokeo-2026!", suite: "/annonces" };
const erreurSupabase = (code: string, status = 400) => Object.assign(new Error(code), { name: "AuthApiError", code, status, __isAuthError: true });
const coupure = () => Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0, __isAuthError: true });

beforeEach(() => {
  signInWithPassword.mockReset();
  redirect.mockClear();
  signInWithPassword.mockResolvedValue({ data: { user: { id: "u1" }, session: {} }, error: null });
  rpc.mockReset();
  rpc.mockResolvedValue({ data: "paris", error: null });
});

describe("action serveur de connexion", () => {
  test("une saisie correcte ouvre la session, puis ramène à la page d'origine", async () => {
    await expect(seConnecter({ statut: "saisie" }, formulaire(valide))).rejects.toThrow("NEXT_REDIRECT");
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "lea@mail-esd.com", password: "Trokeo-2026!" });
    expect(redirect).toHaveBeenCalledWith("/annonces");
  });

  test("une page d'origine vers un autre site est ignorée : retour à l'accueil", async () => {
    await expect(seConnecter({ statut: "saisie" }, formulaire({ ...valide, suite: "//exemple-pirate.com" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/");
  });

  test("une saisie incomplète n'appelle jamais Supabase et garde l'email", async () => {
    const etat = await seConnecter({ statut: "saisie" }, formulaire({ ...valide, motDePasse: "" }));
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(etat).toMatchObject({ statut: "saisie", email: "lea@mail-esd.com", erreurs: { motDePasse: "Indique ton mot de passe." } });
  });

  test("mauvais email ou mauvais mot de passe : un seul message, qui ne dit pas lequel des deux est faux", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("invalid_credentials") });
    const etat = await seConnecter({ statut: "saisie" }, formulaire(valide));
    expect(etat).toEqual({ statut: "saisie", email: "lea@mail-esd.com", message: MESSAGE_IDENTIFIANTS });
    expect(MESSAGE_IDENTIFIANTS).toBe("Email ou mot de passe incorrect.");
    expect(redirect).not.toHaveBeenCalled();
  });

  test("le mot de passe n'est jamais renvoyé à l'écran", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("invalid_credentials") });
    const etat = await seConnecter({ statut: "saisie" }, formulaire(valide));
    expect(JSON.stringify(etat)).not.toContain("Trokeo-2026!");
  });

  test("compte pas encore activé (mot de passe juste) : on le dit, et on propose de renvoyer l'email", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("email_not_confirmed") });
    const etat = await seConnecter({ statut: "saisie" }, formulaire(valide));
    expect(etat).toMatchObject({ statut: "saisie", email: "lea@mail-esd.com", nonActive: true });
    expect(etat.message).toContain("pas encore activé");
  });

  test("trop d'essais : message clair", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("over_request_rate_limit", 429) });
    const etat = await seConnecter({ statut: "saisie" }, formulaire(valide));
    expect(etat.message).toContain("Trop de");
  });

  test("réseau coupé (erreur renvoyée ou levée) : message clair, la saisie reste", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: coupure() });
    expect((await seConnecter({ statut: "saisie" }, formulaire(valide))).message).toContain("vérifie ta connexion");
    signInWithPassword.mockRejectedValue(new TypeError("fetch failed"));
    const etat = await seConnecter({ statut: "saisie" }, formulaire(valide));
    expect(etat).toMatchObject({ email: "lea@mail-esd.com" });
    expect(etat.message).toContain("vérifie ta connexion");
  });

  test("erreur inattendue : message clair", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("unexpected_failure", 500) });
    expect((await seConnecter({ statut: "saisie" }, formulaire(valide))).message).toContain("Réessaie");
  });
});

describe("campus demandé à la connexion (comptes créés avant le 05/11)", () => {
  test("compte sans campus : la connexion mène d'abord au choix du campus, qui ramène ensuite à la page d'origine", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(seConnecter({ statut: "saisie" }, formulaire(valide))).rejects.toThrow("NEXT_REDIRECT");
    expect(rpc).toHaveBeenCalledWith("mon_campus");
    expect(redirect).toHaveBeenCalledWith("/campus?suite=%2Fannonces");
  });

  test("campus illisible (base injoignable) : la connexion n'est pas bloquée", async () => {
    rpc.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(seConnecter({ statut: "saisie" }, formulaire(valide))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/annonces");
  });
});

