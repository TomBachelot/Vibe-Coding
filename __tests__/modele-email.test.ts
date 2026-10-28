import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Modèle « Confirm signup » à coller dans Supabase (Authentication → Emails). Il est rangé et testé ici.
const modele = readFileSync(join(__dirname, "../supabase/templates/confirmation.html"), "utf8");
const objet = readFileSync(join(__dirname, "../supabase/templates/confirmation.objet.txt"), "utf8").trim();

describe("email d'activation (modèle Supabase)", () => {
  test("objet court, en français", () => {
    expect(objet).toBe("Active ton compte Trokéo");
  });

  test("un seul lien, vers la page « Activer mon compte » de l'adresse du site (jamais localhost)", () => {
    const liens = [...modele.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(liens).toEqual(["{{ .SiteURL }}/auth/confirmer?token_hash={{ .TokenHash }}&type=email"]);
    expect(modele).not.toMatch(/localhost|127\.0\.0\.1|http:\/\//);
    // Le lien de Supabase s'activerait à la simple ouverture (antivirus de messagerie) : il n'est pas utilisé
    expect(modele).not.toContain("ConfirmationURL");
  });

  test("aucune donnée de la personne (ni adresse, ni prénom), aucune image ni code de suivi", () => {
    expect(modele).not.toMatch(/\.Email|\.Data|\.NewEmail|<img|<script/i);
  });

  test("en français : ce qu'il faut faire, la durée du lien, et quoi faire si on ne s'est pas inscrit", () => {
    expect(modele).toContain("Activer mon compte");
    expect(modele).toContain("24 heures");
    expect(modele).toContain("ignore");
  });
});
