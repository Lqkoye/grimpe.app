-- Nobbo · reconstruction du schéma Supabase (14 décembre 2026), à partir du code de l'appli v202.
-- 01 · Base commune et comptes : rôles (admin, équipe), comptes publics, état synchronisé et son historique.
-- Le schéma d'origine (supabase/*.sql de l'équipe) n'a pas été vu : noms de tables et de colonnes repris du code client,
-- règles d'accès déduites de ses commentaires. À relire avant toute mise en production.

create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;

/* ---------- Rôles : admin et équipe (47_roles) ---------- */
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'equipe')),
  created_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
-- Aucune règle : lus seulement par les fonctions ci-dessous

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') $$;
create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid()) $$;
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.user_roles where user_id = auth.uid()), 'grimpeur') $$;

/* ---------- Comptes : la carte publique de chaque grimpeur ---------- */
-- Code ami : 6 caractères sans ambiguïté (pas de 0/O, 1/I/L)
create or replace function public.new_friend_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    select string_agg(substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % length(alphabet)), 1), '')
      into c from generate_series(1, 6);
    exit when not exists (select 1 from public.accounts where code = c);
  end loop;
  return c;
end $$;

create table public.accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Grimpeur' check (char_length(name) between 1 and 30),
  emoji text check (char_length(emoji) <= 16),
  color text check (char_length(color) <= 16),
  max smallint not null default 3 check (max between 0 and 6),
  code text unique check (code ~ '^[A-Z0-9]{6}$'),
  avatar text check (char_length(avatar) <= 200),
  anti text[] not null default '{}' check (cardinality(anti) <= 2),
  goal integer check (goal between 100 and 100000),
  findable boolean not null default true,          -- trouvable par son prénom (recherche Communauté)
  live_since timestamptz,                          -- séance en cours (vue par les amis via live_status)
  live_pts integer,
  live_blocs integer,
  live_data jsonb check (live_data is null or pg_column_size(live_data) < 8000),
  live_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.accounts_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.code := coalesce(new.code, public.new_friend_code());
  else
    new.code := old.code;               -- le code ami ne change jamais
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger accounts_before before insert or update on public.accounts
  for each row execute function public.accounts_before();

/* ---------- Amitiés et blocages (utilisés par toutes les règles) ---------- */
create table public.friendships (
  requester uuid not null references public.accounts(id) on delete cascade,
  addressee uuid not null references public.accounts(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

create table public.blocks (
  blocker uuid not null references public.accounts(id) on delete cascade,
  blocked uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships
    where status = 'accepted' and ((requester = a and addressee = b) or (requester = b and addressee = a))) $$;
-- Un blocage, dans un sens ou dans l'autre
create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;
-- Ami accepté et pas de blocage : ce que la plupart des règles demandent
create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.are_friends(auth.uid(), other) and not public.is_blocked(auth.uid(), other) $$;

alter table public.accounts enable row level security;
-- Visible : moi, mes amis, et ceux avec qui une demande est en cours (pour afficher leur nom)
create policy accounts_read on public.accounts for select to authenticated using (
  id = auth.uid() or exists (select 1 from public.friendships f
    where (f.requester = auth.uid() and f.addressee = accounts.id) or (f.addressee = auth.uid() and f.requester = accounts.id)));
create policy accounts_insert on public.accounts for insert to authenticated with check (id = auth.uid());
create policy accounts_update on public.accounts for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Les colonnes de séance en direct ne se lisent pas ici : seulement par live_status (mes amis et moi)
revoke all on public.accounts from anon, authenticated;
grant select (id, name, emoji, color, max, code, avatar, anti, goal, findable, created_at) on public.accounts to authenticated;
grant insert (id, name, emoji, color, max, avatar, anti, goal, findable) on public.accounts to authenticated;
grant update (id, name, emoji, color, max, avatar, anti, goal, findable, live_since, live_pts, live_blocs, live_data, live_at)
  on public.accounts to authenticated;

alter table public.friendships enable row level security;
create policy friendships_read on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
-- Accepter une demande reçue (les demandes passent par request_friend / add_friend)
create policy friendships_accept on public.friendships for update to authenticated
  using (addressee = auth.uid() and status = 'pending') with check (addressee = auth.uid() and status = 'accepted');
create policy friendships_delete on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));
grant select, delete on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;

create or replace function public.friendships_before() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status = 'accepted' and old.status <> 'accepted' then new.accepted_at := now(); end if;
  return new;
end $$;
create trigger friendships_before before update on public.friendships
  for each row execute function public.friendships_before();

alter table public.blocks enable row level security;
create policy blocks_read on public.blocks for select to authenticated using (blocker = auth.uid());
grant select on public.blocks to authenticated;

/* ---------- État synchronisé : toutes les données d'un compte en un document (user_state) ---------- */
create table public.user_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  rev integer not null default 1 check (rev >= 1),
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;
create policy user_state_own on public.user_state for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.user_state to authenticated;

-- Historique des versions (37_historique_sauvegardes) : une copie gardée au plus toutes les 6 h, et avant chaque
-- perte importante (moins de séances qu'avant) ; 30 copies par compte au plus.
create table public.user_state_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  rev integer not null,
  sessions integer not null default 0,
  reason text not null default 'auto' check (reason in ('auto', 'perte', 'restauration')),
  saved_at timestamptz not null default now()
);
create index user_state_backups_user on public.user_state_backups (user_id, saved_at desc);
alter table public.user_state_backups enable row level security;

create or replace function public.session_count(d jsonb) returns integer language sql immutable as $$
  select coalesce(jsonb_array_length(case when jsonb_typeof(d -> 'sessions') = 'array' then d -> 'sessions' end), 0) $$;

create or replace function public.user_state_backup() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  last_at timestamptz;
  lost boolean := public.session_count(new.data) < public.session_count(old.data);
begin
  select max(saved_at) into last_at from public.user_state_backups where user_id = old.user_id;
  if lost or last_at is null or last_at < now() - interval '6 hours' then
    insert into public.user_state_backups (user_id, data, rev, sessions, reason)
      values (old.user_id, old.data, old.rev, public.session_count(old.data), case when lost then 'perte' else 'auto' end);
    delete from public.user_state_backups where user_id = old.user_id and id not in
      (select id from public.user_state_backups where user_id = old.user_id order by saved_at desc limit 30);
  end if;
  return new;
end $$;
create trigger user_state_backup before update of data on public.user_state
  for each row execute function public.user_state_backup();

create or replace function public.backups_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'saved_at', saved_at, 'sessions', sessions, 'reason', reason)
    order by saved_at desc), '[]'::jsonb)
  from public.user_state_backups where user_id = auth.uid() $$;

-- Restaurer une version : l'appli l'adopte telle quelle grâce à data.restoredAt (nobo-sync.js)
create or replace function public.backup_restore(bid bigint) returns void
language plpgsql security definer set search_path = public as $$
declare b public.user_state_backups;
begin
  select * into b from public.user_state_backups where id = bid and user_id = auth.uid();
  if not found then raise exception 'backup_not_found'; end if;
  update public.user_state
    set data = b.data || jsonb_build_object('restoredAt', (extract(epoch from now()) * 1000)::bigint),
        rev = rev + 1, updated_at = now()
    where user_id = auth.uid();
  update public.user_state_backups set reason = 'restauration' where id = bid;
end $$;
