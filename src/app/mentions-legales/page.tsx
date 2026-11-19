import type { Metadata } from "next";
import Link from "next/link";
import CadreAppli from "../../components/CadreAppli";
import { CAMPUS } from "../../lib/campus";
import { PHOTOS_CAMPUS } from "../../lib/campus-photos";

export const metadata: Metadata = { title: "Mentions légales" };

// D6 : mentions légales. Éditeur non professionnel et anonyme (ton choix du 08/11, permis par la LCEN : son
// identité est connue de l'hébergeur), hébergeur avec son adresse, prestataires. Page statique.
export default function Page() {
  return (
    <CadreAppli titre="Mentions légales" sousTitre="Qui fait Trokéo, qui l’héberge, et à qui t’adresser.">
      <article className="page-legale">
        <section aria-labelledby="ml-editeur">
          <h2 id="ml-editeur">Éditeur</h2>
          <p>
            Trokéo est un projet étudiant non professionnel, gratuit et sans publicité, réalisé par des étudiants de l’ESP dans le cadre d’un cours. Comme la loi pour la confiance dans l’économie numérique (LCEN,
            loi n° 2004-575 du 21 juin 2004) le permet à un éditeur non professionnel, son auteur ne publie pas son identité : elle est connue de l’hébergeur ci-dessous.
          </p>
        </section>

        <section aria-labelledby="ml-hebergeur">
          <h2 id="ml-hebergeur">Hébergeur du site</h2>
          <p>
            Vercel Inc., 440 N Barranca Ave, Suite 4133, Covina, CA 91723, États-Unis —{" "}
            <a href="https://vercel.com" className="lien-feuille" rel="noopener noreferrer">
              vercel.com
            </a>
          </p>
        </section>

        <section aria-labelledby="ml-prestataires">
          <h2 id="ml-prestataires">Prestataires</h2>
          <ul>
            <li>Base de données et comptes : Supabase, données hébergées à Paris (France).</li>
            <li>Emails d’activation et de mot de passe oublié : Brevo (France).</li>
            <li>Statistiques de visite, sans cookie : Vercel Web Analytics.</li>
          </ul>
        </section>

        <section aria-labelledby="ml-contenus">
          <h2 id="ml-contenus">Contenus publiés</h2>
          <p>
            Les annonces, les compétences et les messages sont écrits par les étudiants, sous leur responsabilité. Ils ne doivent contenir ni coordonnées (elles ne s’échangent qu’après accord), ni contenu
            illicite. Le signalement d’une annonce et la modération arrivent avec la suite de l’appli.
          </p>
        </section>

        <section aria-labelledby="ml-photos">
          <h2 id="ml-photos">Photos des campus</h2>
          <p>Photos libres de Wikimedia Commons, recadrées pour les cartes des campus et partagées sous la même licence :</p>
          <ul>
            {CAMPUS.map((c) => {
              const photo = PHOTOS_CAMPUS[c.id];
              return (
                <li key={c.id}>
                  {c.libelle}, {photo.lieu} : {photo.auteur}, {photo.licence} (
                  <a href={photo.source} className="lien-feuille" rel="noopener noreferrer">
                    photo d’origine
                  </a>
                  ).
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="ml-donnees">
          <h2 id="ml-donnees">Données personnelles</h2>
          <p>
            Ce que Trokéo garde, pourquoi, combien de temps, et tes droits :{" "}
            <Link href="/confidentialite" className="lien-feuille">
              page Confidentialité
            </Link>
            .
          </p>
        </section>

        <p className="page-legale-date">Mise à jour : 19 novembre 2026.</p>
      </article>
    </CadreAppli>
  );
}
