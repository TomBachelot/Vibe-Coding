import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Modèle « Confirm signup » à coller dans Supabase (Authentication → Emails). Il est rangé et testé ici.
const modele = readFileSync(join(__dirname, "../supabase/templates/confirmation.html"), "utf8");
const objet = readFileSync(join(__dirname, "../supabase/templates/confirmation.objet.txt"), "utf8").trim();
const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");

describe("email d'activation (modèle Supabase)", () => {
  test("objet court, en français, qui dit tout de suite quoi faire", () => {
    expect(objet.startsWith("Active ton compte Trokéo")).toBe(true);
    // Lisible en entier dans la liste des emails d'un téléphone
    expect([...objet].length).toBeLessThanOrEqual(60);
  });

  test("un seul lien, vers la page « Activer mon compte » de l'adresse du site (jamais localhost)", () => {
    const liens = [...modele.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(liens).toEqual(["https://vibe-coding-virid-five.vercel.app/auth/confirmer?token_hash={{ .TokenHash }}&type=email"]);
    // L'adresse officielle est écrite en dur : le réglage « Site URL » de Supabase, réécrit par l'intégration
    // Vercel à chaque mise en ligne, n'a plus d'effet sur les liens
    expect(modele).not.toContain("SiteURL");
    expect(modele).not.toMatch(/localhost|127\.0\.0\.1|http:\/\//);
    // Le lien de Supabase s'activerait à la simple ouverture (antivirus de messagerie) : il n'est pas utilisé
    expect(modele).not.toContain("ConfirmationURL");
  });

  test("aucune donnée de la personne (ni adresse, ni prénom), aucune image ni code de suivi", () => {
    expect(modele).not.toMatch(/\.Email|\.Data|\.NewEmail|<img|<script/i);
  });

  test("en français : ce qu'il faut faire, la durée du lien, et quoi faire si on ne s'est pas inscrit", () => {
    expect(modele).toMatch(/<html lang="fr"/);
    expect(modele).toContain("Activer mon compte");
    expect(modele).toContain("24 heures");
    expect(modele).toContain("ignore");
  });

  test("à la charte de Trokéo : chaque couleur de l'email vient de la charte unique", () => {
    const couleurs = new Set([...modele.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase()));
    expect(couleurs.size).toBeGreaterThan(3);
    const charteCouleurs = new Set([...charte.matchAll(/--color-[\w-]+:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1].toUpperCase()));
    for (const c of couleurs) expect(charteCouleurs.has(c), c).toBe(true);
  });

  test("thème sombre de l'accueil : fond encre (ESP · ESD), logo TROKÉO, bouton citron au texte encre", () => {
    expect(modele).toMatch(/bgcolor="#0B0B0F"/i);
    expect(modele).toContain("TROKÉO");
    const bouton = modele.match(/<a [^>]*href="https:\/\/vibe-coding-virid-five\.vercel\.app[^"]*"[^>]*>/)?.[0] ?? "";
    expect(bouton).toMatch(/background(-color)?:\s*#F4F14C/i);
    expect(bouton).toMatch(/color:\s*#0F0F0F/i);
    // Les messageries qui inversent les couleurs sont prévenues que l'email est déjà sombre
    expect(modele).toMatch(/<meta name="color-scheme" content="dark"/);
  });

  test("rien n'est chargé à l'ouverture (ni police, ni image) : l'ouverture ne se signale à personne", () => {
    expect(modele).not.toMatch(/<link\b|@import|url\(|src=/i);
  });

  test("un aperçu caché accompagne l'objet dans la liste des emails", () => {
    expect(modele).toMatch(/<div style="display:\s*none[^"]*"[^>]*>[^<]{20,}/);
  });
});
