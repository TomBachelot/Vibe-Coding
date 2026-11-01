import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase simulé : on vérifie ce que les actions lui envoient et comment elles traduisent ses réponses
const resetPasswordForEmail = vi.fn();
const verifyOtp = vi.fn();
const updateUser = vi.fn();
const signOut = vi.fn();
const getClaims = vi.fn();
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { resetPasswordForEmail, verifyOtp, updateUser, signOut, getClaims } }) }));
// Cookies de la requête (la marque posée par le premier passage du lien) et redirection de Next simulés
let cookiesNavigateur = new Map<string, { value: string; options?: Record<string, unknown> }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nom: string) => (cookiesNavigateur.has(nom) ? { name: nom, value: cookiesNavigateur.get(nom)!.value } : undefined),
    set: (nom: string, value: string, options?: Record<string, unknown>) => cookiesNavigateur.set(nom, { value, options }),
    // Effacer un cookie posé sur une page précise demande son chemin : sinon le navigateur le garde
    delete: (c: string | { name: string; path?: string }) => {
      const { name, path = "/" } = typeof c === "string" ? { name: c } : c;
      if (cookiesNavigateur.get(name)?.options?.path === path || !cookiesNavigateur.get(name)?.options?.path) cookiesNavigateur.delete(name);
    },
  }),
}));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import { demanderLien } from "../src/app/mot-de-passe-oublie/actions";
import { changerMotDePasse } from "../src/app/auth/nouveau-mot-de-passe/actions";
import { MESSAGE_LIEN_ENVOYE } from "../src/lib/motdepasse";

const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";
const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
  return f;
};
const erreurSupabase = (code: string, status = 400) => Object.assign(new Error(code), { name: "AuthApiError", code, status, __isAuthError: true });
const coupure = () => Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0, __isAuthError: true });

beforeEach(() => {
  cookiesNavigateur = new Map();
  redirect.mockClear();
  for (const f of [resetPasswordForEmail, verifyOtp, updateUser, signOut, getClaims]) f.mockReset();
  resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
  verifyOtp.mockResolvedValue({ data: { user: { id: "u1" }, session: {} }, error: null });
  updateUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  signOut.mockResolvedValue({ error: null });
  getClaims.mockResolvedValue({ data: null, error: null });
});

describe("demander le lien (mot de passe oublié)", () => {
  test("une adresse de l'école reçoit le lien, avec toujours la même réponse", async () => {
    const etat = await demanderLien({ statut: "saisie" }, formulaire({ email: " Lea@Mail-ESD.com " }));
    expect(resetPasswordForEmail).toHaveBeenCalledWith("lea@mail-esd.com");
    expect(etat).toEqual({ statut: "envoye", message: MESSAGE_LIEN_ENVOYE });
  });

  test("adresse inconnue : même réponse (personne ne peut savoir qui est inscrit)", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: erreurSupabase("user_not_found", 404) });
    expect(await demanderLien({ statut: "saisie" }, formulaire({ email: "inconnu@mail-esd.com" }))).toEqual({ statut: "envoye", message: MESSAGE_LIEN_ENVOYE });
  });

  test("adresse vide ou hors de l'école : message sous le champ, aucun appel", async () => {
    for (const email of ["", "lea@gmail.com"]) {
      const etat = await demanderLien({ statut: "saisie" }, formulaire({ email }));
      expect(etat.statut === "saisie" && etat.erreur).toBeTruthy();
    }
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  test("trop de demandes ou réseau coupé : message clair", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: erreurSupabase("over_email_send_rate_limit", 429) });
    expect((await demanderLien({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }))).message).toContain("Trop de demandes");
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: coupure() });
    expect((await demanderLien({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }))).message).toContain("vérifie ta connexion");
    resetPasswordForEmail.mockRejectedValue(new TypeError("fetch failed"));
    expect((await demanderLien({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }))).message).toContain("vérifie ta connexion");
  });
});

describe("choisir le nouveau mot de passe (lien de l'email)", () => {
  const valide = { token_hash: jeton, motDePasse: "Trokeo-2026!" };
  // Session ouverte par le lien : Supabase la note « otp » (journaux de production), comme une activation
  const sessionDuLien = () => getClaims.mockResolvedValue({ data: { claims: { sub: "u1", amr: [{ method: "otp", timestamp: Math.floor(Date.now() / 1000) }] } }, error: null });
  const changer = (champs = valide) => changerMotDePasse({ statut: "saisie" }, formulaire(champs));

  test("le lien est vérifié au clic, le mot de passe changé, toutes les sessions fermées, puis retour à la connexion", async () => {
    await expect(changer()).rejects.toThrow("NEXT_REDIRECT");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: jeton });
    expect(updateUser).toHaveBeenCalledWith({ password: "Trokeo-2026!" });
    // Toutes les sessions, celle du lien comprise : on se reconnecte avec le nouveau mot de passe
    expect(signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(redirect).toHaveBeenCalledWith("/connexion?mot-de-passe=change");
    // La marque du lien, posée sur cette page, est bien effacée du navigateur
    expect(cookiesNavigateur.has("trokeo-recuperation")).toBe(false);
  });

  test("le mot de passe n'est jamais renvoyé à l'écran", async () => {
    updateUser.mockResolvedValue({ data: {}, error: erreurSupabase("weak_password", 422) });
    expect(JSON.stringify(await changer())).not.toContain("Trokeo-2026!");
  });

  test("un mot de passe hors des règles n'utilise pas le lien (il reste valable)", async () => {
    const etat = await changer({ ...valide, motDePasse: "motdepasse12" });
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(etat.statut === "saisie" && etat.erreur).toContain("Il manque");
  });

  test("un jeton mal formé n'est jamais envoyé à Supabase", async () => {
    expect(await changer({ ...valide, token_hash: "x' or 1=1" })).toEqual({ statut: "expire" });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  test.each(["otp_expired", "validation_failed", "bad_jwt"])("lien expiré ou déjà utilisé ailleurs (%s) : on propose un nouveau lien", async (code) => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase(code, 403) });
    expect(await changer()).toEqual({ statut: "expire" });
    expect(updateUser).not.toHaveBeenCalled();
  });

  test("ancien mot de passe refusé : message sous le champ, et le nouvel essai passe sans redemander d'email", async () => {
    updateUser.mockResolvedValueOnce({ data: {}, error: erreurSupabase("same_password", 422) });
    const etat = await changer();
    expect(etat.statut === "saisie" && etat.erreur).toContain("différent");
    // Le premier passage a posé la marque du lien : réservée au serveur, limitée à cette page, 15 minutes
    const marque = cookiesNavigateur.get("trokeo-recuperation");
    expect(marque?.value).toBe(jeton);
    expect(marque?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/auth/nouveau-mot-de-passe", maxAge: 900 });
    // Second essai : le lien a déjà servi, la session qu'il a ouverte et sa marque suffisent
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("otp_expired", 403) });
    sessionDuLien();
    await expect(changer({ ...valide, motDePasse: "Nouveau-2026!" })).rejects.toThrow("NEXT_REDIRECT");
    expect(updateUser).toHaveBeenLastCalledWith({ password: "Nouveau-2026!" });
    expect(redirect).toHaveBeenCalledWith("/connexion?mot-de-passe=change");
  });

  test("lien déjà utilisé, session ouverte mais sans la marque de ce lien : expiré (une session ordinaire ne suffit pas)", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("otp_expired", 403) });
    sessionDuLien();
    expect(await changer()).toEqual({ statut: "expire" });
    cookiesNavigateur.set("trokeo-recuperation", { value: "un-autre-lien-0000000000000000" });
    expect(await changer()).toEqual({ statut: "expire" });
    expect(updateUser).not.toHaveBeenCalled();
  });

  test("lien déjà utilisé, marque présente mais plus de session : expiré", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("otp_expired", 403) });
    cookiesNavigateur.set("trokeo-recuperation", { value: jeton });
    getClaims.mockResolvedValue({ data: null, error: null });
    expect(await changer()).toEqual({ statut: "expire" });
  });

  test("réseau coupé : message clair, le lien n'est pas perdu", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: coupure() });
    expect(JSON.stringify(await changer())).toContain("vérifie ta connexion");
    verifyOtp.mockRejectedValue(new TypeError("fetch failed"));
    expect(JSON.stringify(await changer())).toContain("vérifie ta connexion");
  });

  test("la fermeture des sessions échoue : le mot de passe est quand même changé, retour à la connexion", async () => {
    signOut.mockRejectedValue(new TypeError("fetch failed"));
    await expect(changer()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/connexion?mot-de-passe=change");
  });
});
