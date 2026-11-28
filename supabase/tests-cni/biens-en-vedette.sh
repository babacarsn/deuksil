#!/bin/bash
# Biens en vedette (28/11). Base « dk » préparée par rejouer.sh. Ne JAMAIS lancer sur la production.
H=${PGHOST_DK:-/tmp}; P="psql -h $H -p 54399 -U postgres -d dk -q -At"
ok=0; ko=0
t() { if [ "$2" = "$3" ]; then echo "OK    $1"; ok=$((ok+1)); else echo "ECHEC $1 : obtenu « $2 », attendu « $3 »"; ko=$((ko+1)); fi; }
AD=b2000000-0000-4000-8000-0000000000ad; PR=b2000000-0000-4000-8000-0000000000b1; B=c2000000-0000-4000-8000-0000000000e1
$P <<SQL >/dev/null
insert into auth.users(id,email,raw_user_meta_data) values ('$AD','v-admin@test.sn','{"role":"client","phone":"790000001"}'), ('$PR','v-proprio@test.sn','{"role":"owner","phone":"790000002","cni":"2026112800301"}');
update public.profiles set role='admin' where id='$AD';
insert into public.properties(id, owner_id, title, type, transaction, price, region, city, listing_status) values ('$B','$PR','Villa Saly','villa','location',500000,'Thiès','Saly','brouillon');
SQL
en() { $P 2>&1 <<SQL | tail -1
begin; set local role authenticated; select set_config('request.jwt.claim.sub','$1',true) \g /dev/null
$2
select vedette::text || '/' || (vedette_le is not null)::text from public.properties where id='$B';
commit;
SQL
}
t "L'annonceur ne peut pas se mettre en vedette" "$(en $PR "update public.properties set vedette=true where id='$B';")" "false/false"
t "L'administrateur met le bien en vedette (date notée)" "$(en $AD "update public.properties set vedette=true where id='$B';")" "true/true"
t "L'annonceur modifie son annonce : la vedette reste" "$(en $PR "update public.properties set price=520000, vedette=false where id='$B';")" "true/true"
t "L'administrateur retire la vedette" "$(en $AD "update public.properties set vedette=false where id='$B';")" "false/false"
r=$($P 2>&1 <<SQL | tail -1
begin; set local role authenticated; select set_config('request.jwt.claim.sub','$PR',true) \g /dev/null
insert into public.properties(owner_id, title, type, transaction, price, region, city, listing_status, vedette) values ('$PR','Studio','studio','location',150000,'Dakar','Dakar','brouillon', true) returning vedette;
rollback;
SQL
)
t "Nouvelle annonce : jamais en vedette d'office" "$r" "f"
echo; echo "Biens en vedette : $ok réussis, $ko échoués"
