import Link from "next/link";
import Image from "next/image";
import { CATEGORIES, DESCRIPTIONS_UNIVERS, type Categorie } from "../../lib/annonces";

// Parties visuelles de l'accueil en plein écran (26/11, tes choix) : compteurs à rouleaux, univers en bento Apple,
// mini-interfaces animées de l'IA et des protections. Tout est décoratif sauf les textes et les liens : les scènes
// sont masquées aux lecteurs d'écran, qui lisent le titre et la phrase de chaque carte. Les animations ne tournent
// que lorsque la partie est à l'écran, et jamais si l'appareil demande moins de mouvement (globals.css).

// --- Chiffres : chaque chiffre roule jusqu'à sa valeur, une jauge se remplit dessous ---
export function Compteur({ valeur, libelle, rang }: { valeur: number; libelle: string; rang: number }) {
  const texte = valeur.toLocaleString("fr-FR");
  let i = 0;
  return (
    <li className="ep-chiffre" style={{ "--rang": rang } as React.CSSProperties}>
      <span className="sr-only">{texte}</span>
      <span aria-hidden="true" className="ep-chiffre-valeur odo">
        {[...texte].map((c, k) =>
          /[0-9]/.test(c) ? (
            <span key={k} className="odo-col" style={{ "--d": Number(c), "--i": i++ } as React.CSSProperties}>
              <span className="odo-ruban">
                {Array.from({ length: 20 }, (_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={k}>{c}</span>
          ),
        )}
      </span>
      <span aria-hidden="true" className="odo-jauge" />
      <span className="ep-chiffre-libelle">{libelle}</span>
    </li>
  );
}

// --- Univers en bento : verre sombre éclairé par la couleur de l'univers, son objet 3D nacré qui déborde de la
// tuile (rendu une fois en image : public/univers/), et de vrais titres d'annonces qui défilent dans une pilule ---
const EXEMPLES: Record<Categorie, string[]> = {
  photo: ["Shooting pour ton book", "Photos du gala de l’asso", "Portraits LinkedIn"],
  video: ["Montage de tes réels", "Aftermovie de soirée", "Clip de ton groupe"],
  dev: ["Le site de ton asso", "Une appli pour ton projet", "Débugger ton code"],
  "community-management": ["L’Insta de ton BDE", "Calendrier de posts", "Stories d’un événement"],
  "logement-coloc": ["Chambre en coloc dès janvier", "Sous-location cet été", "Coloc près du campus"],
  covoiturage: ["Paris → Lyon vendredi", "Retour du week-end", "Trajet vers le stage"],
  autre: ["Cours de guitare", "Recettes du monde", "Échanges de langues"],
};
const FORMES: Partial<Record<Categorie, string>> = { photo: "grande", video: "large", "logement-coloc": "large" };

export function BentoUnivers({ titres, libres }: { titres: Partial<Record<string, string[]>>; libres: string[] }) {
  const base = CATEGORIES.filter((c) => c.id !== "autre");
  return (
    <ul className="bento" aria-label="Univers">
      {base.map((c, rang) => {
        const exemples = (titres[c.id]?.length ? titres[c.id]! : EXEMPLES[c.id]).slice(0, 3);
        return (
          <li key={c.id} className="bento-tuile" data-univers={c.id} data-forme={FORMES[c.id] ?? "petite"} style={{ "--rang": rang } as React.CSSProperties}>
            <Image src={`/univers/${c.id}.webp`} alt="" aria-hidden="true" width={440} height={440} sizes="(min-width: 64rem) 220px, 120px" className="bento-objet" />
            <Link href={`/annonces?categorie=${c.id}`} className="bento-lien">
              <span className="bento-nom">{c.libelle.replace("/", "/\u200B")}</span>
              <span className="bento-texte">{DESCRIPTIONS_UNIVERS[c.id]}</span>
            </Link>
            <span aria-hidden="true" className="bento-defile">
              <span className="bento-defile-ruban">
                {[...exemples, exemples[0]].map((t, k) => (
                  <span key={k}>{t}</span>
                ))}
              </span>
            </span>
          </li>
        );
      })}
      <li className="bento-tuile bento-plus" data-univers="autre" data-forme="petite" style={{ "--rang": base.length } as React.CSSProperties}>
        <Image src="/univers/autre.webp" alt="" aria-hidden="true" width={440} height={440} sizes="(min-width: 64rem) 200px, 110px" className="bento-objet" />
        <Link href="/annonces/publier" className="bento-lien">
          <span className="bento-nom">+ Ton univers</span>
          <span className="bento-texte">Crée le tien en publiant.</span>
        </Link>
        <span className="bento-libres">
          {(libres.length ? libres : ["Musique", "Cuisine", "Langues"]).slice(0, 4).map((u) =>
            libres.length ? (
              <Link key={u} href={`/annonces?univers=${encodeURIComponent(u)}`} className="bento-libre">
                {u}
              </Link>
            ) : (
              <span key={u} aria-hidden="true" className="bento-libre">
                {u}
              </span>
            ),
          )}
        </span>
      </li>
    </ul>
  );
}

// --- L'IA : trois mini-interfaces qui s'animent ---
export function ScenesIA() {
  return (
    <ul className="scenes" aria-label="Ce que fait l’IA">
      <li className="scene" style={{ "--rang": 0 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-cv">
          <span className="cv-doc">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="cv-fleche">→</span>
          <span className="cv-puces">
            <span>Photo</span>
            <span>Montage vidéo</span>
            <span>Anglais</span>
          </span>
        </div>
        <h3 className="ep-sous-titre">Ton profil depuis ton CV</h3>
        <p className="ep-texte">Dépose ton CV : l’IA en tire tes compétences, tu les relis et tu valides. Ton CV n’est jamais enregistré.</p>
      </li>
      <li className="scene" style={{ "--rang": 1 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-redaction">
          <span className="redac-saisie">
            <span>je fais des photos de soirées, j’ai un reflex</span>
          </span>
          <span className="redac-carte" data-univers="photo">
            <span className="redac-pastilles">
              <span>Je propose</span>
              <span>Photo</span>
            </span>
            <span className="redac-titre">Je fais des photos de soirées</span>
          </span>
        </div>
        <h3 className="ep-sous-titre">Ton annonce rédigée pour toi</h3>
        <p className="ep-texte">Deux ou trois phrases en vrac : l’IA propose le titre, la description et l’univers. Tu corriges, tu publies.</p>
      </li>
      <li className="scene" style={{ "--rang": 2 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-suggestion">
          <span className="sugg-personne">
            <span className="sugg-avatar">N</span>Nora · Dev
          </span>
          <span className="sugg-personne sugg-choisie">
            <span className="sugg-avatar">S</span>Sam · Photo<span className="sugg-coche">✓</span>
          </span>
          <span className="sugg-personne">
            <span className="sugg-avatar">H</span>Hugo · Réseaux
          </span>
        </div>
        <h3 className="ep-sous-titre">Les bonnes personnes</h3>
        <p className="ep-texte">Sur une annonce « Je cherche », l’IA te suggérera les étudiants qui ont le talent qu’il te faut.</p>
        <span className="pastille-bientot">Bientôt</span>
      </li>
    </ul>
  );
}

// --- Les protections : trois règles d'or montrées en action ---
export function ScenesProtections() {
  return (
    <ul className="scenes" aria-label="Tes protections">
      <li className="scene" style={{ "--rang": 0 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-accord">
          <span className="accord-fiche">
            <span className="sugg-avatar">S</span>
            <span className="accord-coords">
              <span>prenom@mail-esp.com</span>
              <span>06 •• •• •• ••</span>
            </span>
            <span className="accord-cadenas">🔒</span>
          </span>
          <span className="accord-bouton">Accepter</span>
        </div>
        <h3 className="ep-sous-titre">Tes coordonnées après ton accord</h3>
        <p className="ep-texte">Ton email et ton téléphone ne sont montrés qu’à la personne dont tu acceptes la demande. Jamais avant.</p>
      </li>
      <li className="scene" style={{ "--rang": 1 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-contenus">
          <span className="contenus-carte">
            <span className="redac-titre">Mon annonce</span>
            <span className="contenus-modifier">✏️ Modifier</span>
          </span>
          <span className="contenus-intrus">Quelqu’un d’autre ? Refusé</span>
        </div>
        <h3 className="ep-sous-titre">Tes contenus sont à toi</h3>
        <p className="ep-texte">Toi seul peux modifier ou supprimer tes annonces, tes compétences et ton compte.</p>
      </li>
      <li className="scene" style={{ "--rang": 2 } as React.CSSProperties}>
        <div aria-hidden="true" className="scene-ecran scene-prive">
          <span className="prive-bulle prive-gauche">Dispo samedi pour le shooting ?</span>
          <span className="prive-bulle prive-droite">Oui, 14 h au campus !</span>
          <span className="prive-oeil">👁️‍🗨️ Personne d’autre</span>
        </div>
        <h3 className="ep-sous-titre">Tes échanges restent privés</h3>
        <p className="ep-texte">Le message d’une demande n’est lisible que par vous deux.</p>
      </li>
    </ul>
  );
}
