-- 0001_init.sql — CrewRun schema, PostGIS, indexes, auth trigger
-- Per PLAN.md sections 1 & 2.

-- Extensions ---------------------------------------------------------------
create extension if not exists postgis;
create extension if not exists pgcrypto;

-- crews --------------------------------------------------------------------
-- Created first: profiles.crew_id references it.
create table crews (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  colour           text,
  depot            geography(Point, 4326),
  depot_lat        double precision,
  depot_lng        double precision,
  working_day_mins integer not null default 480,
  created_at       timestamptz not null default now()
);

-- profiles -----------------------------------------------------------------
-- Mirrors auth.users; Supabase Auth owns passwords. role = authorization.
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text,
  email      text,
  role       text not null default 'crew' check (role in ('admin', 'crew')),
  crew_id    uuid references crews(id),
  created_at timestamptz not null default now()
);

-- customers ----------------------------------------------------------------
create table customers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  contact    text,
  created_at timestamptz not null default now()
);

-- sites --------------------------------------------------------------------
create table sites (
  id                    uuid primary key default gen_random_uuid(),
  customer_id           uuid not null references customers(id) on delete cascade,
  name                  text not null,
  address               text,
  location              geography(Point, 4326),
  lat                   double precision,
  lng                   double precision,
  frequency_days        integer not null default 14,
  default_duration_mins integer not null default 60,
  created_at            timestamptz not null default now()
);

-- site_zones ---------------------------------------------------------------
create table site_zones (
  id         uuid primary key default gen_random_uuid(),
  site_id    uuid not null references sites(id) on delete cascade,
  type       text not null check (type in ('mow', 'no-go', 'feature')),
  geometry   geometry(Geometry, 4326),
  label      text,
  notes      text,
  created_at timestamptz not null default now()
);

-- visits -------------------------------------------------------------------
create table visits (
  id                uuid primary key default gen_random_uuid(),
  site_id           uuid not null references sites(id) on delete cascade,
  crew_id           uuid not null references crews(id) on delete cascade,
  date              date not null,
  sequence          integer not null default 0,
  est_duration_mins integer not null default 60,
  status            text not null default 'planned' check (status in ('planned', 'done', 'skipped')),
  notes             text,
  created_at        timestamptz not null default now()
);

-- Indexes ------------------------------------------------------------------
create index visits_crew_date_seq_idx on visits (crew_id, date, sequence); -- the run query
create index visits_site_date_idx     on visits (site_id, date);            -- conflict rules
-- Rules 1 & 2 as one DB invariant: a site can be on the board once per day.
create unique index visits_site_date_uniq on visits (site_id, date);

create index sites_customer_idx on sites (customer_id);

-- GiST spatial indexes
create index site_zones_geom_gix on site_zones using gist (geometry);
create index sites_location_gix  on sites using gist (location);
create index crews_depot_gix     on crews using gist (depot);

-- Auth trigger -------------------------------------------------------------
-- Create a profiles row whenever an auth user is created. Defaults to 'crew';
-- admin/crew_id are assigned manually (or via metadata) after creation.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', new.email),
    coalesce(new.raw_user_meta_data ->> 'role', 'crew')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
