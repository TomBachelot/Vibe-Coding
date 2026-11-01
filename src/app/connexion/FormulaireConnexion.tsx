"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { MESSAGE_RESEAU, type EtatRenvoi } from "../../lib/activation";
import type { ChampsConnexion, EtatConnexion } from "../../lib/connexion";

type Action = (etat: EtatConnexion, donnees: FormData) => Promise<EtatConnexion>;
type Renvoyer = (etat: EtatRenvoi, donnees: FormData) => Promise<EtatRenvoi>;

const ORDRE: (keyof ChampsConnexion)[] = ["email", "motDePasse"];

// Formulaire de connexion (A6), dans la même feuille que l'inscription : messages en français sous chaque champ,
// curseur sur la première erreur. Compte pas encore activé : « Renvoyer l'email » part avec l'adresse saisie.
// Retour d'un changement de mot de passe (A7) : un message le confirme au-dessus du formulaire.
export default function FormulaireConnexion({
  action,
  renvoyer,
  suite,
  motDePasseChange = false,
}: {
  action: Action;
  renvoyer: Renvoyer;
  suite: string;
  motDePasseChange?: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState<EtatConnexion, FormData>(
    async (precedent, donnees) => {
      try {
        return await action(precedent, donnees);
      } catch (e) {
        // La connexion réussie redirige par une exception de Next : elle doit continuer son chemin
        unstable_rethrow(e);
        // Serveur injoignable (réseau coupé) : on garde l'email et on l'explique, jamais de page blanche
        return { statut: "saisie", email: String(donnees.get("email") ?? ""), message: MESSAGE_RESEAU };
      }
    },
    { statut: "saisie" },
  );
  const [renvoi, envoyerRenvoi, renvoiEnCours] = useActionState<EtatRenvoi | null, FormData>(async (precedent, donnees) => {
    try {
      return await renvoyer(precedent ?? { statut: "saisie" }, donnees);
    } catch {
      return { statut: "saisie", message: MESSAGE_RESEAU };
    }
  }, null);
  const [visible, setVisible] = useState(false);
  const id = useId();
  const champs = useRef<Partial<Record<keyof ChampsConnexion, HTMLInputElement | null>>>({});

  // Après une réponse du serveur : le curseur va sur la première erreur
  useEffect(() => {
    const premier = ORDRE.find((nom) => etat.erreurs?.[nom]);
    if (premier) champs.current[premier]?.focus();
  }, [etat]);

  const erreurs = etat.erreurs ?? {};
  const decrit = (nom: keyof ChampsConnexion, ...autres: string[]) => [...autres, erreurs[nom] ? `${id}-${nom}-erreur` : ""].filter(Boolean).join(" ") || undefined;
  const erreur = (nom: keyof ChampsConnexion) =>
    erreurs[nom] ? (
      <p id={`${id}-${nom}-erreur`} className="erreur-champ">
        <IconeAlerte />
        {erreurs[nom]}
      </p>
    ) : null;
  const reponseRenvoi = renvoi ? (renvoi.statut === "envoye" ? renvoi.message : (renvoi.erreur ?? renvoi.message)) : null;

  return (
    <form action={envoyer} noValidate className="form-compact">
      <h1 className="titre-fiche titre-compact">Se connecter</h1>
      <input type="hidden" name="suite" value={suite} />

      {motDePasseChange && !etat.message ? (
        <p role="status" className="message-ok">
          <IconeOk />
          Ton mot de passe est changé : connecte-toi avec le nouveau.
        </p>
      ) : null}

      {etat.message ? (
        <div role="alert" className="message-erreur">
          <IconeAlerte />
          <span>
            {etat.message}
            {etat.nonActive ? (
              <>
                {" "}
                <button type="submit" formAction={envoyerRenvoi} disabled={renvoiEnCours} className="lien-bouton lien-feuille inline font-semibold underline underline-offset-4">
                  Renvoyer l’email
                </button>
              </>
            ) : null}
          </span>
        </div>
      ) : null}
      {reponseRenvoi ? (
        <p role="status" className="text-[15px] text-sur-feuille-doux">
          {reponseRenvoi}
        </p>
      ) : null}

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-email`} className="libelle">
            Email
          </label>
        </div>
        <input
          ref={(e) => {
            champs.current.email = e;
          }}
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={etat.email ?? ""}
          aria-invalid={Boolean(erreurs.email)}
          aria-describedby={decrit("email")}
          className="champ"
        />
        {erreur("email")}
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-motDePasse`} className="libelle">
            Mot de passe
          </label>
          <button type="button" aria-pressed={visible} aria-controls={`${id}-motDePasse`} onClick={() => setVisible(!visible)} className="lien-bouton bouton-afficher">
            <IconeOeil barre={visible} />
            Afficher{" "}
            <span className="sr-only">le mot de passe</span>
          </button>
        </div>
        <input
          ref={(e) => {
            champs.current.motDePasse = e;
          }}
          id={`${id}-motDePasse`}
          name="motDePasse"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={Boolean(erreurs.motDePasse)}
          aria-describedby={decrit("motDePasse")}
          className="champ"
        />
        {erreur("motDePasse")}
        <Link href="/mot-de-passe-oublie" className="lien-feuille lien-oubli">
          Mot de passe oublié ?
        </Link>
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <noscript>
        <p className="message-erreur">Active JavaScript dans ton navigateur pour te connecter.</p>
      </noscript>
      <button type="submit" disabled={enCours} className="btn btn-citron">
        {enCours ? "Connexion en cours…" : "Se connecter"}
        {enCours ? null : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        )}
      </button>
      <p aria-live="polite" className="sr-only">
        {enCours ? "Connexion en cours…" : ""}
      </p>

      <div className="liens-bas">
        <Link href="/inscription" className="lien-feuille">
          Créer mon compte
        </Link>
        <Link href="/confidentialite" className="lien-feuille">
          Confidentialité
        </Link>
      </div>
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

function IconeOk() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-feuille-ok">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function IconeOeil({ barre }: { barre: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {barre ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}
