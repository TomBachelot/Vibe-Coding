-- Inscription ouverte aux deux adresses de l'école : @mail-esd.com et @mail-esp.com (demande du 02/11).
-- Même règle qu'avant, une seule fonction (utilisée par le déclencheur refuser_adresse_hors_ecole et le crochet
-- « Before User Created ») : domaine exact, en minuscules, après un seul @ ; ni sous-domaine, ni adresse piège
-- (…@mail-esp.com.pirate.fr). Retour arrière : remettre l'ancienne expression (migration 20261028150000).
create or replace function public.verifier_adresse_ecole(event jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if lower(btrim(coalesce(event -> 'user' ->> 'email', ''))) ~ '^[^@[:space:]]+@(mail-esd|mail-esp)\.com$' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Inscription réservée aux adresses @mail-esd.com et @mail-esp.com.'
  ));
end;
$$;
