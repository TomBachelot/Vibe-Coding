// Thème clair ou sombre, posé sur <html data-theme="clair|sombre"> : la charte (globals.css) en dépend.
// Au premier lancement, il suit le réglage de l'appareil, même si ce réglage change pendant la visite.
// Après un clic sur le bouton soleil/lune, le choix est mémorisé sur l'appareil et l'emporte.
export type Theme = "clair" | "sombre";

const CLE = "trokeo-theme";

// Script posé dans <head> (layout.tsx) : il s'exécute avant le premier affichage, donc sans clignement
// (guide Next.js « Preventing flash before hydration »). Sans JavaScript, la page reste en thème sombre.
export const SCRIPT_THEME = `(function(){var d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: light)");function choix(){try{var t=localStorage.getItem("${CLE}");if(t==="clair"||t==="sombre")return t}catch(e){}return null}function poser(){d.dataset.theme=choix()||(m.matches?"clair":"sombre")}poser();m.addEventListener("change",function(){if(!choix())poser()})})()`;

export function lireTheme(): Theme {
  return document.documentElement.dataset.theme === "clair" ? "clair" : "sombre";
}

export function ecrireTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(CLE, theme);
  } catch {
    // stockage indisponible : le thème choisi reste affiché jusqu'au prochain chargement
  }
}

// Prévient à chaque changement de thème, qu'il vienne du bouton ou du réglage de l'appareil
export function abonnerTheme(prevenir: () => void) {
  const observateur = new MutationObserver(prevenir);
  observateur.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observateur.disconnect();
}
