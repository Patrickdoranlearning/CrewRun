# CrewRun — Build Spec (v0.2)

*Working name. Landscape maintenance scheduling for multiple crews.*

---

## 1. What it is
- Web app to **plan landscape maintenance into daily runs** across multiple crews
- Stops jobs being **double-booked** before they're scheduled
- Each site carries **map zones** telling crews exactly what to do (mow here, leave that)
- **Desktop** for the boss (planning), **mobile** for crews (doing) — one responsive build
- Region: **Ireland**

## 2. Users & roles
| Role | Device | Can do |
|------|--------|--------|
| **Admin** (boss) | Desktop mainly | Manage customers/sites, draw zones, plan visits, assign crews, see all runs |
| **Crew** | Phone | Log in, see own run for the day, view site zones, mark jobs done |

## 3. Screens

**Admin (desktop)**
- **Planner** — week view, crews as columns, drag a site onto a day/crew; **"Optimise run"** button reorders a crew's day to minimise driving
- **Customers** — a customer owns many sites
- **Site map** — draw mow / no-go zones and feature pins over satellite
- **Crews** — create crews, assign members

**Crew (mobile)**
- **Today's run** — ordered list of sites, address, tap-to-navigate
- **Job detail** — site map (read-only), mark started / done, add a note

## 4. Data model
- **users** — id, name, email, role (admin / crew), crew_id
- **crews** — id, name, colour, **depot_lat, depot_lng** (yard — day starts/ends here as a **round trip**), working_day_mins
  - Default yard: **Meadow Farm, Ballycannon, Kilcock, Co. Kildare**
- **customers** — id, name, contact
- **sites** — id, **customer_id**, name, address, lat/lng, **frequency_days**, default_duration_mins
- **site_zones** — id, site_id, **type** (mow / no-go / feature), **geojson** (the shape or pin), label, notes
- **visits** — id, site_id, crew_id, date, **sequence** (order in the run), **est_duration_mins**, status (planned / done / skipped), notes

A **run** is not a table — it's all visits for one crew on one date, ordered by **sequence**.
Jobs are **ordered, not clock-timed**, but each carries an **estimated duration** so we can total a crew's day and warn when it's overloaded.

## 5. Conflict logic (the core)

When admin saves a visit, run three checks:

| # | Rule | Definition | Action |
|---|------|-----------|--------|
| 1 | **Site twice on a crew** | Same site, same date, same crew (duplicate in the run) | **Block** |
| 2 | **Site on two crews** | Same site, same date, different crew | **Block** |
| 3 | **Visited too soon** | Same site has another visit within **frequency_days** | **Warn** — admin can override |
| 4 | **Day overloaded** | Crew's total **job time + drive time** for the day exceeds the working-day length | **Warn** — admin can override |

*Working-day length is a per-crew setting (e.g. 8 hours) that drives Rule 4.*

## 6. Map & site zones

- **Satellite view** with drawn polygon overlays; shapes stored as **GeoJSON** in our DB (provider-portable)
- **Zone types:** mow (green), no-go (red), feature pin (gate, dog, water tap)
- **v1 selection tools:** snap-assisted drawing + **click-to-grab building footprints** (OpenStreetMap)
- **v2 (later):** AI magic-wand — click a lawn, it traces the grass automatically (segmentation model)
- **Parcel/property lines:** Tailte Éireann / OSi data later if access allows
- **Recommended provider: Mapbox** — best drawing tools + 50k free map loads/month. Data is portable, so not a lock-in.

## 7. Stack
- **React + Vite** — responsive frontend (desktop admin + mobile crew, one build)
- **Supabase** — Postgres DB + crew login + access rules
- **Mapbox GL** — map drawing + satellite
- **Mapbox Optimization API** — route optimisation (best stop order, real drive times)
- **Vercel** — hosting/deploy

## 8. MVP scope

**In**
- Crew login + roles
- Customers → sites with frequency
- Draw zones on site map (snap + building grab)
- Plan visits + all 4 conflict checks
- **Optimise run** — reorder a crew's day to minimise driving
- Crew sees today's run, views zones, marks done

**Out (later)**
- AI magic-wand zone selection
- Multi-day / multi-crew optimisation (MVP optimises one crew's single day)
- Customer notifications, photos, time tracking, invoicing
- Recurring auto-scheduling (MVP plans manually)
- Offline mode

## 9. Open questions
1. ~~Do crews need to work **offline** (poor signal on site)?~~ **Resolved (Phase 12).**
   CrewRun is now an installable **PWA**: a Workbox service worker precaches the
   app shell so a cold load works with no network, and runtime-caches the Esri
   satellite tiles so a previously-viewed site map still renders offline. The
   crew "Today's run" + Job detail are fully usable offline; mark-done, clock
   in/out and photo writes performed offline are recorded to a durable
   localStorage **write queue** and **flushed on reconnect** (a charcoal banner
   shows offline state + "N changes pending sync"). See `src/offline/`.
2. One **business**, or could this serve multiple companies later?

## 10. Look & brand — Curtin Edge Lawns

Pulled from curtinedgelawns.ie. Lawn green + charcoal + white, clean and friendly.

**Colour tokens**
```css
:root {
  --green:        #84BE3F;  /* primary — banner / brand green */
  --green-hover:  #6FA233;  /* darker green for hover/active */
  --green-cta:    #8DC63F;  /* buttons (Book a service / Submit) */
  --charcoal:     #3B3B3B;  /* top bar, sidebar, dark bands */
  --charcoal-2:   #2E2E2E;  /* deeper panels */
  --ink:          #3A3A3A;  /* body text */
  --muted:        #6B6B6B;  /* secondary text */
  --bg:           #FFFFFF;  /* page background */
  --bg-alt:       #F4F5F2;  /* light panels / table stripes */
  --line:         #E3E3E0;  /* borders */
}
```

**Type**
- Headings: **Montserrat** (bold) — matches the site's hero
- Body: **Inter** or system sans
- Script logo stays brand-only; app UI uses the clean sans

**UI mapping for the app**
- **Sidebar / top bar:** charcoal background, white text
- **Primary buttons:** green CTA, white text, small radius (~4px), square-ish like the site
- **Tables / cards:** white on `--bg-alt`, thin `--line` borders
- **Crew colours:** each crew gets a colour chip for the planner — keep distinct from brand green
- **Icons:** outlined-in-green circle style (as on the site's contact bar)
