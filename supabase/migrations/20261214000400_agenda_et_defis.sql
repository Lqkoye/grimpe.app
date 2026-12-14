-- 04 · Séances prévues (agenda, calendrier) et défis entre amis (42_defis, 49_defis_note_par_un_ami).
set search_path = public, extensions;

/* ---------- Séances prévues ---------- */
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 80),
  starts_at timestamptz not null,
  duration integer not null default 120 check (duration between 15 and 720),   -- minutes
  gym text check (char_length(gym) <= 60),
  kind text not null default 'bloc' check (kind in ('bloc', 'renfo', 'mixte')),
  note text check (char_length(note) <= 500),
  group_id uuid references public.chat_groups(id) on delete set null,
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index plans_starts on public.plans (starts_at);
create trigger plans_touch before update on public.plans for each row execute function public.touch_updated();

create table public.plan_members (
  plan_id uuid not null references public.plans(id) on delete cascade,
  user_id uuid not null references public.accounts(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'yes', 'maybe', 'no')),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create index plan_members_user on public.plan_members (user_id);
create trigger plan_members_answer before update on public.plan_members for each row execute function public.answered_at();

create or replace function public.in_plan(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.plan_members where plan_id = p and user_id = auth.uid())
      or exists (select 1 from public.plans where id = p and owner = auth.uid()) $$;

alter table public.plans enable row level security;
create policy plans_read on public.plans for select to authenticated using (public.in_plan(id));
create policy plans_owner on public.plans for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy plans_delete on public.plans for delete to authenticated using (owner = auth.uid());
grant select, delete on public.plans to authenticated;
grant update (title, starts_at, duration, gym, kind, note, cancelled) on public.plans to authenticated;

alter table public.plan_members enable row level security;
create policy pmembers_read on public.plan_members for select to authenticated using (public.in_plan(plan_id));
create policy pmembers_answer on public.plan_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.plan_members to authenticated;
grant update (status) on public.plan_members to authenticated;

-- Invite des amis (ou les membres du groupe) et pose la carte dans la conversation
create or replace function public.plan_add(p public.plans, invitees uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if p.group_id is not null then
    insert into public.plan_members (plan_id, user_id)
      select p.id, m.user_id from public.chat_members m where m.group_id = p.group_id and m.user_id <> p.owner on conflict do nothing;
  end if;
  foreach u in array coalesce(invitees[1:40], '{}') loop
    if u <> p.owner and public.is_friend(u) then
      insert into public.plan_members (plan_id, user_id) values (p.id, u) on conflict do nothing;
      if found and p.group_id is null then
        insert into public.messages (to_user, plan_id) values (u, p.id);
      end if;
    end if;
  end loop;
end $$;

create or replace function public.create_plan(p_title text, p_starts timestamptz, p_duration integer, p_gym text default null,
  p_kind text default 'bloc', p_note text default null, p_group uuid default null, p_invitees uuid[] default '{}') returns uuid
language plpgsql security definer set search_path = public as $$
declare p public.plans;
begin
  if p_group is not null and not public.is_member(p_group) then raise exception 'forbidden'; end if;
  insert into public.plans (title, starts_at, duration, gym, kind, note, group_id)
    values (left(coalesce(p_title, ''), 80), p_starts, p_duration, left(p_gym, 60), p_kind, left(p_note, 500), p_group)
    returning * into p;
  insert into public.plan_members (plan_id, user_id, status, answered_at) values (p.id, auth.uid(), 'yes', now());
  perform public.plan_add(p, p_invitees);
  if p_group is not null then insert into public.messages (group_id, plan_id) values (p_group, p.id); end if;
  return p.id;
end $$;

create or replace function public.plan_invite(p_plan uuid, p_invitees uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare p public.plans;
begin
  select * into p from public.plans where id = p_plan and owner = auth.uid();
  if not found then raise exception 'forbidden'; end if;
  perform public.plan_add(p, p_invitees);
end $$;

-- Adresse secrète du calendrier (25_calendrier) : lue par la fonction serveur « ics »
create table public.calendar_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);
alter table public.calendar_tokens enable row level security;
create or replace function public.calendar_token() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text;
begin
  select token into t from public.calendar_tokens where user_id = auth.uid();
  if t is null then
    t := encode(gen_random_bytes(18), 'hex');
    insert into public.calendar_tokens (user_id, token) values (auth.uid(), t);
  end if;
  return t;
end $$;

/* ---------- Défis ---------- */
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 60),
  metric text not null check (metric in ('pts', 'blocs', 'flash', 'seances', 'renfo')),
  lv smallint check (lv between 0 and 6),            -- blocs de cette couleur et au-dessus
  mode text not null check (mode in ('course', 'objectif', 'ensemble')),
  target integer check (target between 1 and 10000000),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  group_id uuid references public.chat_groups(id) on delete set null,
  session boolean not null default false,             -- défi de séance : 6 h au plus
  cancelled boolean not null default false,
  reached_at timestamptz,                             -- objectif atteint (mode objectif ou ensemble)
  winner uuid references public.accounts(id) on delete set null,
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (mode = 'course' or target is not null),
  check (not session or ends_at <= starts_at + interval '6 hours'),
  check (ends_at <= starts_at + interval '62 days')
);
create index challenges_ends on public.challenges (ends_at);
create trigger challenges_touch before update on public.challenges for each row execute function public.touch_updated();

create table public.challenge_members (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.accounts(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'in', 'out')),
  progress integer not null default 0 check (progress >= 0),
  noted integer,                                      -- progression notée par un ami (sa séance commune)
  answered_at timestamptz,
  reached_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index challenge_members_user on public.challenge_members (user_id);

create or replace function public.in_challenge(d uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.challenge_members where challenge_id = d and user_id = auth.uid())
      or exists (select 1 from public.challenges where id = d and owner = auth.uid()) $$;

alter table public.challenges enable row level security;
create policy challenges_read on public.challenges for select to authenticated using (public.in_challenge(id));
create policy challenges_cancel on public.challenges for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy challenges_delete on public.challenges for delete to authenticated using (owner = auth.uid());
grant select, delete on public.challenges to authenticated;
grant update (title, cancelled) on public.challenges to authenticated;

alter table public.challenge_members enable row level security;
create policy cmembers_read on public.challenge_members for select to authenticated using (public.in_challenge(challenge_id));
create policy cmembers_self on public.challenge_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.challenge_members to authenticated;
grant update (status, progress) on public.challenge_members to authenticated;

-- Règles côté serveur : réponse datée, progression qui ne baisse pas, défi fini ou annulé figé
create or replace function public.challenge_members_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.challenges;
begin
  select * into d from public.challenges where id = new.challenge_id;
  if new.status is distinct from old.status then
    if old.status <> 'pending' and new.status = 'pending' then raise exception 'invalid_status'; end if;
    new.answered_at := now();
  end if;
  if new.progress is distinct from old.progress then
    if d.cancelled or d.finished or now() > d.ends_at then new.progress := old.progress;
    elsif new.status <> 'in' then new.progress := old.progress;
    else new.progress := least(greatest(new.progress, coalesce(old.progress, 0)), 10000000);
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger challenge_members_before before update on public.challenge_members
  for each row execute function public.challenge_members_before();

-- Objectif atteint : premier arrivé (objectif) ou total commun (ensemble) ; le défi s'arrête là
create or replace function public.challenge_members_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.challenges; total bigint;
begin
  if new.progress is not distinct from old.progress then return null; end if;
  select * into d from public.challenges where id = new.challenge_id for update;
  if d.finished or d.cancelled or d.reached_at is not null then return null; end if;
  if d.mode = 'objectif' and new.progress >= d.target then
    update public.challenge_members set reached_at = now() where challenge_id = d.id and user_id = new.user_id;
    update public.challenges set reached_at = now(), winner = new.user_id, finished = true where id = d.id;
  elsif d.mode = 'ensemble' then
    select sum(progress) into total from public.challenge_members where challenge_id = d.id and status = 'in';
    if total >= d.target then update public.challenges set reached_at = now(), finished = true where id = d.id; end if;
  end if;
  return null;
end $$;
create trigger challenge_members_after after update of progress on public.challenge_members
  for each row execute function public.challenge_members_after();

-- Fin d'un défi : le plus haut gagne (course) ; appelé par la tâche planifiée et par challenge_end_now
create or replace function public.challenge_finish(d_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.challenges;
begin
  select * into d from public.challenges where id = d_id for update;
  if d.finished then return; end if;
  update public.challenges set finished = true,
    winner = case when d.mode = 'ensemble' then null else coalesce(d.winner, (select user_id from public.challenge_members
      where challenge_id = d_id and status = 'in' and progress > 0 order by progress desc, updated_at asc limit 1)) end
    where id = d_id;
end $$;
create or replace function public.challenges_finish_due() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record;
begin
  for r in select id from public.challenges where not finished and not cancelled and ends_at <= now() loop
    perform public.challenge_finish(r.id); n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.create_challenge(p_title text, p_metric text, p_lv smallint, p_mode text, p_target integer,
  p_ends timestamptz, p_group uuid default null, p_invitees uuid[] default '{}', p_session boolean default false,
  p_starts timestamptz default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.challenges; u uuid;
begin
  if p_group is not null and not public.is_member(p_group) then raise exception 'forbidden'; end if;
  insert into public.challenges (title, metric, lv, mode, target, starts_at, ends_at, group_id, session)
    values (left(coalesce(p_title, ''), 60), p_metric, case when p_metric = 'blocs' then p_lv end, p_mode,
      case when p_mode = 'course' then null else p_target end, coalesce(least(p_starts, now()), now()), p_ends, p_group, coalesce(p_session, false))
    returning * into d;
  insert into public.challenge_members (challenge_id, user_id, status, answered_at) values (d.id, auth.uid(), 'in', now());
  if p_group is not null then
    insert into public.challenge_members (challenge_id, user_id)
      select d.id, m.user_id from public.chat_members m where m.group_id = p_group and m.user_id <> auth.uid() on conflict do nothing;
    insert into public.messages (group_id, challenge_id) values (p_group, d.id);
  end if;
  foreach u in array coalesce(p_invitees[1:40], '{}') loop
    if u <> auth.uid() and public.is_friend(u) then
      insert into public.challenge_members (challenge_id, user_id) values (d.id, u) on conflict do nothing;
      if found and p_group is null then insert into public.messages (to_user, challenge_id) values (u, d.id); end if;
    end if;
  end loop;
  return d.id;
end $$;

-- J'organise une séance commune avec cet ami (invitation acceptée) : je peux noter sa progression
create or replace function public.challenge_note(p_challenge uuid, p_user uuid, p_session text, p_value integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.session_invites where from_user = auth.uid() and to_user = p_user
      and session_id = p_session and status = 'accepted') then raise exception 'forbidden'; end if;
  if not (public.in_challenge(p_challenge)) then raise exception 'forbidden'; end if;
  update public.challenge_members set noted = greatest(coalesce(noted, 0), p_value), progress = greatest(progress, p_value)
    where challenge_id = p_challenge and user_id = p_user and status = 'in';
end $$;

create or replace function public.challenge_end_now(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.challenges where id = p_id and owner = auth.uid()) then raise exception 'forbidden'; end if;
  update public.challenges set ends_at = greatest(starts_at + interval '1 second', now()) where id = p_id;
  perform public.challenge_finish(p_id);
end $$;
