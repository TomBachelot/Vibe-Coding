// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// D7 : l'appel quotidien qui garde Supabase actif. Supabase est simulé : on vérifie la lecture (publique,
// sans rien écrire), les réponses, et le secret facultatif de Vercel Cron.
const limit = vi.fn();
const select = vi.fn(() => ({ limit }));
const from = vi.fn(() => ({ select }));
const createClient = vi.fn<(...args: unknown[]) => { from: typeof from }>(() => ({ from }));
vi.mock("@supabase/supabase-js", () => ({ createClient: (...args: unknown[]) => createClient(...args) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

import { GET } from "../src/app/api/garder-actif/route";

const appel = (autorisation?: string) => new Request("https://trokeo.test/api/garder-actif", { headers: autorisation ? { authorization: autorisation } : {} });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://projet.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("CRON_SECRET", "");
  limit.mockResolvedValue({ data: [], error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("garder Supabase actif (D7)", () => {
  test("une seule lecture publique, avec la clé publique, puis « ok » (jamais mis en cache)", async () => {
    const r = await GET(appel());
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(createClient).toHaveBeenCalledWith("https://projet.supabase.co", "sb_publishable_test", expect.anything());
    expect(from).toHaveBeenCalledWith("annonces");
    expect(limit).toHaveBeenCalledWith(1);
  });

  test("base injoignable : réponse 503, sans planter", async () => {
    limit.mockResolvedValueOnce({ data: null, error: { message: "paused" } });
    expect((await GET(appel())).status).toBe(503);
    limit.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await GET(appel())).status).toBe(503);
  });

  test("avec CRON_SECRET : seul l'appel qui porte le secret passe", async () => {
    vi.stubEnv("CRON_SECRET", "secret-de-test-assez-long");
    expect((await GET(appel())).status).toBe(401);
    expect((await GET(appel("Bearer autre-chose"))).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
    expect((await GET(appel("Bearer secret-de-test-assez-long"))).status).toBe(200);
  });

  test("Vercel l'appelle une fois par jour", () => {
    const config = JSON.parse(readFileSync(join(__dirname, "../vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
    expect(config.crons).toEqual([{ path: "/api/garder-actif", schedule: expect.stringMatching(/^\d{1,2} \d{1,2} \* \* \*$/) }]);
  });
});
