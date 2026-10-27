// Scène 3D de l'accueil : la pièce de troc et un objet par catégorie (maquettes Main et AccueilMobile).
// Chargée à part (import dynamique dans Fond3D) : elle ne retarde jamais l'affichage de la page.
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  type BufferGeometry,
  type Material,
  type Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PIECE } from "./piece";
import { IMAGES_DE_CHAUFFE, IMAGES_MESUREES, doitFiger, essaiTropLent, tailleDeDessin, texteEnPlace, type Taille } from "./rendu3d";
import {
  BALANCEMENT_PIECE,
  FLOTTEMENT,
  FLOTTEMENT_TELEPHONE,
  PLACES_TELEPHONE,
  PROFONDEURS_TELEPHONE,
  enPortrait,
  placerOrdinateur,
  placerTelephone,
  type Place,
  type PlacesOrdinateur,
  type Pose,
  type Zones,
} from "./placement3d";

export type Scene3D = {
  pret: Promise<void>;
  mettreEnPause: (pause: boolean) => void;
  changerCouleurs: () => void;
  arreter: () => void;
};

type Options = { mouvementReduit: boolean; enPause: boolean };

// Un objet qui flotte : son nom (pour ses places, voir placement3d.ts) et sa profondeur sur ordinateur
type NomObjet = Exclude<keyof PlacesOrdinateur, "piece">;
type Definition = { nom: NomObjet; objet: Object3D; z: number };

export function demarrerScene(canvas: HTMLCanvasElement, { mouvementReduit, enPause }: Options): Scene3D {
  // failIfMajorPerformanceCaveat : refus si l'appareil n'a qu'un rendu logiciel (sans carte graphique)
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const piece = new RoomEnvironment();
  const environnement = pmrem.fromScene(piece, 0.04).texture;
  piece.dispose();
  scene.environment = environnement;

  const camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  // Couleurs lues dans la charte (src/app/globals.css), seule source des couleurs de l'appli.
  // Noms écrits en entier : Tailwind ne publie une couleur de la charte que s'il trouve son nom dans le code.
  const style = getComputedStyle(document.documentElement);
  const couleur = (variable: string) => new Color(style.getPropertyValue(variable).trim());

  // Intensités de la maquette ×π : depuis Three.js r155, l'éclairage est physique (guide de migration)
  const principale = new DirectionalLight(0xffffff, 1.5 * Math.PI);
  principale.position.set(-4, 6, 6);
  const contre = new DirectionalLight(couleur("--color-citron"), 0.8 * Math.PI);
  contre.position.set(6, -2, -3);
  scene.add(principale, contre);

  const finitionNacre = { roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.3, iridescenceIOR: 1.35, sheen: 0.3 };
  const finitionSauge = { roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.45, iridescenceIOR: 1.4 };
  const M = {
    // Nacre et sauge de la pièce de troc : les mêmes dans les deux thèmes
    nacre: new MeshPhysicalMaterial({ ...finitionNacre, color: couleur("--color-3d-nacre"), sheenColor: couleur("--color-3d-nacre") }),
    sauge: new MeshPhysicalMaterial({ ...finitionSauge, color: couleur("--color-3d-sauge") }),
    // Corps et accents des autres objets : nacre et sauge en sombre, vert et nacre en clair (changerCouleurs)
    corps: new MeshPhysicalMaterial({ ...finitionNacre, color: couleur("--color-3d-corps"), sheenColor: couleur("--color-3d-corps") }),
    accent: new MeshPhysicalMaterial({ ...finitionSauge, color: couleur("--color-3d-accent") }),
    citron: new MeshPhysicalMaterial({ color: couleur("--color-citron"), roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }),
    profond: new MeshPhysicalMaterial({ color: couleur("--color-3d-profond"), roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    verre: new MeshPhysicalMaterial({ color: couleur("--color-3d-verre"), roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0 }),
    // Laque vert profond de la pièce de troc : vernis brillant et léger irisé
    laque: new MeshPhysicalMaterial({ color: couleur("--color-3d-profond"), roughness: 0.12, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.25, iridescenceIOR: 1.3 }),
  };

  // Formes de base
  const rectangleArrondi = (w: number, h: number, r: number) => {
    const s = new Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const dalle = (w: number, h: number, r: number, profondeur: number, biseau: number) =>
    new ExtrudeGeometry(rectangleArrondi(w, h, r), { depth: profondeur, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 4, curveSegments: 18 }).center();
  const polygone = (points: [number, number][], profondeur: number, biseau = 0.025) =>
    new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: profondeur, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 3 }).center();
  const maille = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    return o;
  };

  // La pièce de troc, logo de l'appli (mesures partagées avec le favicon, piece.ts) : un disque en vert profond
  // laqué, seul objet foncé parmi les objets nacrés, un filet sauge, une flèche blanche et une flèche sauge
  const creerPiece = () => {
    const g = new Group();
    const { rayon: R, epaisseur: H, arrondi: r } = PIECE;
    const profil = [new Vector2(0, -H / 2), new Vector2(R - r, -H / 2)];
    for (let i = 1; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
      profil.push(new Vector2(R - r + r * Math.cos(a), -H / 2 + r + r * Math.sin(a)));
    }
    for (let i = 1; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      profil.push(new Vector2(R - r + r * Math.cos(a), H / 2 - r + r * Math.sin(a)));
    }
    profil.push(new Vector2(0, H / 2));
    const disque = new Mesh(new LatheGeometry(profil, 96), M.laque);
    disque.rotation.x = Math.PI / 2;
    g.add(disque);
    const bord = new Mesh(new TorusGeometry(PIECE.rayonFilet, PIECE.epaisseurFilet, 16, 120), M.sauge);
    bord.position.z = H / 2 + 0.01;
    g.add(bord);
    // polygone() recentre la flèche sur sa boîte : on la décale d'autant pour garder ses vrais points
    const xs = PIECE.fleche.map(([x]) => x);
    const dx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const dy = PIECE.hauteurFleches;
    g.add(maille(polygone(PIECE.fleche, 0.08, PIECE.biseauFleche), M.nacre, dx, dy, H / 2 + 0.06));
    const retour = maille(polygone(PIECE.fleche, 0.08, PIECE.biseauFleche), M.sauge, -dx, -dy, H / 2 + 0.06);
    retour.rotation.z = Math.PI;
    g.add(retour);
    return g;
  };

  // Photo : un appareil photo
  const creerAppareilPhoto = () => {
    const g = new Group();
    g.add(maille(dalle(1.6, 1.05, 0.24, 0.5, 0.08), M.corps));
    g.add(maille(dalle(0.5, 0.28, 0.1, 0.36, 0.05), M.corps, -0.36, 0.62, 0));
    const fut = maille(new CylinderGeometry(0.38, 0.38, 0.3, 48), M.profond, 0.05, -0.02, 0.38);
    fut.rotation.x = Math.PI / 2;
    g.add(fut);
    g.add(maille(new TorusGeometry(0.38, 0.07, 24, 64), M.accent, 0.05, -0.02, 0.53));
    const objectif = maille(new SphereGeometry(0.31, 48, 48), M.verre, 0.05, -0.02, 0.5);
    objectif.scale.z = 0.4;
    g.add(objectif);
    g.add(maille(new SphereGeometry(0.08, 24, 24), M.citron, 0.56, 0.33, 0.33));
    return g;
  };

  // Logement/coloc : une clé
  const creerCle = () => {
    const g = new Group();
    g.add(maille(new TorusGeometry(0.34, 0.12, 32, 80), M.citron, -0.55, 0, 0));
    const tige = maille(new CylinderGeometry(0.09, 0.09, 1.1, 32), M.citron, 0.32, 0, 0);
    tige.rotation.z = Math.PI / 2;
    g.add(tige);
    g.add(maille(new BoxGeometry(0.11, 0.26, 0.14), M.citron, 0.62, -0.16, 0));
    g.add(maille(new BoxGeometry(0.11, 0.18, 0.14), M.citron, 0.82, -0.12, 0));
    return g;
  };

  // Dev : un ordinateur portable
  const creerOrdinateur = () => {
    const g = new Group();
    const base = maille(dalle(1.8, 1.2, 0.12, 0.06, 0.03), M.corps, 0, -0.55, 0.1);
    base.rotation.x = -Math.PI / 2;
    g.add(base);
    const ecran = new Group();
    ecran.position.set(0, 0, -0.48);
    ecran.rotation.x = -0.22;
    g.add(ecran);
    ecran.add(maille(dalle(1.7, 1.1, 0.12, 0.06, 0.03), M.corps));
    ecran.add(maille(dalle(1.48, 0.88, 0.08, 0.01, 0.005), M.verre, 0, 0, 0.06));
    const chevron: [number, number][] = [[-0.2, 0], [0.06, 0.26], [0.17, 0.26], [-0.07, 0], [0.17, -0.26], [0.06, -0.26]];
    ecran.add(maille(polygone(chevron, 0.04), M.citron, -0.33, 0, 0.11));
    const chevron2 = maille(polygone(chevron, 0.04), M.citron, 0.33, 0, 0.11);
    chevron2.rotation.y = Math.PI;
    ecran.add(chevron2);
    const barre = maille(new BoxGeometry(0.07, 0.56, 0.05), M.accent, 0, 0, 0.11);
    barre.rotation.z = -0.35;
    ecran.add(barre);
    return g;
  };

  // Covoiturage : une voiture
  const creerVoiture = () => {
    const g = new Group();
    g.add(maille(dalle(2.0, 0.55, 0.24, 0.9, 0.08), M.corps));
    g.add(maille(dalle(1.1, 0.5, 0.22, 0.74, 0.06), M.verre, -0.12, 0.46, 0));
    for (const [x, z] of [[-0.62, 0.48], [0.62, 0.48], [-0.62, -0.48], [0.62, -0.48]]) {
      const roue = maille(new CylinderGeometry(0.25, 0.25, 0.2, 40), M.profond, x, -0.32, z);
      roue.rotation.x = Math.PI / 2;
      g.add(roue);
    }
    g.add(maille(new SphereGeometry(0.09, 24, 24), M.citron, 1.04, 0.02, 0.3));
    g.add(maille(new SphereGeometry(0.09, 24, 24), M.citron, 1.04, 0.02, -0.3));
    return g;
  };

  // Vidéo : un bouton lecture
  const creerLecture = () => {
    const g = new Group();
    g.add(maille(dalle(1.2, 1.2, 0.34, 0.3, 0.07), M.corps));
    g.add(maille(polygone([[-0.2, -0.3], [0.32, 0], [-0.2, 0.3]], 0.1), M.citron, 0.04, 0, 0.26));
    return g;
  };

  const pieceDeTroc = creerPiece();
  scene.add(pieceDeTroc);

  // Places calculées à partir des vraies zones du texte : en portrait (placerTelephone) ou sur ordinateur.
  const definitions: Definition[] = [
    { nom: "appareilPhoto", objet: creerAppareilPhoto(), z: 0 },
    { nom: "cle", objet: creerCle(), z: -0.6 },
    { nom: "lecture", objet: creerLecture(), z: -0.6 },
    { nom: "ordinateur", objet: creerOrdinateur(), z: -0.3 },
    { nom: "voiture", objet: creerVoiture(), z: 0.2 },
  ];
  const flottants = definitions.map((d, i) => ({ objet: d.objet, phase: i * 1.1, vitesse: 0.45 + 0.12 * (i % 3), rx: 0.25 * Math.sin(i), ry: (i % 2 ? -1 : 1) * 0.5 }));
  for (const d of definitions) scene.add(d.objet);

  // Zones du mot, de l'accroche et des boutons, en unités de la scène (plan z = 0, y vers le haut)
  const mesurerZones = (): Zones | null => {
    const c = canvas.getBoundingClientRect();
    const mot = document.querySelector(".mot-geant")?.getBoundingClientRect();
    const accroche = document.querySelector(".accroche")?.getBoundingClientRect();
    const boutons = [...document.querySelectorAll("main .btn-citron, main .btn-contour")].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0);
    if (!mot || !accroche || boutons.length === 0 || c.height === 0) return null;
    const u = (2 * camera.position.z * Math.tan(((camera.fov / 2) * Math.PI) / 180)) / c.height;
    const cx = c.left + c.width / 2;
    const cy = c.top + c.height / 2;
    const boite = (r: { left: number; right: number; top: number; bottom: number }) => ({ gauche: (r.left - cx) * u, droite: (r.right - cx) * u, haut: -(r.top - cy) * u, bas: -(r.bottom - cy) * u });
    const actions = {
      left: Math.min(...boutons.map((r) => r.left)),
      right: Math.max(...boutons.map((r) => r.right)),
      top: Math.min(...boutons.map((r) => r.top)),
      bottom: Math.max(...boutons.map((r) => r.bottom)),
    };
    return { mot: boite(mot), accroche: boite(accroche), actions: boite(actions), demiLargeur: (c.width / 2) * u, demiHauteur: (c.height / 2) * u };
  };

  // Une place calculée au plan z = 0 est ramenée à la profondeur de l'objet (perspective de la caméra)
  const aProfondeur = (place: Place, z: number): Pose => {
    const r = (camera.position.z - z) / camera.position.z;
    return { p: [place.x * r, place.y * r, z], s: place.s * r };
  };

  // Disposition en portrait (téléphone, tablette en portrait) ou d'ordinateur : voir enPortrait (placement3d.ts).
  // Le téléphone se reconnaît à la mise en page de l'accueil (48rem), jamais à la seule forme du canvas.
  let telephone = false;
  const ecranOrdinateur = window.matchMedia("(min-width: 48rem)");
  const poses = new Map<Object3D, Pose | undefined>();
  let taille: Taille | null = null;
  const mettreEnPage = () => {
    // Taille de dessin changée seulement si elle change vraiment : sinon le canvas s'efface (clignement)
    const nouvelle = tailleDeDessin(canvas.clientWidth, canvas.clientHeight, taille);
    if (nouvelle) {
      taille = nouvelle;
      renderer.setSize(nouvelle.largeur, nouvelle.hauteur, false);
      camera.aspect = nouvelle.largeur / nouvelle.hauteur;
      camera.updateProjectionMatrix();
    }
    telephone = enPortrait(ecranOrdinateur.matches, camera.aspect);
    const zones = mesurerZones();
    if (telephone) {
      // Sans zones mesurées, les places validées de la maquette ; le bouton lecture est caché
      const places = zones ? placerTelephone(zones) : null;
      poses.set(pieceDeTroc, places ? aProfondeur(places.piece, PROFONDEURS_TELEPHONE.piece) : PLACES_TELEPHONE.piece);
      for (const d of definitions) {
        const nom = d.nom === "lecture" ? null : d.nom;
        poses.set(d.objet, !nom ? undefined : places ? aProfondeur(places[nom], PROFONDEURS_TELEPHONE[nom]) : PLACES_TELEPHONE[nom]);
      }
    } else {
      const places = zones ? placerOrdinateur(zones) : null;
      poses.set(pieceDeTroc, places ? aProfondeur(places.piece, 0.5) : undefined);
      for (const d of definitions) {
        const place = places?.[d.nom];
        poses.set(d.objet, place ? aProfondeur(place, d.z) : undefined);
      }
    }
    for (const [objet, pose] of poses) {
      objet.visible = pose !== undefined;
      if (pose) objet.scale.setScalar(pose.s);
    }
  };

  // Suivi de la souris sur ordinateur (jamais si l'appareil demande moins de mouvement)
  const souris = { x: 0, y: 0 };
  const regard = { x: 0, y: 0 };
  const suivreSouris = (e: PointerEvent) => {
    souris.x = (e.clientX / window.innerWidth) * 2 - 1;
    souris.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!mouvementReduit) window.addEventListener("pointermove", suivreSouris);

  const poser = (t: number) => {
    const suivi = !telephone && !mouvementReduit;
    regard.x += ((suivi ? souris.x * 0.8 : 0) - regard.x) * 0.05;
    regard.y += ((suivi ? -souris.y * 0.5 : 0) - regard.y) * 0.05;
    camera.position.set(regard.x, regard.y, 10);
    camera.lookAt(0, 0, 0);

    const piece = poses.get(pieceDeTroc);
    if (piece) pieceDeTroc.position.set(piece.p[0], piece.p[1] + Math.sin(t * 0.9) * (telephone ? BALANCEMENT_PIECE.telephone : BALANCEMENT_PIECE.ordinateur), piece.p[2]);
    pieceDeTroc.rotation.set(-0.28 + Math.sin(t * 0.5) * 0.06, Math.sin(t * 0.55) * 0.55, 0.16);

    // Flottement : mêmes ampleurs que celles prévues par placement3d.ts
    const ampleurX = telephone ? FLOTTEMENT_TELEPHONE.x : FLOTTEMENT.x;
    const ampleurY = telephone ? FLOTTEMENT_TELEPHONE.y : FLOTTEMENT.y;
    for (const f of flottants) {
      const pose = poses.get(f.objet);
      if (!pose) continue;
      const [x, y, z] = pose.p;
      f.objet.position.set(x + Math.sin(t * f.vitesse + f.phase) * ampleurX, y + Math.sin(t * f.vitesse * 1.2 + f.phase) * ampleurY, z);
      f.objet.rotation.set(f.rx + Math.sin(t * 0.4 + f.phase) * 0.25, f.ry + Math.sin(t * 0.35 + f.phase) * 0.45, Math.sin(t * 0.3 + f.phase) * 0.12);
    }
  };

  // Boucle d'animation : elle tourne seulement si rien ne l'empêche
  // (pause, mouvement réduit, hors écran, appareil qui peine).
  let temps = 0;
  let dernier = 0;
  let boucle = 0;
  let enMarche = false;
  let enPauseActuelle = enPause;
  let visible = true;
  let tropLent = false;
  let pret = false;
  let arretee = false;
  const mesures: number[] = [];

  const image = (maintenant: number) => {
    const ecart = maintenant - dernier;
    temps += Math.min(ecart / 1000, 0.1);
    dernier = maintenant;
    poser(temps);
    renderer.render(scene, camera);
    // Surveillance du début jusqu'à la décision (on ignore un retour d'onglet caché, > 1 s) : voir rendu3d.ts
    if (ecart < 1000 && mesures.length < IMAGES_DE_CHAUFFE + IMAGES_MESUREES) {
      mesures.push(ecart);
      if (doitFiger(mesures)) {
        tropLent = true;
        stopper();
        return;
      }
    }
    boucle = requestAnimationFrame(image);
  };
  const demarrer = () => {
    if (!pret || enMarche || mouvementReduit || enPauseActuelle || !visible || tropLent) return;
    enMarche = true;
    dernier = performance.now();
    boucle = requestAnimationFrame(image);
  };
  const stopper = () => {
    enMarche = false;
    cancelAnimationFrame(boucle);
  };
  const dessinerUneFois = () => {
    poser(temps);
    renderer.render(scene, camera);
  };

  // La mise en page suit la taille du canvas et celle du mot (police chargée, écran changé). Après chaque
  // mise en page, la scène est redessinée aussitôt, même si l'animation tourne : jamais d'image vide (clignement).
  const redimensionnement = new ResizeObserver(() => {
    mettreEnPage();
    if (pret) dessinerUneFois();
  });
  redimensionnement.observe(canvas);
  const motGeant = document.querySelector(".mot-geant");
  if (motGeant) redimensionnement.observe(motGeant);

  const visibilite = new IntersectionObserver(([entree]) => {
    visible = entree.isIntersecting;
    if (visible) demarrer();
    else stopper();
  });
  visibilite.observe(canvas);

  const contextePerdu = () => stopper();
  canvas.addEventListener("webglcontextlost", contextePerdu);

  mettreEnPage();

  // Les effets de lumière (shaders) sont préparés sans bloquer la page. Les objets ne sont placés et montrés
  // qu'une fois le texte à sa place définitive (rendu3d.ts) : ils apparaissent directement au bon endroit.
  // Puis une image d'essai est chronométrée : très lente, la scène reste figée ; sinon l'animation démarre.
  const preparation = Promise.all([renderer.compileAsync(scene, camera), texteEnPlace(document)]).then(() => {
    if (arretee) return;
    mettreEnPage();
    const debut = performance.now();
    dessinerUneFois();
    tropLent = essaiTropLent(performance.now() - debut);
    pret = true;
    demarrer();
  });

  return {
    pret: preparation,
    mettreEnPause(pause) {
      enPauseActuelle = pause;
      if (pause) stopper();
      else demarrer();
    },
    // Thème changé : les objets prennent les couleurs du nouveau thème, sans reconstruire la scène.
    // Animée, l'image suivante les montre ; figée, la scène est redessinée une fois (jamais d'image vide).
    changerCouleurs() {
      const corps = couleur("--color-3d-corps");
      M.corps.color.copy(corps);
      M.corps.sheenColor.copy(corps);
      M.accent.color.copy(couleur("--color-3d-accent"));
      if (pret && !enMarche) dessinerUneFois();
    },
    arreter() {
      arretee = true;
      stopper();
      redimensionnement.disconnect();
      visibilite.disconnect();
      window.removeEventListener("pointermove", suivreSouris);
      canvas.removeEventListener("webglcontextlost", contextePerdu);
      scene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      Object.values(M).forEach((m) => m.dispose());
      environnement.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
