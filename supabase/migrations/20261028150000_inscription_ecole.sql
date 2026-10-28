-- Inscription réservée aux élèves de l'école : seule une adresse en @mail-esd.com peut créer un compte.
-- Crochet « Before User Created » de Supabase Auth : Auth appelle cette fonction juste avant de créer un compte,
-- et refuse toute autre adresse, même envoyée directement à Supabase sans passer par l'appli.
-- À activer une fois dans Supabase : Authentication → Hooks → Before User Created → Postgres →
-- public.verifier_adresse_ecole (retour arrière : désactiver le crochet au même endroit).
-- Le formulaire vérifie la même règle pour un message clair (src/lib/inscription.ts, DOMAINE_ECOLE).

create function public.verifier_adresse_ecole(event jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  -- Domaine exact, en minuscules, après un seul @ : ni sous-domaine, ni adresse piège (…@mail-esd.com.pirate.fr)
  if lower(btrim(coalesce(event -> 'user' ->> 'email', ''))) ~ '^[^@[:space:]]+@mail-esd\.com$' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Inscription réservée aux adresses @mail-esd.com.'
  ));
end;
$$;

-- Seul Supabase Auth peut l'appeler : ni les visiteurs ni les comptes, par l'API
revoke execute on function public.verifier_adresse_ecole(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.verifier_adresse_ecole(jsonb) to supabase_auth_admin;
