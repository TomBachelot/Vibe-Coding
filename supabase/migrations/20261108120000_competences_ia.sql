-- Lot D : compétences du profil public (D1, D2) et limites quotidiennes des IA (D3, D5, et G2 plus tard).
-- Les règles de chaque table sont dans cette migration (fiche, « Partout »). Rien n'est supprimé ni transformé :
-- une colonne ajoutée (vide pour les comptes existants), une table et trois fonctions.

-- Compétences : 10 au plus, de 1 à 40 caractères chacune, sans espace au bord, sans doublon (majuscules
-- comprises), sans caractère de contrôle ni chevron, et jamais de coordonnées (le profil est public).
create function public.competences_valides(liste text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_length(liste, 1), 0) <= 10
     and array_position(liste, null) is null
     and not exists (
       select 1 from unnest(liste) as c
       where char_length(c) not between 1 and 40
          or c <> btrim(c)
          or c ~ '[[:cntrl:]<>]'
          or public.contient_coordonnees(c)
     )
     and (select count(distinct lower(c)) from unnest(liste) as c) = coalesce(array_length(liste, 1), 0)
$$;

alter table public.profils
  add column competences text[] not null default '{}'
  constraint competences_valides check (public.competences_valides(competences));

-- Règle d'or 2 : chacun ne modifie que ses propres compétences ; le prénom, lui, reste non modifiable.
grant update (competences) on public.profils to authenticated;

create policy "Modifier mes compétences"
  on public.profils for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Limites des IA, par compte et par jour (heure de Paris) : 5 analyses de CV, 20 rédactions, 20 suggestions.
-- Le compteur est écrit par la base seule (consommer_ia), jamais par l'API : impossible de le remettre à zéro.
create table public.usages_ia (
  compte uuid not null references auth.users (id) on delete cascade,
  usage text not null check (usage in ('cv', 'redaction', 'suggestion')),
  jour date not null,
  nombre integer not null check (nombre between 1 and 20),
  primary key (compte, usage, jour)
);

alter table public.usages_ia enable row level security;
revoke all on public.usages_ia from anon, authenticated;
grant select on public.usages_ia to authenticated;

create policy "Mes usages des IA"
  on public.usages_ia for select
  to authenticated
  using (compte = (select auth.uid()));

create function public.limite_ia(quoi text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case quoi when 'cv' then 5 when 'redaction' then 20 when 'suggestion' then 20 end
$$;

-- Compte un appel à l'IA pour le compte connecté. Renvoie vrai si l'appel peut partir, faux si la limite du
-- jour est atteinte (le compteur ne bouge plus) : l'appli n'appelle l'IA qu'après un « vrai ».
create function public.consommer_ia(quoi text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := auth.uid();
  limite integer := public.limite_ia(quoi);
  aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  compte_apres integer;
begin
  if moi is null then
    raise exception 'Connecte-toi pour utiliser l’IA.';
  end if;
  if limite is null then
    raise exception 'Usage de l’IA inconnu.';
  end if;
  insert into public.usages_ia as u (compte, usage, jour, nombre)
  values (moi, quoi, aujourdhui, 1)
  on conflict (compte, usage, jour) do update set nombre = u.nombre + 1 where u.nombre < limite
  returning nombre into compte_apres;
  return compte_apres is not null;
end;
$$;

-- Ce qu'il reste aujourd'hui au compte connecté (affiché à l'écran, sans rien consommer)
create function public.reste_ia(quoi text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(public.limite_ia(quoi) - coalesce((
    select nombre from public.usages_ia
    where compte = auth.uid() and usage = quoi and jour = (now() at time zone 'Europe/Paris')::date
  ), 0), 0)
  where auth.uid() is not null and public.limite_ia(quoi) is not null
$$;

revoke execute on function public.consommer_ia(text) from public, anon;
revoke execute on function public.reste_ia(text) from public, anon;
grant execute on function public.consommer_ia(text) to authenticated;
grant execute on function public.reste_ia(text) to authenticated;
