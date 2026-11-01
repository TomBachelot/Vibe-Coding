"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { MESSAGE_RESEAU } from "../../../lib/activation";
import { reglesMotDePasse } from "../../../lib/inscription";
import type { EtatDemande, EtatNouveau } from "../../../lib/motdepasse";
import DemandeLien from "../../mot-de-passe-oublie/DemandeLien";

type Changer = (etat: EtatNouveau, donnees: FormData) => Promise<EtatNouveau>;
type Demander = (etat: EtatDemande, donnees: FormData) => Promise<EtatDemande>;

// Nouveau mot de passe : le lien de l'email ouvre cette page, et rien ne change avant l'appui sur « Enregistrer »
// (un antivirus de messagerie qui ouvre le lien ne l'utilise pas). Lien expiré ou déjà utilisé : nouveau lien.
export default function NouveauMotDePasse({ tokenHash, changer, demander }: { tokenHash: string | null; changer: Changer; demander: Demander }) {
  const [etat, envoyer, enCours] = useActionState<EtatNouveau, FormData>(
    async (precedent, donnees) => {
      try {
        return await changer(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on l'explique, jamais de page blanche
        return { statut: "saisie", message: MESSAGE_RESEAU };
      }
    },
    tokenHash ? { statut: "saisie" } : { statut: "expire" },
  );
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const id = useId();
  const titre = useRef<HTMLHeadingElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const reponse = useRef(false);

  // Après une réponse du serveur : le curseur va sur le nouveau titre, ou sur le champ refusé
  useEffect(() => {
    if (!reponse.current) {
      reponse.current = true;
      return;
    }
    if (etat.statut === "saisie") {
      if (etat.erreur) champ.current?.focus();
    } else titre.current?.focus();
  }, [etat]);

  if (etat.statut === "change") {
    return (
      <div className="flex flex-col gap-5">
        <h1 ref={titre} tabIndex={-1} className="titre-fiche">
          Ton mot de passe est changé
        </h1>
        <p className="text-base">Tu es connecté avec ton nouveau mot de passe. Par sécurité, tes autres appareils ont été déconnectés.</p>
        <Link href="/" className="btn btn-citron mt-2">
          Aller à l’accueil
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        </Link>
      </div>
    );
  }

  if (etat.statut === "expire") {
    return (
      <DemandeLien
        demander={demander}
        refTitre={titre}
        titre="Ce lien ne marche plus"
        intro="Il a expiré (il est valable 24 heures) ou il a déjà servi. Demande un nouveau lien pour choisir ton mot de passe."
      />
    );
  }

  const regles = reglesMotDePasse(motDePasse);
  const pret = regles.every((r) => r.ok);
  const decrit = [`${id}-regles`, etat.erreur ? `${id}-erreur` : ""].filter(Boolean).join(" ");

  return (
    <form action={envoyer} noValidate className="form-compact">
      <h1 className="titre-fiche titre-compact">Nouveau mot de passe</h1>
      <p className="text-base">Choisis-en un nouveau pour ton compte Trokéo.</p>
      {etat.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {etat.message}
        </p>
      ) : null}
      <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
      <div className="champ-bloc" data-ok={pret}>
        <div className="ligne-libelle">
          <label htmlFor={`${id}-motDePasse`} className="libelle">
            Nouveau mot de passe
          </label>
          <button type="button" aria-pressed={visible} aria-controls={`${id}-motDePasse`} onClick={() => setVisible(!visible)} className="lien-bouton bouton-afficher">
            <IconeOeil barre={visible} />
            Afficher{" "}
            <span className="sr-only">le mot de passe</span>
          </button>
        </div>
        <span className="champ-coche">
          <input
            ref={champ}
            id={`${id}-motDePasse`}
            name="motDePasse"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            aria-invalid={Boolean(etat.erreur)}
            aria-describedby={decrit}
            className="champ"
          />
          <IconeCoche />
        </span>
        <ul id={`${id}-regles`} aria-label="Ton mot de passe contient" className="regles-mdp">
          {regles.map((r) => (
            <li key={r.id} data-ok={r.ok}>
              <IconeRegle ok={r.ok} />
              <span className="sr-only">{r.ok ? "Fait : " : "À faire : "}</span>
              {r.libelle}
            </li>
          ))}
        </ul>
        {etat.erreur ? (
          <p id={`${id}-erreur`} className="erreur-champ">
            <IconeAlerte />
            {etat.erreur}
          </p>
        ) : null}
      </div>
      {/* S'allume quand le mot de passe est bon ; avant, il reste cliquable pour afficher ce qui manque */}
      <button type="submit" disabled={enCours} data-pret={pret} className="btn btn-citron">
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </button>
      <p aria-live="polite" className="sr-only">
        {enCours ? "Enregistrement du mot de passe en cours…" : ""}
      </p>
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

// Coche posée dans le champ, visible quand le mot de passe est bon (décorative : les règles le disent)
function IconeCoche() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="coche-champ">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function IconeRegle({ ok }: { ok: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {ok ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <circle cx="12" cy="12" r="7" />}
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
