// Petite scène 3D des pages de l'appli : un ou quelques objets de Trokéo (aperçu d'annonce, fiche, décor).
// Chargée à part (import dynamique dans Objets3D) ; mêmes formes et matériaux que l'accueil (objets3d.ts).
import { ACESFilmicToneMapping, Color, DirectionalLight, Group, Mesh, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { creerAppareilPhoto, creerBulle, creerCle, creerLecture, creerMateriaux, creerOrdinateur, creerPiece, creerVoiture, type Materiaux } from "./objets3d";
import { DUREE_ANIMATION, etatAnime, type NomObjet, type ObjetPlace } from "./objets-noms";

export type SceneObjets = { pret: Promise<void>; remplacer: (objets: ObjetPlace[]) => void; changerCouleurs: () => void; arreter: () => void };
type Options = { objets: ObjetPlace[]; statique: boolean };

const FABRIQUES: Record<NomObjet, (M: Materiaux) => Group> = {
  piece: creerPiece,
  appareilPhoto: creerAppareilPhoto,
  lecture: creerLecture,
  ordinateur: creerOrdinateur,
  bulle: creerBulle,
  cle: creerCle,
  voiture: creerVoiture,
};
// Largeur naturelle des objets (unités de la scène), pour qu'une même « taille » donne des objets comparables
const LARGEUR = 2;

export function demarrerObjets(canvas: HTMLCanvasElement, { objets, statique }: Options): SceneObjets {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const salle = new RoomEnvironment();
  const environnement = pmrem.fromScene(salle, 0.04).texture;
  salle.dispose();
  scene.environment = environnement;

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  // Couleurs lues dans la charte par leur nom entier (Tailwind ne publie que les noms qu'il trouve dans le code)
  const style = getComputedStyle(document.documentElement);
  const couleur = (variable: string) => new Color(style.getPropertyValue(variable).trim());
  const principale = new DirectionalLight(0xffffff, 1.5 * Math.PI);
  principale.position.set(-4, 6, 6);
  const contre = new DirectionalLight(couleur("--color-citron"), 0.8 * Math.PI);
  contre.position.set(6, -2, -3);
  scene.add(principale, contre);

  const M = creerMateriaux({
    nacre: couleur("--color-3d-nacre"),
    sauge: couleur("--color-3d-sauge"),
    corps: couleur("--color-3d-corps"),
    accent: couleur("--color-3d-accent"),
    citron: couleur("--color-citron"),
    profond: couleur("--color-3d-profond"),
    verre: couleur("--color-3d-verre"),
  });

  let poses: { objet: Group; place: ObjetPlace; rang: number }[] = [];
  let debutAnimation = performance.now();
  const demiHauteur = () => camera.position.z * Math.tan(((camera.fov / 2) * Math.PI) / 180);

  const vider = () => {
    for (const { objet } of poses) {
      scene.remove(objet);
      objet.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    }
    poses = [];
  };
  const placer = (liste: ObjetPlace[]) => {
    vider();
    poses = liste.map((place, rang) => {
      const objet = FABRIQUES[place.nom](M);
      scene.add(objet);
      return { objet, place, rang };
    });
    debutAnimation = performance.now();
  };

  // Suivi du pointeur : les objets se tournent un peu vers lui (jamais en mouvement réduit ou en pause)
  const pointeur = { x: 0, y: 0 };
  const regard = { x: 0, y: 0 };
  const suivre = (e: PointerEvent) => {
    pointeur.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointeur.y = (e.clientY / window.innerHeight) * 2 - 1;
    reveiller();
  };
  if (!statique) window.addEventListener("pointermove", suivre);

  const dessiner = (maintenant: number) => {
    const t = (maintenant - debutAnimation) / 1000;
    regard.x += (pointeur.x * 0.5 - regard.x) * 0.08;
    regard.y += (pointeur.y * 0.35 - regard.y) * 0.08;
    const h = demiHauteur();
    const l = h * camera.aspect;
    for (const { objet, place, rang } of poses) {
      const etat = etatAnime(t, rang, statique);
      const s = ((place.taille * 2 * h) / LARGEUR) * etat.echelle;
      objet.scale.setScalar(Math.max(s, 0.0001));
      objet.position.set(place.x * l, place.y * h + etat.dy, 0);
      objet.rotation.set(-0.22 + regard.y, (rang % 2 ? -0.5 : 0.5) + (place.angle ?? 0) + etat.angle + regard.x, 0.06);
    }
    renderer.render(scene, camera);
  };

  // Boucle : elle tourne pendant l'animation d'entrée (moins de 5 s) et tant que le pointeur bouge, puis s'arrête
  let boucle = 0;
  let enMarche = false;
  let calmeJusqua = 0;
  let pret = false;
  let arretee = false;
  const image = (maintenant: number) => {
    dessiner(maintenant);
    const animation = !statique && (maintenant - debutAnimation) / 1000 < DUREE_ANIMATION;
    const regardBouge = Math.abs(pointeur.x * 0.5 - regard.x) + Math.abs(pointeur.y * 0.35 - regard.y) > 0.002;
    if (animation || regardBouge || maintenant < calmeJusqua) boucle = requestAnimationFrame(image);
    else enMarche = false;
  };
  function reveiller() {
    if (!pret || arretee) return;
    calmeJusqua = performance.now() + 300;
    if (!enMarche) {
      enMarche = true;
      boucle = requestAnimationFrame(image);
    }
  }

  let taille = "";
  const redimensionner = () => {
    const w = canvas.clientWidth;
    const hauteur = canvas.clientHeight;
    if (!w || !hauteur || `${w}x${hauteur}` === taille) return;
    taille = `${w}x${hauteur}`;
    renderer.setSize(w, hauteur, false);
    camera.aspect = w / hauteur;
    camera.updateProjectionMatrix();
    if (pret) dessiner(performance.now());
  };
  const observateur = new ResizeObserver(redimensionner);
  observateur.observe(canvas);
  redimensionner();
  placer(objets);

  const preparation = renderer.compileAsync(scene, camera).then(() => {
    if (arretee) return;
    pret = true;
    debutAnimation = performance.now();
    dessiner(debutAnimation);
    if (!statique) reveiller();
  });

  return {
    pret: preparation,
    remplacer(liste) {
      placer(liste);
      if (!pret) return;
      if (statique) dessiner(performance.now());
      else reveiller();
    },
    changerCouleurs() {
      const corps = couleur("--color-3d-corps");
      M.corps.color.copy(corps);
      M.corps.sheenColor.copy(corps);
      M.accent.color.copy(couleur("--color-3d-accent"));
      if (pret && !enMarche) dessiner(performance.now());
    },
    arreter() {
      arretee = true;
      cancelAnimationFrame(boucle);
      observateur.disconnect();
      window.removeEventListener("pointermove", suivre);
      vider();
      Object.values(M).forEach((m) => m.dispose());
      environnement.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
