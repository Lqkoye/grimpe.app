-- 05 · Séance partagée en direct (53, 55), Communauté : salles et publications (50, 52), photos (46_photos_fichiers).
set search_path = public, extensions;

/* ---------- Séance partagée en direct ---------- */
-- Tout passe par live_put / live_sync / live_drop : aucune lecture directe des tables.
create table public.live_sessions (
  host uuid not null references public.accounts(id) on delete cascade,
  session_id text not null check (char_length(session_id) <= 60),
  meta jsonb not null default '{}'::jsonb,
  ended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (host, session_id)
);
create table public.live_events (
  host uuid not null,
  session_id text not null,
  part text not null check (char_length(part) <= 60),     -- grimpeur : « f:<compte> » ou id de profil chez l'organisateur
  i text not null check (i ~ '^[A-Za-z0-9_-]{1,24}$'),   -- identifiant de l'action
  d jsonb,                                                -- l'action (null : supprimée)
  gone boolean not null default false,
  by_user uuid,
  updated_at timestamptz not null default now(),
  primary key (host, session_id, part, i),
  foreign key (host, session_id) references public.live_sessions (host, session_id) on delete cascade
);
create index live_events_updated on public.live_events (host, session_id, updated_at);
create table public.live_members (
  host uuid not null,
  session_id text not null,
  user_id uuid not null references public.accounts(id) on delete cascade,
  seen timestamptz not null default now(),
  left_at timestamptz,
  primary key (host, session_id, user_id),
  foreign key (host, session_id) references public.live_sessions (host, session_id) on delete cascade
);
alter table public.live_sessions enable row level security;
alter table public.live_events enable row level security;
alter table public.live_members enable row level security;

create or replace function public.live_put(p_session text, p_meta jsonb, p_ended boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if jsonb_typeof(p_meta) <> 'object' or pg_column_size(p_meta) > 20000 then raise exception 'invalid_meta'; end if;
  if char_length(p_session) not between 1 and 60 then raise exception 'invalid_session'; end if;
  insert into public.live_sessions (host, session_id, meta, ended) values (auth.uid(), p_session, p_meta, coalesce(p_ended, false))
    on conflict (host, session_id) do update set meta = excluded.meta, ended = excluded.ended, updated_at = now();
end $$;

-- Envoie mes actions, renvoie ce que les autres ont changé depuis p_since (tout si null).
-- Réponse : {none} si la séance n'est plus partagée, sinon {now, meta, ended, events:[{p,i,d,g}], members:[{u,seen,left}]}
create or replace function public.live_sync(p_host uuid, p_session text, p_since timestamptz default null,
  p_ops jsonb default '[]'::jsonb, p_left boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  is_host boolean := (p_host = me);
  ls public.live_sessions;
  op jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not is_host and not exists (select 1 from public.session_invites where from_user = p_host and to_user = me
      and session_id = p_session and status = 'accepted') then
    return jsonb_build_object('none', true);
  end if;
  select * into ls from public.live_sessions l where l.host = p_host and l.session_id = p_session;
  if not found then return jsonb_build_object('none', true); end if;
  if jsonb_typeof(coalesce(p_ops, '[]'::jsonb)) <> 'array' then raise exception 'invalid_op'; end if;
  if jsonb_array_length(coalesce(p_ops, '[]'::jsonb)) > 300 then raise exception 'too_many'; end if;
  for op in select * from jsonb_array_elements(coalesce(p_ops, '[]'::jsonb)) loop
    if jsonb_typeof(op -> 'p') <> 'string' or jsonb_typeof(op -> 'i') <> 'string'
      or (op ->> 'i') !~ '^[A-Za-z0-9_-]{1,24}$' or char_length(op ->> 'p') > 60
      or (op ? 'd' and jsonb_typeof(op -> 'd') not in ('object', 'null'))
      or pg_column_size(op -> 'd') > 4000 then
      raise exception 'invalid_op';
    end if;
    -- Un invité n'écrit que sa partie ; l'organisateur écrit pour tout le monde
    if not is_host and op ->> 'p' <> 'f:' || me then raise exception 'forbidden_part'; end if;
    insert into public.live_events (host, session_id, part, i, d, gone, by_user, updated_at)
      values (p_host, p_session, op ->> 'p', op ->> 'i', nullif(op -> 'd', 'null'::jsonb),
        jsonb_typeof(op -> 'd') is distinct from 'object', me, now())
      on conflict (host, session_id, part, i) do update
        set d = excluded.d, gone = excluded.gone, by_user = excluded.by_user, updated_at = now();
  end loop;
  insert into public.live_members (host, session_id, user_id, seen, left_at)
    values (p_host, p_session, me, now(), case when p_left then now() end)
    on conflict (host, session_id, user_id) do update
      set seen = now(), left_at = case when p_left then coalesce(live_members.left_at, now()) else live_members.left_at end;
  return jsonb_build_object(
    'now', now(), 'meta', ls.meta, 'ended', ls.ended,
    'events', coalesce((select jsonb_agg(case when e.gone then jsonb_build_object('p', e.part, 'i', e.i, 'g', true)
        else jsonb_build_object('p', e.part, 'i', e.i, 'd', e.d) end)
      from public.live_events e where e.host = p_host and e.session_id = p_session
        and (p_since is null or e.updated_at > p_since) and (p_since is not null or not e.gone)), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('u', m.user_id, 'seen', m.seen, 'left', m.left_at))
      from public.live_members m where m.host = p_host and m.session_id = p_session), '[]'::jsonb));
end $$;

create or replace function public.live_drop(p_session text) returns void
language sql security definer set search_path = public as $$
  delete from public.live_sessions where host = auth.uid() and session_id = p_session $$;

/* ---------- Communauté : salles ---------- */
create table public.community_gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  city text check (char_length(city) <= 40),
  about text check (char_length(about) <= 1000),
  hours jsonb not null default '{}'::jsonb check (jsonb_typeof(hours) = 'object' and pg_column_size(hours) < 4000),
  site text check (char_length(site) <= 200),
  logo boolean not null default false,                -- logo dans le seau « photos », sous g/<salle>
  socials jsonb check (socials is null or pg_column_size(socials) < 4000),
  created_by uuid references public.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger gyms_touch before update on public.community_gyms for each row execute function public.touch_updated();
create table public.gym_managers (
  gym_id uuid not null references public.community_gyms(id) on delete cascade,
  user_id uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (gym_id, user_id)
);
create table public.gym_follows (
  gym_id uuid not null references public.community_gyms(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (gym_id, user_id)
);
create index gym_follows_user on public.gym_follows (user_id);
create table public.gym_posts (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.community_gyms(id) on delete cascade,
  kind text not null default 'news' check (kind in ('news', 'event')),
  title text not null check (char_length(title) between 1 and 100),
  body text check (char_length(body) <= 2000),
  starts_at timestamptz,
  ends_at timestamptz,
  place text check (char_length(place) <= 100),
  poster boolean not null default false,              -- affiche dans le seau « photos », sous e/<publication>
  created_by uuid default auth.uid() references public.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'news' or starts_at is not null)
);
create index gym_posts_gym on public.gym_posts (gym_id, created_at desc);
create index gym_posts_events on public.gym_posts (gym_id, starts_at) where kind = 'event';
create trigger gym_posts_touch before update on public.gym_posts for each row execute function public.touch_updated();

create or replace function public.manages(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.gym_managers where gym_id = g and user_id = auth.uid()) $$;

alter table public.community_gyms enable row level security;
create policy gyms_read on public.community_gyms for select to authenticated using (true);
create policy gyms_create on public.community_gyms for insert to authenticated with check (public.is_admin());
create policy gyms_edit on public.community_gyms for update to authenticated using (public.manages(id)) with check (public.manages(id));
create policy gyms_delete on public.community_gyms for delete to authenticated using (public.is_admin());
grant select, delete on public.community_gyms to authenticated;
grant insert (name, city, about, hours, site, socials) on public.community_gyms to authenticated;
grant update (name, city, about, hours, site, logo, socials) on public.community_gyms to authenticated;

alter table public.gym_managers enable row level security;
create policy managers_read on public.gym_managers for select to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.gym_managers to authenticated;

alter table public.gym_follows enable row level security;
create policy follows_own on public.gym_follows for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.gym_follows to authenticated;

alter table public.gym_posts enable row level security;
create policy posts_read on public.gym_posts for select to authenticated using (true);
create policy posts_write on public.gym_posts for insert to authenticated with check (public.manages(gym_id));
create policy posts_edit on public.gym_posts for update to authenticated using (public.manages(gym_id)) with check (public.manages(gym_id));
create policy posts_delete on public.gym_posts for delete to authenticated using (public.manages(gym_id));
grant select, delete on public.gym_posts to authenticated;
grant insert (gym_id, kind, title, body, starts_at, ends_at, place, poster) on public.gym_posts to authenticated;
grant update (kind, title, body, starts_at, ends_at, place, poster) on public.gym_posts to authenticated;

-- Nombre d'abonnés de chaque salle (seul ce nombre est public)
create or replace function public.gym_counts() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('gym_id', gym_id, 'n', n)), '[]'::jsonb)
  from (select gym_id, count(*) as n from public.gym_follows group by gym_id) s $$;

-- Désigner ou retirer un gérant par code ami (admins). p_code vide : renvoie la liste seulement.
create or replace function public.gym_manager_set(p_gym uuid, p_code text, p_on boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if coalesce(trim(p_code), '') <> '' then
    select id into u from public.accounts where code = upper(trim(p_code));
    if u is null then return jsonb_build_object('status', 'not_found'); end if;
    if p_on then insert into public.gym_managers (gym_id, user_id) values (p_gym, u) on conflict do nothing;
    else delete from public.gym_managers where gym_id = p_gym and user_id = u; end if;
  end if;
  return jsonb_build_object('status', 'ok', 'list', coalesce((select jsonb_agg(jsonb_build_object('name', a.name, 'code', a.code))
    from public.gym_managers m join public.accounts a on a.id = m.user_id where m.gym_id = p_gym), '[]'::jsonb));
end $$;

/* ---------- Photos : seau privé « photos » ---------- */
-- a/<compte> : photo de profil · p/<compte>/<projet> : photo de projet · m/<message> : photo de message
-- g/<salle> : logo · e/<publication> : affiche d'évènement
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;

create or replace function public.photo_allowed(path text, writing boolean) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  k text := split_part(path, '/', 1);
  a text := split_part(path, '/', 2);
  is_uuid boolean := a ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null or not is_uuid then return false; end if;
  if k = 'a' then return a::uuid = auth.uid() or (not writing and public.can_see(a::uuid)); end if;
  if k = 'p' then return a::uuid = auth.uid() and split_part(path, '/', 3) ~ '^[A-Za-z0-9_-]{1,80}$'; end if;
  if k = 'm' then
    if writing then return exists (select 1 from public.messages where id = a::uuid and from_user = auth.uid() and photo); end if;
    return public.can_read_message(a::uuid) or public.is_admin();
  end if;
  if k = 'g' then return not writing or public.manages(a::uuid); end if;
  if k = 'e' then return not writing or exists (select 1 from public.gym_posts p where p.id = a::uuid and public.manages(p.gym_id)); end if;
  return false;
end $$;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.photo_allowed(name, false));
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.photo_allowed(name, true));
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and public.photo_allowed(name, true)) with check (bucket_id = 'photos' and public.photo_allowed(name, true));
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (public.photo_allowed(name, true) or public.is_admin()));

-- Anciennes tables de photos (avant le seau) : encore lues et vidées par l'appli, plus écrites
create table public.account_photos (
  user_id uuid primary key references public.accounts(id) on delete cascade,
  data text not null
);
alter table public.account_photos enable row level security;
create policy aphotos_read on public.account_photos for select to authenticated using (user_id = auth.uid() or public.is_friend(user_id));
create policy aphotos_delete on public.account_photos for delete to authenticated using (user_id = auth.uid());
grant select, delete on public.account_photos to authenticated;
create table public.project_photos (
  user_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  project_id text not null,
  data text not null,
  primary key (user_id, project_id)
);
alter table public.project_photos enable row level security;
create policy pphotos_own on public.project_photos for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, delete on public.project_photos to authenticated;
