// Rend les 6 monuments de rendu.html en images transparentes (public/campus/<campus>.webp), avec le Chromium de Playwright.
// À lancer depuis la racine du dépôt : node design/monuments/rendre.cjs (un petit serveur sert le dépôt le temps du rendu).
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const racine = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript" };
const CAMPUS = [["paris", "#D10014"], ["lyon", "#F4F14C"], ["bordeaux", "#C3A9E3"], ["toulouse", "#B86C08"], ["nantes", "#1F1F1F"], ["lille", "#8457C4"]];
const serveur = http.createServer((q, r) => {
  const f = path.join(racine, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(racine) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(0, async () => {
  const nav = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await nav.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(`http://localhost:${serveur.address().port}/design/monuments/rendu.html`);
  await p.waitForFunction(() => window.pret);
  fs.mkdirSync(path.join(racine, "public/campus"), { recursive: true });
  for (const [nom, couleur] of CAMPUS) {
    // Nacre teintée de la couleur du campus ; accents laqués de la même couleur (Lyon et Nantes : rouge ESP, plus lisible)
    const accent = nom === "lyon" || nom === "nantes" ? "#D10014" : couleur;
    const png = await p.evaluate(([n, t, a]) => window.rendre(n, t, a), [nom, couleur, accent]);
    fs.writeFileSync(path.join(racine, `public/campus/${nom}.webp`), Buffer.from(png.split(",")[1], "base64"));
    console.log(nom);
  }
  await nav.close(); serveur.close();
});
