import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase et la redirection de Next sont simulés : on vérifie ce que l'action envoie et comment elle traduit les
// réponses. Les règles de la base elles-mêmes sont prouvées par migration-annonces.test.ts.
const getClaims = vi.fn();
const single = vi.fn();
const select = vi.fn(() => ({ single }));
const insert = vi.fn<(ligne: Record<string, unknown>) => { select: typeof select }>(() => ({ select }));
const from = vi.fn<(table: string) => { insert: typeof insert }>(() => ({ insert }));
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { getClaims }, from }) }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import { publierAnnonce } from "../src/app/annonces/publier/actions";
import { MESSAGE_COORDONNEES } from "../src/lib/publier";

const ID = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
  return f;
};
const valide = {
  type: "cherche",
  categorie: "photo",
  titre: "  Photographe pour le gala  ",
  description: "Je cherche un photographe pour le gala de mon asso, le 12 décembre.",
};
const nettoye = { ...valide, titre: "Photographe pour le gala" };
const erreurBase = (code: string, message: string) => ({ data: null, error: { code, message, details: null, hint: null } });

beforeEach(() => {
  vi.clearAllMocks();
  getClaims.mockResolvedValue({ data: { claims: { sub: "sam" } }, error: null });
  single.mockResolvedValue({ data: { id: ID }, error: null });
});

describe("action serveur « Publier »", () => {
  test("une annonce correcte est enregistrée (champs nettoyés, rien d'autre), puis sa fiche s'ouvre", async () => {
    await expect(publierAnnonce({ statut: "saisie" }, formulaire(valide))).rejects.toThrow("NEXT_REDIRECT");
    expect(from).toHaveBeenCalledWith("annonces");
    // Ni auteur, ni statut, ni « exemple » : la base les pose elle-même
    expect(insert).toHaveBeenCalledWith(nettoye);
    expect(select).toHaveBeenCalledWith("id");
    expect(redirect).toHaveBeenCalledWith(`/annonces/${ID}?publiee=1`);
  });

  test("des champs en plus, envoyés par requête bricolée, sont ignorés", async () => {
    await expect(publierAnnonce({ statut: "saisie" }, formulaire({ ...valide, auteur: "lea", statut: "masquee", exemple: "true" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(insert).toHaveBeenCalledWith(nettoye);
  });

  test("une saisie incorrecte n'appelle jamais Supabase, garde la saisie et dit quoi corriger", async () => {
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire({ ...valide, titre: "Abc", categorie: "" }));
    expect(from).not.toHaveBeenCalled();
    expect(getClaims).not.toHaveBeenCalled();
    expect(etat).toEqual({
      statut: "saisie",
      valeurs: { ...nettoye, titre: "Abc", categorie: "" },
      erreurs: { titre: "Ton titre doit faire 5 caractères au moins (3 pour l’instant).", categorie: "Choisis une catégorie." },
    });
  });

  test("une coordonnée dans le texte est refusée avant l'envoi", async () => {
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire({ ...valide, description: "Appelle-moi au 06 12 34 56 78 pour le gala." }));
    expect(from).not.toHaveBeenCalled();
    expect(etat.erreurs).toEqual({ description: MESSAGE_COORDONNEES });
  });

  test("session expirée : rien n'est envoyé, la saisie est gardée et l'élève est invité à se reconnecter", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire(valide));
    expect(insert).not.toHaveBeenCalled();
    expect(etat).toEqual({ statut: "saisie", valeurs: nettoye, message: "Ta session a expiré : reconnecte-toi dans un autre onglet, puis publie à nouveau." });
  });

  test("10 annonces ouvertes déjà : message clair, saisie gardée", async () => {
    single.mockResolvedValue(erreurBase("23514", "Tu as déjà 10 annonces ouvertes : clos-en une avant d'en ouvrir une autre."));
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire(valide));
    expect(etat).toEqual({ statut: "saisie", valeurs: nettoye, message: "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en publier une autre." });
    expect(redirect).not.toHaveBeenCalled();
  });

  test("annonce en double refusée par la base (anti-spam, 12/12) : message clair, saisie gardée", async () => {
    single.mockResolvedValue(erreurBase("23514", "Annonce en double : tu as déjà une annonce ouverte avec ce titre ou cette description."));
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire(valide));
    expect(etat).toEqual({ statut: "saisie", valeurs: nettoye, message: "Tu as déjà une annonce ouverte avec ce titre ou cette description : modifie-la plutôt que d’en publier une autre." });
    expect(redirect).not.toHaveBeenCalled();
  });

  test("coordonnée refusée par la base (si elle avait échappé à l'appli) : le même message", async () => {
    single.mockResolvedValue(erreurBase("23514", 'new row for relation "annonces" violates check constraint "annonce_sans_coordonnees"'));
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire(valide));
    expect(etat).toEqual({ statut: "saisie", valeurs: nettoye, message: MESSAGE_COORDONNEES });
  });

  test("refus de la RLS (session plus valable côté base) : invitation à se reconnecter", async () => {
    single.mockResolvedValue(erreurBase("42501", 'new row violates row-level security policy for table "annonces"'));
    const etat = await publierAnnonce({ statut: "saisie" }, formulaire(valide));
    expect(etat.message).toBe("Ta session a expiré : reconnecte-toi dans un autre onglet, puis publie à nouveau.");
  });

  test("réseau coupé (Supabase injoignable) : message clair, jamais de page blanche", async () => {
    single.mockResolvedValue({ data: null, error: { code: "", message: "TypeError: fetch failed", details: "", hint: "" } });
    expect(await publierAnnonce({ statut: "saisie" }, formulaire(valide))).toEqual({
      statut: "saisie",
      valeurs: nettoye,
      message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
    });
    getClaims.mockRejectedValue(new TypeError("fetch failed"));
    expect((await publierAnnonce({ statut: "saisie" }, formulaire(valide))).message).toBe("Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.");
  });

  test("autre refus de la base : message général, saisie gardée", async () => {
    single.mockResolvedValue(erreurBase("XX000", "erreur interne"));
    expect(await publierAnnonce({ statut: "saisie" }, formulaire(valide))).toEqual({ statut: "saisie", valeurs: nettoye, message: "Une erreur est survenue. Réessaie dans un instant." });
  });
});
