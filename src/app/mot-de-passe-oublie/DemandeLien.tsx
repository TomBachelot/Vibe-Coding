"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";
import { MESSAGE_RESEAU } from "../../lib/activation";
import type { EtatDemande } from "../../lib/motdepasse";

type Demander = (etat: EtatDemande, donnees: FormData) => Promise<EtatDemande>;

// Demande du lien « mot de passe oublié » : une adresse de l'école, et toujours la même réponse. Sert aussi
// quand le lien de l'email ne marche plus (titre et texte changés, curseur sur le titre).
export default function DemandeLien({
  demander,
  titre = "Mot de passe oublié",
  intro = "Indique ton adresse de l’école : on t’envoie un lien pour choisir un nouveau mot de passe.",
  refTitre,
}: {
  demander: Demander;
  titre?: string;
  intro?: string;
  refTitre?: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [etat, envoyer, enCours] = useActionState<EtatDemande, FormData>(
    async (precedent, donnees) => {
      try {
        return await demander(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on l'explique, jamais de page blanche
        return { statut: "saisie", email: String(donnees.get("email") ?? ""), message: MESSAGE_RESEAU };
      }
    },
    { statut: "saisie" },
  );
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const saisie = etat.statut === "saisie" ? etat : undefined;

  // Adresse refusée : le curseur revient sur le champ
  useEffect(() => {
    if (saisie?.erreur) champ.current?.focus();
  }, [saisie]);

  return (
    <form action={envoyer} noValidate className="flex flex-col gap-5">
      <h1 ref={refTitre} tabIndex={refTitre ? -1 : undefined} className="titre-fiche">
        {titre}
      </h1>
      <p className="text-base">{intro}</p>
      {saisie?.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {saisie.message}
        </p>
      ) : null}
      <div className="champ-bloc gap-2">
        <label htmlFor={`${id}-email`} className="libelle">
          Email
        </label>
        <input
          ref={champ}
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={saisie?.email ?? ""}
          aria-invalid={Boolean(saisie?.erreur)}
          aria-describedby={saisie?.erreur ? `${id}-email-erreur` : undefined}
          className="champ"
        />
        {saisie?.erreur ? (
          <p id={`${id}-email-erreur`} className="erreur-champ">
            <IconeAlerte />
            {saisie.erreur}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={enCours} className="btn btn-citron mt-2">
        {enCours ? "Envoi en cours…" : "Recevoir le lien"}
        {enCours ? null : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        )}
      </button>
      <p role="status" className={etat.statut === "envoye" ? "text-base" : "sr-only"}>
        {enCours ? "Envoi du lien en cours…" : etat.statut === "envoye" ? etat.message : ""}
      </p>
      <Link href="/connexion" className="lien-feuille self-start">
        Retour à la connexion
      </Link>
    </form>
  );
}

function IconeAlerte() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5" />
      <path d="M12 16.5h.01" />
    </svg>
  );
}
