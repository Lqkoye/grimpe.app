-- 03 · Messagerie : conversations à deux et en groupe, groupes publics, réactions, photos, présence (ping).
set search_path = public, extensions;

create table public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references public.accounts(id) on delete set null,
  is_public boolean not null default false,            -- groupe public (v194) : on le trouve et on le rejoint sans être amis
  about text check (char_length(about) <= 300),
  gym_id uuid,                                         -- salle liée (Communauté), facultatif
  created_at timestamptz not null default now()
);
create table public.chat_members (
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  user_id uuid not null references public.accounts(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index chat_members_user on public.chat_members (user_id);

create or replace function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_members where group_id = g and user_id = auth.uid()) $$;

alter table public.chat_groups enable row level security;
create policy groups_read on public.chat_groups for select to authenticated using (public.is_member(id) or is_public);
-- Renommer : un membre (groupe privé), le créateur ou un admin (groupe public)
create policy groups_rename on public.chat_groups for update to authenticated
  using (public.is_member(id) and (not is_public or created_by = auth.uid() or public.is_admin()))
  with check (public.is_member(id));
grant select on public.chat_groups to authenticated;
grant update (name, about) on public.chat_groups to authenticated;

alter table public.chat_members enable row level security;
create policy members_read on public.chat_members for select to authenticated using (public.is_member(group_id));
create policy members_self on public.chat_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy members_leave on public.chat_members for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.chat_members to authenticated;
grant update (last_read_at, muted) on public.chat_members to authenticated;

/* ---------- Messages ---------- */
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  to_user uuid references public.accounts(id) on delete cascade,
  group_id uuid references public.chat_groups(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  photo boolean not null default false,               -- photo dans le seau « photos », sous m/<id du message>
  gif text check (gif ~ '^[A-Za-z0-9]{3,40}(:[0-9]{1,4}:[0-9]{1,4})?$'),  -- GIPHY « id:largeur:hauteur »
  ref jsonb check (ref is null or pg_column_size(ref) < 20000),           -- séance citée
  mentions uuid[] not null default '{}' check (cardinality(mentions) <= 30),
  reply_to uuid references public.messages(id) on delete set null,
  plan_id uuid,                                       -- carte « séance prévue »
  challenge_id uuid,                                  -- carte « défi »
  author_name text, author_avatar text, author_color text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check ((to_user is null) <> (group_id is null)),
  check (body <> '' or photo or gif is not null or ref is not null or plan_id is not null or challenge_id is not null)
);
create index messages_to on public.messages (to_user, created_at desc);
create index messages_from on public.messages (from_user, created_at desc);
create index messages_group on public.messages (group_id, created_at desc);
create index messages_read on public.messages (read_at);
create trigger messages_author before insert on public.messages for each row execute function public.fill_author();

create or replace function public.can_read_message(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.messages x where x.id = m and (x.from_user = auth.uid() or x.to_user = auth.uid()
    or (x.group_id is not null and public.is_member(x.group_id)))) $$;

alter table public.messages enable row level security;
create policy messages_read on public.messages for select to authenticated using (
  from_user = auth.uid() or to_user = auth.uid() or (group_id is not null and public.is_member(group_id)));
create policy messages_send on public.messages for insert to authenticated with check (
  from_user = auth.uid() and ((to_user is not null and public.is_friend(to_user)) or (group_id is not null and public.is_member(group_id))));
-- Marquer comme lu : seulement le destinataire d'un message privé
create policy messages_read_mark on public.messages for update to authenticated using (to_user = auth.uid()) with check (to_user = auth.uid());
create policy messages_delete on public.messages for delete to authenticated using (from_user = auth.uid() or public.is_admin());
grant select, delete on public.messages to authenticated;
grant insert (to_user, group_id, body, photo, gif, ref, mentions, reply_to) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

create table public.message_likes (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  kind text not null default 'heart' check (kind in ('heart', 'fire', 'lol', 'wow', 'thumbs', 'muscle')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index message_likes_created on public.message_likes (created_at desc);
alter table public.message_likes enable row level security;
create policy mlikes_read on public.message_likes for select to authenticated using (public.can_read_message(message_id));
create policy mlikes_insert on public.message_likes for insert to authenticated
  with check (user_id = auth.uid() and public.can_read_message(message_id));
create policy mlikes_update on public.message_likes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy mlikes_delete on public.message_likes for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.message_likes to authenticated;
grant update (kind) on public.message_likes to authenticated;

-- Anciennes photos de messages (avant le seau de fichiers) : lues encore par l'appli, plus écrites
create table public.message_photos (
  message_id uuid primary key references public.messages(id) on delete cascade,
  data text not null
);
alter table public.message_photos enable row level security;
create policy mphotos_read on public.message_photos for select to authenticated using (public.can_read_message(message_id));
grant select on public.message_photos to authenticated;

/* ---------- Groupes ---------- */
create or replace function public.create_group(group_name text, members uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.chat_groups (name, created_by) values (left(trim(group_name), 40), auth.uid()) returning id into g;
  insert into public.chat_members (group_id, user_id) values (g, auth.uid());
  insert into public.chat_members (group_id, user_id)
    select g, m from unnest(members[1:50]) m where m <> auth.uid() and public.is_friend(m) on conflict do nothing;
  return g;
end $$;

create or replace function public.add_group_members(g uuid, members uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member(g) then raise exception 'forbidden'; end if;
  insert into public.chat_members (group_id, user_id)
    select g, m from unnest(members[1:50]) m where public.is_friend(m) on conflict do nothing;
end $$;

create or replace function public.group_join(g uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.chat_groups where id = g and is_public) then raise exception 'not_public'; end if;
  insert into public.chat_members (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.groups_public(q text default '') returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_build_object('id', g.id, 'name', g.name, 'about', g.about, 'gym_id', g.gym_id,
      'n', (select count(*) from public.chat_members m where m.group_id = g.id), 'mine', public.is_member(g.id)) as x
    from public.chat_groups g
    where g.is_public and (coalesce(trim(q), '') = '' or g.name ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%')
    order by (select count(*) from public.chat_members m where m.group_id = g.id) desc, g.name limit 50) s $$;

-- Créer un groupe public : 3 par jour et par compte
create or replace function public.group_create_public(p_name text, p_about text default null, p_gym uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.chat_groups where created_by = auth.uid() and is_public and created_at > now() - interval '1 day') >= 3
    then raise exception 'rate_limited'; end if;
  insert into public.chat_groups (name, about, gym_id, is_public, created_by)
    values (left(trim(p_name), 40), left(p_about, 300), p_gym, true, auth.uid()) returning id into g;
  insert into public.chat_members (group_id, user_id) values (g, auth.uid());
  return g;
end $$;

/* ---------- Présence : l'appli ouverte (et la conversation affichée) ne reçoit pas de notification ---------- */
create table public.chat_presence (
  user_id uuid not null references public.accounts(id) on delete cascade,
  device text not null check (char_length(device) <= 40),
  chat text check (char_length(chat) <= 60),          -- clé de la conversation affichée, ou « * »
  endpoint text,                                      -- abonnement push de cet appareil
  tok text check (tok ~ '^[a-z0-9]{6,39}$'),          -- jeton de cette période à l'écran (35_presence_jeton)
  at timestamptz not null default now(),
  primary key (user_id, device)
);
alter table public.chat_presence enable row level security;
create policy presence_leave on public.chat_presence for delete to authenticated using (user_id = auth.uid());
grant delete on public.chat_presence to authenticated;

-- Renvoie une empreinte de ce qui me concerne : elle change dès qu'il y a du nouveau (l'appli relit alors)
create or replace function public.ping(dev text, chat text default null, ep text default null, tok text default null) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid(); sig text;
begin
  if me is null then return null; end if;
  insert into public.chat_presence (user_id, device, chat, endpoint, tok, at)
    values (me, left(dev, 40), left(chat, 60), left(ep, 600), tok, now())
    on conflict (user_id, device) do update set chat = excluded.chat, endpoint = excluded.endpoint, tok = excluded.tok, at = now();
  select md5(concat_ws('|',
    (select max(greatest(created_at, coalesce(read_at, created_at))) from public.messages where to_user = me or from_user = me),
    (select max(m.created_at) from public.messages m join public.chat_members cm on cm.group_id = m.group_id and cm.user_id = me),
    (select concat(max(created_at), ':', count(*)) from public.kudos where owner = me),
    (select concat(max(created_at), ':', count(*)) from public.comments where owner = me or me = any(mentions)),
    (select concat(max(coalesce(accepted_at, created_at)), ':', count(*)) from public.friendships where me in (requester, addressee)),
    (select concat(max(coalesce(answered_at, created_at)), ':', count(*)) from public.session_invites where me in (from_user, to_user)),
    (select concat(max(created_at), ':', count(*)) from public.transfers where to_user = me),
    (select max(m.created_at) from public.message_likes l join public.messages m on m.id = l.message_id where m.from_user = me)
  )) into sig;
  return sig;
end $$;
