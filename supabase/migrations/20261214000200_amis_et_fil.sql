-- 02 · Amis, fil d'activité, bravos, commentaires, séances envoyées, invitations à grimper, signalements.
set search_path = public, extensions;

/* ---------- Demandes d'ami ---------- */
-- Réponse : {status: pending | accepted | not_found | self | blocked | rate_limited, name, id}
create or replace function public.friend_link(target uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t public.accounts;
  f public.friendships;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.accounts where id = me) then raise exception 'no_account'; end if;
  select * into t from public.accounts where id = target;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if target = me then return jsonb_build_object('status', 'self', 'name', t.name, 'id', t.id); end if;
  if public.is_blocked(me, target) then return jsonb_build_object('status', 'blocked', 'name', t.name, 'id', t.id); end if;
  select * into f from public.friendships
    where (requester = me and addressee = target) or (requester = target and addressee = me);
  if found then
    -- Il m'avait déjà demandé : on devient amis
    if f.status = 'pending' and f.requester = target then
      update public.friendships set status = 'accepted' where requester = target and addressee = me;
      return jsonb_build_object('status', 'accepted', 'name', t.name, 'id', t.id);
    end if;
    return jsonb_build_object('status', f.status, 'name', t.name, 'id', t.id);
  end if;
  -- 20 demandes par heure au plus
  if (select count(*) from public.friendships where requester = me and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.friendships (requester, addressee) values (me, target);
  return jsonb_build_object('status', 'pending', 'name', t.name, 'id', t.id);
end $$;

create or replace function public.add_friend(friend_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  -- Essais de codes au hasard : 30 par heure au plus (compte dans friend_code_tries)
  insert into public.friend_code_tries (user_id) values (auth.uid());
  if (select count(*) from public.friend_code_tries where user_id = auth.uid() and at > now() - interval '1 hour') > 30 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  select id into target from public.accounts where code = upper(trim(friend_code));
  if target is null then return jsonb_build_object('status', 'not_found'); end if;
  return public.friend_link(target);
end $$;

create table public.friend_code_tries (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index friend_code_tries_user on public.friend_code_tries (user_id, at);
alter table public.friend_code_tries enable row level security;

-- Demande à quelqu'un vu sur l'appli (ami d'ami, groupe, recherche)
create or replace function public.request_friend(target uuid) returns jsonb
language sql security definer set search_path = public as $$ select public.friend_link(target) $$;

/* ---------- Bloquer ---------- */
create or replace function public.block_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if target = me then return; end if;
  insert into public.blocks (blocker, blocked) values (me, target) on conflict do nothing;
  delete from public.friendships where (requester = me and addressee = target) or (requester = target and addressee = me);
  delete from public.session_invites where (from_user = me and to_user = target) or (from_user = target and to_user = me);
  delete from public.transfers where (from_user = me and to_user = target) or (from_user = target and to_user = me);
end $$;
create or replace function public.unblock_user(target uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.blocks where blocker = auth.uid() and blocked = target $$;
create or replace function public.blocked_people() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'emoji', a.emoji, 'color', a.color,
    'avatar', a.avatar, 'max', a.max) order by b.created_at desc), '[]'::jsonb)
  from public.blocks b join public.accounts a on a.id = b.blocked where b.blocker = auth.uid() $$;

/* ---------- Personnes vues sans être amis ---------- */
-- Quelqu'un que je peux « voir » : ami, ami d'un ami, membre d'un groupe avec moi, ou lien en cours ; jamais un blocage
create or replace function public.can_see(other uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if other = auth.uid() then return true; end if;
  if public.is_blocked(auth.uid(), other) then return false; end if;
  return exists (select 1 from public.friendships where (requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid()))
    or exists (select 1 from public.friendships f1 join public.friendships f2
      on f1.status = 'accepted' and f2.status = 'accepted'
      and (case when f1.requester = auth.uid() then f1.addressee else f1.requester end) in (f2.requester, f2.addressee)
      where auth.uid() in (f1.requester, f1.addressee) and other in (f2.requester, f2.addressee))
    or exists (select 1 from public.chat_members m1 join public.chat_members m2 on m1.group_id = m2.group_id
      where m1.user_id = auth.uid() and m2.user_id = other);
end $$;

-- Prénom et avatar d'amis d'amis (bravos, commentaires sur les séances de mes amis), par lots de 50
create or replace function public.people(ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'emoji', a.emoji, 'color', a.color,
    'avatar', a.avatar, 'max', a.max)), '[]'::jsonb)
  from public.accounts a where a.id = any(ids[1:50]) and public.can_see(a.id) $$;

-- Recherche par prénom (3 lettres au moins), parmi ceux qui acceptent d'être trouvés
create or replace function public.people_search(q text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_build_object('id', a.id, 'name', a.name, 'emoji', a.emoji, 'color', a.color, 'avatar', a.avatar,
      'max', a.max, 'friend', public.are_friends(auth.uid(), a.id)) as x
    from public.accounts a
    where char_length(trim(q)) >= 3 and a.id <> auth.uid() and a.findable
      and a.name ilike replace(replace(trim(q), '%', ''), '_', '') || '%'
      and not public.is_blocked(auth.uid(), a.id)
    order by public.are_friends(auth.uid(), a.id) desc, a.name limit 20) s $$;

/* ---------- Séance en cours : la mienne et celles de mes amis (32_securite) ---------- */
create or replace function public.live_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'live_since', live_since, 'live_pts', live_pts,
    'live_blocs', live_blocs, 'live_at', live_at, 'live_data', live_data)), '[]'::jsonb)
  from public.accounts
  where live_since is not null and live_since > now() - interval '5 hours'
    and (id = auth.uid() or public.is_friend(id)) $$;

/* ---------- Séances publiées (fil des amis) ---------- */
create table public.shared_sessions (
  owner uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 60),
  date timestamptz not null,
  hash text,
  data jsonb not null check (pg_column_size(data) < 250000),
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);
create index shared_sessions_date on public.shared_sessions (owner, date desc);
create index shared_sessions_updated on public.shared_sessions (updated_at);
alter table public.shared_sessions enable row level security;
create policy shared_read on public.shared_sessions for select to authenticated
  using (owner = auth.uid() or public.is_friend(owner));
create policy shared_write on public.shared_sessions for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
grant select, insert, update, delete on public.shared_sessions to authenticated;
create or replace function public.touch_updated() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger shared_sessions_touch before insert or update on public.shared_sessions
  for each row execute function public.touch_updated();

-- Je peux réagir à une séance : la mienne ou celle d'un ami
create or replace function public.can_see_session(o uuid, sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select (o = auth.uid() or public.is_friend(o)) and exists (select 1 from public.shared_sessions where owner = o and id = sid) $$;

/* ---------- Réactions (bravos) ---------- */
create table public.kudos (
  owner uuid not null,
  session_id text not null,
  from_user uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  kind text not null default 'bravo' check (kind in ('bravo', 'fire', 'muscle', 'lol', 'wow')),
  created_at timestamptz not null default now(),
  primary key (owner, session_id, from_user),
  foreign key (owner, session_id) references public.shared_sessions (owner, id) on delete cascade
);
create index kudos_created on public.kudos (created_at desc);
alter table public.kudos enable row level security;
create policy kudos_read on public.kudos for select to authenticated
  using (owner = auth.uid() or from_user = auth.uid() or public.is_friend(owner));
create policy kudos_insert on public.kudos for insert to authenticated
  with check (from_user = auth.uid() and public.can_see_session(owner, session_id));
create policy kudos_update on public.kudos for update to authenticated using (from_user = auth.uid()) with check (from_user = auth.uid());
create policy kudos_delete on public.kudos for delete to authenticated using (from_user = auth.uid());
grant select, insert, delete on public.kudos to authenticated;
grant update (kind) on public.kudos to authenticated;

/* ---------- Commentaires ---------- */
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null,
  session_id text not null,
  from_user uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  reply_to uuid references public.comments(id) on delete set null,
  mentions uuid[] not null default '{}' check (cardinality(mentions) <= 20),
  author_name text, author_emoji text, author_color text, author_avatar text, author_max smallint,
  created_at timestamptz not null default now(),
  foreign key (owner, session_id) references public.shared_sessions (owner, id) on delete cascade
);
create index comments_session on public.comments (owner, session_id);
create index comments_created on public.comments (created_at desc);

-- Nom et avatar de l'auteur copiés au moment de l'écriture (lisibles même par un ami d'ami)
create or replace function public.fill_author() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.accounts;
begin
  select * into a from public.accounts where id = auth.uid();
  if tg_table_name = 'comments' then
    new.from_user := auth.uid();
    new.author_name := a.name; new.author_emoji := a.emoji; new.author_color := a.color;
    new.author_avatar := a.avatar; new.author_max := a.max;
  elsif tg_table_name = 'messages' then
    new.from_user := auth.uid();
    new.author_name := a.name; new.author_color := a.color; new.author_avatar := a.avatar;
  else
    new.from_user := auth.uid(); new.from_name := a.name;
  end if;
  new.created_at := now();
  return new;
end $$;
create trigger comments_author before insert on public.comments for each row execute function public.fill_author();

alter table public.comments enable row level security;
create policy comments_read on public.comments for select to authenticated
  using (owner = auth.uid() or from_user = auth.uid() or public.is_friend(owner));
create policy comments_insert on public.comments for insert to authenticated
  with check (from_user = auth.uid() and public.can_see_session(owner, session_id));
-- L'auteur, le propriétaire de la séance ou un admin peut supprimer
create policy comments_delete on public.comments for delete to authenticated
  using (from_user = auth.uid() or owner = auth.uid() or public.is_admin());
grant select, delete on public.comments to authenticated;
grant insert (owner, session_id, body, reply_to, mentions) on public.comments to authenticated;

create table public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index comment_likes_created on public.comment_likes (created_at desc);
alter table public.comment_likes enable row level security;
create policy clikes_read on public.comment_likes for select to authenticated
  using (exists (select 1 from public.comments c where c.id = comment_id));
create policy clikes_insert on public.comment_likes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.comments c where c.id = comment_id));
create policy clikes_delete on public.comment_likes for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.comment_likes to authenticated;

/* ---------- Séances envoyées à un ami (sa partie d'une séance commune) ---------- */
create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  to_user uuid not null references public.accounts(id) on delete cascade,
  from_name text,
  data jsonb not null check (pg_column_size(data) < 500000),
  created_at timestamptz not null default now()
);
create index transfers_to on public.transfers (to_user, created_at);
create trigger transfers_author before insert on public.transfers for each row execute function public.fill_author();
alter table public.transfers enable row level security;
create policy transfers_read on public.transfers for select to authenticated using (auth.uid() in (from_user, to_user));
create policy transfers_insert on public.transfers for insert to authenticated
  with check (from_user = auth.uid() and public.is_friend(to_user));
create policy transfers_delete on public.transfers for delete to authenticated using (auth.uid() in (from_user, to_user));
grant select, delete on public.transfers to authenticated;
grant insert (to_user, data) on public.transfers to authenticated;

/* ---------- Invitations à une séance commune ---------- */
create table public.session_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  to_user uuid not null references public.accounts(id) on delete cascade,
  from_name text,
  session_id text not null check (char_length(session_id) <= 60),
  title text check (char_length(title) <= 110),
  plan_id uuid,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  unique (from_user, to_user, session_id)
);
create index session_invites_to on public.session_invites (to_user, created_at desc);
create trigger session_invites_author before insert on public.session_invites for each row execute function public.fill_author();
create or replace function public.answered_at() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then new.answered_at := now(); end if;
  return new;
end $$;
create trigger session_invites_answer before update on public.session_invites for each row execute function public.answered_at();
alter table public.session_invites enable row level security;
create policy invites_read on public.session_invites for select to authenticated using (auth.uid() in (from_user, to_user));
create policy invites_insert on public.session_invites for insert to authenticated
  with check (from_user = auth.uid() and public.is_friend(to_user));
create policy invites_answer on public.session_invites for update to authenticated
  using (to_user = auth.uid()) with check (to_user = auth.uid() and status in ('accepted', 'declined'));
create policy invites_delete on public.session_invites for delete to authenticated using (auth.uid() in (from_user, to_user));
grant select, delete on public.session_invites to authenticated;
grant insert (to_user, session_id, title, plan_id) on public.session_invites to authenticated;
grant update (status) on public.session_invites to authenticated;

/* ---------- Signalements (26_signaler_bloquer) ---------- */
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid default auth.uid() references public.accounts(id) on delete set null,
  kind text not null check (kind in ('profile', 'message', 'comment', 'session')),
  target uuid,
  ref text check (char_length(ref) <= 80),
  reason text not null check (reason in ('harcelement', 'inapproprie', 'spam', 'faux', 'autre')),
  details text check (char_length(details) <= 1000),
  snapshot jsonb,          -- copie de ce qui est signalé, au moment du signalement
  status text not null default 'open' check (status in ('open', 'closed')),
  action text check (action in ('close', 'remove', 'delete_account')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
alter table public.reports enable row level security;
create policy reports_insert on public.reports for insert to authenticated with check (reporter = auth.uid());
create policy reports_admin on public.reports for select to authenticated using (public.is_admin());
grant select on public.reports to authenticated;
grant insert (kind, target, ref, reason, details) on public.reports to authenticated;

-- La base retrouve l'auteur et garde une copie du contenu (le message peut être supprimé ensuite)
create or replace function public.reports_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who public.accounts; me public.accounts;
  sn jsonb := '{}'::jsonb;
  m record; c record;
begin
  new.reporter := auth.uid(); new.status := 'open'; new.action := null; new.created_at := now();
  if (select count(*) from public.reports where reporter = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;
  if new.kind = 'message' and new.ref ~ '^[0-9a-f-]{36}$' then
    select msg.*, g.name as gname into m from public.messages msg left join public.chat_groups g on g.id = msg.group_id
      where msg.id = new.ref::uuid and (msg.to_user = auth.uid() or msg.from_user = auth.uid()
        or exists (select 1 from public.chat_members cm where cm.group_id = msg.group_id and cm.user_id = auth.uid()));
    if found then
      new.target := m.from_user;
      sn := jsonb_build_object('body', m.body, 'gif', m.gif, 'group', m.gname,
        'photo_file', case when m.photo then 'm/' || m.id end);
    end if;
  elsif new.kind = 'comment' and new.ref ~ '^[0-9a-f-]{36}$' then
    select * into c from public.comments where id = new.ref::uuid;
    if found then new.target := c.from_user; sn := jsonb_build_object('body', c.body); end if;
  end if;
  select * into who from public.accounts where id = new.target;
  select * into me from public.accounts where id = auth.uid();
  new.snapshot := sn || jsonb_build_object('who', jsonb_build_object('name', who.name, 'code', who.code), 'by', me.name);
  return new;
end $$;
create trigger reports_before before insert on public.reports for each row execute function public.reports_before();

-- Modération (admins) : classer, retirer le contenu, supprimer le compte
create or replace function public.moderate(report_id uuid, act text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.reports;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into r from public.reports where id = report_id;
  if not found then raise exception 'not_found'; end if;
  if act = 'remove' then
    if r.kind = 'message' then delete from public.messages where id = r.ref::uuid;
    elsif r.kind = 'comment' then delete from public.comments where id = r.ref::uuid; end if;
  elsif act = 'delete_account' and r.target is not null then
    delete from auth.users where id = r.target;
  elsif act <> 'close' then raise exception 'invalid_act';
  end if;
  update public.reports set status = 'closed', action = act, handled_at = now() where id = report_id;
end $$;
