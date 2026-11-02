"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import IconeCategorie from "../../../components/IconeCategorie";
import Objets3D from "../../../components/Objets3D";
import { OBJET_DE_CATEGORIE } from "../../../components/objets-noms";
import { CATEGORIES, DESCRIPTION_MAX, TITRE_MAX, TYPES_ANNONCE, type Categorie } from "../../../lib/annonces";
import { longueur, validerAnnonce, type ChampsAnnonce, type EtatPublication } from "../../../lib/publier";

type Action = (etat: EtatPublication, donnees: FormData) => Promise<EtatPublication>;
type Champ = keyof ChampsAnnonce;

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const ORDRE: Champ[] = ["type", "categorie", "titre", "description"];
const VIDE: ChampsAnnonce = { type: "", categorie: "", titre: "", description: "" };
const ETAPES: { champ: Champ; nom: string }[] = [
  { champ: "type", nom: "Type" },
  { champ: "categorie", nom: "Catégorie" },
  { champ: "titre", nom: "Titre" },
  { champ: "description", nom: "Description" },
];
const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Formulaire « Publier une annonce » (B2). Les champs à gauche ; à droite (dessous sur téléphone), l'aperçu en
// direct de l'annonce, avec l'objet 3D de sa catégorie, et la progression jusqu'au bouton « Publier ».
// Comme l'inscription : libellé visible pour chaque champ, messages en français sous le champ (reliés pour les
// lecteurs d'écran), erreur en quittant le champ ou à l'envoi, jamais pendant la frappe, curseur sur la première.
type Props = {
  action: Action;
  prenom?: string;
  // Modifier une annonce (B5) : champs pré-remplis, identifiant caché, autres libellés
  initial?: ChampsAnnonce;
  annonce?: string;
  bouton?: string;
  enCoursTexte?: string;
  annuler?: string;
};

export default function FormulairePublier({ action, prenom = "Toi", initial, annonce, bouton = "Publier", enCoursTexte = "Publication…", annuler = "/" }: Props) {
  const [saisie, setSaisie] = useState<ChampsAnnonce>(initial ?? VIDE);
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
  const faits = ETAPES.filter((e) => !verifie.erreurs[e.champ]).length;

  const choix = (nom: "type" | "categorie", legende: string, options: readonly { id: string; libelle: string }[], icone: (id: string) => React.ReactNode, aide?: string) => (
    <fieldset className="choix-groupe champ-bloc" data-erreur={Boolean(erreurs[nom])} aria-describedby={decrit(nom, ...(aide ? [`${id}-${nom}-aide`] : []))}>
      <legend className="libelle mb-2">{legende}</legend>
      {aide ? (
        <p id={`${id}-${nom}-aide`} className="aide-champ mb-3">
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
              <span className="choix-icone">{icone(o.id)}</span>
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
      className="publier-grille"
    >
      {annonce ? <input type="hidden" name="annonce" value={annonce} /> : null}
      <div className="publier-champs">
        {etat.message ? (
          <p role="alert" className="message-erreur">
            <IconeAlerte />
            {etat.message}
          </p>
        ) : null}

        {choix("type", "Type d’annonce", TYPES_ANNONCE, (t) => <IconeType type={t} />, "Tu proposes un talent, ou tu cherches un coup de main ?")}
        {choix("categorie", "Catégorie", CATEGORIES, (c) => <IconeCategorie categorie={c as Categorie} />)}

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
            placeholder="Ex. : Je retouche tes photos de soirée"
            value={saisie.titre}
            onChange={(e) => changer("titre", e.target.value)}
            onBlur={quitter("titre")}
            aria-invalid={Boolean(erreurs.titre)}
            aria-describedby={decrit("titre")}
            className="champ"
          />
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
          <p id={`${id}-description-aide`} className="encart-prive">
            <IconeCadenas />
            Pas de coordonnées dans l’annonce : elles ne sont partagées qu’après ton accord.
          </p>
          <textarea
            ref={(e) => {
              premiers.current.description = e;
            }}
            id={`${id}-description`}
            name="description"
            rows={7}
            maxLength={DESCRIPTION_MAX * 3}
            placeholder="Ce que tu proposes ou ce que tu cherches, quand, comment… 20 caractères au moins."
            value={saisie.description}
            onChange={(e) => changer("description", e.target.value)}
            onBlur={quitter("description")}
            aria-invalid={Boolean(erreurs.description)}
            aria-describedby={decrit("description", `${id}-description-aide`)}
            className="champ champ-texte"
          />
          {erreur("description")}
        </div>
      </div>

      {/* Limite approchée ou dépassée : annoncée sans interrompre */}
      <p aria-live="polite" className="sr-only">
        {annonceLimite}
      </p>

      <div className="publier-cote">
        <Apercu saisie={saisie} prenom={prenom} />

        <div className="progression" data-pret={verifie.valide}>
          <p className="progression-texte" aria-live="polite">
            {verifie.valide ? "Tout est bon : à toi de jouer !" : `Encore ${4 - faits} étape${4 - faits > 1 ? "s" : ""} avant de publier`}
          </p>
          <ul className="progression-etapes" aria-label="Étapes de l’annonce">
            {ETAPES.map((e) => {
              const ok = !verifie.erreurs[e.champ];
              return (
                <li key={e.champ} data-ok={ok}>
                  <span className="sr-only">{ok ? "Fait : " : "À faire : "}</span>
                  {e.nom}
                </li>
              );
            })}
          </ul>
        </div>

        <noscript>
          <p className="message-erreur">Active JavaScript dans ton navigateur pour publier une annonce.</p>
        </noscript>
        {/* S'allume quand tout est bon ; avant, il reste cliquable pour afficher les erreurs */}
        <button type="submit" disabled={enCours} data-pret={verifie.valide} className="btn btn-citron w-full">
          {enCours ? enCoursTexte : bouton}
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
        <Link href={annuler} className="lien-feuille self-center">
          Annuler
        </Link>
      </div>
    </form>
  );
}

// L'annonce telle que les autres la verront, mise à jour à chaque frappe. Copie visuelle de la saisie :
// masquée aux lecteurs d'écran, qui lisent déjà les champs.
function Apercu({ saisie, prenom }: { saisie: ChampsAnnonce; prenom: string }) {
  const categorie = CATEGORIES.find((c) => c.id === saisie.categorie);
  const type = TYPES_ANNONCE.find((t) => t.id === saisie.type);
  const objet = categorie ? OBJET_DE_CATEGORIE[categorie.id] : "piece";
  const titre = saisie.titre.trim();
  const description = saisie.description.trim();
  return (
    <div className="apercu" aria-hidden="true">
      <p className="apercu-titre">
        <span className="point-direct" />
        Aperçu en direct
      </p>
      <div className="carte-annonce" data-type={type?.id ?? "aucun"}>
        <Objets3D objets={[{ nom: objet, x: 0, y: 0.04, taille: 0.6 }]} className="vignette-annonce">
          {categorie ? <IconeCategorie categorie={categorie.id} taille={64} /> : <IconeCategorie categorie="autre" taille={64} />}
        </Objets3D>
        <div className="carte-annonce-corps">
          <p className="pastilles-annonce">
            <span className="pastille-type" data-type={type?.id ?? "aucun"}>
              {type?.libelle ?? "Je propose ou je cherche ?"}
            </span>
            {categorie ? <span className="pastille-categorie">{categorie.libelle}</span> : null}
          </p>
          <p className="titre-carte" data-vide={!titre}>
            {titre || "Ton titre apparaîtra ici"}
          </p>
          <p className="description-carte" data-vide={!description}>
            {description || "Et ta description, juste là. Raconte ce que tu proposes ou ce que tu cherches."}
          </p>
          <p className="auteur-carte">
            <span className="avatar">{[...prenom][0]?.toUpperCase()}</span>
            {prenom}
          </p>
        </div>
      </div>
    </div>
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

function IconeType({ type }: { type: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {type === "propose" ? (
        <>
          <path d="M12 3.5 13.8 8l4.7.4-3.6 3 1.1 4.6L12 13.5 8 16l1.1-4.6-3.6-3 4.7-.4z" />
          <path d="M5 20h14" />
        </>
      ) : (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="m15 15 5 5" />
        </>
      )}
    </svg>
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

function IconeCadenas() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}

function IconeCoche() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="choix-coche">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
