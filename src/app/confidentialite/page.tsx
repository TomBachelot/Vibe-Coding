import type { Metadata } from "next";
import Link from "next/link";
import CadreAppli from "../../components/CadreAppli";

export const metadata: Metadata = { title: "Confidentialité" };

// D6 : confidentialité (fiche, « Partout ») : les données gardées et leur durée (jusqu'à la suppression du
// compte), la lecture du CV sur le serveur de Trokéo puis son oubli, et les statistiques sans cookie. Page statique.
export default function Page() {
  return (
    <CadreAppli titre="Confidentialité" sousTitre="Trokéo garde le moins possible, seulement pour te mettre en relation avec ton campus. Rien n’est revendu, rien ne sert à la publicité.">
      <article className="page-legale">
        <section aria-labelledby="cf-garde">
          <h2 id="cf-garde">Ce que Trokéo garde, et qui peut le voir</h2>
          <ul>
            <li>
              <strong>Ton compte</strong> : ton adresse de l’école (@mail-esd.com ou @mail-esp.com), ton mot de passe (chiffré : personne ne peut le lire), ton prénom et ton campus. Pour te connecter et te
              montrer les annonces de ton campus.
            </li>
            <li>
              <strong>Ton profil public</strong> : ton prénom et tes compétences, lisibles par tous, pour que les autres étudiants te trouvent.
            </li>
            <li>
              <strong>Tes coordonnées</strong> : ton email et ton téléphone (facultatif). Visibles par toi seul, et par l’autre personne d’une demande acceptée : jamais avant ton accord.
            </li>
            <li>
              <strong>Tes annonces</strong> : lisibles par les étudiants de leur campus et par les visiteurs tant qu’elles sont ouvertes ; toujours sans coordonnées.
            </li>
            <li>
              <strong>Tes demandes de contact</strong> et leur message : lisibles par leurs deux participants seulement.
            </li>
            <li>
              <strong>Tes préférences</strong> (apparaître dans les suggestions) et le <strong>nombre d’utilisations des IA</strong> par jour, pour leurs limites (5 analyses de CV, 20 rédactions).
            </li>
          </ul>
        </section>

        <section aria-labelledby="cf-duree">
          <h2 id="cf-duree">Combien de temps</h2>
          <p>
            Tout est gardé jusqu’à la suppression de ton compte. « Supprimer mon compte », dans{" "}
            <Link href="/profil" className="lien-feuille">
              Mon profil
            </Link>
            , efface aussitôt ton profil, tes coordonnées, tes annonces, tes demandes et tes compteurs : tu ne peux plus te reconnecter.
          </p>
        </section>

        <section aria-labelledby="cf-ia">
          <h2 id="cf-ia">Ton CV et l’intelligence artificielle</h2>
          <ul>
            <li>
              L’IA de Trokéo est faite maison : elle tourne sur le serveur du site et n’envoie rien à un autre service. Quand tu demandes l’analyse de ton CV, le fichier PDF est lu en mémoire pour y
              repérer des compétences connues, puis oublié : il n’est jamais enregistré. Seules les compétences que tu valides sont gardées.
            </li>
            <li>Pour la rédaction d’une annonce, l’IA lit ton texte en vrac, après que Trokéo en a retiré les numéros, emails et liens.</li>
            <li>Rien ne part vers l’IA sans ton clic, et rien de ce qu’elle propose n’est enregistré sans ta validation.</li>
          </ul>
        </section>

        <section aria-labelledby="cf-prestataires">
          <h2 id="cf-prestataires">Qui traite tes données</h2>
          <ul>
            <li>Supabase : base de données et comptes, hébergés à Paris (France).</li>
            <li>Vercel : hébergement du site (États-Unis).</li>
            <li>Brevo : envoi des emails d’activation et de mot de passe oublié (France).</li>
          </ul>
          <p>Vers les États-Unis (Vercel), les transferts sont encadrés par les engagements contractuels de ces prestataires (clauses contractuelles types de la Commission européenne).</p>
        </section>

        <section aria-labelledby="cf-statistiques">
          <h2 id="cf-statistiques">Statistiques sans cookie</h2>
          <p>
            Trokéo compte ses visites avec Vercel Web Analytics, sans cookie : chaque visite reçoit un identifiant calculé pour la journée, effacé au bout de 24 heures. Rien ne permet de te suivre d’un jour à
            l’autre ni d’un site à l’autre. Sont comptés : la page vue, le site d’où tu viens, le pays, le type d’appareil, le navigateur et le système.
          </p>
        </section>

        <section aria-labelledby="cf-cookies">
          <h2 id="cf-cookies">Cookies</h2>
          <p>
            Un seul cookie : celui de ta session, indispensable pour rester connecté (il ne demande donc pas ton accord). Ton choix de thème, clair ou sombre, reste dans ton navigateur (stockage local),
            sans cookie. Aucun cookie publicitaire ni de suivi.
          </p>
        </section>

        <section aria-labelledby="cf-droits">
          <h2 id="cf-droits">Tes droits</h2>
          <p>
            Tu consultes et corriges tes informations dans{" "}
            <Link href="/profil" className="lien-feuille">
              Mon profil
            </Link>{" "}
            (compétences, téléphone, préférences, annonces), et tu effaces tout avec « Supprimer mon compte ». Si tu estimes que tes droits ne sont pas respectés, tu peux t’adresser à la CNIL (
            <a href="https://www.cnil.fr" className="lien-feuille" rel="noopener noreferrer">
              cnil.fr
            </a>
            ).
          </p>
        </section>

        <p className="page-legale-date">Mise à jour : 8 novembre 2026.</p>
      </article>
    </CadreAppli>
  );
}
