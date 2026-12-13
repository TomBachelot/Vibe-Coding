"use client";

import { createBrowserClient } from "@supabase/ssr";

// Client Supabase dans le navigateur (F3), seulement pour le temps réel de la conversation : il reçoit les nouveaux
// messages que la RLS lui autorise (les deux participants), avec la session de l'élève. Adresse du projet et clé
// publique seulement (faites pour être vues) ; jamais de clé secrète.
let client: ReturnType<typeof createBrowserClient> | null = null;

export function clientNavigateur() {
  const adresse = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clePublique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!adresse || !clePublique) return null;
  client ??= createBrowserClient(adresse, clePublique);
  return client;
}
