import Image from "next/image";

// Monument du campus (19/11) : modélisé en 3D (design/monuments/rendu.html), rendu une fois en image transparente,
// il sort du haut de la carte. Décoratif : le nom du campus, écrit à côté, suffit aux lecteurs d'écran.
// Le reflet qui traverse la carte au survol vit dans le même décor, coupé par les bords de la carte.
export default function MonumentCampus({ campus }: { campus: string }) {
  return (
    <>
      <span aria-hidden="true" className="tuile-campus-decor" />
      <Image src={`/campus/${campus}.webp`} alt="" aria-hidden="true" width={360} height={432} sizes="120px" className="tuile-campus-monument" />
    </>
  );
}
