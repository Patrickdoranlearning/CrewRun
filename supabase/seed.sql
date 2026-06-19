-- seed.sql — minimal local test data for the spine.
--
-- NOTE: admin and crew AUTH USERS must be created via Supabase Auth (dashboard
-- or `supabase auth` / signUp) — this file cannot create auth.users rows.
-- After you create the auth users, set their profiles.role / profiles.crew_id:
--
--   update public.profiles set role = 'admin' where email = 'boss@example.com';
--   update public.profiles set role = 'crew',  crew_id = '00000000-0000-0000-0000-000000000c01'
--     where email = 'crew@example.com';

-- One crew — default depot Meadow Farm, Ballycannon, Kilcock, Co. Kildare.
insert into public.crews (id, name, colour, depot, depot_lat, depot_lng, working_day_mins)
values (
  '00000000-0000-0000-0000-000000000c01',
  'Crew A',
  '#2D7DD2',
  ST_SetSRID(ST_MakePoint(-6.668, 53.405), 4326)::geography,
  53.405,
  -6.668,
  480
)
on conflict (id) do nothing;

-- One customer.
insert into public.customers (id, name, contact)
values (
  '00000000-0000-0000-0000-0000000000d1',
  'Sample Customer',
  'info@example.com'
)
on conflict (id) do nothing;

-- One site for that customer (somewhere near Kilcock).
insert into public.sites (id, customer_id, name, address, location, lat, lng, frequency_days, default_duration_mins)
values (
  '00000000-0000-0000-0000-00000000051e',
  '00000000-0000-0000-0000-0000000000d1',
  'Sample Site — Front Lawn',
  'Main Street, Kilcock, Co. Kildare',
  ST_SetSRID(ST_MakePoint(-6.671, 53.402), 4326)::geography,
  53.402,
  -6.671,
  14,
  60
)
on conflict (id) do nothing;
