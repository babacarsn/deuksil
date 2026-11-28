-- =============================================================================
-- DEUKSIL — Migration du 28 novembre 2026 : biens « en vedette » choisis par l'admin
--
-- properties.vedette (oui/non) et vedette_le (depuis quand). Seul un administrateur
-- peut mettre un bien en vedette ou l'en retirer : pour tout autre compte, la valeur
-- est conservée telle quelle (un annonceur ne peut pas se mettre en avant lui-même).
-- L'accueil du site montre les biens en vedette en premier.
-- Rejouable sans risque.
-- =============================================================================

alter table public.properties add column if not exists vedette boolean not null default false;
alter table public.properties add column if not exists vedette_le timestamptz;
create index if not exists properties_vedette on public.properties (vedette_le desc) where vedette;

create or replace function app.proteger_vedette() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and not app.est_admin() then
    if tg_op = 'INSERT' then new.vedette := false; new.vedette_le := null;
    else new.vedette := old.vedette; new.vedette_le := old.vedette_le; end if;
    return new;
  end if;
  if new.vedette and (tg_op = 'INSERT' or not old.vedette) then new.vedette_le := coalesce(new.vedette_le, now()); end if;
  if not new.vedette then new.vedette_le := null; end if;
  return new;
end $$;

drop trigger if exists proteger_vedette on public.properties;
create trigger proteger_vedette before insert or update of vedette, vedette_le on public.properties
  for each row execute function app.proteger_vedette();
