import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase est simulé : on vérifie ce que l'action lui envoie et comment elle traduit ses réponses
const signUp = vi.fn();
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { signUp } }) }));

import { sInscrire } from "../src/app/inscription/actions";

const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
  return f;
};
const valide = { prenom: " Léa ", email: " Lea@Mail-ESD.com ", motDePasse: "Trokeo-2026!", campus: "lyon" };
const erreurSupabase = (code: string, status = 400) => Object.assign(new Error(code), { name: "AuthApiError", code, status, __isAuthError: true });

beforeEach(() => {
  signUp.mockReset();
  signUp.mockResolvedValue({ data: { user: { id: "u1", identities: [{}] }, session: null }, error: null });
});

describe("action serveur d'inscription", () => {
  test("une saisie refusée n'appelle jamais Supabase, renvoie les erreurs et garde prénom et email", async () => {
    const etat = await sInscrire({ statut: "saisie" }, formulaire({ ...valide, motDePasse: "motdepasse12" }));
    expect(signUp).not.toHaveBeenCalled();
    expect(etat).toMatchObject({ statut: "saisie", valeurs: { prenom: "Léa", email: "lea@mail-esd.com" } });
    expect(etat.statut === "saisie" && etat.erreurs?.motDePasse).toContain("une majuscule");
  });

  test("le mot de passe n'est jamais renvoyé à l'écran", async () => {
    const etat = await sInscrire({ statut: "saisie" }, formulaire({ ...valide, email: "sans-arobase" }));
    expect(JSON.stringify(etat)).not.toContain("Trokeo-2026!");
  });

  test("une saisie correcte crée le compte avec les valeurs nettoyées et le prénom pour le profil", async () => {
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp).toHaveBeenCalledWith({ email: "lea@mail-esd.com", password: "Trokeo-2026!", options: { data: { prenom: "Léa", campus: "lyon" } } });
    expect(etat).toEqual({ statut: "envoye", email: "lea@mail-esd.com" });
  });

  test("une adresse déjà inscrite donne exactement la même réponse (personne ne peut savoir qui est inscrit)", async () => {
    signUp.mockResolvedValue({ data: { user: { id: "faux", identities: [] }, session: null }, error: null });
    expect(await sInscrire({ statut: "saisie" }, formulaire(valide))).toEqual({ statut: "envoye", email: "lea@mail-esd.com" });
  });

  test("une adresse hors de l'école n'est jamais envoyée à Supabase", async () => {
    const etat = await sInscrire({ statut: "saisie" }, formulaire({ ...valide, email: "lea@gmail.com" }));
    expect(signUp).not.toHaveBeenCalled();
    expect(etat.statut === "saisie" && etat.erreurs?.email).toBe("Utilise ton adresse de l’école, en @mail-esd.com ou @mail-esp.com.");
  });

  test("si la base refuse l'adresse (crochet d'inscription), le message de l'école s'affiche sous le champ", async () => {
    const refus = Object.assign(new Error("Inscription réservée aux adresses @mail-esd.com et @mail-esp.com."), { name: "AuthApiError", status: 403, __isAuthError: true });
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: refus });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.erreurs?.email).toBe("Utilise ton adresse de l’école, en @mail-esd.com ou @mail-esp.com.");
  });

  test("avant Brevo, une adresse hors de l'équipe Supabase reçoit un message clair", async () => {
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("email_address_not_authorized") });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.message).toContain("bientôt");
  });

  test.each(["over_email_send_rate_limit", "over_request_rate_limit"])("trop de demandes (%s) : réessayer plus tard", async (code) => {
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase(code, 429) });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.message).toContain("réessaie");
  });

  test("un mot de passe refusé par Supabase est signalé sous le champ", async () => {
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("weak_password", 422) });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.erreurs?.motDePasse).toBeDefined();
  });

  test("un email refusé par Supabase est signalé sous le champ", async () => {
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("email_address_invalid") });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.erreurs?.email).toBeDefined();
  });

  test("Supabase injoignable : message clair, rien ne plante", async () => {
    signUp.mockRejectedValue(new TypeError("fetch failed"));
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat).toMatchObject({ statut: "saisie", valeurs: { prenom: "Léa", email: "lea@mail-esd.com" } });
    expect(etat.statut === "saisie" && etat.message).toContain("réessaie");
  });

  test("réseau coupé côté Supabase (erreur renvoyée, pas levée) : même message clair", async () => {
    const coupure = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0, __isAuthError: true });
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: coupure });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.message).toContain("réessaie");
  });

  test("erreur inattendue : message général, sans détail technique", async () => {
    signUp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("unexpected_failure", 500) });
    const etat = await sInscrire({ statut: "saisie" }, formulaire(valide));
    expect(etat.statut === "saisie" && etat.message).toBe("Une erreur est survenue. Réessaie dans un instant.");
  });
});

describe("campus choisi à l'inscription (05/11)", () => {
  test("sans campus, ou avec un campus hors de la liste : refusé avant tout appel, message sous le champ, saisie gardée", async () => {
    for (const campus of ["", "berlin", "Paris", "paris'--"]) {
      const etat = await sInscrire({ statut: "saisie" }, formulaire({ ...valide, campus }));
      expect(etat).toMatchObject({ statut: "saisie", valeurs: { prenom: "Léa", email: "lea@mail-esd.com" }, erreurs: { campus: "Choisis ton campus." } });
    }
    expect(signUp).not.toHaveBeenCalled();
  });

  test("les 6 campus de la liste sont acceptés et envoyés avec le prénom", async () => {
    for (const campus of ["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"]) {
      await sInscrire({ statut: "saisie" }, formulaire({ ...valide, campus }));
      expect(signUp).toHaveBeenLastCalledWith(expect.objectContaining({ options: { data: { prenom: "Léa", campus } } }));
    }
  });
});

