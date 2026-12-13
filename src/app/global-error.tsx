"use client";

import "./globals.css";

// Dernier filet (H3) : si même le cadre de la page plante, Next remplace tout le document par celui-ci, avec la
// charte importée ici (Next ne garde pas le layout) : couleurs du thème sombre, contraste supérieur à 4,5:1.
export default function ErreurGlobale({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--color-fond-bas)", color: "var(--color-sur-fond)", fontFamily: "system-ui, sans-serif", padding: 24 }}>
        <title>Trokéo — indisponible</title>
        <main role="alert" style={{ maxWidth: 480, display: "flex", flexDirection: "column", gap: 16 }}>
          <h1 style={{ fontSize: 32, lineHeight: 1.1, margin: 0 }}>Trokéo ne répond pas</h1>
          <p style={{ margin: 0, color: "var(--color-sur-fond-doux)", lineHeight: 1.5 }}>La connexion a peut-être coupé. Rien de ce que tu as enregistré n’est perdu.</p>
          <button type="button" onClick={() => retry()} style={{ alignSelf: "flex-start", font: "inherit", fontWeight: 600, padding: "12px 22px", borderRadius: 999, border: 0, background: "var(--color-citron)", color: "var(--color-encre)", cursor: "pointer" }}>
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
