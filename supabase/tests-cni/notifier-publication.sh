#!/bin/bash
# Notification à la publication (28/11). Base « dk » préparée par rejouer.sh. Ne JAMAIS lancer sur la production.
H=${PGHOST_DK:-/tmp}; P="psql -h $H -p 54399 -U postgres -d dk -q -At"
ok=0; ko=0
t() { if [ "$2" = "$3" ]; then echo "OK    $1"; ok=$((ok+1)); else echo "ECHEC $1 : obtenu « $2 », attendu « $3 »"; ko=$((ko+1)); fi; }
CL1=b1000000-0000-4000-8000-0000000000c1; CL2=b1000000-0000-4000-8000-0000000000c2
AG=b1000000-0000-4000-8000-0000000000a1; AGT=b1000000-0000-4000-8000-0000000000a2; AD=b1000000-0000-4000-8000-0000000000ad; PR=b1000000-0000-4000-8000-0000000000b1
B1=c1000000-0000-4000-8000-0000000000e1; B2=c1000000-0000-4000-8000-0000000000e2
$P <<SQL >/dev/null
insert into auth.users(id,email,raw_user_meta_data) values
 ('$AG','np-agence@test.sn','{"role":"agency","agency_name":"Agence NP","phone":"780000001"}'),
 ('$AD','np-admin@test.sn','{"role":"client","phone":"780000002"}'),
 ('$PR','np-proprio@test.sn','{"role":"owner","phone":"780000003"}'),
 ('$CL1','np-client1@test.sn','{"role":"client","phone":"780000005"}'),
 ('$CL2','np-client2@test.sn','{"role":"client","phone":"780000006"}');
insert into public.saved_searches(user_id, name, criteria) values ('$CL2', 'Villa à Dakar', '{"transaction":"location","type":"villa","region":"Dakar"}');
update public.profiles set role='admin' where id='$AD';
insert into auth.users(id,email,raw_user_meta_data) values ('$AGT','np-agent@test.sn','{"role":"client","phone":"780000004"}');
update public.profiles set role='agent', parent_id='$AG' where id='$AGT';
SQL
n() { $P -c "select count(*) from public.notifications where user_id='$1' and key like '$2%'"; }
$P -c "insert into public.properties(id, owner_id, title, type, transaction, price, region, city, listing_status) values ('$B1','$PR','Villa Ngor','villa','location',900000,'Dakar','Dakar','publiee');" >/dev/null
t "Publication : le propriétaire est prévenu" "$(n $PR pub:)" "1"
t "Publication : l'administrateur est prévenu" "$(n $AD pub-admin:)" "1"
t "Publication : tous les clients sont prévenus" "$(n $CL1 pub-client:)" "1"
t "Texte pour les clients" "$($P -c "select text from public.notifications where user_id='$CL1' and key like 'pub-client:%'")" "Nouvelle annonce : « Villa Ngor » à Dakar — 900 000 FCFA / mois."
t "Client avec une alerte qui correspond : un seul message (celui de l'alerte)" "$($P -c "select count(*) from public.notifications where user_id='$CL2' and link='#/property/$B1'")" "1"
t "Texte de la notification" "$($P -c "select text from public.notifications where user_id='$PR' and key like 'pub:%'")" "Votre annonce « Villa Ngor » est en ligne."
$P -c "update public.properties set listing_status='pause' where id='$B1'; update public.properties set listing_status='publiee' where id='$B1';" >/dev/null
t "Remise en ligne : pas de deuxième notification" "$(n $PR pub:)" "1"
$P -c "insert into public.properties(id, owner_id, agent_id, title, type, transaction, price, region, city, listing_status) values ('$B2','$AG','$AGT','F3 Mermoz','appartement','location',400000,'Dakar','Dakar','avalider');" >/dev/null
t "Annonce d'agent à valider : l'agence est prévenue" "$(n $AG avalider:)" "1"
t "Annonce à valider : pas encore d'avis « en ligne »" "$(n $AGT pub:)" "0"
$P -c "update public.properties set listing_status='publiee' where id='$B2';" >/dev/null
t "Validation : l'agent est prévenu" "$(n $AGT pub:)" "1"
t "Validation : l'agence est prévenue" "$(n $AG pub:)" "1"
r=$($P 2>&1 <<SQL | tail -1
begin; set local role authenticated; select set_config('request.jwt.claim.sub','$PR',true) \g /dev/null
select count(*) from public.notifications where key like 'pub%';
rollback;
SQL
)
t "Chacun ne lit que ses notifications" "$r" "1"
echo; echo "Notification à la publication : $ok réussis, $ko échoués"
