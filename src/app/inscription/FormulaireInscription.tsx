"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { DOMAINE_ECOLE, reglesMotDePasse, type ChampsInscription, type EtatInscription } from "../../lib/inscription";

type Action = (etat: EtatInscription, donnees: FormData) => Promise<EtatInscription>;

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const ORDRE: (keyof ChampsInscription)[] = ["prenom", "email", "motDePasse"];

// Formulaire d'inscription : messages en français sous chaque champ (reliés au champ pour les lecteurs d'écran),
// curseur sur la première erreur, règles du mot de passe cochées pendant la saisie. Compact : il tient sans
// défiler, du petit téléphone au grand écran (espacements qui suivent la hauteur visible, voir la charte).
export default function FormulaireInscription({ action }: { action: Action }) {
  const [etat, envoyer, enCours] = useActionState<EtatInscription, FormData>(
    async (precedent, donnees) => {
      try {
        return await action(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on garde la saisie et on l'explique, jamais de page blanche
        const lire = (nom: string) => String(donnees.get(nom) ?? "");
        return { statut: "saisie", valeurs: { prenom: lire("prenom"), email: lire("email") }, message: MESSAGE_RESEAU };
      }
    },
    { statut: "saisie" },
  );
  const [motDePasse, setMotDePasse] = useState("");
  const [visible, setVisible] = useState(false);
  const id = useId();
  const champs = useRef<Partial<Record<keyof ChampsInscription, HTMLInputElement | null>>>({});
  const titreEnvoye = useRef<HTMLHeadingElement>(null);

  // Après une réponse du serveur : le curseur va sur la première erreur, ou sur le titre de confirmation
  useEffect(() => {
    if (etat.statut === "envoye") titreEnvoye.current?.focus();
    else {
      const premier = ORDRE.find((nom) => etat.erreurs?.[nom]);
      if (premier) champs.current[premier]?.focus();
    }
  }, [etat]);

  if (etat.statut === "envoye") {
    return (
      <div className="flex flex-col gap-4">
        <h1 ref={titreEnvoye} tabIndex={-1} className="titre-fiche">
          Vérifie ta boîte mail
        </h1>
        <p className="text-base">
          Un lien de confirmation part vers <strong className="break-all">{etat.email}</strong>. Clique dessus pour activer ton compte.
        </p>
        <p className="text-[15px] text-sur-feuille-doux">Si cette adresse a déjà un compte, aucun email n’est envoyé : connecte-toi plutôt. Pense aussi à regarder dans les indésirables.</p>
        <Link href="/" className="btn btn-citron mt-2">
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  const erreurs = etat.erreurs ?? {};
  const decrit = (nom: keyof ChampsInscription, ...autres: string[]) => [...autres, erreurs[nom] ? `${id}-${nom}-erreur` : ""].filter(Boolean).join(" ") || undefined;
  const erreur = (nom: keyof ChampsInscription) =>
    erreurs[nom] ? (
      <p id={`${id}-${nom}-erreur`} className="erreur-champ">
        <IconeAlerte />
        {erreurs[nom]}
      </p>
    ) : null;
  const regles = reglesMotDePasse(motDePasse);

  return (
    <form action={envoyer} noValidate className="form-compact">
      <h1 className="titre-fiche titre-compact">Créer mon compte</h1>

      {etat.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {etat.message}
        </p>
      ) : null}

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-prenom`} className="libelle">
            Prénom
          </label>
          <p id={`${id}-prenom-aide`} className="aide-champ">
            visible de tous sur ton profil
          </p>
        </div>
        <input
          ref={(e) => {
            champs.current.prenom = e;
          }}
          id={`${id}-prenom`}
          name="prenom"
          type="text"
          autoComplete="given-name"
          required
          maxLength={60}
          defaultValue={etat.valeurs?.prenom ?? ""}
          aria-invalid={Boolean(erreurs.prenom)}
          aria-describedby={decrit("prenom", `${id}-prenom-aide`)}
          className="champ"
        />
        {erreur("prenom")}
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-email`} className="libelle">
            Email
          </label>
          <p id={`${id}-email-aide`} className="aide-champ">
            @{DOMAINE_ECOLE}, jamais affiché
          </p>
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
          defaultValue={etat.valeurs?.email ?? ""}
          aria-invalid={Boolean(erreurs.email)}
          aria-describedby={decrit("email", `${id}-email-aide`)}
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
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          aria-invalid={Boolean(erreurs.motDePasse)}
          aria-describedby={decrit("motDePasse", `${id}-regles`)}
          className="champ"
        />
        <ul id={`${id}-regles`} aria-label="Ton mot de passe contient" className="regles-mdp">
          {regles.map((r) => (
            <li key={r.id} data-ok={r.ok}>
              <IconeRegle ok={r.ok} />
              <span className="sr-only">{r.ok ? "Fait : " : "À faire : "}</span>
              {r.libelle}
            </li>
          ))}
        </ul>
        {erreur("motDePasse")}
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <noscript>
        <p className="message-erreur">Active JavaScript dans ton navigateur pour créer ton compte.</p>
      </noscript>
      <button type="submit" disabled={enCours} className="btn btn-citron">
        {enCours ? "Création du compte…" : "Créer mon compte"}
        {enCours ? null : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        )}
      </button>
      <p aria-live="polite" className="sr-only">
        {enCours ? "Création du compte en cours…" : ""}
      </p>

      <div className="liens-bas">
        <Link href="/connexion" className="lien-feuille">
          J’ai déjà un compte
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
