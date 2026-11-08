import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

// D7 : appel quotidien (Vercel Cron, voir vercel.json) qui garde le projet Supabase actif : l'offre gratuite met
// en pause un projet resté 7 jours sans activité. Une seule lecture publique (une annonce ouverte au plus), avec
// la clé publique : rien de privé n'est lu, rien n'est écrit. Si CRON_SECRET est défini dans Vercel, seul l'appel
// de Vercel (qui envoie « Authorization: Bearer <CRON_SECRET> ») est accepté.
const SANS_CACHE = { "Cache-Control": "no-store" };

function autorise(requete: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const recu = Buffer.from(requete.headers.get("authorization") ?? "");
  const attendu = Buffer.from(`Bearer ${secret}`);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export async function GET(requete: Request) {
  // À chaque appel, jamais une réponse préparée à la construction du site
  await connection();
  if (!autorise(requete)) return Response.json({ ok: false }, { status: 401, headers: SANS_CACHE });

  const adresse = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clePublique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!adresse || !clePublique) return Response.json({ ok: false }, { status: 503, headers: SANS_CACHE });
  try {
    const supabase = createClient(adresse, clePublique, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await supabase.from("annonces").select("id").limit(1);
    if (error) return Response.json({ ok: false }, { status: 503, headers: SANS_CACHE });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: SANS_CACHE });
  }
  return Response.json({ ok: true }, { headers: SANS_CACHE });
}
