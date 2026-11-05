import { CAMPUS } from "../lib/campus";

// Marque de l'école (05/11) : Trokéo est l'appli d'entraide des étudiants ESP, sur leurs 6 campus en France.

// Petite étiquette à côté du logo, dans l'en-tête de l'appli
export function TagEcole({ className = "" }: { className?: string }) {
  return (
    <span className={`tag-ecole ${className}`} title="ESP, l’école de la communication et du digital">
      ESP
    </span>
  );
}

// Les 6 campus de l'ESP, en ligne fixe (lisible, sans rien qui défile) : sur ordinateur, en bas à gauche de
// l'accueil, à côté du bouton pause ; sur téléphone, sous « Comment ça marche ».
export function CampusEcole({ className = "" }: { className?: string }) {
  return (
    <div className={`campus-ecole ${className}`}>
      <p className="campus-ecole-titre">
        <span className="campus-ecole-nombre">6</span> campus ESP
      </p>
      <ul aria-label="Campus de l’ESP" className="campus-ecole-liste">
        {CAMPUS.map((c) => (
          <li key={c.id}>{c.libelle}</li>
        ))}
      </ul>
    </div>
  );
}
