import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// Les actions serveur (Supabase) ne sont pas lancées ici : on teste l'écran
vi.mock("../src/app/auth/confirmer/actions", () => ({ activerCompte: vi.fn(), renvoyerEmail: vi.fn() }));

import * as page from "../src/app/auth/confirmer/page";
import Activation from "../src/app/auth/confirmer/Activation";
import EcranCompte from "../src/components/EcranCompte";
import type { EtatActivation, EtatRenvoi } from "../src/lib/activation";

type Activer = (etat: EtatActivation, donnees: FormData) => Promise<EtatActivation>;
type Renvoyer = (etat: EtatRenvoi, donnees: FormData) => Promise<EtatRenvoi>;

const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";
afterEach(cleanup);

function afficher(tokenHash: string | null, activer: Activer = vi.fn(), renvoyer: Renvoyer = vi.fn()) {
  return render(<Activation tokenHash={tokenHash} activer={activer} renvoyer={renvoyer} />);
}

async function activer(action: Activer) {
  afficher(jeton, action);
  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: "Activer mon compte" }).closest("form")!);
  });
}

describe("page « Activer mon compte »", () => {
  test("titre d'onglet, page jamais indexée, et le lien ne fuit pas vers d'autres sites", () => {
    expect(page.metadata.title).toBe("Activer mon compte");
    expect(page.metadata.robots).toEqual({ index: false, follow: false });
    expect(page.metadata.referrer).toBe("no-referrer");
  });

  test("le cadre de la page : un logo, un bouton soleil/lune, la feuille, et le panneau vert sur ordinateur", () => {
    const { container } = render(
      <EcranCompte>
        <p>Contenu</p>
      </EcranCompte>,
    );
    expect(screen.getAllByRole("link", { name: "Trokéo, accueil" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Passer en thème/ })).toHaveLength(1);
    expect(within(container.querySelector("main.feuille")!).getByText("Contenu")).toBeDefined();
    const panneau = container.querySelector("aside.panneau-inscription")!;
    expect(within(panneau as HTMLElement).getByText("Troque tes talents.")).toBeDefined();
  });

  test("le lien ouvre la page, mais rien n'est activé sans appui sur le bouton (antivirus de messagerie)", () => {
    const action = vi.fn();
    const { container } = afficher(jeton, action);
    expect(screen.getByRole("heading", { level: 1, name: "Active ton compte" })).toBeDefined();
    expect(action).not.toHaveBeenCalled();
    expect((container.querySelector('input[name="token_hash"]') as HTMLInputElement).value).toBe(jeton);
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
  });

  test("le bouton envoie le jeton du lien ; pendant l'envoi, il est désactivé et l'attente est annoncée", async () => {
    let terminer: (etat: EtatActivation) => void = () => {};
    const action = vi.fn<Activer>(() => new Promise((r) => (terminer = r)));
    await activer(action);
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0][1] as FormData).get("token_hash")).toBe(jeton);
    expect(screen.getByRole("button", { name: /Activation en cours/ }).hasAttribute("disabled")).toBe(true);
    await act(async () => terminer({ statut: "active" }));
  });

  // Lot D (ton choix du 08/11) : l'activation mène à l'étape facultative « Tes compétences », ou à l'accueil
  test("compte activé : titre annoncé (le curseur y va), puis « Ajouter mes compétences » ou « Passer »", async () => {
    await activer(async () => ({ statut: "active" }));
    const titre = screen.getByRole("heading", { level: 1, name: "Ton compte est activé" });
    expect(document.activeElement).toBe(titre);
    expect(screen.getByRole("link", { name: "Ajouter mes compétences" }).getAttribute("href")).toBe("/profil/competences?bienvenue=1");
    expect(screen.getByRole("link", { name: "Passer" }).getAttribute("href")).toBe("/accueil");
  });

  test("lien expiré ou déjà utilisé : explication et formulaire pour recevoir un nouvel email", async () => {
    await activer(async () => ({ statut: "expire" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Ce lien ne marche plus" }));
    const champ = screen.getByLabelText("Email");
    expect(champ.getAttribute("type")).toBe("email");
    expect(champ.getAttribute("autocomplete")).toBe("email");
    expect(screen.getByRole("button", { name: "Renvoyer l’email" })).toBeDefined();
  });

  test("lien incomplet (ou page ouverte sans lien) : directement le formulaire de renvoi, sans bouton d'activation", () => {
    afficher(null);
    expect(screen.getByRole("heading", { level: 1, name: "Ce lien ne marche plus" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Activer mon compte" })).toBeNull();
  });

  test("réseau coupé : message en alerte, et le bouton reste là pour réessayer", async () => {
    await activer(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(screen.getByRole("alert").textContent).toContain("réessaie");
    expect(screen.getByRole("button", { name: "Activer mon compte" })).toBeDefined();
  });

  test("renvoi : l'adresse refusée s'affiche sous le champ, reliée à lui", async () => {
    const renvoyer = vi.fn<Renvoyer>(async () => ({ statut: "saisie", email: "lea@gmail.com", erreur: "Utilise ton adresse de l’école, en @mail-esd.com ou @mail-esp.com." }));
    afficher(null, vi.fn(), renvoyer);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@gmail.com" } });
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Renvoyer l’email" }).closest("form")!);
    });
    const champ = screen.getByLabelText("Email");
    expect(champ.getAttribute("aria-invalid")).toBe("true");
    const erreur = document.getElementById(champ.getAttribute("aria-describedby")!.split(" ").find((id) => id.includes("erreur"))!);
    expect(erreur?.textContent).toContain("@mail-esd.com");
    expect((champ as HTMLInputElement).value).toBe("lea@gmail.com");
  });

  test("renvoi accepté : un message annonce le nouvel email, sans dire si l'adresse a un compte", async () => {
    const renvoyer = vi.fn<Renvoyer>(async () => ({ statut: "envoye", message: "Si un compte attend d’être activé pour cette adresse, un nouvel email part dans quelques minutes. Pense à regarder dans les indésirables." }));
    afficher(null, vi.fn(), renvoyer);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Renvoyer l’email" }).closest("form")!);
    });
    expect(screen.getByRole("status").textContent).toContain("indésirables");
  });

  test("renvoi impossible (réseau coupé) : message en alerte, l'adresse saisie reste", async () => {
    const renvoyer = vi.fn<Renvoyer>(async () => {
      throw new TypeError("Failed to fetch");
    });
    afficher(null, vi.fn(), renvoyer);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Renvoyer l’email" }).closest("form")!);
    });
    expect(screen.getByRole("alert").textContent).toContain("réessaie");
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("lea@mail-esd.com");
  });
});
