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
import { FLOTTEMENT, placerOrdinateur, type Place, type PlacesOrdinateur, type Zones } from "./placement3d";

export type Scene3D = {
  pret: Promise<void>;
  mettreEnPause: (pause: boolean) => void;
  arreter: () => void;
};

// Au-delà de 50 ms par image (moins de 20 images par seconde), l'appareil peine : on fige la scène.
const IMAGE_TROP_LENTE_MS = 50;

type Options = { mouvementReduit: boolean; enPause: boolean };
type Pose = { p: [number, number, number]; s: number };

// Un objet qui flotte : son nom (pour le placement sur ordinateur), sa profondeur, sa place sur téléphone
// (absente = caché sur téléphone) et son rythme propre.
type NomObjet = Exclude<keyof PlacesOrdinateur, "piece">;
type Definition = { nom: NomObjet; objet: Object3D; z: number; telephone?: Pose };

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

  // Couleurs lues dans la charte (src/app/globals.css), seule source des couleurs de l'appli
  const style = getComputedStyle(document.documentElement);
  const couleur = (nom: string) => new Color(style.getPropertyValue(`--color-${nom}`).trim());

  // Intensités de la maquette ×π : depuis Three.js r155, l'éclairage est physique (guide de migration)
  const principale = new DirectionalLight(0xffffff, 1.5 * Math.PI);
  principale.position.set(-4, 6, 6);
  const contre = new DirectionalLight(couleur("citron"), 0.8 * Math.PI);
  contre.position.set(6, -2, -3);
  scene.add(principale, contre);

  const M = {
    nacre: new MeshPhysicalMaterial({ color: couleur("3d-nacre"), roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.3, iridescenceIOR: 1.35, sheen: 0.3, sheenColor: couleur("3d-nacre") }),
    sauge: new MeshPhysicalMaterial({ color: couleur("3d-sauge"), roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.45, iridescenceIOR: 1.4 }),
    citron: new MeshPhysicalMaterial({ color: couleur("citron"), roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }),
    profond: new MeshPhysicalMaterial({ color: couleur("3d-profond"), roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    verre: new MeshPhysicalMaterial({ color: couleur("3d-verre"), roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0 }),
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
  const polygone = (points: [number, number][], profondeur: number) =>
    new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: profondeur, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3 }).center();
  const maille = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    return o;
  };

  // La pièce de troc : un disque nacré, deux flèches qui s'échangent
  const creerPiece = () => {
    const g = new Group();
    const R = 1.35;
    const H = 0.36;
    const r = 0.13;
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
    const disque = new Mesh(new LatheGeometry(profil, 96), M.nacre);
    disque.rotation.x = Math.PI / 2;
    g.add(disque);
    const bord = new Mesh(new TorusGeometry(1.08, 0.035, 16, 120), M.sauge);
    bord.position.z = H / 2 + 0.01;
    g.add(bord);
    const fleche: [number, number][] = [[-0.62, -0.08], [0.3, -0.08], [0.3, -0.24], [0.66, 0], [0.3, 0.24], [0.3, 0.08], [-0.62, 0.08]];
    g.add(maille(polygone(fleche, 0.08), M.profond, 0.02, 0.27, H / 2 + 0.06));
    const retour = maille(polygone(fleche, 0.08), M.citron, -0.02, -0.27, H / 2 + 0.06);
    retour.rotation.z = Math.PI;
    g.add(retour);
    return g;
  };

  // Photo : un appareil photo
  const creerAppareilPhoto = () => {
    const g = new Group();
    g.add(maille(dalle(1.6, 1.05, 0.24, 0.5, 0.08), M.nacre));
    g.add(maille(dalle(0.5, 0.28, 0.1, 0.36, 0.05), M.nacre, -0.36, 0.62, 0));
    const fut = maille(new CylinderGeometry(0.38, 0.38, 0.3, 48), M.profond, 0.05, -0.02, 0.38);
    fut.rotation.x = Math.PI / 2;
    g.add(fut);
    g.add(maille(new TorusGeometry(0.38, 0.07, 24, 64), M.sauge, 0.05, -0.02, 0.53));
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
    const base = maille(dalle(1.8, 1.2, 0.12, 0.06, 0.03), M.nacre, 0, -0.55, 0.1);
    base.rotation.x = -Math.PI / 2;
    g.add(base);
    const ecran = new Group();
    ecran.position.set(0, 0, -0.48);
    ecran.rotation.x = -0.22;
    g.add(ecran);
    ecran.add(maille(dalle(1.7, 1.1, 0.12, 0.06, 0.03), M.nacre));
    ecran.add(maille(dalle(1.48, 0.88, 0.08, 0.01, 0.005), M.verre, 0, 0, 0.06));
    const chevron: [number, number][] = [[-0.2, 0], [0.06, 0.26], [0.17, 0.26], [-0.07, 0], [0.17, -0.26], [0.06, -0.26]];
    ecran.add(maille(polygone(chevron, 0.04), M.citron, -0.33, 0, 0.11));
    const chevron2 = maille(polygone(chevron, 0.04), M.citron, 0.33, 0, 0.11);
    chevron2.rotation.y = Math.PI;
    ecran.add(chevron2);
    const barre = maille(new BoxGeometry(0.07, 0.56, 0.05), M.sauge, 0, 0, 0.11);
    barre.rotation.z = -0.35;
    ecran.add(barre);
    return g;
  };

  // Covoiturage : une voiture
  const creerVoiture = () => {
    const g = new Group();
    g.add(maille(dalle(2.0, 0.55, 0.24, 0.9, 0.08), M.nacre));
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
    g.add(maille(dalle(1.2, 1.2, 0.34, 0.3, 0.07), M.nacre));
    g.add(maille(polygone([[-0.2, -0.3], [0.32, 0], [-0.2, 0.3]], 0.1), M.citron, 0.04, 0, 0.26));
    return g;
  };

  const pieceDeTroc = creerPiece();
  scene.add(pieceDeTroc);

  // Sur téléphone : places de la maquette AccueilMobile (pièce remontée, appareil photo et ordinateur écartés).
  // Sur ordinateur : places calculées à partir des vraies zones du texte (placement3d.ts).
  const PIECE_TELEPHONE: Pose = { p: [0, 1.6, 0.5], s: 0.56 };
  const definitions: Definition[] = [
    { nom: "appareilPhoto", objet: creerAppareilPhoto(), z: 0, telephone: { s: 0.48, p: [-1.5, 2.25, 0] } },
    { nom: "cle", objet: creerCle(), z: -0.6, telephone: { s: 0.46, p: [-1.4, -2.0, 0] } },
    { nom: "lecture", objet: creerLecture(), z: -0.6 },
    { nom: "ordinateur", objet: creerOrdinateur(), z: -0.3, telephone: { s: 0.44, p: [1.55, 2.15, -0.3] } },
    { nom: "voiture", objet: creerVoiture(), z: 0.2, telephone: { s: 0.4, p: [1.3, -2.05, 0.2] } },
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

  // Mise en page selon la forme du canvas : portrait = téléphone
  let telephone = false;
  const poses = new Map<Object3D, Pose | undefined>();
  const mettreEnPage = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    telephone = camera.aspect < 1;
    const zones = telephone ? null : mesurerZones();
    const places = zones ? placerOrdinateur(zones) : null;
    poses.set(pieceDeTroc, telephone ? PIECE_TELEPHONE : places ? aProfondeur(places.piece, 0.5) : undefined);
    for (const d of definitions) poses.set(d.objet, telephone ? d.telephone : places ? aProfondeur(places[d.nom], d.z) : undefined);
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
    if (piece) pieceDeTroc.position.set(piece.p[0], piece.p[1] + Math.sin(t * 0.9) * (telephone ? 0.06 : 0.1), piece.p[2]);
    pieceDeTroc.rotation.set(-0.28 + Math.sin(t * 0.5) * 0.06, Math.sin(t * 0.55) * 0.55, 0.16);

    // Flottement : mêmes ampleurs que celles prévues par placement3d.ts (FLOTTEMENT) sur ordinateur
    const ampleurX = telephone ? 0.08 : FLOTTEMENT.x;
    const ampleurY = telephone ? 0.16 : FLOTTEMENT.y;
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
    // Surveillance des 20 premières images (on ignore un retour d'onglet caché, > 1 s)
    if (ecart < 1000 && mesures.length < 20) {
      mesures.push(ecart);
      if (mesures.length === 20 && mesures.reduce((a, b) => a + b, 0) / 20 > IMAGE_TROP_LENTE_MS) {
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

  const redimensionnement = new ResizeObserver(() => {
    mettreEnPage();
    if (pret && !enMarche) dessinerUneFois();
  });
  redimensionnement.observe(canvas);

  const visibilite = new IntersectionObserver(([entree]) => {
    visible = entree.isIntersecting;
    if (visible) demarrer();
    else stopper();
  });
  visibilite.observe(canvas);

  const contextePerdu = () => stopper();
  canvas.addEventListener("webglcontextlost", contextePerdu);

  mettreEnPage();

  // Les places dépendent de la taille réelle du mot : on les recalcule une fois les polices chargées
  // et l'apparition du mot terminée (moins d'une seconde).
  const recaler = () => {
    if (arretee) return;
    mettreEnPage();
    if (pret && !enMarche) dessinerUneFois();
  };
  document.fonts?.ready.then(recaler);
  const recalage = setTimeout(recaler, 1200);

  // Les effets de lumière (shaders) sont préparés sans bloquer la page, puis une image d'essai
  // est chronométrée : trop lente, la scène reste figée ; sinon l'animation démarre.
  const preparation = renderer.compileAsync(scene, camera).then(() => {
    if (arretee) return;
    const debut = performance.now();
    dessinerUneFois();
    tropLent = performance.now() - debut > IMAGE_TROP_LENTE_MS;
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
    arreter() {
      arretee = true;
      clearTimeout(recalage);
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
