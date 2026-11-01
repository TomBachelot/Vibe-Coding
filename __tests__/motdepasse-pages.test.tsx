import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// Les actions serveur (Supabase) ne sont pas lancées ici : on teste les écrans
vi.mock("../src/app/mot-de-passe-oublie/actions", () => ({ demanderLien: vi.fn() }));
vi.mock("../src/app/auth/nouveau-mot-de-passe/actions", () => ({ changerMotDePasse: vi.fn() }));

import * as pageOubli from "../src/app/mot-de-passe-oublie/page";
import * as pageNouveau from "../src/app/auth/nouveau-mot-de-passe/page";
import DemandeLien from "../src/app/mot-de-passe-oublie/DemandeLien";
import NouveauMotDePasse from "../src/app/auth/nouveau-mot-de-passe/NouveauMotDePasse";
import type { EtatDemande, EtatNouveau } from "../src/lib/motdepasse";

type Demander = (etat: EtatDemande, donnees: FormData) => Promise<EtatDemande>;
type Changer = (etat: EtatNouveau, donnees: FormData) => Promise<EtatNouveau>;
const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";
afterEach(cleanup);

async function soumettre(bouton: string) {
  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: bouton }).closest("form")!);
  });
}

describe("page « Mot de passe oublié »", () => {
  test("titre d'onglet, dans le cadre des écrans du compte", () => {
    expect(pageOubli.metadata.title).toBe("Mot de passe oublié");
    expect(readFileSync(join(__dirname, "../src/app/mot-de-passe-oublie/page.tsx"), "utf8")).toMatch(/<EcranCompte>/);
  });

  test("un champ email avec son libellé, un seul bouton citron, et le retour à la connexion", () => {
    const { container } = render(<DemandeLien demander={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Mot de passe oublié" })).toBeDefined();
    const email = screen.getByLabelText("Email") as HTMLInputElement;
    expect(email.type).toBe("email");
    expect(email.autocomplete).toBe("email");
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Recevoir le lien" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Retour à la connexion" }).getAttribute("href")).toBe("/connexion");
  });

  test("après l'envoi : la même réponse pour tout le monde, annoncée", async () => {
    const demander = vi.fn<Demander>(async () => ({ statut: "envoye", message: "Si un compte existe pour cette adresse, un lien part dans quelques minutes." }));
    render(<DemandeLien demander={demander} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    await soumettre("Recevoir le lien");
    expect(screen.getByRole("status").textContent).toContain("Si un compte existe");
  });

  test("adresse refusée : message sous le champ, relié à lui, curseur dessus", async () => {
    render(<DemandeLien demander={async () => ({ statut: "saisie", email: "lea@gmail.com", erreur: "Utilise ton adresse de l’école, en @mail-esd.com." })} />);
    await soumettre("Recevoir le lien");
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toContain(screen.getByText(/Utilise ton adresse/).closest("p")!.id);
    expect(document.activeElement).toBe(email);
  });

  test("réseau coupé : message clair, jamais de page blanche", async () => {
    render(
      <DemandeLien
        demander={async () => {
          throw new TypeError("Failed to fetch");
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    await soumettre("Recevoir le lien");
    expect(screen.getByRole("alert").textContent).toContain("vérifie ta connexion");
  });
});

describe("page « Nouveau mot de passe » (lien de l'email)", () => {
  test("page jamais indexée, et le lien ne fuit pas vers d'autres sites", () => {
    expect(pageNouveau.metadata.title).toBe("Nouveau mot de passe");
    expect(pageNouveau.metadata.robots).toEqual({ index: false, follow: false });
    expect(pageNouveau.metadata.referrer).toBe("no-referrer");
  });

  test("le formulaire : mot de passe avec son libellé, « Afficher », les 5 règles cochées pendant la saisie, le jeton caché", () => {
    const { container } = render(<NouveauMotDePasse tokenHash={jeton} changer={vi.fn()} demander={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Nouveau mot de passe" })).toBeDefined();
    const champ = screen.getByLabelText("Nouveau mot de passe") as HTMLInputElement;
    expect(champ.type).toBe("password");
    expect(champ.autocomplete).toBe("new-password");
    expect((container.querySelector('input[type="hidden"][name="token_hash"]') as HTMLInputElement).value).toBe(jeton);
    const regles = screen.getByRole("list", { name: "Ton mot de passe contient" });
    fireEvent.change(champ, { target: { value: "Trokeo-2026!" } });
    expect(within(regles).getAllByRole("listitem").map((li) => li.getAttribute("data-ok"))).toEqual(["true", "true", "true", "true", "true"]);
    fireEvent.click(screen.getByRole("button", { name: /Afficher/ }));
    expect(champ.type).toBe("text");
  });

  test("rien n'est envoyé à l'ouverture du lien : seulement au clic sur « Enregistrer »", () => {
    const changer = vi.fn<Changer>();
    render(<NouveauMotDePasse tokenHash={jeton} changer={changer} demander={vi.fn()} />);
    expect(changer).not.toHaveBeenCalled();
  });

  test("mot de passe changé : titre annoncé, connecté, et le bouton mène à l'accueil", async () => {
    render(<NouveauMotDePasse tokenHash={jeton} changer={async () => ({ statut: "change" })} demander={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nouveau mot de passe"), { target: { value: "Trokeo-2026!" } });
    await soumettre("Enregistrer");
    const titre = screen.getByRole("heading", { name: "Ton mot de passe est changé" });
    expect(document.activeElement).toBe(titre);
    expect(screen.getByText(/autres appareils/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Aller à l’accueil" }).getAttribute("href")).toBe("/");
  });

  test("mot de passe refusé : message sous le champ, relié à lui", async () => {
    render(<NouveauMotDePasse tokenHash={jeton} changer={async () => ({ statut: "saisie", erreur: "Choisis un mot de passe différent de l’ancien." })} demander={vi.fn()} />);
    await soumettre("Enregistrer");
    const champ = screen.getByLabelText("Nouveau mot de passe");
    expect(champ.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/différent de l’ancien/)).toBeDefined();
  });

  test("lien absent, expiré ou déjà utilisé : « Ce lien ne marche plus », avec la demande d'un nouveau lien", async () => {
    render(<NouveauMotDePasse tokenHash={null} changer={vi.fn()} demander={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Ce lien ne marche plus" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Recevoir le lien" })).toBeDefined();
    cleanup();
    render(<NouveauMotDePasse tokenHash={jeton} changer={async () => ({ statut: "expire" })} demander={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nouveau mot de passe"), { target: { value: "Trokeo-2026!" } });
    await soumettre("Enregistrer");
    expect(screen.getByRole("heading", { level: 1, name: "Ce lien ne marche plus" })).toBeDefined();
  });

  test("à la charte des feuilles : aucune couleur réservée à la feuille blanche", () => {
    for (const fichier of ["src/app/mot-de-passe-oublie/DemandeLien.tsx", "src/app/auth/nouveau-mot-de-passe/NouveauMotDePasse.tsx"]) {
      const code = readFileSync(join(__dirname, "..", fichier), "utf8");
      expect(code, fichier).not.toMatch(/\b(text-texte-doux|text-encre|text-vert|bg-blanc|bg-surface-douce|border-bordure(-forte)?)\b/);
    }
  });
});
