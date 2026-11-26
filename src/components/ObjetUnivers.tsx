import Image from "next/image";

// Objet 3D d'un univers, rendu une fois en image (public/univers/) : nacré la nuit, rouge laqué le jour (26/11, ta
// demande) — en clair, le blanc nacré ne se détachait pas du fond blanc (contraste des éléments graphiques d'au
// moins 3:1, WCAG 1.4.11). Les deux images sont posées ; la charte n'affiche que celle du thème, et l'image cachée
// n'est pas téléchargée (chargement différé). Décoratif : masqué aux lecteurs d'écran.
export default function ObjetUnivers({ univers, taille, className }: { univers: string; taille: string; className: string }) {
  return (
    <>
      <Image src={`/univers/${univers}.webp`} alt="" aria-hidden="true" width={440} height={440} sizes={taille} className={`${className} objet-nuit`} />
      <Image src={`/univers/jour/${univers}.webp`} alt="" aria-hidden="true" width={440} height={440} sizes={taille} className={`${className} objet-jour`} />
    </>
  );
}
