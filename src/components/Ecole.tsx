import { CAMPUS } from "../lib/campus";

// Marque de l'école (05/11) : Trokéo est l'appli d'entraide des étudiants ESP, sur leurs 6 campus en France.

// Signature posée au-dessus du grand mot TROKÉO (accueil, pages du compte)
export function SignatureEcole({ className = "" }: { className?: string }) {
  return (
    <p className={`signature-ecole ${className}`}>
      <span aria-hidden="true" className="signature-point" />
      <span>
        L’entraide des étudiants de l’<strong>ESP</strong>
      </span>
    </p>
  );
}

// Petite étiquette à côté du logo, dans l'en-tête de l'appli
export function TagEcole() {
  return (
    <span className="tag-ecole" title="ESP, l’école de la communication et du digital">
      ESP
    </span>
  );
}

// Bande des 6 campus qui défile (arrêtée si l'appareil demande moins de mouvement). Le texte est lu une seule
// fois par les lecteurs d'écran ; la copie qui sert à la boucle leur est cachée.
export function BandeCampus({ className = "" }: { className?: string }) {
  const noms = CAMPUS.map((c) => c.libelle);
  const ligne = (cachee: boolean) => (
    <span className="bande-campus-ligne" aria-hidden={cachee || undefined}>
      {noms.map((nom) => (
        <span key={nom} className="bande-campus-nom">
          {nom}
          <span aria-hidden="true" className="bande-campus-etoile">
            ✦
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div className={`bande-campus ${className}`}>
      <p className="sr-only">Sur les 6 campus de l’ESP en France : {noms.join(", ")}.</p>
      <div aria-hidden="true" className="bande-campus-piste">
        {ligne(false)}
        {ligne(true)}
      </div>
    </div>
  );
}
