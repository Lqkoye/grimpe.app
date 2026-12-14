-- 07 · Administration : signalements de bugs, erreurs remontées (38), santé et compteurs (45), équipe (47),
-- comptes certifiés (54), suppression de compte.
set search_path = public, extensions;

/* ---------- Signalements de bugs (avec ou sans compte) ---------- */
create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text,
  message text not null check (char_length(message) between 3 and 4000),
  contact text check (char_length(contact) <= 200),
  context jsonb check (context is null or pg_column_size(context) < 20000),
  status text not null default 'new' check (status in ('new', 'seen', 'fixed')),
  created_at timestamptz not null default now()
);
create or replace function public.bug_reports_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid(); new.status := 'new'; new.created_at := now();
  new.name := (select name from public.accounts where id = auth.uid());
  -- 10 signalements par heure au plus (sans compte : pour tout le monde)
  if (select count(*) from public.bug_reports where user_id is not distinct from auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited';
  end if;
  return new;
end $$;
create trigger bug_reports_before before insert on public.bug_reports for each row execute function public.bug_reports_before();
alter table public.bug_reports enable row level security;
create policy bugs_send on public.bug_reports for insert to anon, authenticated with check (true);
create policy bugs_admin_read on public.bug_reports for select to authenticated using (public.is_admin());
create policy bugs_admin_mark on public.bug_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert (message, contact, context) on public.bug_reports to anon, authenticated;
grant select on public.bug_reports to authenticated;
grant update (status) on public.bug_reports to authenticated;

/* ---------- Erreurs de l'appli, remontées toutes seules et anonymes ---------- */
create table public.app_errors (
  fp text primary key,                    -- empreinte : message + fichier
  message text not null,
  source text, line integer, col integer, stack text, page text, platform text, ua text, version text,
  count integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.app_errors enable row level security;

create table public.health_alerts (
  id bigint generated always as identity primary key,
  title text not null,
  body text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.health_alerts enable row level security;
create table public.health_checks (
  name text primary key check (name in ('appli', 'notifications', 'base', 'taches')),
  ok boolean,
  detail text,
  checked_at timestamptz not null default now()
);
alter table public.health_checks enable row level security;

-- Le serveur nettoie : pas d'e-mail, de jeton ni d'identifiant dans ce qui est gardé
create or replace function public.scrub(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''),
    '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '…@…', 'g'),
    '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '…', 'g'),
    'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', '…', 'g') $$;

create or replace function public.report_errors(list jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare e jsonb; k text; reopened boolean;
begin
  if jsonb_typeof(list) <> 'array' then return; end if;
  for e in select * from jsonb_array_elements(list) limit 20 loop
    if coalesce(e ->> 'message', '') = '' then continue; end if;
    k := md5(left(e ->> 'message', 300) || '|' || coalesce(left(e ->> 'source', 120), ''));
    select resolved_at is not null into reopened from public.app_errors where fp = k;
    insert into public.app_errors (fp, message, source, line, col, stack, page, platform, ua, version, count)
      values (k, public.scrub(left(e ->> 'message', 300)), left(e ->> 'source', 120),
        case when e ->> 'line' ~ '^\d{1,7}$' then (e ->> 'line')::int end, case when e ->> 'col' ~ '^\d{1,7}$' then (e ->> 'col')::int end,
        public.scrub(left(e ->> 'stack', 1500)), public.scrub(left(e ->> 'page', 120)), left(e ->> 'platform', 40), left(e ->> 'ua', 160),
        left(e ->> 'version', 40), least(greatest(coalesce(case when e ->> 'count' ~ '^\d{1,4}$' then (e ->> 'count')::int end, 1), 1), 1000))
      on conflict (fp) do update set count = least(app_errors.count + excluded.count, 1000000), last_at = now(), page = excluded.page,
        version = excluded.version, resolved_at = null;
    -- Une erreur marquée corrigée qui revient : alerte aux admins
    if reopened then
      insert into public.health_alerts (title, body) values ('Erreur revenue', left(e ->> 'message', 200));
    end if;
  end loop;
end $$;

create or replace function public.errors_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) order by e.resolved_at nulls first, e.last_at desc)
    from (select * from public.app_errors order by last_at desc limit 200) e), '[]'::jsonb);
end $$;
create or replace function public.error_resolve(f text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.app_errors set resolved_at = now() where fp = f;
end $$;

/* ---------- Équipe et certifications ---------- */
create or replace function public.team_set(code text, add boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.accounts;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into a from public.accounts where accounts.code = upper(trim(team_set.code));
  if not found then raise exception 'not_found'; end if;
  if add then insert into public.user_roles (user_id, role) values (a.id, 'equipe') on conflict do nothing;
  else delete from public.user_roles where user_id = a.id and role = 'equipe'; end if;
  return jsonb_build_object('name', a.name);
end $$;

create table public.certifications (
  user_id uuid primary key references public.accounts(id) on delete cascade,
  kind text not null check (kind in ('equipe', 'salle', 'ouvreur', 'coach', 'athlete')),
  label text check (char_length(label) <= 60),
  certified_by uuid references public.accounts(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.certifications enable row level security;
create or replace function public.certified_all() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'kind', kind, 'label', label)), '[]'::jsonb) from public.certifications $$;
-- Certifier ou retirer (admins) ; p_code null : renvoie la liste seulement
create or replace function public.cert_set(p_code text, p_kind text, p_label text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_code is not null then
    select id into u from public.accounts where code = upper(trim(p_code));
    if u is null then raise exception 'not_found'; end if;
    if p_on then
      insert into public.certifications (user_id, kind, label, certified_by) values (u, p_kind, nullif(left(trim(p_label), 60), ''), auth.uid())
        on conflict (user_id) do update set kind = excluded.kind, label = excluded.label, certified_by = excluded.certified_by, created_at = now();
    else delete from public.certifications where user_id = u; end if;
  end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'name', a.name, 'code', a.code,
    'kind', c.kind, 'label', c.label) order by c.created_at desc) from public.certifications c join public.accounts a on a.id = c.user_id), '[]'::jsonb));
end $$;

/* ---------- Santé de Nobbo (admins) ---------- */
create or replace function public.admin_health() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare w jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  -- 12 dernières semaines (la première = en cours), comptées sur les séances publiées
  select jsonb_agg(x order by wk desc) into w from (
    select wk, jsonb_build_object('week', to_char(wk, 'YYYY-MM-DD'),
      'actifs', (select count(distinct owner) from public.shared_sessions where date >= wk and date < wk + 7),
      'avant', (select count(distinct owner) from public.shared_sessions where date >= wk - 7 and date < wk),
      'revenus', (select count(distinct s.owner) from public.shared_sessions s where s.date >= wk and s.date < wk + 7
        and exists (select 1 from public.shared_sessions p where p.owner = s.owner and p.date >= wk - 7 and p.date < wk)),
      'seances', (select count(*) from public.shared_sessions where date >= wk and date < wk + 7),
      'nouveaux', (select count(*) from public.accounts where created_at >= wk and created_at < wk + 7),
      'defis', (select count(*) from public.challenges where created_at >= wk and created_at < wk + 7),
      'messages', (select count(*) from public.messages where created_at >= wk and created_at < wk + 7),
      'bravos', (select count(*) from public.kudos where created_at >= wk and created_at < wk + 7)) as x
    from (select (date_trunc('week', now() at time zone 'Europe/Paris')::date - 7 * k) as wk from generate_series(0, 11) as k) g) s;
  return jsonb_build_object(
    'checks', coalesce((select jsonb_agg(to_jsonb(c)) from public.health_checks c), '[]'::jsonb),
    'totals', jsonb_build_object('comptes', (select count(*) from public.accounts),
      'amities', (select count(*) from public.friendships where status = 'accepted'),
      'groupes', (select count(*) from public.chat_groups),
      'notifs', (select count(distinct user_id) from public.push_subscriptions),
      'defis', (select count(*) from public.challenges where not finished and not cancelled and ends_at > now())),
    'weeks', coalesce(w, '[]'::jsonb), 'archive', '[]'::jsonb,
    'alerts', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (select * from public.health_alerts order by created_at desc limit 30) a), '[]'::jsonb),
    'team', coalesce((select jsonb_agg(jsonb_build_object('name', a.name, 'code', a.code, 'role', r.role) order by r.role, a.name)
      from public.user_roles r join public.accounts a on a.id = r.user_id), '[]'::jsonb));
end $$;

-- Alertes encore ouvertes : bulle à l'ouverture de l'appli pour les admins
create or replace function public.health_open() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title) order by created_at desc)
    from public.health_alerts where resolved_at is null), '[]'::jsonb) else '[]'::jsonb end $$;

/* ---------- Supprimer son compte ---------- */
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  -- Photos : effacées ici si Supabase le permet, sinon par le ménage de nuit (fichiers sans propriétaire)
  begin
    delete from storage.objects where bucket_id = 'photos' and (name = 'a/' || me or name like 'p/' || me || '/%'
      or (name like 'm/%' and split_part(name, '/', 2) in (select id::text from public.messages where from_user = me)));
  exception when others then null;
  end;
  delete from auth.users where id = me;    -- tout le reste suit (on delete cascade)
end $$;
