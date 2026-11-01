import Link from "next/link";
import IconeCategorie from "../../../components/IconeCategorie";
import Objets3D from "../../../components/Objets3D";
import { OBJET_DE_CATEGORIE } from "../../../components/objets-noms";
import { CATEGORIES, TYPES_ANNONCE } from "../../../lib/annonces";
import { lireAnnonce } from "./lire";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

const ETATS: Record<string, string> = {
  pourvue: "Annonce pourvue : elle n’apparaît plus dans la liste.",
  masquee: "Annonce masquée en attente de modération : elle n’apparaît plus dans la liste.",
};

// Confettis de la publication : positions, délais et couleurs fixes (le rendu est le même à chaque fois)
const COULEURS = ["var(--color-citron)", "var(--color-3d-sauge)", "var(--color-feuille-accent)", "var(--color-3d-nacre)"];
const CONFETTIS = Array.from({ length: 28 }, (_, i) => ({
  x: `${(i * 37) % 100}%`,
  delai: `${(i % 7) * 70}ms`,
  duree: `${1400 + ((i * 53) % 700)}ms`,
  tour: `${((i * 97) % 540) - 270}deg`,
  couleur: COULEURS[i % COULEURS.length],
  forme: i % 3,
}));

// Fiche d'une annonce (B2, complétée en B3 à la même adresse). Tout le texte est affiché par React, donc échappé :
// un titre « <script> » s'affiche comme du texte.
export default async function FicheAnnonce({ params, searchParams }: Props) {
  const [{ id }, recherche] = await Promise.all([params, searchParams]);
  const lecture = await lireAnnonce(id);

  if (lecture.statut !== "ok") {
    const erreur = lecture.statut === "erreur";
    return (
      <div className="fiche-vide">
        <Objets3D objets={[{ nom: "piece", x: 0, y: 0, taille: 0.7 }]} className="fiche-vide-objet">
          <IconeCategorie categorie="autre" taille={72} />
        </Objets3D>
        <div className="flex flex-col gap-4">
          <h1 className="titre-annonce">{erreur ? "Annonce" : "Annonce introuvable"}</h1>
          {erreur ? (
            <p role="alert" className="message-erreur">
              Impossible de charger l’annonce : vérifie ta connexion, puis recharge la page.
            </p>
          ) : (
            <p className="text-base text-sur-feuille-doux">Elle a peut-être été close ou supprimée, ou l’adresse est incomplète.</p>
          )}
          <Link href="/" className="lien-feuille self-start">
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  const a = lecture.annonce;
  const type = TYPES_ANNONCE.find((t) => t.id === a.type);
  const categorie = CATEGORIES.find((c) => c.id === a.categorie);
  const publiee = recherche.publiee === "1";
  const prenom = a.profils?.prenom ?? "Un élève";

  return (
    <article className="fiche-annonce apparition" data-type={a.type}>
      {publiee ? (
        <div aria-hidden="true" className="confettis">
          {CONFETTIS.map((c, i) => (
            <span
              key={i}
              data-forme={c.forme}
              style={{ "--x": c.x, "--delai": c.delai, "--duree": c.duree, "--tour": c.tour, "--couleur": c.couleur } as React.CSSProperties}
            />
          ))}
        </div>
      ) : null}

      {publiee ? (
        <p role="status" className="message-fete fiche-fete">
          <span aria-hidden="true">🎉</span> Annonce publiée ! Elle est en ligne, visible par tout le campus.
        </p>
      ) : null}

      <Objets3D objets={[{ nom: categorie ? OBJET_DE_CATEGORIE[categorie.id] : "piece", x: 0, y: 0.03, taille: 0.62 }]} className="vignette-annonce vignette-fiche">
        <IconeCategorie categorie={categorie?.id ?? "autre"} taille={88} />
      </Objets3D>

      <div className="fiche-corps">
        {ETATS[a.statut] ? <p className="message-ok">{ETATS[a.statut]}</p> : null}
        <p className="pastilles-annonce">
          <span className="pastille-type" data-type={a.type}>
            {type?.libelle ?? ""}
          </span>
          <span className="sr-only">{" · "}</span>
          <span className="pastille-categorie">
            {categorie ? <IconeCategorie categorie={categorie.id} taille={15} /> : null}
            {categorie?.libelle ?? ""}
          </span>
        </p>
        <h1 className="titre-annonce">{a.titre}</h1>
        <p className="texte-annonce">{a.description}</p>
        <div className="auteur-fiche">
          <span aria-hidden="true" className="avatar avatar-grand">
            {[...prenom][0]?.toUpperCase()}
          </span>
          <p>{`Publiée par ${prenom} le ${date.format(new Date(a.cree_le))}`}</p>
        </div>
        <Link href="/" className="lien-feuille self-start">
          Retour à l’accueil
        </Link>
      </div>
    </article>
  );
}
