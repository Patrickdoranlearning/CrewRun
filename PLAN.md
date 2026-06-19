# CrewRun MVP — Implementation Plan

*Companion to SPEC.md. Greenfield build, solo dev.*

## 0. Stack decisions locked in before coding

- **TypeScript** throughout (Supabase generates TS types, Mapbox GL has good types).
- **React 18 + Vite 5**, single responsive build. Desktop admin and mobile crew share one app, routed by role + viewport.
- **Supabase JS v2** for auth + data + RLS.
- **State/data:** TanStack Query (React Query) for server cache; minimal client state.
- **Routing:** React Router v6.
- **Maps:** `mapbox-gl` + `@mapbox/mapbox-gl-draw`; Mapbox Optimization API v1 over HTTPS.
- **Styling:** CSS variables (spec section 10) + CSS Modules — zero build config, tokens map 1:1.

---

## 1. Project scaffold

```
/Users/patrickdoran/CrewRun/
├─ .env.local                  # gitignored — secrets for local dev
├─ .env.example                # committed — documents required vars
├─ index.html
├─ vite.config.ts
├─ tsconfig.json
├─ package.json
├─ vercel.json                 # SPA rewrite -> /index.html
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/
│  │  ├─ 0001_init.sql
│  │  ├─ 0002_rls.sql
│  │  └─ 0003_conflict_fns.sql
│  └─ functions/
│     └─ optimise-run/
│        └─ index.ts
└─ src/
   ├─ main.tsx
   ├─ App.tsx                  # router + auth gate + role/viewport split
   ├─ styles/
   │  ├─ tokens.css            # section 10 :root vars
   │  └─ globals.css
   ├─ lib/
   │  ├─ supabase.ts           # createClient singleton
   │  ├─ mapbox.ts             # token + style constants
   │  ├─ queryClient.ts
   │  └─ types.ts              # generated Supabase types
   ├─ auth/
   │  ├─ AuthProvider.tsx      # session + profile (role, crew_id)
   │  ├─ useAuth.ts
   │  └─ RequireRole.tsx
   ├─ api/                     # data-access hooks per entity
   │  ├─ customers.ts
   │  ├─ sites.ts
   │  ├─ zones.ts
   │  ├─ crews.ts
   │  └─ visits.ts             # incl. conflict-check call
   ├─ features/
   │  ├─ planner/
   │  ├─ customers/
   │  ├─ sitemap/
   │  ├─ crews/
   │  └─ run/                  # crew mobile
   ├─ components/
   │  ├─ map/                  # MapCanvas, DrawControls, ZoneLayer, FootprintGrab
   │  └─ ui/                   # Button, Card, Table, Chip, Sheet
   └─ shared/
      └─ conflicts.ts
```

**Key dependencies**

- Runtime: `react`, `react-dom`, `react-router-dom`, `@supabase/supabase-js`, `@tanstack/react-query`, `mapbox-gl`, `@mapbox/mapbox-gl-draw`, `@turf/turf`.
- Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `supabase` CLI, `@types/mapbox-gl`, `@types/mapbox__mapbox-gl-draw`.

**Env vars**

| Var | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | client | public |
| `VITE_SUPABASE_ANON_KEY` | client | public (publishable key) |
| `VITE_MAPBOX_TOKEN` | client | public, **domain-restricted** token |
| `SUPABASE_SERVICE_ROLE_KEY` | edge fn only | never shipped to client |
| `MAPBOX_SERVER_TOKEN` | edge fn only | secret, for Optimization API |

Mapbox public token must be domain-restricted. Optimization API calls go through the edge function with the secret token, not the browser. `vercel.json` rewrites all paths → `/index.html`.

---

## 2. Database schema (Supabase / Postgres)

Enable extensions: `postgis`, `pgcrypto`.

**Tables (`0001_init.sql`)**

- **profiles** (mirrors `auth.users` — Supabase Auth owns passwords)
  - `id uuid PK references auth.users(id) on delete cascade`
  - `name`, `email`, `role text check (role in ('admin','crew'))`, `crew_id uuid references crews(id)` (null for admin), `created_at`
- **crews** — `id`, `name`, `colour`, `depot geography(Point,4326)`, `depot_lat`, `depot_lng`, `working_day_mins int default 480`, `created_at`
- **customers** — `id`, `name`, `contact`, `created_at`
- **sites** — `id`, `customer_id`, `name`, `address`, `location geography(Point,4326)`, `lat`, `lng`, `frequency_days int default 14`, `default_duration_mins int default 60`, `created_at`
- **site_zones** — `id`, `site_id`, `type check (mow|no-go|feature)`, `geometry geometry(Geometry,4326)` (canonical), `label`, `notes`, `created_at`
- **visits** — `id`, `site_id`, `crew_id`, `date`, `sequence int`, `est_duration_mins int`, `status check (planned|done|skipped)`, `notes`, `created_at`

**Indexes**

- `visits (crew_id, date, sequence)` — the run query
- `visits (site_id, date)` — conflict rules
- `unique (site_id, date)` — **enforces Rules 1 & 2 in one DB invariant** (a site can be on the board once per day)
- GiST on `site_zones.geometry`, `sites.location`, `crews.depot`
- `sites (customer_id)`

**PostGIS payoff:** validate/measure zones; `ST_Distance(geography)` gives a cheap straight-line fallback for drive-time estimates.

**Auth / roles:** Supabase Auth = identity; `profiles.role` = authorization. Trigger on `auth.users` insert creates a `profiles` row.

**RLS (`0002_rls.sql`)** — enable on every table. SECURITY DEFINER helpers `auth_role()` / `auth_crew_id()` avoid recursive policy lookups.

- profiles: own row select/update; admin all
- customers/sites/site_zones/crews: admin CRUD; crew select only (sites scoped to the crew's own visits = least privilege)
- visits: admin CRUD; **crews never UPDATE directly** — use a `mark_visit(visit_id, status, note)` SECURITY DEFINER RPC (solves column-level restriction cleanly)

---

## 3. Conflict engine

**Recommendation: hybrid — DB enforces hard blocks; a single SECURITY DEFINER `plan_visit` RPC runs all four checks and is the only write path for visits.**

- Rules 1 & 2 (hard blocks) = data invariants → `unique (site_id, date)` index can never be violated.
- Rules 3 & 4 (warnings) must return a message + allow override → can't be constraints; live in the RPC.
- App-layer-only is race-prone (two admin tabs) → DB is the backstop.

**`plan_visit(p_site_id, p_crew_id, p_date, p_duration, p_override)` → JSON:**

1. **Rules 1 & 2 (block):** any visit for `(site_id, date)` → `{ ok:false, block:'site_already_scheduled' }` (unique index is the backstop)
2. **Rule 3 (warn):** same site within `frequency_days` of date → `{ ok:false, warn:'visited_too_soon' }` unless override
3. **Rule 4 (warn):** sum `est_duration_mins` for `(crew, date)` + new duration + **drive time** > `working_day_mins` → `{ ok:false, warn:'day_overloaded' }` unless override
4. Pass/overridden → insert visit (`sequence = max+1`), return `{ ok:true, visit }`

**Drive time for Rule 4 (two-tier — de-risks the Mapbox dependency):**
- **Cheap:** PostGIS straight-line distance between stops ÷ ~50 km/h, synchronous in `plan_visit`
- **Accurate:** after **Optimise run**, real Mapbox drive minutes; re-check Rule 4

Client: call with `override=false`; on `warn`, show confirm dialog; on confirm, call again `override=true`.

---

## 4. Map & zones

- **Drawing:** `MapCanvas` (satellite-streets) + `MapboxDraw`; type→mode (`draw_polygon` mow/no-go, `draw_point` feature). On create/update, save GeoJSON → PostGIS via `ST_GeomFromGeoJSON`; on load, `ST_AsGeoJSON` back into Draw.
- **Snapping:** `mapbox-gl-draw-snap-mode` plugin (or small custom snap mode w/ Turf). Fall back to hand-draw if flaky.
- **Click-to-grab footprints (OSM):** click → **Overpass API** `way(around:25,lat,lng)["building"]` → `osmtogeojson` → pick polygon containing click (Turf `booleanPointInPolygon`) → editable polygon → save as zone. Debounce; permissive CORS so direct client calls OK for MVP.
- Tailte Éireann/OSi parcels + AI magic-wand are v2; `FootprintGrab` is where the magic-wand slots in later.

---

## 5. Route optimisation

**Edge function `optimise-run`:**
- Input `{ crew_id, date }`; verify caller is admin.
- Load crew `depot` + that day's visits' coords.
- Mapbox Optimization API v1: `optimized-trips/v1/mapbox/driving/{coords}?source=first&destination=last&roundtrip=true` (depot first = round trip).
- Response → reorder visits by `waypoint_index`, bulk `update sequence` in a transaction; return total `drive_mins`.
- Client re-runs accurate Rule 4 check.
- Secret token stays server-side; client calls `supabase.functions.invoke('optimise-run', ...)`.
- ~12-coordinate cap on standard Optimization API — fine for one crew/day. Over the cap → Matrix API + nearest-neighbour fallback.

---

## 6. Screens

**Admin (desktop)**
- **Planner:** `WeekBoard` (days × crew lanes, dnd-kit), `SitePalette`, `RunColumn` (ordered VisitCards, day-total bar, Optimise run), `ConflictDialog`, `VisitCard`
- **Customers:** `CustomerList`/`Form`, `SiteList`/`Form` (address → Mapbox geocode, frequency, duration)
- **Site map:** `SiteMapEditor` = MapCanvas + DrawControls + FootprintGrab + ZoneList
- **Crews:** `CrewList`/`Form` (colour chip, depot pick, working_day_mins), `CrewMembers`

**Crew (mobile)**
- **Today's run:** `TodayRun` → `RunStop` cards (tap-to-navigate deep link), date stepper
- **Job detail:** read-only zone map, `MarkStatus` (mark_visit RPC), `AddNote`

**Shell:** `AppShell` picks layout by role + viewport — charcoal sidebar (admin) vs bottom-tab (crew). Brand tokens; Montserrat/Inter; green CTAs, 4px radius.

---

## 7. Build order (vertical slices — each shippable)

**Phase 0 — Foundations**
1. Scaffold Vite+TS+React, tokens.css, supabase + mapbox clients, deploy empty shell to Vercel (prove the pipeline)
2. Supabase project, `0001_init` + `0002_rls`, seed one admin + one crew + default depot

**Phase 1 — Thinnest end-to-end slice (the spine)**
3. Auth: login + AuthProvider + role/viewport split
4. Hand-seed one customer + site via SQL
5. `plan_visit` RPC with **Rules 1 & 2 only** + unique index; Planner adds a visit; conflict dialog on duplicate
6. Crew **Today's run** reads the visit (RLS-scoped) + mark done via `mark_visit`
   → *crew login → plan visit → conflict check → crew sees run. Ship it.*

**Phase 2 — Customers & sites CRUD** (geocode addresses, replace seed data)

**Phase 3 — Conflict engine complete** (Rule 3 + Rule 4 with cheap PostGIS drive-time; day-total bar)

**Phase 4 — Map & zones** (draw mow/no-go/feature → PostGIS; snapping; OSM footprint grab; crew read-only zone map)

**Phase 5 — Route optimisation** (`optimise-run` edge function; Optimise run button; accurate Rule 4 re-check)

**Phase 6 — Polish** (dnd-kit planner, crew colours, tap-to-navigate, empty/error states, mobile pass)

---

## Riskiest bits + de-risking

1. **RLS + crew write path (column restriction).** RLS can't restrict columns; recursive `profiles` policies are a footgun.
   → SECURITY DEFINER helpers; `mark_visit`/`plan_visit` as the only write paths; test with role impersonation. In Phase 1 on purpose.
2. **Mapbox Optimization cap + drive-time before optimisation exists.**
   → Two-tier drive time (PostGIS heuristic first, Mapbox later). Planner never blocked on the API. Matrix + nearest-neighbour fallback over the cap.
3. **OSM footprint grab + snapping (Overpass reliability).**
   → Both are optional enhancements; hand-drawing always works. Debounce, fast mirror, clear failure UI. Ship hand-draw first.

## Critical files
- `supabase/migrations/0001_init.sql` — schema + PostGIS + indexes
- `supabase/migrations/0003_conflict_fns.sql` — `plan_visit` / `mark_visit` (the conflict engine)
- `supabase/functions/optimise-run/index.ts` — Mapbox round-trip + sequence write-back
- `src/auth/AuthProvider.tsx` — session + role/crew_id (drives the role split)
- `src/components/map/MapCanvas.tsx` — shared Mapbox surface
