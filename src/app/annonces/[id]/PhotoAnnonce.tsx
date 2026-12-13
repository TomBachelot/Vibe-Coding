"use client";

import { useActionState, useId, useState } from "react";
import { MESSAGES_PHOTO, PHOTO_MAX_OCTETS, TYPES_PHOTO } from "../../../lib/photo";
import type { EtatPhoto } from "./photo";

type Props = {
  annonce: string;
  aPhoto: boolean;
  deposer: (etat: EtatPhoto, donnees: FormData) => Promise<EtatPhoto>;
  retirer: (donnees: FormData) => Promise<void>;
};

// G5 : ajouter, remplacer ou retirer la photo de mon annonce (facultative). Le navigateur prévient tout de suite
// d'un fichier trop lourd ou d'un mauvais type ; le serveur revérifie tout (octets, taille) et retire la position
// GPS avant la mise en ligne.
export default function PhotoAnnonce({ annonce, aPhoto, deposer, retirer }: Props) {
  const id = useId();
  const [alerte, setAlerte] = useState<string | null>(null);
  const [etat, envoyer, enCours] = useActionState<EtatPhoto, FormData>(
    async (precedent, donnees) => {
      try {
        return await deposer(precedent, donnees);
      } catch (e) {
        // La redirection de réussite passe par ici : on la laisse faire
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
        return { statut: "erreur", message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
      }
    },
    { statut: "repos" },
  );
  const message = alerte ?? (etat.statut === "erreur" ? etat.message : null);

  return (
    <section aria-labelledby={`${id}-titre`} className="photo-annonce">
      <h2 id={`${id}-titre`} className="volet-titre">
        Photo de l’annonce
      </h2>
      <form action={envoyer} className="flex flex-col gap-3">
        <input type="hidden" name="annonce" value={annonce} />
        <label htmlFor={`${id}-fichier`} className="etiquette">
          {aPhoto ? "Remplacer la photo" : "Ajouter une photo (facultatif)"}
        </label>
        <input
          id={`${id}-fichier`}
          type="file"
          name="photo"
          accept={TYPES_PHOTO.join(",")}
          required
          aria-describedby={`${id}-aide${message ? ` ${id}-erreur` : ""}`}
          aria-invalid={Boolean(message)}
          className="champ-fichier"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (!f) return setAlerte(null);
            if (f.size > PHOTO_MAX_OCTETS) setAlerte(MESSAGES_PHOTO.trop);
            else if (f.type && !(TYPES_PHOTO as readonly string[]).includes(f.type)) setAlerte(MESSAGES_PHOTO.format);
            else setAlerte(null);
          }}
        />
        <p id={`${id}-aide`} className="aide-champ">
          JPEG, PNG ou WebP, 2 Mo au plus. Sa position GPS et ses autres informations cachées sont retirées avant la mise en ligne. Jamais de coordonnées sur la photo.
        </p>
        {message ? (
          <p id={`${id}-erreur`} role="alert" className="erreur-champ">
            {message}
          </p>
        ) : null}
        <button type="submit" disabled={enCours || Boolean(alerte)} className="btn btn-contour-feuille self-start">
          {enCours ? "Envoi…" : aPhoto ? "Remplacer" : "Ajouter la photo"}
        </button>
      </form>
      {aPhoto ? (
        <form action={retirer}>
          <input type="hidden" name="annonce" value={annonce} />
          <button type="submit" className="lien-feuille">
            Retirer la photo
          </button>
        </form>
      ) : null}
    </section>
  );
}
