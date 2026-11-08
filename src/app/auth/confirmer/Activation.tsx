"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";
import { DOMAINES_ECOLE } from "../../../lib/inscription";
import { MESSAGE_RESEAU, type EtatActivation, type EtatRenvoi } from "../../../lib/activation";

type Activer = (etat: EtatActivation, donnees: FormData) => Promise<EtatActivation>;
type Renvoyer = (etat: EtatRenvoi, donnees: FormData) => Promise<EtatRenvoi>;

// Activation du compte : le lien de l'email ouvre cette page, et rien n'est activé avant l'appui sur le bouton
// (un antivirus de messagerie qui ouvre le lien n'active rien). Lien expiré ou incomplet : on propose un nouvel email.
export default function Activation({ tokenHash, activer, renvoyer }: { tokenHash: string | null; activer: Activer; renvoyer: Renvoyer }) {
  const [etat, envoyer, enCours] = useActionState<EtatActivation, FormData>(
    async (precedent, donnees) => {
      try {
        return await activer(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on l'explique, jamais de page blanche
        return { statut: "attente", message: MESSAGE_RESEAU };
      }
    },
    tokenHash ? { statut: "attente" } : { statut: "expire" },
  );
  const titre = useRef<HTMLHeadingElement>(null);
  const reponse = useRef(false);

  // Après une réponse du serveur, le curseur va sur le nouveau titre (annoncé par les lecteurs d'écran)
  useEffect(() => {
    if (!reponse.current) {
      reponse.current = true;
      return;
    }
    if (etat.statut !== "attente") titre.current?.focus();
  }, [etat]);

  if (etat.statut === "active") {
    return (
      <div className="flex flex-col gap-5">
        <h1 ref={titre} tabIndex={-1} className="titre-fiche">
          Ton compte est activé
        </h1>
        <p className="text-base">Bienvenue sur Trokéo ! Tu peux maintenant proposer ce que tu sais faire et trouver ce dont tu as besoin.</p>
        {/* Lot D (ton choix du 08/11) : l'étape « Tes compétences » suit l'activation ; elle est facultative */}
        <p className="text-base">Dernière étape, facultative : ajoute tes compétences, depuis ton CV ou à la main.</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/profil/competences?bienvenue=1" className="btn btn-citron">
            Ajouter mes compétences
          </Link>
          <Link href="/accueil" className="btn btn-contour-feuille">
            Passer
          </Link>
        </div>
      </div>
    );
  }

  if (etat.statut === "expire") return <Renvoi titre={titre} renvoyer={renvoyer} />;

  return (
    <form action={envoyer} className="flex flex-col gap-5">
      <h1 className="titre-fiche">Active ton compte</h1>
      <p className="text-base">Dernière étape : appuie sur le bouton pour activer ton compte Trokéo.</p>
      {etat.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {etat.message}
        </p>
      ) : null}
      <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
      <button type="submit" disabled={enCours} className="btn btn-citron mt-2">
        {enCours ? "Activation en cours…" : "Activer mon compte"}
      </button>
      <p aria-live="polite" className="sr-only">
        {enCours ? "Activation du compte en cours…" : ""}
      </p>
    </form>
  );
}

function Renvoi({ titre, renvoyer }: { titre: React.RefObject<HTMLHeadingElement | null>; renvoyer: Renvoyer }) {
  const [etat, envoyer, enCours] = useActionState<EtatRenvoi, FormData>(
    async (precedent, donnees) => {
      try {
        return await renvoyer(precedent, donnees);
      } catch {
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
      <h1 ref={titre} tabIndex={-1} className="titre-fiche">
        Ce lien ne marche plus
      </h1>
      <p className="text-base">Il a expiré (il est valable 24 heures) ou il a déjà servi. Si ton compte n’est pas encore actif, demande un nouvel email.</p>
      {saisie?.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {saisie.message}
        </p>
      ) : null}
      <div className="champ-bloc gap-2">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-email`} className="libelle">
            Email
          </label>
          <p id={`${id}-email-aide`} className="aide-champ">
            ton adresse @{DOMAINES_ECOLE[0]} ou @{DOMAINES_ECOLE[1]}
          </p>
        </div>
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
          aria-describedby={[`${id}-email-aide`, saisie?.erreur ? `${id}-email-erreur` : ""].filter(Boolean).join(" ")}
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
        {enCours ? "Envoi en cours…" : "Renvoyer l’email"}
      </button>
      <p role="status" className={etat.statut === "envoye" ? "text-base" : "sr-only"}>
        {enCours ? "Envoi de l’email en cours…" : etat.statut === "envoye" ? etat.message : ""}
      </p>
      <Link href="/" className="lien-feuille self-start">
        Retour à l’accueil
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
