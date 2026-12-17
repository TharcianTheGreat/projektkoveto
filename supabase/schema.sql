-- Projektkövető – adatbázis séma (Supabase → SQL Editor → New query → beillesztés → Run)
-- Egyszer kell lefuttatni. Minden felhasználó csak a saját adatait látja (Row Level Security).

-- ---------- Táblák ----------
create table if not exists public.areas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  icon        text not null default '',
  color       text not null default '#a78bfa',
  sort_order  int  not null default 0,
  pos_x       double precision,
  pos_y       double precision,
  created_at  timestamptz not null default now()
);

create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area_id      uuid not null references public.areas(id) on delete restrict,
  title        text not null,
  description  text not null default '',
  deadline     date,
  status       text not null default 'active' check (status in ('active', 'archived')),
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  archived_at  timestamptz
);

create table if not exists public.steps (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id   uuid not null references public.projects(id) on delete cascade,
  parent_id    uuid references public.steps(id) on delete cascade,
  title        text not null,
  label        text not null default '',
  description  text not null default '',
  deadline     date,
  done         boolean not null default false,
  completed_at timestamptz,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

-- Későbbi változatban hozzáadott oszlopok (ha a táblák már léteztek):
alter table public.areas add column if not exists pos_x double precision;
alter table public.areas add column if not exists pos_y double precision;
alter table public.steps add column if not exists label text not null default '';
alter table public.projects add column if not exists deadline_set_at timestamptz;
alter table public.steps    add column if not exists deadline_set_at timestamptz;
-- Ismétlődő projektek: milyen gyakran, és melyik a már létrehozott következő köre.
alter table public.projects add column if not exists recurrence text
  check (recurrence in ('weekly', 'biweekly', 'monthly', 'yearly'));
alter table public.projects add column if not exists next_id uuid;

-- Az allépés szülője csak ugyanannak a projektnek egy lépése lehet (így más felhasználó lépése sem).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'steps_id_project_key') then
    alter table public.steps add constraint steps_id_project_key unique (id, project_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'steps_parent_same_project') then
    alter table public.steps add constraint steps_parent_same_project
      foreign key (parent_id, project_id) references public.steps(id, project_id) on delete cascade;
  end if;
end $$;

create index if not exists areas_user_idx    on public.areas(user_id);
create index if not exists projects_user_idx on public.projects(user_id);
create index if not exists steps_user_idx    on public.steps(user_id);
create index if not exists steps_project_idx on public.steps(project_id);

-- ---------- Jogosultságok: mindenki csak a sajátját ----------
alter table public.areas    enable row level security;
alter table public.projects enable row level security;
alter table public.steps    enable row level security;

drop policy if exists "own areas" on public.areas;
create policy "own areas" on public.areas for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.areas a where a.id = area_id and a.user_id = auth.uid()));

drop policy if exists "own steps" on public.steps;
create policy "own steps" on public.steps for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

grant select, insert, update, delete on public.areas, public.projects, public.steps to authenticated;
revoke all on public.areas, public.projects, public.steps from anon;

-- ---------- Határidő-emlékeztető beállításai (felhasználónként egy sor) ----------
create table if not exists public.reminder_settings (
  user_id       uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  email_enabled boolean not null default false,
  days_before   int  not null default 3 check (days_before between 0 and 30),
  include_steps boolean not null default true,
  time_zone     text not null default 'Europe/Budapest',
  last_sent_on  date,
  updated_at    timestamptz not null default now()
);

alter table public.reminder_settings enable row level security;
drop policy if exists "own reminder settings" on public.reminder_settings;
create policy "own reminder settings" on public.reminder_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.reminder_settings to authenticated;
revoke all on public.reminder_settings from anon;

-- A próba e-mailek ideje. Csak az e-mail küldő függvény írja (a felhasználók nem látják és nem írhatják),
-- így a próba-küldés korlátját nem lehet megkerülni.
create table if not exists public.reminder_test_log (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  last_test_at timestamptz not null default now()
);
alter table public.reminder_test_log enable row level security;
revoke all on public.reminder_test_log from anon, authenticated;

-- ---------- Kezdő területek minden új felhasználónak ----------
create or replace function public.seed_default_areas()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.areas (user_id, name, icon, color, sort_order) values
    (new.id, 'Munka',     '', '#2d3a4f', 0),
    (new.id, 'Szolgálat', '', '#3e5c3a', 1),
    (new.id, 'Edzés',     '', '#e2692c', 2),
    (new.id, 'Család',    '', '#f5c8b2', 3),
    (new.id, 'Oktatás',   '', '#d8a72a', 4),
    (new.id, 'Szabadidő', '', '#c8dbbf', 5),
    (new.id, 'Tanulás',   '', '#fdf7ec', 6);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.seed_default_areas();
