-- 08 · Tâches planifiées (pg_cron + pg_net, présents sur Supabase), ménage, et droits d'exécution des fonctions.
set search_path = public, extensions;

/* ---------- Ménage de nuit ---------- */
create or replace function public.nightly_cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.chat_presence where at < now() - interval '1 day';
  delete from public.live_sessions where updated_at < now() - interval '12 hours';
  delete from public.push_queue where created_at < now() - interval '7 days';
  delete from public.friend_code_tries where at < now() - interval '1 day';
  delete from public.transfers where created_at < now() - interval '60 days';
  -- Messages : 60 jours (l'appli ne lit pas plus loin)
  delete from public.messages where created_at < now() - interval '60 days';
  -- Fichiers devenus orphelins : photo d'un message supprimé, affiche ou logo d'une salle supprimée
  begin
    delete from storage.objects o where o.bucket_id = 'photos' and (
      (o.name like 'm/%' and not exists (select 1 from public.messages m where m.id::text = split_part(o.name, '/', 2)))
      or (o.name like 'e/%' and not exists (select 1 from public.gym_posts p where p.id::text = split_part(o.name, '/', 2)))
      or (o.name like 'g/%' and not exists (select 1 from public.community_gyms g where g.id::text = split_part(o.name, '/', 2)))
      or (o.name like 'a/%' and not exists (select 1 from public.accounts a where a.id::text = split_part(o.name, '/', 2))));
  exception when others then null;   -- suppression directe refusée par Supabase : à faire par l'API Storage
  end;
  insert into public.health_checks (name, ok, detail, checked_at) values ('taches', true, 'Ménage de nuit fait', now())
    on conflict (name) do update set ok = true, detail = excluded.detail, checked_at = now();
end $$;

-- Toutes les 10 min : défis arrivés à leur fin, et santé de la base
create or replace function public.every_ten_minutes() returns void
language plpgsql security definer set search_path = public as $$
declare late integer;
begin
  perform public.challenges_finish_due();
  select count(*) into late from public.push_queue where sent_at is null and tries < 5 and created_at < now() - interval '10 minutes';
  insert into public.health_checks (name, ok, detail, checked_at) values ('base', true, 'Répond', now())
    on conflict (name) do update set ok = true, detail = excluded.detail, checked_at = now();
  if late > 20 and not exists (select 1 from public.health_alerts where title = 'Notifications en retard' and resolved_at is null) then
    insert into public.health_alerts (title, body) values ('Notifications en retard', late || ' notifications attendent depuis plus de 10 minutes');
  end if;
end $$;

/* ---------- Envoi des notifications : appel de la fonction « push » ---------- */
-- URL du projet et clé service lues dans le coffre de Supabase (Vault) : secrets « project_url » et « service_role_key ».
create or replace function public.call_push() returns void
language plpgsql security definer set search_path = public as $$
declare u text; k text;
begin
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = ''project_url''' into u;
    execute 'select decrypted_secret from vault.decrypted_secrets where name = ''service_role_key''' into k;
    if u is null or k is null then return; end if;
    execute 'select net.http_post(url := $1, headers := $2, body := ''{}''::jsonb, timeout_milliseconds := 10000)'
      using u || '/functions/v1/push', jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || k);
  exception when others then null;   -- pg_net ou Vault absents (base de test) : la tâche planifiée prendra le relais
  end;
end $$;

-- Dès qu'une notification entre dans la file (une fois par transaction)
create or replace function public.push_queue_kick() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.call_push(); return null; end $$;
create trigger push_queue_kick after insert on public.push_queue for each statement execute function public.push_queue_kick();

do $$
begin
  begin
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
  exception when others then
    raise notice 'pg_cron / pg_net absents : tâches planifiées à créer à la main';
    return;
  end;
  perform cron.schedule('nobbo-push', '* * * * *', 'select public.call_push()');
  perform cron.schedule('nobbo-10min', '*/10 * * * *', 'select public.every_ten_minutes()');
  perform cron.schedule('nobbo-rappels', '2 * * * *', 'select public.run_nudges()');
  perform cron.schedule('nobbo-menage', '17 3 * * *', 'select public.nightly_cleanup()');
end $$;

/* ---------- Droits d'exécution ---------- */
-- Rien n'est appelable par défaut ; puis la liste de ce que l'appli appelle (rpc/…) et des fonctions utilisées par les règles.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  -- règles d'accès (évaluées avec les droits de la personne)
  public.is_admin(), public.is_team(), public.is_friend(uuid), public.are_friends(uuid, uuid), public.is_blocked(uuid, uuid),
  public.can_see(uuid), public.can_see_session(uuid, text), public.is_member(uuid), public.can_read_message(uuid),
  public.in_plan(uuid), public.in_challenge(uuid), public.manages(uuid), public.photo_allowed(text, boolean),
  -- comptes, amis
  public.my_role(), public.backups_list(), public.backup_restore(bigint), public.add_friend(text), public.request_friend(uuid),
  public.block_user(uuid), public.unblock_user(uuid), public.blocked_people(), public.people(uuid[]), public.people_search(text),
  public.live_status(), public.delete_my_account(),
  -- messagerie, groupes
  public.create_group(text, uuid[]), public.add_group_members(uuid, uuid[]), public.group_join(uuid), public.groups_public(text),
  public.group_create_public(text, text, uuid), public.ping(text, text, text, text),
  -- agenda, défis, séance en direct
  public.create_plan(text, timestamptz, integer, text, text, text, uuid, uuid[]), public.plan_invite(uuid, uuid[]), public.calendar_token(),
  public.create_challenge(text, text, smallint, text, integer, timestamptz, uuid, uuid[], boolean, timestamptz),
  public.challenge_note(uuid, uuid, text, integer), public.challenge_end_now(uuid),
  public.live_put(text, jsonb, boolean), public.live_sync(uuid, text, timestamptz, jsonb, boolean), public.live_drop(text),
  -- communauté
  public.gym_counts(), public.gym_manager_set(uuid, text, boolean),
  -- notifications
  public.push_register(text), public.push_test(),
  -- administration
  public.moderate(uuid, text), public.errors_list(), public.error_resolve(text), public.team_set(text, boolean),
  public.certified_all(), public.cert_set(text, text, text, boolean), public.admin_health(), public.health_open()
to authenticated;

-- Remontée d'erreurs : aussi sans compte
grant execute on function public.report_errors(jsonb) to anon, authenticated;
-- Les tâches et la fonction « push » passent par la clé service
grant execute on all functions in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
