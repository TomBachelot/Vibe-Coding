"use client";

import { useId, useState } from "react";

type Props = { numero: string; titre: string; texte: string; details: string[]; rang: number };

// Une étape de « Comment ça marche » (accueil, 19/11, ton choix) : une carte qui se retourne pour montrer le
// détail. À la souris, elle pivote au survol ; au toucher et au clavier, le bouton la retourne (Entrée ou
// Espace), et son état est annoncé (aria-expanded). Le dos n'est lu aux lecteurs d'écran qu'une fois retournée.
// Mouvement réduit : pas de rotation, les faces se remplacent en fondu.
export default function CarteEtape({ numero, titre, texte, details, rang }: Props) {
  const [retournee, setRetournee] = useState(false);
  const id = useId();
  return (
    <li className="ep-etape" style={{ "--rang": rang } as React.CSSProperties}>
      <div className="ep-etape-carte" data-retournee={retournee || undefined}>
        <div className="ep-etape-face ep-etape-recto" aria-hidden={retournee || undefined}>
          <span aria-hidden="true" className="ep-numero">
            {numero}
          </span>
          <h3 className="ep-sous-titre">{titre}</h3>
          <p className="ep-texte">{texte}</p>
          <span aria-hidden="true" className="ep-etape-indice">
            Voir le détail
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </span>
        </div>
        <div id={`${id}-dos`} className="ep-etape-face ep-etape-verso" aria-hidden={!retournee || undefined}>
          <p className="ep-etape-verso-titre">
            <span aria-hidden="true">{numero} · </span>
            {titre}
          </p>
          <ul className="ep-etape-details">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      </div>
      <button type="button" className="ep-etape-bouton" aria-expanded={retournee} aria-controls={`${id}-dos`} onClick={() => setRetournee(!retournee)}>
        <span className="sr-only">{`Détail de l’étape « ${titre} »`}</span>
      </button>
    </li>
  );
}
