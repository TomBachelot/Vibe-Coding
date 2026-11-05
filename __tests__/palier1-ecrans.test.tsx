import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

// Écrans du palier 1, avec un faux Supabase qui enregistre chaque requête (table ou fonction, filtres). Les
// règles elles-mêmes sont prouvées dans la base (migration-*.test.ts) ; ici, ce que chaque écran montre et demande.
type Reponse = { data: unknown; error: unknown };
let reponses: Record<string, Reponse> = {};
let appels: { cle: string; methode: string; args: unknown[] }[] = [];
const MOI = "22222222-2222-4222-8222-222222222222";

function requete(cle: string) {
  appels.push({ cle, methode: "requete", args: [] });
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "insert", "update", "delete", "maybeSingle", "single"]) {
    q[m] = (...args: unknown[]) => {
      appels.push({ cle, methode: m, args });
      return q;
    };
  }
  q.then = (ok: (r: Reponse) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(reponses[cle] ?? { data: null, error: null }).then(ok, ko);
  return q;
}
const rpcAppelees: string[] = [];
vi.mock("../src/lib/supabase/serveur", () => ({
  creerClientServeur: async () => ({
    from: (t: string) => requete(`from:${t}`),
    rpc: (f: string) => {
      rpcAppelees.push(f);
      return requete(`rpc:${f}`);
    },
    auth: { getClaims: async () => ({ data: { claims: { sub: MOI } }, error: null }), signOut: async () => ({}) },
  }),
}));
let session: { id: string; prenom: string } | null = null;
vi.mock("../src/lib/session", () => ({ lireSession: async () => session }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (c: string) => redirect(c), unstable_rethrow: () => {} }));

import ListeAnnonces from "../src/app/annonces/ListeAnnonces";
import FicheAnnonce from "../src/app/annonces/[id]/FicheAnnonce";
import { demanderContact } from "../src/app/annonces/[id]/actions";
import { repondre } from "../src/app/demandes/actions";
import { supprimerCompte } from "../src/app/profil/actions";

const ID = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const SAM = "11111111-1111-4111-8111-111111111111";
const ANNONCE = {
  id: ID,
  type: "propose",
  categorie: "photo",
  titre: "<script>alert(1)</script> Photos de soirées 📸",
  description: "Je fais des photos de soirées avec mon reflex.",
  statut: "ouverte",
  cree_le: new Date().toISOString(),
  auteur: SAM,
  profils: { prenom: "Sam" },
};
const DEMANDE = {
  id: "33333333-3333-4333-8333-333333333333",
  annonce: ID,
  titre: "Photos de soirées",
  categorie: "photo",
  type: "propose",
  statut_annonce: "ouverte",
  recue: true,
  autre: "44444444-4444-4444-8444-444444444444",
  prenom_autre: "Léa",
  message: "Bonjour Sam, tu serais dispo le 12 ?",
  statut: "en_attente",
  nouvelle: true,
  cree_le: new Date().toISOString(),
  repondue_le: null,
};
const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) f.set(k, v);
  return f;
};
const filtres = (cle: string) => appels.filter((a) => a.cle === cle && a.methode === "eq").map((a) => a.args);

beforeEach(() => {
  reponses = {};
  appels = [];
  rpcAppelees.length = 0;
  session = null;
  redirect.mockClear();
});
afterEach(cleanup);

describe("B3/B4 : liste des annonces (visiteur, campus choisi dans l'adresse)", () => {
  test("cartes : le titre s'affiche comme du texte, chaque carte mène à sa fiche ; seules les annonces ouvertes du campus sont demandées", async () => {
    reponses["from:annonces"] = { data: [ANNONCE], error: null };
    const { container } = render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "paris" }) }));
    expect(container.querySelector("script")).toBeNull();
    const lien = screen.getByRole("link", { name: "Voir l’annonce : <script>alert(1)</script> Photos de soirées 📸" });
    expect(lien.getAttribute("href")).toBe(`/annonces/${ID}`);
    expect(screen.getByText("1 annonce en ce moment")).toBeDefined();
    expect(filtres("from:annonces")).toEqual([["statut", "ouverte"], ["campus", "paris"]]);
  });

  test("filtres type et catégorie : demandés à la base, signalés dans la barre, valeurs bricolées ignorées, campus gardé", async () => {
    reponses["from:annonces"] = { data: [ANNONCE], error: null };
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "paris", type: "cherche", categorie: "photo" }) }));
    expect(filtres("from:annonces")).toEqual([["statut", "ouverte"], ["campus", "paris"], ["type", "cherche"], ["categorie", "photo"]]);
    const barre = screen.getByRole("navigation", { name: "Filtrer les annonces" });
    expect(within(barre).getByRole("link", { name: "Je cherche" }).getAttribute("aria-current")).toBe("true");
    expect(within(barre).getByRole("link", { name: "Photo" }).getAttribute("aria-current")).toBe("true");
    expect(within(barre).getByRole("link", { name: "Je propose" }).getAttribute("href")).toBe("/annonces?campus=paris&type=propose&categorie=photo");
    cleanup();
    appels = [];
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "paris", type: "' or 1=1", categorie: "Photo" }) }));
    expect(filtres("from:annonces")).toEqual([["statut", "ouverte"], ["campus", "paris"]]);
  });

  test("vide : un message et une action ; avec filtres, une sortie vers toutes les annonces du campus", async () => {
    reponses["from:annonces"] = { data: [], error: null };
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "lille" }) }));
    expect(screen.getByText("Le campus de Lille est encore calme")).toBeDefined();
    expect(screen.getByRole("link", { name: "Publier la première annonce" }).getAttribute("href")).toBe("/annonces/publier");
    cleanup();
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "lille", categorie: "video" }) }));
    expect(screen.getByRole("link", { name: "Voir toutes les annonces" }).getAttribute("href")).toBe("/annonces?campus=lille");
  });

  test("réseau coupé : un message, jamais une page blanche", async () => {
    reponses["from:annonces"] = { data: null, error: { message: "TypeError: fetch failed" } };
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "paris" }) }));
    expect(screen.getByRole("alert").textContent).toContain("Impossible de charger les annonces");
  });
});

describe("campus (05/11) : la liste montre un seul campus", () => {
  test("visiteur sans campus (ou campus bricolé) : il choisit parmi les 6 campus ESP, rien n'est demandé à la base", async () => {
    for (const campus of [undefined, "berlin", "Paris"]) {
      cleanup();
      appels = [];
      render(await ListeAnnonces({ searchParams: Promise.resolve(campus ? { campus } : {}) }));
      expect(screen.getByRole("heading", { name: "Quel campus ?" })).toBeDefined();
      const liens = within(screen.getByRole("list", { name: "Campus de l’ESP" })).getAllByRole("link");
      expect(liens.map((l) => l.getAttribute("href"))).toEqual(["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"].map((c) => `/annonces?campus=${c}`));
      expect(appels.filter((a) => a.cle === "from:annonces")).toHaveLength(0);
    }
  });

  test("visiteur : le campus regardé est affiché, avec un lien pour en changer", async () => {
    reponses["from:annonces"] = { data: [ANNONCE], error: null };
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "bordeaux" }) }));
    expect(screen.getByText("Bordeaux")).toBeDefined();
    expect(screen.getByRole("link", { name: "Changer de campus" }).getAttribute("href")).toBe("/annonces");
  });

  test("compte connecté : son campus (lu dans la base), sans aucun choix dans la liste ni dans l'adresse", async () => {
    session = { id: MOI, prenom: "Léa" };
    reponses["rpc:mon_campus"] = { data: "lyon", error: null };
    reponses["from:annonces"] = { data: [ANNONCE], error: null };
    render(await ListeAnnonces({ searchParams: Promise.resolve({ campus: "paris" }) }));
    expect(rpcAppelees).toContain("mon_campus");
    expect(filtres("from:annonces")).toEqual([["statut", "ouverte"], ["campus", "lyon"]]);
    expect(screen.getByText("Lyon")).toBeDefined();
    // Rien à choisir ici pour un compte : son campus vient de l'inscription
    expect(screen.queryByRole("link", { name: "Changer de campus" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Quel campus ?" })).toBeNull();
  });

  test("compte sans campus (créé avant) : envoyé au choix du campus, qui le ramène à la liste", async () => {
    session = { id: MOI, prenom: "Léa" };
    reponses["rpc:mon_campus"] = { data: null, error: null };
    await expect(ListeAnnonces({ searchParams: Promise.resolve({ type: "cherche" }) })).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/campus?suite=%2Fannonces%3Ftype%3Dcherche");
  });
});

describe("fiche : ce que chacun peut faire", () => {
  const fiche = async () => render(await FicheAnnonce({ params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) }));

  test("sans compte : « Demander le contact » envoie vers la connexion, qui ramène à la fiche", async () => {
    reponses["from:annonces"] = { data: ANNONCE, error: null };
    await fiche();
    expect(screen.getByRole("link", { name: "Demander le contact" }).getAttribute("href")).toBe(`/connexion?suite=%2Fannonces%2F${ID}`);
  });

  test("l'auteur : modifier, clore, voir les demandes, supprimer ; jamais se demander le contact", async () => {
    session = { id: SAM, prenom: "Sam" };
    reponses["from:annonces"] = { data: ANNONCE, error: null };
    await fiche();
    expect(screen.getByRole("link", { name: "Modifier" }).getAttribute("href")).toBe(`/annonces/${ID}/modifier`);
    expect(screen.getByRole("button", { name: "Marquer comme pourvue" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Oui, supprimer définitivement" })).toBeDefined();
    expect(screen.queryByRole("link", { name: "Demander le contact" })).toBeNull();
    expect(screen.queryByLabelText(/Ton message/)).toBeNull();
  });

  test("un autre compte : formulaire de demande, et Léa est prévenue de ce que Sam verra s'il accepte", async () => {
    session = { id: MOI, prenom: "Léa" };
    reponses["from:annonces"] = { data: ANNONCE, error: null };
    reponses["from:demandes"] = { data: null, error: null };
    await fiche();
    expect(screen.getByLabelText("Ton message à Sam")).toBeDefined();
    expect(screen.getByText(/Si Sam accepte, tu verras son email, et Sam verra le tien/)).toBeDefined();
    expect(screen.queryByRole("link", { name: "Modifier" })).toBeNull();
  });

  test("demande déjà envoyée : son état, pas de seconde demande", async () => {
    session = { id: MOI, prenom: "Léa" };
    reponses["from:annonces"] = { data: ANNONCE, error: null };
    reponses["from:demandes"] = { data: { id: DEMANDE.id, statut: "refusee" }, error: null };
    await fiche();
    expect(screen.getByText("Demande refusée")).toBeDefined();
    expect(screen.queryByLabelText(/Ton message/)).toBeNull();
  });
});

describe("C2 : action « Demander le contact »", () => {
  test("message vide ou avec un numéro : refusé avant l'envoi", async () => {
    expect((await demanderContact({ statut: "saisie" }, formulaire({ annonce: ID, message: "  " }))).erreur).toBe("Écris un petit mot pour te présenter.");
    expect((await demanderContact({ statut: "saisie" }, formulaire({ annonce: ID, message: "06 12 34 56 78" }))).erreur).toMatch(/Pas de coordonnées/);
    expect(appels.filter((a) => a.methode === "insert")).toHaveLength(0);
  });

  test("deuxième demande ou propre annonce : la base refuse, le message le dit", async () => {
    reponses["from:demandes"] = { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
    expect((await demanderContact({ statut: "saisie" }, formulaire({ annonce: ID, message: "Bonjour" }))).general).toBe("Tu as déjà demandé le contact pour cette annonce.");
    reponses["from:demandes"] = { data: null, error: { code: "23514", message: "Tu ne peux pas demander le contact sur ta propre annonce." } };
    expect((await demanderContact({ statut: "saisie" }, formulaire({ annonce: ID, message: "Bonjour" }))).general).toMatch(/C’est ton annonce/);
  });

  test("demande envoyée : elle s'ouvre, avec la fête", async () => {
    reponses["from:demandes"] = { data: { id: DEMANDE.id }, error: null };
    await expect(demanderContact({ statut: "saisie" }, formulaire({ annonce: ID, message: "Bonjour Sam !" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith(`/demandes/${DEMANDE.id}?envoyee=1`);
    expect(appels.find((a) => a.methode === "insert")?.args[0]).toEqual({ annonce: ID, message: "Bonjour Sam !" });
  });
});

describe("C3/C4/C5 : une demande", async () => {
  const { default: PageDemande } = await import("../src/app/demandes/[id]/page");
  // La page enveloppe le détail dans un Suspense : on rend directement son contenu
  const detail = async (recherche: Record<string, string> = {}) => {
    const el = PageDemande({ params: Promise.resolve({ id: DEMANDE.id }), searchParams: Promise.resolve(recherche) });
    const contenu = (el.props.children as React.ReactElement<{ children: React.ReactElement }>).props.children;
    const Detail = contenu.type as (p: unknown) => Promise<React.ReactElement>;
    return render(await Detail(contenu.props));
  };

  test("Intrus (aucune ligne renvoyée) : « Demande introuvable »", async () => {
    session = { id: MOI, prenom: "Intrus" };
    reponses["rpc:mes_demandes"] = { data: null, error: null };
    await detail();
    expect(screen.getByRole("heading", { level: 1, name: "Demande introuvable" })).toBeDefined();
  });

  test("reçue, en attente : Accepter / Refuser ; coordonnées cachées, et aucune requête vers elles ; ouverte = vue", async () => {
    session = { id: SAM, prenom: "Sam" };
    reponses["rpc:mes_demandes"] = { data: DEMANDE, error: null };
    await detail();
    expect(screen.getByRole("button", { name: "Accepter" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Refuser" })).toBeDefined();
    expect(screen.getByText("Visibles après ton accord.")).toBeDefined();
    expect(appels.some((a) => a.cle === "from:coordonnees")).toBe(false);
    expect(appels.find((a) => a.cle === "from:demandes" && a.methode === "update")?.args[0]).toEqual({ vue_par_destinataire: true });
  });

  test("acceptée : l'email et le téléphone de l'autre s'affichent", async () => {
    session = { id: MOI, prenom: "Léa" };
    reponses["rpc:mes_demandes"] = { data: { ...DEMANDE, recue: false, prenom_autre: "Sam", statut: "acceptee", nouvelle: false }, error: null };
    reponses["from:coordonnees"] = { data: { email: "sam.test@mail-esd.com", telephone: "0612345678" }, error: null };
    await detail();
    expect(screen.getByRole("link", { name: "sam.test@mail-esd.com" }).getAttribute("href")).toBe("mailto:sam.test@mail-esd.com");
    expect(screen.getByRole("link", { name: "06 12 34 56 78" }).getAttribute("href")).toBe("tel:0612345678");
    expect(screen.queryByRole("button", { name: "Accepter" })).toBeNull();
  });

  test("répondre : la réponse part à la base, puis la demande se rouvre", async () => {
    reponses["from:demandes"] = { data: [{ id: DEMANDE.id }], error: null };
    await expect(repondre(formulaire({ demande: DEMANDE.id, reponse: "acceptee" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(appels.find((a) => a.methode === "update")?.args[0]).toEqual({ statut: "acceptee" });
    expect(redirect).toHaveBeenCalledWith(`/demandes/${DEMANDE.id}?reponse=acceptee`);
  });
});

describe("C7 : supprimer mon compte", () => {
  test("sans « SUPPRIMER » tapé : rien n'est supprimé", async () => {
    await expect(supprimerCompte(formulaire({ confirmation: "oui" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(rpcAppelees).toEqual([]);
    expect(redirect).toHaveBeenCalledWith("/profil?erreur=confirmation#supprimer");
  });

  test("confirmé : la base supprime le compte, puis « au revoir »", async () => {
    reponses["rpc:supprimer_mon_compte"] = { data: null, error: null };
    await expect(supprimerCompte(formulaire({ confirmation: "supprimer" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(rpcAppelees).toEqual(["supprimer_mon_compte"]);
    expect(redirect).toHaveBeenCalledWith("/au-revoir");
  });
});
