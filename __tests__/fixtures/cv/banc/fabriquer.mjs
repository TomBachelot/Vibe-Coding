// Fabrique les PDF du banc d'essai de l'IA du CV à partir de corpus.mjs, avec le Chromium de Playwright déjà
// installé (aucune dépendance ajoutée au projet). À relancer seulement si le corpus change :
//   NODE_PATH=$(npm root -g) node __tests__/fixtures/cv/banc/fabriquer.mjs
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CORPUS } from "./corpus.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const dossier = dirname(fileURLToPath(import.meta.url));

const navigateur = await chromium.launch();
const onglet = await navigateur.newPage();
for (const cv of CORPUS) {
  await onglet.setContent(cv.html, { waitUntil: "load" });
  await onglet.pdf({ path: join(dossier, cv.fichier), format: "A4", printBackground: true });
  console.log("fabriqué :", cv.fichier);
}
await navigateur.close();
