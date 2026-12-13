import { SEAU_PHOTOS, typeDuChemin } from "../../../../lib/photo";
import { photoActuelle } from "../../../../lib/photos-serveur";
import { creerClientServeur } from "../../../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// La photo d'une annonce (G5), lue avec la session de la personne : la base ne la montre que si l'annonce lui est
// visible (seau privé, règles du stockage). Servie avec son vrai type, jamais devinée par le navigateur.
export async function GET(_requete: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const introuvable = () => new Response("Photo introuvable.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (!UUID.test(id)) return introuvable();
  try {
    const supabase = await creerClientServeur();
    const chemin = await photoActuelle(supabase, id);
    const type = chemin ? typeDuChemin(chemin) : null;
    if (!chemin || !type) return introuvable();
    const { data, error } = await supabase.storage.from(SEAU_PHOTOS).download(chemin);
    if (error || !data) return introuvable();
    return new Response(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=300",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Photo indisponible pour le moment.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
