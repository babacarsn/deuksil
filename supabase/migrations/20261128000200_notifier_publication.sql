-- =============================================================================
-- DEUKSIL — Migration du 28 novembre 2026 : notification (qui sonne) à la publication
--
-- La notification était créée par le navigateur de celui qui publie ; la base
-- refuse (à raison) d'écrire dans les notifications d'un autre : l'administrateur,
-- l'agence ou l'agent n'étaient jamais prévenus. La base prévient elle-même :
-- * annonce publiée (ou validée) : l'annonceur, l'agent qui l'a saisie, les
--   administrateurs, et tous les clients (« Nouvelle annonce : … ») ;
-- * annonce d'un agent envoyée en validation : l'agence.
-- Chaque notification fait sonner le tableau de bord de la personne (carillon du
-- site), tout de suite grâce au temps réel (Realtime) sur les notifications.
-- Une seule notification par annonce et par personne. Rejouable sans risque.
-- =============================================================================

create or replace function app.notifier_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_titre text := left(coalesce(nullif(trim(new.title), ''), 'Votre annonce'), 120);
begin
  -- Une notification qui échoue ne doit jamais empêcher la publication.
  begin
  if new.listing_status = 'publiee' and (tg_op = 'INSERT' or old.listing_status is distinct from 'publiee') then
    insert into public.notifications (user_id, text, link, key)
    select d.uid, d.txt, d.lien, left(d.cle, 120)
      from (values
        (new.owner_id, format('Votre annonce « %s » est en ligne.', v_titre), '#/property/' || new.id, 'pub:' || new.id),
        (new.agent_id, format('Votre annonce « %s » est en ligne.', v_titre), '#/property/' || new.id, 'pub:' || new.id)
      ) as d(uid, txt, lien, cle)
     where d.uid is not null
       and exists (select 1 from public.profiles p where p.id = d.uid)
    on conflict (user_id, key) where key is not null do nothing;

    insert into public.notifications (user_id, text, link, key)
    select p.id, left(format('Nouvelle annonce en ligne : « %s »%s.', v_titre, coalesce(' — ' || nullif(new.city, ''), '')), 1000),
           '#/admin/listings', left('pub-admin:' || new.id, 120)
      from public.profiles p
     where p.role = 'admin' and p.status = 'actif' and p.id is distinct from new.owner_id
    on conflict (user_id, key) where key is not null do nothing;

    -- Tous les clients : « Nouvelle annonce » (ceux dont une alerte correspond reçoivent
    -- déjà le message de leur alerte, plus précis : pas de doublon).
    insert into public.notifications (user_id, text, link, key)
    select p.id,
           left(format('Nouvelle annonce : « %s »%s%s.', v_titre,
                coalesce(' à ' || nullif(new.city, ''), ''),
                case when new.price > 0 then ' — ' || replace(to_char(new.price, 'FM999G999G999G999'), ',', ' ') || ' FCFA'
                     || case when new.transaction = 'location' then ' / mois' else '' end else '' end), 1000),
           '#/property/' || new.id, left('pub-client:' || new.id, 120)
      from public.profiles p
     where p.role = 'client' and p.status = 'actif'
       and p.id is distinct from new.owner_id and p.id is distinct from new.agent_id
       and coalesce(p.parent_id, p.id) is distinct from new.owner_id
       and not exists (select 1 from public.saved_searches s
                        where s.user_id = p.id and app.alerte_correspond(s.criteria, new))
    on conflict (user_id, key) where key is not null do nothing;

  elsif new.listing_status = 'avalider' and (tg_op = 'INSERT' or old.listing_status is distinct from 'avalider')
        and new.agent_id is not null and new.owner_id is not null and new.agent_id <> new.owner_id then
    insert into public.notifications (user_id, text, link, key)
    values (new.owner_id, format('« %s » attend votre validation avant d''être publiée.', v_titre),
            '#/agency/properties', left('avalider:' || new.id || ':' || extract(epoch from now())::bigint, 120))
    on conflict (user_id, key) where key is not null do nothing;
  end if;
  exception when others then
    raise warning 'notifier_publication (%): %', new.id, sqlerrm;
  end;
  return new;
end $$;
revoke all on function app.notifier_publication() from public;

drop trigger if exists notifier_publication on public.properties;
create trigger notifier_publication after insert or update of listing_status on public.properties
  for each row execute function app.notifier_publication();

-- Temps réel : chaque nouvelle notification arrive tout de suite dans le tableau de
-- bord concerné (la lecture reste limitée par les règles d'accès : chacun les siennes).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
