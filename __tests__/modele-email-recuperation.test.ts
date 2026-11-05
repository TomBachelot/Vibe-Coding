import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Modèle « Reset Password » à coller dans Supabase (Authentication → Emails). Il est rangé et testé ici.
const modele = readFileSync(join(__dirname, "../supabase/templates/recuperation.html"), "utf8");
const objet = readFileSync(join(__dirname, "../supabase/templates/recuperation.objet.txt"), "utf8").trim();
const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");

describe("email « mot de passe oublié » (modèle Supabase)", () => {
  test("objet court, en français", () => {
    expect(objet).toContain("mot de passe");
    expect(objet).toContain("Trokéo");
    expect([...objet].length).toBeLessThanOrEqual(60);
  });

  test("un seul lien, vers la page « Nouveau mot de passe » de l'adresse du site (jamais localhost)", () => {
    const liens = [...modele.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(liens).toEqual(["https://vibe-coding-virid-five.vercel.app/auth/nouveau-mot-de-passe?token_hash={{ .TokenHash }}&type=recovery"]);
    // L'adresse officielle est écrite en dur : le réglage « Site URL » de Supabase, réécrit par l'intégration
    // Vercel à chaque mise en ligne, n'a plus d'effet sur les liens
    expect(modele).not.toContain("SiteURL");
    expect(modele).not.toMatch(/localhost|127\.0\.0\.1|http:\/\/|ConfirmationURL/);
  });

  test("aucune donnée de la personne, aucune image, rien chargé à l'ouverture", () => {
    expect(modele).not.toMatch(/\.Email|\.Data|\.NewEmail|<img|<script|<link\b|@import|url\(|src=/i);
  });

  test("en français : ce qu'il faut faire, la durée du lien, et quoi faire si on n'a rien demandé", () => {
    expect(modele).toMatch(/<html lang="fr"/);
    expect(modele).toContain("Choisir mon nouveau mot de passe");
    expect(modele).toContain("24 heures");
    expect(modele).toContain("ignore");
  });

  test("à la charte, comme l'email d'activation : chaque couleur vient de la charte, bouton citron au texte encre", () => {
    const couleurs = new Set([...modele.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase()));
    const charteCouleurs = new Set([...charte.matchAll(/--color-[\w-]+:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1].toUpperCase()));
    for (const c of couleurs) expect(charteCouleurs.has(c), c).toBe(true);
    const bouton = modele.match(/<a [^>]*href="https:\/\/vibe-coding-virid-five\.vercel\.app[^"]*"[^>]*>/)?.[0] ?? "";
    expect(bouton).toMatch(/background(-color)?:\s*#F4F14C/i);
    expect(bouton).toMatch(/color:\s*#0F0F0F/i);
    expect(modele).toMatch(/<meta name="color-scheme" content="dark"/);
  });
});
