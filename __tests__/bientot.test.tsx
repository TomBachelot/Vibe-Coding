import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Metadata } from "next";
import type { ComponentType } from "react";
import * as motDePasseOublie from "../src/app/mot-de-passe-oublie/page";
import * as annonces from "../src/app/annonces/page";
import * as mentionsLegales from "../src/app/mentions-legales/page";
import * as confidentialite from "../src/app/confidentialite/page";

afterEach(cleanup);

type PageBientot = { default: ComponentType; metadata: Metadata };

// /inscription et /connexion ont été remplacées par leur vraie page (A4, A6) : voir inscription-page et connexion-page
const pages: [string, string, PageBientot][] = [
  ["/mot-de-passe-oublie", "Mot de passe oublié", motDePasseOublie],
  ["/annonces", "Annonces", annonces],
  ["/mentions-legales", "Mentions légales", mentionsLegales],
  ["/confidentialite", "Confidentialité", confidentialite],
];

describe("pages « Bientôt » (en attendant leur morceau)", () => {
  test.each(pages)("%s affiche son titre « %s », annonce la suite et ramène à l'accueil", (_adresse, titre, page) => {
    const Page = page.default;
    const { container } = render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: titre })).toBeDefined();
    expect(screen.getByText("Cette page arrive bientôt.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Retour à l’accueil" }).getAttribute("href")).toBe("/");
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
    expect(page.metadata.title).toBe(titre);
  });
});
