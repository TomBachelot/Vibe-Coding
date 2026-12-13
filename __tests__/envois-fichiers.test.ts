// @vitest-environment node
import { describe, expect, test } from "vitest";
import config from "../next.config";
import { CV_TAILLE_MAX } from "../src/lib/cv";
import { PHOTO_MAX_OCTETS } from "../src/lib/photo";

// Lot G : Next.js refuse par défaut tout envoi de plus de 1 Mo à une action serveur. Un CV de 4 Mo et une photo
// de 2 Mo, avec l'enveloppe du formulaire (10 à 20 Ko), doivent passer ; et rester sous la limite de Vercel (4,5 Mo).
const enOctets = (v: string | number | undefined) => {
  if (typeof v === "number") return v;
  const m = /^([\d.]+)\s*(kb|mb)$/i.exec(v ?? "");
  return m ? Number(m[1]) * (m[2].toLowerCase() === "mb" ? 1024 * 1024 : 1024) : 1024 * 1024;
};

describe("taille des envois", () => {
  test("un CV de 4 Mo et une photo de 2 Mo passent, sous la limite de Vercel", () => {
    const limite = enOctets(config.experimental?.serverActions?.bodySizeLimit as string | number | undefined);
    expect(limite).toBeGreaterThanOrEqual(CV_TAILLE_MAX + 20 * 1024);
    expect(limite).toBeGreaterThanOrEqual(PHOTO_MAX_OCTETS + 20 * 1024);
    expect(limite).toBeLessThanOrEqual(4.5 * 1024 * 1024);
  });
});
