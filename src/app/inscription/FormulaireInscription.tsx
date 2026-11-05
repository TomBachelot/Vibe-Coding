"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { CAMPUS, MESSAGE_CAMPUS } from "../../lib/campus";
import { aideEmail, champsBons, reglesMotDePasse, validerInscription, type ChampsInscription, type EtatInscription } from "../../lib/inscription";

type Action = (etat: EtatInscription, donnees: FormData) => Promise<EtatInscription>;

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const ORDRE: (keyof ChampsInscription)[] = ["prenom", "email", "motDePasse"];

// Formulaire d'inscription : messages en français sous chaque champ (reliés au champ pour les lecteurs d'écran),
// curseur sur la première erreur. Il évolue pendant la saisie : une coche dans chaque champ bon, l'aide de
// l'email qui guide jusqu'à l'adresse de l'école, les règles du mot de passe cochées, et le bouton qui s'allume
// quand tout est bon. Une erreur ne s'affiche jamais pendant la frappe : en quittant le champ, ou à l'envoi.
// Compact : il tient sans défiler, du petit téléphone au grand écran (voir la charte).
export default function FormulaireInscription({ action }: { action: Action }) {
  const [saisie, setSaisie] = useState<ChampsInscription>({ prenom: "", email: "", motDePasse: "" });
  // Champs quittés au moins une fois (leur erreur suit alors la saisie), et champs modifiés depuis la réponse du serveur
  const [quittes, setQuittes] = useState<Set<keyof ChampsInscription>>(new Set());
  const [modifies, setModifies] = useState<Set<keyof ChampsInscription>>(new Set());
  const [etat, envoyer, enCours] = useActionState<EtatInscription, FormData>(
    async (precedent, donnees) => {
      let reponse: EtatInscription;
      try {
        reponse = await action(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on garde la saisie et on l'explique, jamais de page blanche
        const lire = (nom: string) => String(donnees.get(nom) ?? "");
        reponse = { statut: "saisie", valeurs: { prenom: lire("prenom"), email: lire("email") }, message: MESSAGE_RESEAU };
      }
      // La saisie nettoyée par le serveur revient dans les champs ; ses erreurs s'affichent jusqu'à la prochaine frappe
      const valeurs = reponse.statut === "saisie" ? reponse.valeurs : undefined;
      if (valeurs) setSaisie((s) => ({ ...s, prenom: valeurs.prenom, email: valeurs.email }));
      if (valeurs?.campus) setCampus(valeurs.campus);
      setModifies(new Set());
      return reponse;
    },
    { statut: "saisie" },
  );
  // Campus (05/11) : choisi dans la liste des 6 campus ESP · ESD, à côté du prénom
  const [campus, setCampus] = useState("");
  const [campusQuitte, setCampusQuitte] = useState(false);
  const [visible, setVisible] = useState(false);
  const id = useId();
  const champs = useRef<Partial<Record<keyof ChampsInscription, HTMLInputElement | null>>>({});
  const titreEnvoye = useRef<HTMLHeadingElement>(null);
  const selectCampus = useRef<HTMLSelectElement>(null);

  // Après une réponse du serveur : le curseur va sur la première erreur, ou sur le titre de confirmation
  useEffect(() => {
    if (etat.statut === "envoye") titreEnvoye.current?.focus();
    else {
      const premier = ORDRE.find((nom) => etat.erreurs?.[nom]);
      if (premier) champs.current[premier]?.focus();
      else if (etat.erreurs?.campus) selectCampus.current?.focus();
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

  const bons = champsBons(saisie);
  const pret = bons.prenom && bons.email && bons.motDePasse && Boolean(campus);
  const erreursSaisie = validerInscription(saisie).erreurs;
  // Erreur affichée : celle du serveur tant que le champ n'a pas changé, sinon celle de la saisie si le champ a été quitté
  const erreurs: Partial<Record<keyof ChampsInscription, string>> = {};
  for (const nom of ORDRE) {
    const serveur = modifies.has(nom) ? undefined : etat.erreurs?.[nom];
    const enDirect = quittes.has(nom) ? erreursSaisie[nom] : undefined;
    const message = serveur ?? enDirect;
    if (message) erreurs[nom] = message;
  }
  const erreurCampus = !campus && (campusQuitte || etat.erreurs?.campus) ? (etat.erreurs?.campus ?? MESSAGE_CAMPUS) : undefined;
  const changer = (nom: keyof ChampsInscription) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const valeur = e.target.value;
    setSaisie((s) => ({ ...s, [nom]: valeur }));
    setModifies((m) => (m.has(nom) ? m : new Set(m).add(nom)));
  };
  // Un champ vide qu'on quitte sans rien taper n'est pas une erreur
  const quitter = (nom: keyof ChampsInscription) => () => {
    if (saisie[nom]) setQuittes((q) => (q.has(nom) ? q : new Set(q).add(nom)));
  };
  const aide = aideEmail(saisie.email);
  const decrit = (nom: keyof ChampsInscription, ...autres: string[]) => [...autres, erreurs[nom] ? `${id}-${nom}-erreur` : ""].filter(Boolean).join(" ") || undefined;
  const erreur = (nom: keyof ChampsInscription) =>
    erreurs[nom] ? (
      <p id={`${id}-${nom}-erreur`} className="erreur-champ">
        <IconeAlerte />
        {erreurs[nom]}
      </p>
    ) : null;
  const regles = reglesMotDePasse(saisie.motDePasse);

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
      <div className="duo-champs">
      <div className="champ-bloc" data-ok={bons.prenom}>
        <div className="ligne-libelle">
          <label htmlFor={`${id}-prenom`} className="libelle">
            Prénom
          </label>
        </div>
        <span className="champ-coche">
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
            value={saisie.prenom}
            onChange={changer("prenom")}
            onBlur={quitter("prenom")}
            aria-invalid={Boolean(erreurs.prenom)}
            aria-describedby={decrit("prenom")}
            className="champ"
          />
          <IconeCoche />
        </span>
        {erreur("prenom")}
      </div>
        <div className="champ-bloc" data-ok={Boolean(campus)}>
          <div className="ligne-libelle">
            <label htmlFor={`${id}-campus`} className="libelle">
              Campus
            </label>
          </div>
          <span className="champ-coche">
            <select
              ref={selectCampus}
              id={`${id}-campus`}
              name="campus"
              required
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              onBlur={() => setCampusQuitte(true)}
              aria-invalid={Boolean(erreurCampus)}
              aria-describedby={erreurCampus ? `${id}-campus-erreur` : undefined}
              className="champ champ-liste"
            >
              <option value="" disabled>
                Choisir…
              </option>
              {CAMPUS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </select>
            <IconeCoche />
          </span>
          {erreurCampus ? (
            <p id={`${id}-campus-erreur`} className="erreur-champ">
              <IconeAlerte />
              {erreurCampus}
            </p>
          ) : null}
        </div>
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc" data-ok={bons.email}>
        <div className="ligne-libelle">
          <label htmlFor={`${id}-email`} className="libelle">
            Email
          </label>
          {/* Aide qui suit la saisie, annoncée sans interrompre */}
          <p id={`${id}-email-aide`} aria-live="polite" data-ok={aide.ok} className="aide-champ aide-evolutive">
            {aide.texte}
          </p>
        </div>
        <span className="champ-coche">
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
            value={saisie.email}
            onChange={changer("email")}
            onBlur={quitter("email")}
            aria-invalid={Boolean(erreurs.email)}
            aria-describedby={decrit("email", `${id}-email-aide`)}
            className="champ"
          />
          <IconeCoche />
        </span>
        {erreur("email")}
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <div className="champ-bloc" data-ok={bons.motDePasse}>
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
        <span className="champ-coche">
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
            value={saisie.motDePasse}
            onChange={changer("motDePasse")}
            onBlur={quitter("motDePasse")}
            aria-invalid={Boolean(erreurs.motDePasse)}
            aria-describedby={decrit("motDePasse", `${id}-regles`)}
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
        {erreur("motDePasse")}
      </div>

      <span aria-hidden="true" className="espace-tel" />
      <noscript>
        <p className="message-erreur">Active JavaScript dans ton navigateur pour créer ton compte.</p>
      </noscript>
      {/* S'allume quand tout est bon ; avant, il reste cliquable pour afficher les erreurs */}
      <button type="submit" disabled={enCours} data-pret={pret} className="btn btn-citron">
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

// Coche posée dans le champ, visible quand le champ est bon (décorative : la règle est dite par le texte)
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
