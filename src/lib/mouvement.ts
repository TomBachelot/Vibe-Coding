// État « animations en pause », partagé entre les boutons pause et la scène 3D.
// Mémorisé sur l'appareil ; si le stockage est bloqué (navigation privée), il reste en mémoire.
const CLE = "trokeo-pause";
const abonnes = new Set<() => void>();
let memoire = false;

export function lirePause(): boolean {
  try {
    return localStorage.getItem(CLE) === "oui";
  } catch {
    return memoire;
  }
}

// Le CSS de la charte met toutes les animations en pause quand <html data-mouvement="pause">.
export function appliquerPause(pause: boolean) {
  if (pause) document.documentElement.dataset.mouvement = "pause";
  else delete document.documentElement.dataset.mouvement;
}

export function ecrirePause(pause: boolean) {
  memoire = pause;
  try {
    if (pause) localStorage.setItem(CLE, "oui");
    else localStorage.removeItem(CLE);
  } catch {
    // stockage indisponible : on garde l'état en mémoire
  }
  appliquerPause(pause);
  abonnes.forEach((prevenir) => prevenir());
}

export function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  return () => {
    abonnes.delete(prevenir);
  };
}
