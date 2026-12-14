-- 06 · Notifications push : abonnements, préférences par type (48), file d'envoi, rappels du week-end (41).
-- La base remplit push_queue ; la fonction serveur « push » (supabase/functions/push) l'envoie (Web Push, et APNs si configuré).
set search_path = public, extensions;

create table public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 600),   -- adresse Web Push, ou « apns:<jeton> » (appli iPhone)
  user_id uuid not null references public.accounts(id) on delete cascade,
  p256dh text,
  auth text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
create trigger push_subscriptions_touch before update on public.push_subscriptions for each row execute function public.touch_updated();
alter table public.push_subscriptions enable row level security;
create policy push_own on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant insert, update, delete on public.push_subscriptions to authenticated;
grant select (endpoint, user_id) on public.push_subscriptions to authenticated;

-- Jeton Apple (ou autre jeton natif) : un appareil passe d'un compte à l'autre sans erreur
create or replace function public.push_register(ep text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or char_length(ep) not between 8 and 600 then raise exception 'invalid'; end if;
  insert into public.push_subscriptions (endpoint, user_id) values (ep, auth.uid())
    on conflict (endpoint) do update set user_id = auth.uid(), updated_at = now();
end $$;

-- Types coupés par la personne : amis, messages, bravos, commentaires, jaime, seances, agenda, defis, salles
create table public.notif_prefs (
  user_id uuid primary key default auth.uid() references public.accounts(id) on delete cascade,
  off text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.notif_prefs enable row level security;
create policy notif_prefs_own on public.notif_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.notif_prefs to authenticated;

/* ---------- File d'envoi ---------- */
create table public.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.accounts(id) on delete cascade,
  cat text not null,
  title text not null,
  body text not null default '',
  url text not null default './',
  tag text,
  chat text,                          -- conversation concernée : pas d'envoi à l'appareil qui l'affiche
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  tries smallint not null default 0
);
create index push_queue_todo on public.push_queue (created_at) where sent_at is null;
alter table public.push_queue enable row level security;

create or replace function public.notify(u uuid, cat text, title text, body text, url text default './', tag text default null,
  chat text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if u is null or u = auth.uid() then return; end if;
  if exists (select 1 from public.notif_prefs where user_id = u and cat = any(off)) then return; end if;
  if not exists (select 1 from public.push_subscriptions where user_id = u) then return; end if;
  insert into public.push_queue (user_id, cat, title, body, url, tag, chat)
    values (u, cat, left(title, 80), left(coalesce(body, ''), 200), url, tag, chat);
end $$;

create or replace function public.acc_name(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.accounts where id = u), 'Un ami') $$;

-- Test depuis Réglages
create or replace function public.push_test() returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.push_queue (user_id, cat, title, body, url)
    select auth.uid(), 'test', '🔔 Test réussi', 'Les notifications de Nobbo marchent sur cet appareil.', './?n=notifs'
    where exists (select 1 from public.push_subscriptions where user_id = auth.uid());
end $$;

/* ---------- Ce qui déclenche une notification ---------- */
create or replace function public.on_friendship() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.addressee, 'amis', 'Demande d’ami', public.acc_name(new.requester) || ' veut être ton ami', './?n=notifs', 'ami');
  elsif new.status = 'accepted' and old.status <> 'accepted' then
    perform public.notify(new.requester, 'amis', 'Nouvel ami 🤝', public.acc_name(new.addressee) || ' a accepté ta demande', './?n=notifs', 'ami');
  end if;
  return null;
end $$;
create trigger notify_friendship after insert or update of status on public.friendships for each row execute function public.on_friendship();

create or replace function public.msg_text(m public.messages) returns text language sql immutable as $$
  select case when m.plan_id is not null then '📅 Séance prévue' when m.challenge_id is not null then '🏆 Défi'
    when m.photo then '📷 Photo' || case when m.body <> '' then ' · ' || m.body else '' end
    when m.gif is not null then '🎞️ GIF' when m.ref is not null then '🧗 Séance' || case when m.body <> '' then ' · ' || m.body else '' end
    else m.body end $$;

create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare g public.chat_groups; r record;
begin
  if new.to_user is not null then
    if not public.is_blocked(new.from_user, new.to_user) then
      perform public.notify(new.to_user, 'messages', coalesce(new.author_name, 'Message'), public.msg_text(new),
        './?n=chat&u=' || new.from_user, 'm' || new.from_user, new.from_user::text);
    end if;
  else
    select * into g from public.chat_groups where id = new.group_id;
    for r in select user_id, muted from public.chat_members where group_id = new.group_id and user_id <> new.from_user loop
      if (not r.muted or r.user_id = any(new.mentions)) and not public.is_blocked(new.from_user, r.user_id) then
        perform public.notify(r.user_id, 'messages', g.name, coalesce(new.author_name, 'Quelqu’un') || ' : ' || public.msg_text(new),
          './?n=chat&g=' || new.group_id, 'g' || new.group_id, 'g:' || new.group_id);
      end if;
    end loop;
  end if;
  return null;
end $$;
create trigger notify_message after insert on public.messages for each row execute function public.on_message();

create or replace function public.on_kudos() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  select data ->> 'title' into t from public.shared_sessions where owner = new.owner and id = new.session_id;
  perform public.notify(new.owner, 'bravos', public.acc_name(new.from_user) || ' ' || case new.kind when 'fire' then '🔥' when 'muscle' then '💪'
    when 'lol' then '😂' when 'wow' then '😮' else '👏' end, 'a réagi à ta séance « ' || coalesce(t, 'Séance') || ' »', './?n=notifs', 'k' || new.session_id);
  return null;
end $$;
create trigger notify_kudos after insert on public.kudos for each row execute function public.on_kudos();

create or replace function public.on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent uuid; u uuid;
begin
  perform public.notify(new.owner, 'commentaires', coalesce(new.author_name, 'Un ami') || ' a commenté ta séance', new.body, './?n=notifs', 'c' || new.session_id);
  select from_user into parent from public.comments where id = new.reply_to;
  if parent is not null and parent <> new.owner then
    perform public.notify(parent, 'commentaires', coalesce(new.author_name, 'Un ami') || ' t’a répondu', new.body, './?n=notifs', 'c' || new.session_id);
  end if;
  foreach u in array new.mentions loop
    if u <> new.owner and u is distinct from parent then
      perform public.notify(u, 'commentaires', coalesce(new.author_name, 'Un ami') || ' t’a mentionné', new.body, './?n=notifs', 'c' || new.session_id);
    end if;
  end loop;
  return null;
end $$;
create trigger notify_comment after insert on public.comments for each row execute function public.on_comment();

create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid; b text;
begin
  if tg_table_name = 'comment_likes' then
    select from_user, body into a, b from public.comments where id = new.comment_id;
    perform public.notify(a, 'jaime', public.acc_name(new.user_id) || ' aime ton commentaire', b, './?n=notifs', 'l' || new.comment_id);
  else
    select from_user, body into a, b from public.messages where id = new.message_id;
    perform public.notify(a, 'jaime', public.acc_name(new.user_id) || ' a réagi à ton message', b, './?n=notifs', 'l' || new.message_id);
  end if;
  return null;
end $$;
create trigger notify_comment_like after insert on public.comment_likes for each row execute function public.on_like();
create trigger notify_message_like after insert on public.message_likes for each row execute function public.on_like();

-- Un ami a grimpé (nouvelle séance publiée, pas les mises à jour)
create or replace function public.on_shared_session() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.date < now() - interval '1 day' then return null; end if;   -- anciennes séances publiées d'un coup : silence
  for r in select case when requester = new.owner then addressee else requester end as f from public.friendships
      where status = 'accepted' and new.owner in (requester, addressee) loop
    perform public.notify(r.f, 'seances', public.acc_name(new.owner) || ' a grimpé 🧗', coalesce(new.data ->> 'title', 'Nouvelle séance'), './?n=notifs', 's' || new.owner);
  end loop;
  return null;
end $$;
create trigger notify_shared_session after insert on public.shared_sessions for each row execute function public.on_shared_session();

create or replace function public.on_transfer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not (new.data ? 'invite') then
    perform public.notify(new.to_user, 'seances', coalesce(new.from_name, 'Un ami') || ' t’a envoyé une séance', 'Ouvre Nobbo pour l’ajouter', './?n=relay', 't' || new.from_user);
  end if;
  return null;
end $$;
create trigger notify_transfer after insert on public.transfers for each row execute function public.on_transfer();

create or replace function public.on_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.to_user, 'seances', coalesce(new.from_name, 'Un ami') || ' t’invite à grimper', coalesce(new.title, ''), './?n=notifs', 'i' || new.id);
  elsif new.status <> old.status then
    perform public.notify(new.from_user, 'seances', public.acc_name(new.to_user) || case when new.status = 'accepted' then ' grimpe avec toi' else ' ne vient pas' end,
      coalesce(new.title, ''), './?n=notifs', 'i' || new.id);
  end if;
  return null;
end $$;
create trigger notify_invite after insert or update of status on public.session_invites for each row execute function public.on_invite();

create or replace function public.on_plan_member() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.plans;
begin
  select * into p from public.plans where id = new.plan_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify(new.user_id, 'agenda', public.acc_name(p.owner) || ' prévoit une séance', coalesce(nullif(p.title, ''), 'Séance')
      || ' · ' || to_char(p.starts_at at time zone 'Europe/Paris', 'DD/MM HH24:MI'), './?n=plan&p=' || p.id, 'p' || p.id);
  elsif tg_op = 'UPDATE' and new.status <> old.status and new.status <> 'pending' then
    perform public.notify(p.owner, 'agenda', public.acc_name(new.user_id) || case new.status when 'yes' then ' vient' when 'maybe' then ' viendra peut-être'
      else ' ne vient pas' end, coalesce(nullif(p.title, ''), 'Séance prévue'), './?n=plan&p=' || p.id, 'p' || p.id);
  end if;
  return null;
end $$;
create trigger notify_plan_member after insert or update of status on public.plan_members for each row execute function public.on_plan_member();

create or replace function public.on_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; what text;
begin
  what := case when new.cancelled and not old.cancelled then 'Séance annulée'
    when new.starts_at <> old.starts_at then 'Séance déplacée au ' || to_char(new.starts_at at time zone 'Europe/Paris', 'DD/MM HH24:MI') end;
  if what is null then return null; end if;
  for r in select user_id from public.plan_members where plan_id = new.id and status <> 'no' loop
    perform public.notify(r.user_id, 'agenda', what, coalesce(nullif(new.title, ''), 'Séance prévue'), './?n=plan&p=' || new.id, 'p' || new.id);
  end loop;
  return null;
end $$;
create trigger notify_plan after update on public.plans for each row execute function public.on_plan();

create or replace function public.on_challenge_member() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.challenges; r record;
begin
  select * into d from public.challenges where id = new.challenge_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify(new.user_id, 'defis', public.acc_name(d.owner) || ' te lance un défi 🏆', coalesce(nullif(d.title, ''), 'Nouveau défi'), './?n=defi&d=' || d.id, 'd' || d.id);
  elsif tg_op = 'UPDATE' and d.mode = 'course' and new.progress > old.progress then
    -- Dépassement : ceux qui étaient devant et ne le sont plus
    for r in select user_id from public.challenge_members where challenge_id = d.id and status = 'in' and user_id <> new.user_id
        and progress > 0 and progress >= old.progress and progress < new.progress loop
      perform public.notify(r.user_id, 'defis', public.acc_name(new.user_id) || ' t’a dépassé', coalesce(nullif(d.title, ''), 'Défi'), './?n=defi&d=' || d.id, 'd' || d.id);
    end loop;
  end if;
  return null;
end $$;
create trigger notify_challenge_member after insert or update of progress on public.challenge_members
  for each row execute function public.on_challenge_member();

create or replace function public.on_challenge() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.finished and not old.finished and not new.cancelled then
    for r in select user_id from public.challenge_members where challenge_id = new.id and status = 'in' loop
      perform public.notify(r.user_id, 'defis', 'Défi terminé', case when new.winner is null then coalesce(nullif(new.title, ''), 'Résultat dans Nobbo')
        when new.winner = r.user_id then 'Tu as gagné 🏆' else public.acc_name(new.winner) || ' a gagné' end, './?n=defi&d=' || new.id, 'd' || new.id);
    end loop;
  end if;
  return null;
end $$;
create trigger notify_challenge after update of finished on public.challenges for each row execute function public.on_challenge();

create or replace function public.on_gym_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; g text;
begin
  select name into g from public.community_gyms where id = new.gym_id;
  for r in select user_id from public.gym_follows where gym_id = new.gym_id loop
    perform public.notify(r.user_id, 'salles', g, case when new.kind = 'event' then '📅 ' else '📣 ' end || new.title, './?n=gym&g=' || new.gym_id, 'gym' || new.id);
  end loop;
  return null;
end $$;
create trigger notify_gym_post after insert on public.gym_posts for each row execute function public.on_gym_post();

/* ---------- Rappels : flamme du samedi soir, bilan du dimanche soir (41_rappels) ---------- */
create table public.nudges (
  user_id uuid primary key default auth.uid() references public.accounts(id) on delete cascade,
  streak integer not null default 0,
  last_week date,
  week_start date,
  week_n integer not null default 0,
  week_pts integer not null default 0,
  week_blocs integer not null default 0,
  week_prev integer not null default 0,
  week_prev2 integer not null default 0,
  prev_n integer not null default 0,
  prev_blocs integer not null default 0,
  flame_on boolean not null default true,
  recap_on boolean not null default true,
  recap_at text not null default 'dim' check (recap_at in ('dim', 'lun')),
  flame_sent date,              -- tenus par le serveur : un rappel par semaine au plus
  recap_sent date,
  updated_at timestamptz not null default now()
);
alter table public.nudges enable row level security;
create policy nudges_own on public.nudges for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update (streak, last_week, week_start, week_n, week_pts, week_blocs, week_prev, week_prev2, prev_n, prev_blocs,
  flame_on, recap_on, recap_at, updated_at) on public.nudges to authenticated;

-- Lancée toutes les heures (tâche planifiée) ; agit à l'heure de Paris
create or replace function public.run_nudges() returns integer
language plpgsql security definer set search_path = public as $$
declare
  t timestamp := now() at time zone 'Europe/Paris';
  dow integer := extract(isodow from t);
  h integer := extract(hour from t);
  monday date := (date_trunc('week', t))::date;
  n integer := 0; r public.nudges;
begin
  -- Samedi 18 h : la flamme s'éteint si on ne grimpe pas cette semaine
  if dow = 6 and h = 18 then
    for r in select * from public.nudges where flame_on and streak > 0 and coalesce(last_week, '1970-01-01') < monday
        and flame_sent is distinct from monday loop
      perform public.notify(r.user_id, 'seances', '🔥 Ta flamme va s’éteindre', r.streak || ' semaine' || case when r.streak > 1 then 's' else '' end
        || ' d’affilée : une séance avant dimanche soir pour la garder', './', 'flamme');
      update public.nudges set flame_sent = monday where user_id = r.user_id; n := n + 1;
    end loop;
  end if;
  -- Bilan : dimanche 19 h, ou lundi 8 h (sur la semaine d'avant)
  if (dow = 7 and h = 19) or (dow = 1 and h = 8) then
    for r in select * from public.nudges where recap_on and recap_at = case when dow = 7 then 'dim' else 'lun' end
        and recap_sent is distinct from monday loop
      if dow = 7 and r.week_start = monday and r.week_n > 0 then
        perform public.notify(r.user_id, 'seances', '📊 Ton bilan de la semaine', r.week_n || ' séance' || case when r.week_n > 1 then 's' else '' end
          || ', ' || r.week_blocs || ' blocs', './?n=bilan', 'bilan');
      elsif dow = 1 and r.prev_n > 0 then
        perform public.notify(r.user_id, 'seances', '📊 Ton bilan de la semaine dernière', r.prev_n || ' séance' || case when r.prev_n > 1 then 's' else '' end
          || ', ' || r.prev_blocs || ' blocs', './?n=bilan&w=1', 'bilan');
      end if;
      update public.nudges set recap_sent = monday where user_id = r.user_id; n := n + 1;
    end loop;
  end if;
  return n;
end $$;
