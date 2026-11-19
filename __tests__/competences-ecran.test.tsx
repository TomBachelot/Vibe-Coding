import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import EditeurCompetences from "../src/app/profil/competences/EditeurCompetences";
import type { EtatCompetences, EtatCv } from "../src/lib/competences";
import { MESSAGES_CV } from "../src/lib/cv";

afterEach(cleanup);

// Écran « Tes compétences » (D1-D3) : chaque champ a un libellé visible, tout se fait au clavier, et rien n'est
// enregistré avant « Valider mes compétences ».
const ecran = (props: Partial<Parameters<typeof EditeurCompetences>[0]> = {}) => {
  const analyser = vi.fn<(e: EtatCv, d: FormData) => Promise<EtatCv>>(async () => ({ statut: "repos" }));
  const enregistrer = vi.fn<(e: EtatCompetences, d: FormData) => Promise<EtatCompetences>>(async () => ({ statut: "saisie" }));
  render(<EditeurCompetences initiales={[]} reste={5} bienvenue={false} prenom="Sam" analyser={analyser} enregistrer={enregistrer} {...props} />);
  return { analyser, enregistrer };
};
const envoyees = () => [...document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="competence"]')].map((i) => i.value);
const ajouter = (texte: string) => {
  const champ = screen.getByLabelText("Ajouter une compétence");
  fireEvent.change(champ, { target: { value: texte } });
  fireEvent.keyDown(champ, { key: "Enter" });
};

describe("écran « Tes compétences »", () => {
  test("à la main : Entrée ajoute, le bouton × retire ; la liste part entière au moment de valider", () => {
    ecran({ initiales: ["Photo"] });
    ajouter("  Montage   vidéo ");
    expect(screen.getByRole("list", { name: "Tes compétences" }).textContent).toContain("Montage vidéo");
    fireEvent.click(screen.getByRole("button", { name: "Retirer Photo" }));
    expect(envoyees()).toEqual(["Montage vidéo"]);
    expect(screen.getByText("1 / 10")).toBeDefined();
  });

  test("refuse un numéro, un doublon, plus de 40 caractères, et une 11e compétence", () => {
    ecran({ initiales: ["Photo"] });
    ajouter("06 12 34 56 78");
    expect(screen.getByText(/Pas de coordonnées/)).toBeDefined();
    ajouter("photo");
    expect(screen.getByText("Tu as déjà cette compétence.")).toBeDefined();
    ajouter("A".repeat(41));
    expect(screen.getByText(/40 caractères au plus \(41/)).toBeDefined();
    cleanup();
    ecran({ initiales: Array.from({ length: 10 }, (_, i) => `C${i}`) });
    expect((screen.getByLabelText("Ajouter une compétence") as HTMLInputElement).disabled).toBe(true);
  });

  test("CV : plus de 4 Mo refusé à l'écran, sans rien envoyer", async () => {
    const { analyser } = ecran();
    const gros = new File(["x"], "cv.pdf", { type: "application/pdf" });
    Object.defineProperty(gros, "size", { value: 4 * 1024 * 1024 + 1 });
    const champ = screen.getByLabelText("Ton CV (PDF, 4 Mo au plus)");
    fireEvent.change(champ, { target: { files: [gros] } });
    expect(screen.getByText(MESSAGES_CV.trop)).toBeDefined();
    await act(async () => {
      fireEvent.submit(champ.closest("form")!);
    });
    expect(analyser).not.toHaveBeenCalled();
  });

  test("CV analysé : les compétences proposées (✨) rejoignent la liste à relire, l'encart explique, et rien n'est enregistré", async () => {
    const { analyser, enregistrer } = ecran({ initiales: ["Photo"] });
    analyser.mockResolvedValueOnce({ statut: "propose", competences: ["Photo", "Vidéo", "Anglais courant"], reste: 4 });
    const champ = screen.getByLabelText("Ton CV (PDF, 4 Mo au plus)");
    fireEvent.change(champ, { target: { files: [new File(["%PDF-1.7"], "cv.pdf", { type: "application/pdf" })] } });
    await act(async () => {
      fireEvent.submit(champ.closest("form")!);
    });
    expect(envoyees()).toEqual(["Photo", "Vidéo", "Anglais courant"]);
    const encart = screen.getByRole("status", { name: "" });
    expect(document.activeElement?.textContent).toMatch(/L’IA te propose 3 compétences/);
    expect(encart).toBeDefined();
    expect(within(screen.getByRole("list", { name: "Tes compétences" })).getAllByText(/proposée par l’IA/)).toHaveLength(3);
    expect(screen.getByText("Il te reste 4 analyses aujourd’hui (5 par jour).")).toBeDefined();
    expect(enregistrer).not.toHaveBeenCalled();
  });

  test("IA maison toujours là : le dépôt du CV et la saisie à la main, avec la promesse « jamais envoyé ailleurs »", () => {
    ecran({ reste: null });
    expect(screen.getByLabelText("Ton CV (PDF, 4 Mo au plus)")).toBeDefined();
    expect(screen.getByLabelText("Ajouter une compétence")).toBeDefined();
    expect(screen.getByText(/jamais enregistré ni envoyé ailleurs/)).toBeDefined();
  });

  test("juste après l'activation : accueil personnalisé et « Passer » vers l'accueil ; depuis le profil : « Annuler »", () => {
    ecran({ bienvenue: true });
    expect(screen.getByRole("heading", { name: /Bienvenue Sam/ })).toBeDefined();
    expect(screen.getByRole("link", { name: "Passer" }).getAttribute("href")).toBe("/accueil");
    expect((document.querySelector('input[name="suite"]') as HTMLInputElement).value).toBe("/accueil");
    cleanup();
    ecran();
    expect(screen.getByRole("link", { name: "Annuler" }).getAttribute("href")).toBe("/profil");
  });
});
