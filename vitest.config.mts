import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "server-only": fileURLToPath(new URL("./__tests__/outils/server-only.ts", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    // Les tests de la base construisent une base PostgreSQL complète (PGlite) : 5 s ne suffisent plus quand toute
    // la suite tourne en parallèle. Le délai change, jamais ce qui est vérifié.
    testTimeout: 15_000,
  },
});
