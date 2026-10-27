-- A4 : profil public, créé automatiquement à l'inscription (guide Supabase « User Management »).
-- Lisible par tous (exception prévue par la fiche : prénom public), jamais modifiable en direct.
-- Aucune coordonnée ici : l'email reste dans auth.users, le téléphone aura sa propre table (C1).

create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  -- 1 à 40 caractères, sans espace au bord ; ni chiffre, ni @, ni : ou /, ni < ou >, ni caractère de contrôle :
  -- aucun numéro, email ou lien ne peut entrer dans le profil public (l'appli vérifie aussi, plus finement)
  prenom text not null check (
    char_length(prenom) between 1 and 40
    and prenom = btrim(prenom)
    and prenom !~ '[0-9@:/<>[:cntrl:]]'
  ),
  cree_le timestamptz not null default now()
);

alter table public.profils enable row level security;

-- Droits : lecture seule pour l'API ; la création passe par le déclencheur, la suppression par celle du compte
revoke all on public.profils from anon, authenticated;
grant select on public.profils to anon, authenticated;

-- Exception documentée (fiche, DECISIONS.md) : le profil public est lisible par tous, avec ou sans compte
create policy "Profils publics lisibles par tous"
  on public.profils for select
  to anon, authenticated
  using (true);

-- Crée le profil à partir du prénom envoyé à l'inscription. Si le prénom est refusé, l'inscription échoue.
create function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profils (id, prenom)
  values (new.id, btrim(regexp_replace(new.raw_user_meta_data ->> 'prenom', '\s+', ' ', 'g')));
  return new;
end;
$$;

revoke execute on function public.creer_profil() from public, anon, authenticated;

create trigger creer_profil_a_l_inscription
  after insert on auth.users
  for each row execute function public.creer_profil();
