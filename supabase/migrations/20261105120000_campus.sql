-- Campus (05/11) : chaque étudiant choisit son campus ESP · ESD à l'inscription, et ne voit que les annonces de
-- son campus. Ajout seul : rien n'est supprimé. Les comptes créés avant cette règle n'ont pas de campus : l'appli
-- le leur demande à la connexion.
-- Les 6 campus communs ESP · ESD en France : Paris, Lyon, Bordeaux, Toulouse, Nantes, Lille.

-- 1. Le campus du compte, dans ses préférences (privées : lues et modifiées par leur seul propriétaire)
alter table public.preferences
  add column campus text check (campus in ('paris', 'lyon', 'bordeaux', 'toulouse', 'nantes', 'lille'));

grant update (campus) on public.preferences to authenticated;

-- Une fois choisi, le campus peut changer mais pas redevenir vide
create function public.garder_campus()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.campus is not null and new.campus is null then
    raise exception 'Choisis un campus.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.garder_campus() from public, anon, authenticated;

create trigger garder_campus
  before update of campus on public.preferences
  for each row execute function public.garder_campus();

-- Le campus du formulaire d'inscription est recopié s'il est dans la liste ; sinon, rien (demandé à la connexion)
create or replace function public.creer_coordonnees()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  campus text := new.raw_user_meta_data ->> 'campus';
begin
  if tg_op = 'INSERT' then
    insert into public.coordonnees (id, email) values (new.id, coalesce(new.email, ''));
    insert into public.preferences (id, campus)
    values (new.id, case when campus in ('paris', 'lyon', 'bordeaux', 'toulouse', 'nantes', 'lille') then campus end);
  elsif new.email is distinct from old.email then
    update public.coordonnees set email = coalesce(new.email, ''), modifie_le = now() where id = new.id;
  end if;
  return new;
end;
$$;

-- Campus du compte connecté (pour l'appli). Un visiteur ne peut pas l'appeler.
create function public.mon_campus()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select campus from public.preferences where id = auth.uid()
$$;

revoke execute on function public.mon_campus() from public, anon, authenticated;
grant execute on function public.mon_campus() to authenticated;

-- 2. Le campus d'une annonce : celui de son auteur, posé par la base (jamais écrit par l'API : aucun droit sur
-- cette colonne). Il suit l'auteur s'il change de campus.
alter table public.annonces
  add column campus text check (campus in ('paris', 'lyon', 'bordeaux', 'toulouse', 'nantes', 'lille'));

update public.annonces a set campus = p.campus from public.preferences p where p.id = a.auteur;

create index annonces_campus_ouvertes on public.annonces (campus, cree_le desc) where statut = 'ouverte';

create function public.poser_campus_annonce()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select campus into new.campus from public.preferences where id = new.auteur;
  if new.campus is null then
    raise exception 'Choisis ton campus avant de publier une annonce.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.poser_campus_annonce() from public, anon, authenticated;

create trigger poser_campus_annonce
  before insert on public.annonces
  for each row execute function public.poser_campus_annonce();

create function public.suivre_campus()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.annonces set campus = new.campus where auteur = new.id;
  return new;
end;
$$;

revoke execute on function public.suivre_campus() from public, anon, authenticated;

create trigger suivre_campus
  after update of campus on public.preferences
  for each row when (new.campus is distinct from old.campus)
  execute function public.suivre_campus();

-- 3. Lecture des annonces. Un visiteur voit les annonces ouvertes de tous les campus (il choisit son campus à
-- l'écran : la liste reste une vitrine, critère du cours). Un compte connecté voit les annonces ouvertes de son
-- campus, et toujours les siennes. Les deux règles existantes sont remplacées par ces deux-là.
drop policy "Annonces ouvertes lisibles par tous" on public.annonces;
drop policy "Mes annonces lisibles par leur auteur" on public.annonces;

-- Exception documentée (fiche, DECISIONS.md) : la vitrine des annonces ouvertes, sans compte
create policy "Annonces ouvertes lisibles sans compte"
  on public.annonces for select
  to anon
  using (statut = 'ouverte');

create policy "Annonces ouvertes de mon campus, et les miennes"
  on public.annonces for select
  to authenticated
  using (
    auteur = (select auth.uid())
    or (statut = 'ouverte' and campus = (select p.campus from public.preferences p where p.id = (select auth.uid())))
  );

-- 4. Demander le contact : seulement sur une annonce de son campus (même par requête directe)
create or replace function public.preparer_demande()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a record;
begin
  select auteur, statut, campus into a from public.annonces where id = new.annonce;
  if not found or a.statut <> 'ouverte' then
    raise exception 'Cette annonce n''est plus ouverte.' using errcode = 'check_violation';
  end if;
  if a.auteur = new.demandeur then
    raise exception 'Tu ne peux pas demander le contact sur ta propre annonce.' using errcode = 'check_violation';
  end if;
  if a.campus is null or a.campus is distinct from (select campus from public.preferences where id = new.demandeur) then
    raise exception 'Cette annonce est sur un autre campus.' using errcode = 'check_violation';
  end if;
  new.destinataire := a.auteur;
  new.statut := 'en_attente';
  new.vue_par_destinataire := false;
  new.vue_par_demandeur := true;
  new.cree_le := now();
  new.repondue_le := null;
  return new;
end;
$$;
