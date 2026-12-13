import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Envois de fichiers (lot G) : Next.js refuse par défaut tout envoi de plus de 1 Mo à une action serveur, ce qui
  // bloquait les CV de 1 à 4 Mo et bloquerait les photos de 1 à 2 Mo. 4,5 Mo : un CV de 4 Mo avec l'enveloppe du
  // formulaire, et la limite d'un envoi vers une fonction Vercel. Chaque action revérifie la taille de son fichier.
  experimental: {
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  // 19/11 : « Comment ça marche » est fusionnée dans l'accueil ; l'ancienne adresse y mène (liens partagés, favoris)
  async redirects() {
    return [{ source: "/comment-ca-marche", destination: "/accueil#comment-ca-marche", permanent: true }];
  },
  // Faille F-04 (lot E) : en-têtes de sécurité sur toutes les pages. Aucun autre site ne peut afficher Trokéo dans
  // un cadre (clickjacking), le navigateur ne devine pas le type d'un fichier, l'adresse des pages n'est pas
  // transmise aux autres sites, et ni caméra, ni micro, ni position ne peuvent être demandés.
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
