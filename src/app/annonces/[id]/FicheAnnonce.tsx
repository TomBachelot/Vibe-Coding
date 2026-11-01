import Link from "next/link";
import { CATEGORIES, TYPES_ANNONCE } from "../../../lib/annonces";
import { lireAnnonce } from "./lire";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

const ETATS: Record<string, string> = {
  pourvue: "Annonce pourvue : elle n’apparaît plus dans la liste.",
  masquee: "Annonce masquée en attente de modération : elle n’apparaît plus dans la liste.",
};

// Fiche d'une annonce (B2, enrichie en B3 à la même adresse). Tout le texte est affiché par React, donc échappé :
// un titre « <script> » s'affiche comme du texte.
export default async function FicheAnnonce({ params, searchParams }: Props) {
  const [{ id }, recherche] = await Promise.all([params, searchParams]);
  const lecture = await lireAnnonce(id);

  if (lecture.statut === "erreur") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="titre-fiche">Annonce</h1>
        <p role="alert" className="message-erreur">
          Impossible de charger l’annonce : vérifie ta connexion, puis recharge la page.
        </p>
        <Link href="/" className="lien-feuille self-start">
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  if (lecture.statut === "introuvable") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="titre-fiche">Annonce introuvable</h1>
        <p className="text-base text-sur-feuille-doux">Elle a peut-être été close ou supprimée, ou l’adresse est incomplète.</p>
        <Link href="/" className="lien-feuille self-start">
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  const a = lecture.annonce;
  const type = TYPES_ANNONCE.find((t) => t.id === a.type)?.libelle ?? "";
  const categorie = CATEGORIES.find((c) => c.id === a.categorie)?.libelle ?? "";
  const publiee = recherche.publiee === "1";

  return (
    <article className="flex flex-col gap-4">
      {publiee ? (
        <p role="status" className="message-ok">
          Annonce publiée. La voici telle que les autres la voient.
        </p>
      ) : null}
      {ETATS[a.statut] ? <p className="message-ok">{ETATS[a.statut]}</p> : null}
      <p className="etiquette text-feuille-accent">{`${type} · ${categorie}`}</p>
      <h1 className="titre-fiche break-words">{a.titre}</h1>
      <p className="texte-annonce">{a.description}</p>
      <p className="text-[14px] text-sur-feuille-doux">{`Publiée par ${a.profils?.prenom ?? "un élève"} le ${date.format(new Date(a.cree_le))}`}</p>
      <Link href="/" className="lien-feuille self-start">
        Retour à l’accueil
      </Link>
    </article>
  );
}
