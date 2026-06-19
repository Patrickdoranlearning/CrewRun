-- 0002_rls.sql — Row Level Security + helpers
-- Per PLAN.md section 2. SECURITY DEFINER helpers avoid recursive profiles lookups.

-- Helpers ------------------------------------------------------------------
-- Read the caller's role/crew_id without triggering profiles RLS recursion.
create or replace function public.auth_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.auth_crew_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select crew_id from public.profiles where id = auth.uid();
$$;

-- Enable RLS everywhere ----------------------------------------------------
alter table profiles   enable row level security;
alter table crews      enable row level security;
alter table customers  enable row level security;
alter table sites      enable row level security;
alter table site_zones enable row level security;
alter table visits     enable row level security;

-- profiles -----------------------------------------------------------------
-- Own row: select + update. Admin: full read/write.
create policy profiles_select_own on profiles
  for select using (id = auth.uid() or public.auth_role() = 'admin');

create policy profiles_update_own on profiles
  for update using (id = auth.uid() or public.auth_role() = 'admin')
  with check (id = auth.uid() or public.auth_role() = 'admin');

create policy profiles_admin_insert on profiles
  for insert with check (public.auth_role() = 'admin');

create policy profiles_admin_delete on profiles
  for delete using (public.auth_role() = 'admin');

-- crews --------------------------------------------------------------------
-- Admin CRUD; any authenticated user may read (crew needs its own crew).
create policy crews_admin_all on crews
  for all using (public.auth_role() = 'admin')
  with check (public.auth_role() = 'admin');

create policy crews_read on crews
  for select using (auth.uid() is not null);

-- customers ----------------------------------------------------------------
create policy customers_admin_all on customers
  for all using (public.auth_role() = 'admin')
  with check (public.auth_role() = 'admin');

-- sites --------------------------------------------------------------------
-- Admin CRUD; crew may read only sites they have a visit for (least privilege).
create policy sites_admin_all on sites
  for all using (public.auth_role() = 'admin')
  with check (public.auth_role() = 'admin');

create policy sites_crew_read on sites
  for select using (
    public.auth_role() = 'crew'
    and exists (
      select 1 from visits v
      where v.site_id = sites.id
        and v.crew_id = public.auth_crew_id()
    )
  );

-- site_zones ---------------------------------------------------------------
-- Admin CRUD; crew may read zones for sites they have a visit for.
create policy site_zones_admin_all on site_zones
  for all using (public.auth_role() = 'admin')
  with check (public.auth_role() = 'admin');

create policy site_zones_crew_read on site_zones
  for select using (
    public.auth_role() = 'crew'
    and exists (
      select 1 from visits v
      where v.site_id = site_zones.site_id
        and v.crew_id = public.auth_crew_id()
    )
  );

-- visits -------------------------------------------------------------------
-- Admin CRUD. Crew: SELECT only, scoped to own crew. Crews NEVER update
-- visits directly — they go through the mark_visit RPC (0003).
create policy visits_admin_all on visits
  for all using (public.auth_role() = 'admin')
  with check (public.auth_role() = 'admin');

create policy visits_crew_read on visits
  for select using (
    public.auth_role() = 'crew'
    and crew_id = public.auth_crew_id()
  );
-- (No crew INSERT/UPDATE/DELETE policy on purpose.)
