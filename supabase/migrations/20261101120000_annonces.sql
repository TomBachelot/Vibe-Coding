-- B1 : les annonces (« Je propose » / « Je cherche ») et leurs règles, dans la même migration (fiche, « Partout »).
-- Lisible par tous si elle est ouverte, par son auteur dans tous les cas. Publiée, modifiée, close, rouverte ou
-- supprimée par son auteur seul (règle d'or 2). « Masquée » est réservée à la modération (lot F).
-- Aucune coordonnée : ni colonne, ni email, numéro, lien ou @pseudo dans le texte (règle d'or 1).
-- La photo viendra avec sa propre migration (G5).

-- Vrai si le texte contient un moyen de contact : @pseudo ou email, numéro de téléphone (9 chiffres ou plus,
-- séparés au plus par 2 espaces, points, tirets ou parenthèses : 06 12 34 56 78, +33 (0)6…, 0033…), lien.
-- Un numéro écrit en lettres passe : la modération (lot F) couvre ce cas.
create function public.contient_coordonnees(texte text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select texte ~ '@[[:alnum:]_]'
      or texte ~ '[0-9]([ .()-]{0,2}[0-9]){8,}'
      or texte ~* '(https?|ftp)://|www\.'
      or texte ~* '[[:alnum:]-]\.(com|fr|net|org|io|ee|ly|gg|tv|eu|info|xyz)\y'
      or texte ~* '[[:alnum:]-]\.[[:alpha:]]{2,6}/'
$$;

create table public.annonces (
  id uuid primary key default gen_random_uuid(),
  -- L'auteur est toujours le compte connecté ; supprimer le compte supprime ses annonces (C7)
  auteur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  type text not null check (type in ('propose', 'cherche')),
  -- Liste fermée de la fiche, en identifiants ASCII (adresses des filtres) ; les libellés sont dans src/lib/annonces.ts
  categorie text not null check (categorie in ('photo', 'video', 'dev', 'community-management', 'logement-coloc', 'covoiturage', 'autre')),
  -- Longueurs en caractères (accents et emojis comptent pour un), sans espace au bord ni caractère de contrôle
  titre text not null check (
    char_length(titre) between 5 and 80
    and titre = btrim(titre)
    and titre !~ '[[:cntrl:]]'
  ),
  -- Retours à la ligne permis ; aucun autre caractère de contrôle
  description text not null check (
    char_length(description) between 20 and 1000
    and description = btrim(description, e' \t\r\n')
    and description !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'
  ),
  statut text not null default 'ouverte' check (statut in ('ouverte', 'pourvue', 'masquee')),
  exemple boolean not null default false,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  constraint annonce_sans_coordonnees check (
    not public.contient_coordonnees(titre) and not public.contient_coordonnees(description)
  )
);

-- Index : colonne des règles RLS (recommandation Supabase) et liste publique, la plus récente d'abord
create index annonces_auteur on public.annonces (auteur);
create index annonces_ouvertes on public.annonces (cree_le desc) where statut = 'ouverte';

alter table public.annonces enable row level security;

-- Droits : lecture pour tous ; un compte n'écrit que les colonnes du formulaire, et le statut en modification.
-- Auteur, « exemple », dates et identifiant ne sont jamais écrits par l'API.
revoke all on public.annonces from anon, authenticated;
grant select on public.annonces to anon, authenticated;
grant insert (type, categorie, titre, description) on public.annonces to authenticated;
grant update (type, categorie, titre, description, statut) on public.annonces to authenticated;
grant delete on public.annonces to authenticated;

-- Exception documentée (fiche, DECISIONS.md) : les annonces ouvertes sont lisibles par tous, avec ou sans compte
create policy "Annonces ouvertes lisibles par tous"
  on public.annonces for select
  to anon, authenticated
  using (statut = 'ouverte');

-- L'auteur voit aussi ses annonces pourvues ou masquées (prévenu d'un masquage, DSA art. 17)
create policy "Mes annonces lisibles par leur auteur"
  on public.annonces for select
  to authenticated
  using (auteur = (select auth.uid()));

create policy "Publier en mon nom"
  on public.annonces for insert
  to authenticated
  with check (auteur = (select auth.uid()) and statut = 'ouverte' and not exemple);

-- Modifier, clore (pourvue) ou rouvrir ; jamais masquer, ni toucher une annonce masquée (décision du modérateur)
create policy "Modifier, clore ou rouvrir mes annonces"
  on public.annonces for update
  to authenticated
  using (auteur = (select auth.uid()) and statut <> 'masquee')
  with check (auteur = (select auth.uid()) and statut in ('ouverte', 'pourvue'));

create policy "Supprimer mes annonces"
  on public.annonces for delete
  to authenticated
  using (auteur = (select auth.uid()));

-- 10 annonces ouvertes au maximum par compte, à la publication comme à la réouverture (contre le spam par
-- requête directe). Le verrou par auteur empêche deux publications simultanées de dépasser la limite.
create function public.limiter_annonces_ouvertes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.statut = 'ouverte' and (tg_op = 'INSERT' or old.statut is distinct from 'ouverte') then
    perform pg_advisory_xact_lock(hashtextextended('annonces-ouvertes:' || new.auteur::text, 0));
    if (select count(*) from public.annonces a where a.auteur = new.auteur and a.statut = 'ouverte' and a.id <> new.id) >= 10 then
      raise exception 'Tu as déjà 10 annonces ouvertes : clos-en une avant d''en ouvrir une autre.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- Date de modification posée par la base, jamais par l'API
create function public.dater_modification_annonce()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

revoke execute on function public.limiter_annonces_ouvertes() from public, anon, authenticated;
revoke execute on function public.dater_modification_annonce() from public, anon, authenticated;

create trigger limiter_annonces_ouvertes
  before insert or update of statut on public.annonces
  for each row execute function public.limiter_annonces_ouvertes();

create trigger dater_modification_annonce
  before update on public.annonces
  for each row execute function public.dater_modification_annonce();
