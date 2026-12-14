-- Scénarios de bout en bout, joués comme l'appli : chaque bloc agit en tant qu'un compte (rôle authenticated).
-- Lancer sur une base de test : 00_stub_supabase.sql, puis les migrations, puis ce fichier (psql -v ON_ERROR_STOP=1).
\set A '''aaaaaaaa-0000-4000-8000-000000000001'''
\set B '''bbbbbbbb-0000-4000-8000-000000000002'''
\set C '''cccccccc-0000-4000-8000-000000000003'''
\set D '''dddddddd-0000-4000-8000-000000000004'''
insert into auth.users (id, email) values (:A, 'a@test'), (:B, 'b@test'), (:C, 'c@test'), (:D, 'd@test');
insert into public.user_roles (user_id, role) values (:D, 'admin');

create or replace function pg_temp.ok(cond boolean, what text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'ÉCHEC : %', what; end if; raise notice 'ok · %', what; end $$;
create or replace function pg_temp.fails(q text, what text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok · % (refusé : %)', what, sqlerrm; return; end;
  raise exception 'ÉCHEC : % aurait dû être refusé', what;
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- Comptes (upsert comme ensureAccount) ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.accounts (id, name, emoji, color, max, avatar, anti, goal) values (:A, 'Alix', '🦎', '#D3E8E3', 3, 'gobi', '{dalle}', 1500)
  on conflict (id) do update set name = excluded.name returning code \gset a_
insert into public.accounts (id, name, max) values (:A, 'Alix', 4) on conflict (id) do update set name = excluded.name, max = excluded.max;
select pg_temp.ok((select max from public.accounts where id = :A) = 4, 'upsert de mon compte');
select pg_temp.ok(:'a_code' ~ '^[A-Z0-9]{6}$', 'code ami de 6 caractères');
select pg_temp.fails('select live_since from public.accounts', 'lire les colonnes « en direct » directement');
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
insert into public.accounts (id, name, max) values (:B, 'Bao', 2) returning code \gset b_
reset role;
select set_config('request.jwt.claim.sub', :C, false); set role authenticated;
insert into public.accounts (id, name, max) values (:C, 'Cyd', 5) returning code \gset c_
reset role;
select set_config('request.jwt.claim.sub', :D, false); set role authenticated;
insert into public.accounts (id, name, max) values (:D, 'Dee', 1);
select pg_temp.fails($q$insert into public.accounts (id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Pirate')$q$, 'créer le compte d''un autre');
reset role;

-- ---------- Amis ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.push_subscriptions (endpoint, p256dh, auth, user_id) values ('https://push.test/a', 'k', 'x', :A);
select pg_temp.ok((public.add_friend(lower(:'b_code')) ->> 'status') = 'pending', 'A demande B par code (minuscules acceptées)');
select pg_temp.ok((public.add_friend(:'a_code') ->> 'status') = 'self', 'son propre code');
select pg_temp.ok((public.add_friend('ZZZZZZ') ->> 'status') = 'not_found', 'code inconnu');
select pg_temp.ok((public.request_friend(:C) ->> 'status') = 'pending', 'A demande C');
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
insert into public.push_subscriptions (endpoint, p256dh, auth, user_id) values ('https://push.test/b', 'k', 'x', :B);
select pg_temp.ok((select count(*) from public.accounts) = 2, 'B voit A (demande reçue) et lui-même');
update public.friendships set status = 'accepted' where requester = :A and addressee = :B;
select pg_temp.ok(public.are_friends(:A, :B), 'B accepte A');
reset role;
select set_config('request.jwt.claim.sub', :C, false); set role authenticated;
select pg_temp.ok((public.add_friend(:'a_code') ->> 'status') = 'accepted', 'C ajoute A qui l''avait demandé : amis');
insert into public.push_subscriptions (endpoint, p256dh, auth, user_id) values ('https://push.test/c', 'k', 'x', :C);
reset role;
select pg_temp.ok((select count(*) from public.push_queue where cat = 'amis') = 2, 'A prévenu deux fois (B et C n''avaient pas encore de notifications)');

-- ---------- État synchronisé et historique ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.user_state (user_id, data, rev) values (:A, '{"sessions":[{"id":"s1"},{"id":"s2"}]}', 1);
update public.user_state set data = '{"sessions":[{"id":"s1"}]}', rev = 2 where user_id = :A and rev = 1;
select pg_temp.ok((select count(*) from public.user_state where rev = 2) = 1, 'mise à jour avec contrôle de version');
select pg_temp.ok(jsonb_array_length(public.backups_list()) = 1, 'copie gardée avant la perte d''une séance');
select public.backup_restore(((public.backups_list() -> 0) ->> 'id')::bigint);
select pg_temp.ok((select jsonb_array_length(data -> 'sessions') = 2 and data ? 'restoredAt' and rev = 3 from public.user_state), 'restauration');
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
select pg_temp.ok((select count(*) from public.user_state) = 0, 'B ne voit pas l''état de A');
reset role;

-- ---------- Fil : séances, bravos, commentaires ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.shared_sessions (owner, id, date, hash, data) values (:A, 's1', now(), 'h1', '{"title":"Soirée dévers"}')
  on conflict (owner, id) do update set data = excluded.data, hash = excluded.hash;
reset role;
select pg_temp.ok((select count(*) from public.push_queue where cat = 'seances') = 2, 'B et C prévenus de la séance de A');
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
select pg_temp.ok((select count(*) from public.shared_sessions where owner = :A) = 1, 'B voit la séance de son ami A');
insert into public.kudos (owner, session_id, kind) values (:A, 's1', 'fire');
update public.kudos set kind = 'muscle' where owner = :A and session_id = 's1' and from_user = :B;
insert into public.comments (owner, session_id, body, mentions) values (:A, 's1', 'Bien joué !', array[:C]::uuid[]) returning id \gset cm_
select pg_temp.ok((select author_name from public.comments where id = :'cm_id') = 'Bao', 'nom de l''auteur copié par la base');
reset role;
select set_config('request.jwt.claim.sub', :D, false); set role authenticated;
select pg_temp.ok((select count(*) from public.shared_sessions) = 0, 'un inconnu ne voit pas la séance');
select pg_temp.fails($q$insert into public.kudos (owner, session_id) values ('aaaaaaaa-0000-4000-8000-000000000001', 's1')$q$, 'bravo d''un inconnu');
reset role;
select set_config('request.jwt.claim.sub', :C, false); set role authenticated;
insert into public.comment_likes (comment_id) values (:'cm_id');
select pg_temp.ok((select count(*) from public.comments where owner = :A) = 1, 'C (ami de A) voit le commentaire de B');
select pg_temp.ok(jsonb_array_length(public.people(array[:B]::uuid[])) = 1, 'C voit le prénom de B (ami d''ami)');
reset role;
select pg_temp.ok((select count(*) from public.push_queue where cat in ('bravos', 'commentaires', 'jaime')) = 4, 'bravo, commentaire, mention et j''aime en file');

-- ---------- Messages et groupes ----------
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
insert into public.messages (to_user, body) values (:A, 'On grimpe ce soir ?') returning id \gset m_
select pg_temp.fails($q$insert into public.messages (to_user, body) values ('cccccccc-0000-4000-8000-000000000003', 'Salut')$q$, 'message à un non-ami');
reset role;
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
update public.messages set read_at = now() where from_user = :B and to_user = :A and read_at is null;
insert into public.message_likes (message_id, kind) values (:'m_id', 'fire');
select public.create_group('Les dévers', array[:B, :C]::uuid[]) as g \gset
insert into public.messages (group_id, body) values (:'g', 'Bienvenue');
select pg_temp.ok(length(public.ping('d1', '*', null, 'abc123def')) = 32, 'ping renvoie une empreinte');
reset role;
select set_config('request.jwt.claim.sub', :C, false); set role authenticated;
select pg_temp.ok((select count(*) from public.messages where group_id = :'g') = 1, 'C lit le groupe');
update public.chat_members set muted = true where group_id = :'g' and user_id = :C;
select pg_temp.ok((select count(*) from public.messages where to_user = :A) = 0, 'C ne lit pas les messages privés de A');
reset role;
select pg_temp.ok((select count(*) from public.push_queue where cat = 'messages') = 3, 'message privé + groupe (2 membres) en file');

-- ---------- Agenda ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
select public.create_plan('Bloc du jeudi', now() + interval '2 days', 120, 'Climb Up', 'bloc', null, null, array[:B]::uuid[]) as p \gset
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
select pg_temp.ok((select count(*) from public.plans) = 1 and (select count(*) from public.messages where plan_id = :'p') = 1, 'B voit la séance prévue et sa carte');
update public.plan_members set status = 'yes' where plan_id = :'p' and user_id = :B;
select pg_temp.ok((select answered_at is not null from public.plan_members where plan_id = :'p' and user_id = :B), 'réponse datée');
reset role;
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
update public.plans set starts_at = now() + interval '3 days' where id = :'p';
select pg_temp.ok(char_length(public.calendar_token()) = 36, 'adresse secrète du calendrier');
reset role;

-- ---------- Défis ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
select public.create_challenge('', 'blocs', 2::smallint, 'course', null, now() + interval '7 days', null, array[:B, :C]::uuid[], false, null) as d \gset
select public.create_challenge('Premier à 20', 'blocs', null, 'objectif', 20, now() + interval '7 days', :'g', '{}', false, null) as d2 \gset
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
update public.challenge_members set status = 'in' where challenge_id = :'d' and user_id = :B;
update public.challenge_members set progress = 5 where challenge_id = :'d' and user_id = :B;
update public.challenge_members set progress = 3 where challenge_id = :'d' and user_id = :B;
select pg_temp.ok((select progress from public.challenge_members where challenge_id = :'d' and user_id = :B) = 5, 'la progression ne baisse pas');
update public.challenge_members set status = 'in' where challenge_id = :'d2' and user_id = :B;
update public.challenge_members set progress = 21 where challenge_id = :'d2' and user_id = :B;
select pg_temp.ok((select winner = :B and finished from public.challenges where id = :'d2'), 'premier à l''objectif : gagnant');
reset role;
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
update public.challenge_members set progress = 9 where challenge_id = :'d' and user_id = :A;
select public.challenge_end_now(:'d');
select pg_temp.ok((select winner = :A and finished from public.challenges where id = :'d'), 'course terminée : le plus haut gagne');
reset role;
select pg_temp.ok((select count(*) from public.push_queue where cat = 'defis' and title like '%dépassé%') = 1, 'dépassement signalé');

-- ---------- Séance partagée en direct ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.session_invites (to_user, session_id, title) values (:B, 'live1', 'Séance du soir');
select public.live_put('live1', '{"title":"Séance du soir","parts":[{"k":"pA"},{"k":"f:bbbbbbbb-0000-4000-8000-000000000002"}]}', false);
reset role;
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
select pg_temp.ok(public.live_sync(:A, 'live1') ? 'none', 'invitation pas encore acceptée : rien');
update public.session_invites set status = 'accepted' where to_user = :B and session_id = 'live1';
select pg_temp.ok(jsonb_array_length(public.live_sync(:A, 'live1', null,
  '[{"p":"f:bbbbbbbb-0000-4000-8000-000000000002","i":"e1","d":{"k":"bloc","lv":2}}]'::jsonb) -> 'events') = 1, 'B note son bloc');
select pg_temp.fails($q$select public.live_sync('aaaaaaaa-0000-4000-8000-000000000001', 'live1', null, '[{"p":"pA","i":"e9","d":{"k":"bloc"}}]')$q$, 'B écrit la partie de A');
reset role;
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
select public.live_sync(:A, 'live1', null, '[{"p":"f:bbbbbbbb-0000-4000-8000-000000000002","i":"e1","d":null}]'::jsonb) as r \gset
select pg_temp.ok((select count(*) from jsonb_array_elements(:'r'::jsonb -> 'events')) = 0 and jsonb_array_length(:'r'::jsonb -> 'members') = 2,
  'l''organisateur retire le bloc ; deux membres');
select public.live_drop('live1');
reset role;

-- ---------- Signalement, modération, erreurs, bugs ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
insert into public.reports (kind, ref, reason) values ('message', :'m_id', 'spam');
select pg_temp.ok((select count(*) from public.reports) = 0, 'un signalement ne se relit pas (sauf admin)');
reset role;
select pg_temp.ok((select target = :B and snapshot ->> 'body' = 'On grimpe ce soir ?' from public.reports), 'auteur retrouvé et contenu copié');
select set_config('request.jwt.claim.sub', :D, false); set role authenticated;
select public.moderate((select id from public.reports limit 1), 'remove');
select pg_temp.ok(not exists (select 1 from public.messages where id = :'m_id'), 'contenu retiré par un admin');
select pg_temp.ok((public.admin_health() -> 'totals' ->> 'comptes')::int = 4, 'santé de Nobbo');
select pg_temp.ok(jsonb_array_length(public.cert_set(:'c_code', 'coach', 'Bloc', true) -> 'list') = 1, 'certification');
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select public.report_errors('[{"message":"x is undefined for a@b.fr","source":"js/pages.js","line":12,"count":2}]');
insert into public.bug_reports (message, contact) values ('Le bouton ne marche pas', null);
reset role;
select pg_temp.ok((select message from public.app_errors) = 'x is undefined for …@…', 'erreur anonymisée');
select set_config('request.jwt.claim.sub', :B, false); set role authenticated;
select pg_temp.fails('select public.errors_list()', 'liste des erreurs pour un non-admin');
select pg_temp.fails($q$select public.moderate('00000000-0000-4000-8000-000000000000', 'close')$q$, 'modération par un non-admin');
reset role;

-- ---------- Photos ----------
select set_config('request.jwt.claim.sub', :A, false); set role authenticated;
select pg_temp.ok(public.photo_allowed('a/' || :A, true) and not public.photo_allowed('a/' || :B, true), 'photo de profil : seulement la mienne');
select pg_temp.ok(public.photo_allowed('a/' || :B, false), 'je vois la photo d''un ami');
reset role;
select set_config('request.jwt.claim.sub', :D, false); set role authenticated;
select pg_temp.ok(not public.photo_allowed('a/' || :A, false), 'pas celle d''un inconnu');
reset role;

-- ---------- Blocage et suppression de compte ----------
select set_config('request.jwt.claim.sub', :C, false); set role authenticated;
select public.block_user(:A);
select pg_temp.ok(not public.are_friends(:A, :C) and (public.add_friend(:'a_code') ->> 'status') = 'blocked', 'blocage : amitié retirée');
select public.delete_my_account();
reset role;
select pg_temp.ok(not exists (select 1 from public.accounts where id = :C), 'compte supprimé avec ses données');
select pg_temp.ok((select count(*) from public.push_queue where sent_at is null) > 10, 'file de notifications remplie');
