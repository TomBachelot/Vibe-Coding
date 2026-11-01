"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { CATEGORIES, DESCRIPTION_MAX, TITRE_MAX, TYPES_ANNONCE } from "../../../lib/annonces";
import { longueur, validerAnnonce, type ChampsAnnonce, type EtatPublication } from "../../../lib/publier";

type Action = (etat: EtatPublication, donnees: FormData) => Promise<EtatPublication>;
type Champ = keyof ChampsAnnonce;

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const ORDRE: Champ[] = ["type", "categorie", "titre", "description"];
const VIDE: ChampsAnnonce = { type: "", categorie: "", titre: "", description: "" };
const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Formulaire « Publier une annonce » (B2), sur le modèle de l'inscription : libellé visible pour chaque champ,
// messages en français sous le champ (reliés pour les lecteurs d'écran), erreur affichée en quittant le champ ou
// à l'envoi, jamais pendant la frappe, curseur sur la première erreur. Type et catégorie : des boutons radio en
// pastilles, aucun choisi d'avance. Compteurs de caractères ; la limite approchée est annoncée sans interrompre.
export default function FormulairePublier({ action }: { action: Action }) {
  const [saisie, setSaisie] = useState<ChampsAnnonce>(VIDE);
  const [quittes, setQuittes] = useState<Set<Champ>>(new Set());
  const [modifies, setModifies] = useState<Set<Champ>>(new Set());
  const [etat, envoyer, enCours] = useActionState<EtatPublication, FormData>(
    async (precedent, donnees) => {
      let reponse: EtatPublication;
      try {
        reponse = await action(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : la saisie reste dans les champs, et on l'explique
        reponse = { statut: "saisie", message: MESSAGE_RESEAU };
      }
      // La saisie nettoyée par le serveur revient dans les champs ; ses erreurs s'affichent jusqu'à la prochaine modification
      if (reponse.valeurs) setSaisie(reponse.valeurs);
      setModifies(new Set());
      return reponse;
    },
    { statut: "saisie" },
  );
  const id = useId();
  const premiers = useRef<Partial<Record<Champ, HTMLInputElement | HTMLTextAreaElement | null>>>({});

  // Après une réponse du serveur : le curseur va sur la première erreur
  useEffect(() => {
    const premier = ORDRE.find((nom) => etat.erreurs?.[nom]);
    if (premier) premiers.current[premier]?.focus();
  }, [etat]);

  const verifie = validerAnnonce(saisie);
  const erreurs: Partial<Record<Champ, string>> = {};
  for (const nom of ORDRE) {
    const serveur = modifies.has(nom) ? undefined : etat.erreurs?.[nom];
    const enDirect = quittes.has(nom) ? verifie.erreurs[nom] : undefined;
    const message = serveur ?? enDirect;
    if (message) erreurs[nom] = message;
  }

  const changer = (nom: Champ, valeur: string) => {
    setSaisie((s) => ({ ...s, [nom]: valeur }));
    setModifies((m) => (m.has(nom) ? m : new Set(m).add(nom)));
  };
  // Un champ vide qu'on quitte sans rien taper n'est pas une erreur
  const quitter = (nom: Champ) => () => {
    if (saisie[nom].trim()) setQuittes((q) => (q.has(nom) ? q : new Set(q).add(nom)));
  };
  const idErreur = (nom: Champ) => `${id}-${nom}-erreur`;
  const decrit = (nom: Champ, ...autres: string[]) => [...autres, erreurs[nom] ? idErreur(nom) : ""].filter(Boolean).join(" ") || undefined;
  const erreur = (nom: Champ) =>
    erreurs[nom] ? (
      <p id={idErreur(nom)} className="erreur-champ">
        <IconeAlerte />
        {erreurs[nom]}
      </p>
    ) : null;

  const nTitre = longueur(saisie.titre.normalize("NFC"));
  const nDescription = longueur(saisie.description.normalize("NFC"));
  const annonceLimite = [limite("Titre", nTitre, TITRE_MAX), limite("Description", nDescription, DESCRIPTION_MAX)].filter(Boolean).join(" ");

  const choix = (nom: "type" | "categorie", legende: string, options: readonly { id: string; libelle: string }[], aide?: string) => (
    <fieldset className="choix-groupe champ-bloc" data-erreur={Boolean(erreurs[nom])} aria-describedby={decrit(nom, ...(aide ? [`${id}-${nom}-aide`] : []))}>
      <legend className="libelle mb-2">{legende}</legend>
      {aide ? (
        <p id={`${id}-${nom}-aide`} className="aide-champ mb-2">
          {aide}
        </p>
      ) : null}
      <div className="choix-liste">
        {options.map((o, i) => (
          <label key={o.id} className="choix">
            <input
              ref={
                i === 0
                  ? (e) => {
                      premiers.current[nom] = e;
                    }
                  : undefined
              }
              type="radio"
              name={nom}
              value={o.id}
              checked={saisie[nom] === o.id}
              onChange={() => changer(nom, o.id)}
            />
            <span>
              <IconeCoche />
              {o.libelle}
            </span>
          </label>
        ))}
      </div>
      {erreur(nom)}
    </fieldset>
  );

  return (
    <form
      action={envoyer}
      // Envoi sans la remise à zéro automatique de React après l'action : les choix restent cochés si
      // l'annonce est refusée (sinon le formulaire paraîtrait vide alors que la saisie est gardée)
      onSubmit={(e) => {
        e.preventDefault();
        const donnees = new FormData(e.currentTarget);
        startTransition(() => envoyer(donnees));
      }}
      noValidate
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <h1 className="titre-fiche">Publier une annonce</h1>
        <p className="text-[15px] text-sur-feuille-doux">Elle sera visible par tous. Tes coordonnées restent cachées jusqu’à ton accord.</p>
      </div>

      {etat.message ? (
        <p role="alert" className="message-erreur">
          <IconeAlerte />
          {etat.message}
        </p>
      ) : null}

      {choix("type", "Type d’annonce", TYPES_ANNONCE, "Je propose ce que je sais faire, ou je cherche ce dont j’ai besoin.")}
      {choix("categorie", "Catégorie", CATEGORIES)}

      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-titre`} className="libelle">
            Titre
          </label>
          <span aria-hidden="true" className="compteur" data-depasse={nTitre > TITRE_MAX}>
            {nTitre} / {TITRE_MAX}
          </span>
        </div>
        <input
          ref={(e) => {
            premiers.current.titre = e;
          }}
          id={`${id}-titre`}
          name="titre"
          type="text"
          autoComplete="off"
          maxLength={TITRE_MAX * 3}
          value={saisie.titre}
          onChange={(e) => changer("titre", e.target.value)}
          onBlur={quitter("titre")}
          aria-invalid={Boolean(erreurs.titre)}
          aria-describedby={decrit("titre", `${id}-titre-aide`)}
          className="champ"
        />
        <p id={`${id}-titre-aide`} className="aide-champ">
          De 5 à 80 caractères.
        </p>
        {erreur("titre")}
      </div>

      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-description`} className="libelle">
            Description
          </label>
          <span aria-hidden="true" className="compteur" data-depasse={nDescription > DESCRIPTION_MAX}>
            {nombre(nDescription)} / {nombre(DESCRIPTION_MAX)}
          </span>
        </div>
        <textarea
          ref={(e) => {
            premiers.current.description = e;
          }}
          id={`${id}-description`}
          name="description"
          rows={7}
          maxLength={DESCRIPTION_MAX * 3}
          value={saisie.description}
          onChange={(e) => changer("description", e.target.value)}
          onBlur={quitter("description")}
          aria-invalid={Boolean(erreurs.description)}
          aria-describedby={decrit("description", `${id}-description-aide`)}
          className="champ champ-texte"
        />
        <p id={`${id}-description-aide`} className="aide-champ">
          De 20 à 1 000 caractères. Pas de coordonnées dans l’annonce : elles ne sont partagées qu’après ton accord.
        </p>
        {erreur("description")}
      </div>

      {/* Limite approchée ou dépassée : annoncée sans interrompre */}
      <p aria-live="polite" className="sr-only">
        {annonceLimite}
      </p>

      <noscript>
        <p className="message-erreur">Active JavaScript dans ton navigateur pour publier une annonce.</p>
      </noscript>
      <div className="flex flex-col gap-4">
        {/* S'allume quand tout est bon ; avant, il reste cliquable pour afficher les erreurs */}
        <button type="submit" disabled={enCours} data-pret={verifie.valide} className="btn btn-citron">
          {enCours ? "Publication…" : "Publier"}
          {enCours ? null : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          )}
        </button>
        <p aria-live="polite" className="sr-only">
          {enCours ? "Publication de ton annonce en cours…" : ""}
        </p>
        <Link href="/" className="lien-feuille self-center">
          Annuler
        </Link>
      </div>
    </form>
  );
}

// Message pour les lecteurs d'écran, seulement près de la limite (10 caractères ou moins) ou au-delà
function limite(nom: string, n: number, max: number): string {
  const reste = max - n;
  if (reste > 10) return "";
  if (reste > 0) return `${nom} : plus que ${reste} caractère${reste > 1 ? "s" : ""}.`;
  if (reste === 0) return `${nom} : limite atteinte.`;
  return `${nom} : ${-reste} caractère${-reste > 1 ? "s" : ""} de trop.`;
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

function IconeCoche() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
