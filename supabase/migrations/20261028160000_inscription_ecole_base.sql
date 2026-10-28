-- Inscription réservée aux élèves, appliquée par la base elle-même : aucun compte ne peut être créé, ni changer
-- d'adresse, hors @mail-esd.com, quel que soit le chemin (appli, requête directe à Supabase, tableau de bord).
-- Actif dès cette migration, sans réglage à activer. La règle reste écrite à un seul endroit : la fonction
-- public.verifier_adresse_ecole (migration 20261028150000). Le crochet « Before User Created » peut aussi être
-- activé dans Authentication → Hooks : il renverrait seulement un message plus clair qu'une erreur de base.

create function public.refuser_adresse_hors_ecole()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  refus jsonb := public.verifier_adresse_ecole(jsonb_build_object('user', jsonb_build_object('email', new.email)));
begin
  if refus ? 'error' then
    raise exception '%', refus -> 'error' ->> 'message' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Le déclencheur n'est appelé que par la base : ni les visiteurs ni les comptes ne peuvent l'utiliser
revoke execute on function public.refuser_adresse_hors_ecole() from public, anon, authenticated;

create trigger refuser_adresse_hors_ecole
  before insert or update of email on auth.users
  for each row execute function public.refuser_adresse_hors_ecole();
