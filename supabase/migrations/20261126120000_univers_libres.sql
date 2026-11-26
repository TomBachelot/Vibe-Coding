-- Univers libres (26/11, ton choix après alerte) : les 7 univers de base restent la catégorie, liste fermée vérifiée
-- par la base (aucune règle existante ne change). Une annonce « Autre » peut porter en plus un univers libre
-- (« Musique », « Cuisine »…), vérifié lui aussi par la base : 2 à 24 caractères, lettres, chiffres, espaces et
-- tirets, sans coordonnées ni lien (règle d'or 1). Il est remis en forme (espaces, capitale) et un nom d'univers de
-- base y est ramené (« photo » devient la catégorie Photo), pour éviter les doublons. Seul l'auteur l'écrit : les
-- règles RLS de la table s'appliquent déjà à toute la ligne (règle d'or 2). Migration qui ajoute seulement.

alter table public.annonces add column univers text;

-- Mise en forme avant les vérifications : espaces au bord et en double retirés, première lettre en capitale, le
-- reste en minuscules ; un nom d'univers de base devient la catégorie correspondante.
create function public.mettre_en_forme_univers()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  cle text;
begin
  if new.univers is null then
    return new;
  end if;
  new.univers := regexp_replace(btrim(new.univers), '\s+', ' ', 'g');
  if new.univers = '' then
    new.univers := null;
    return new;
  end if;
  new.univers := upper(left(new.univers, 1)) || lower(substr(new.univers, 2));
  if new.categorie = 'autre' then
    cle := translate(lower(new.univers), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc');
    if cle in ('photo', 'video', 'dev', 'covoiturage', 'autre') then
      new.categorie := cle;
      new.univers := null;
    elsif cle in ('community management', 'community-management') then
      new.categorie := 'community-management';
      new.univers := null;
    elsif cle in ('logement', 'coloc', 'logement-coloc', 'logement coloc', 'colocation') then
      new.categorie := 'logement-coloc';
      new.univers := null;
    elsif cle = 'covoit' then
      new.categorie := 'covoiturage';
      new.univers := null;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.mettre_en_forme_univers() from public, anon, authenticated;

create trigger mettre_en_forme_univers
  before insert or update of univers, categorie on public.annonces
  for each row execute function public.mettre_en_forme_univers();

alter table public.annonces add constraint univers_libre_valide check (
  univers is null or (
    categorie = 'autre'
    and char_length(univers) between 2 and 24
    and univers ~ '^[[:alnum:]À-ÖØ-öø-ÿŒœ]([[:alnum:]À-ÖØ-öø-ÿŒœ -]*[[:alnum:]À-ÖØ-öø-ÿŒœ])?$'
    and not public.contient_coordonnees(univers)
  )
);

-- Un compte écrit l'univers de ses annonces, comme les autres colonnes du formulaire
grant insert (univers), update (univers) on public.annonces to authenticated;

-- Les univers libres d'un campus, pour les filtres de la liste
create index annonces_univers on public.annonces (campus, univers) where statut = 'ouverte' and univers is not null;

-- Les univers libres les plus utilisés parmi les annonces ouvertes (filtres de la liste), d'un campus donné pour un
-- visiteur. Fonction « invoker » : les règles de lecture (RLS) s'appliquent, un compte ne compte que son campus.
create function public.univers_libres(campus_vu text default null)
returns table (univers text, nombre bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.univers, count(*) as nombre
  from public.annonces a
  where a.statut = 'ouverte' and a.univers is not null and (campus_vu is null or a.campus = campus_vu)
  group by a.univers
  order by count(*) desc, a.univers
  limit 12
$$;

revoke execute on function public.univers_libres(text) from public;
grant execute on function public.univers_libres(text) to anon, authenticated;
