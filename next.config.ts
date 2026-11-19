import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // 19/11 : « Comment ça marche » est fusionnée dans l'accueil ; l'ancienne adresse y mène (liens partagés, favoris)
  async redirects() {
    return [{ source: "/comment-ca-marche", destination: "/accueil#comment-ca-marche", permanent: true }];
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
