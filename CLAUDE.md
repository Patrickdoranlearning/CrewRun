# CrewRun — Development Guidelines

> This file provides Claude Code with project context and standards.

## Project Overview

- **CrewRun**: web app to plan **landscape maintenance into daily runs** across multiple crews, for **Curtin Edge Lawns** (Ireland).
- **The core job:** stop sites being **double-booked**, plan visits onto crew/day lanes, and **optimise each crew's day** (round trip from the yard) to minimise driving.
- **Two audiences, one responsive build:**
  - **Admin (boss)** — desktop: customers/sites, draw map zones, plan visits, assign crews, see all runs.
  - **Crew** — phone: log in, see today's run, view site zones, mark jobs done, clock in/out, photos.
- **Status:** MVP build in progress. Solo developer. Local dev; private GitHub repo. Installable **PWA** with offline support for crews.

See `SPEC.md` for the product spec, `PLAN.md` / `PLAN-EXPANSION.md` for phased implementation.

---

## Stack (read this before writing code)

| Layer | Choice | Notes |
|-------|--------|-------|
| Frontend | **React 18 + Vite** | One responsive build (desktop admin + mobile crew). **Not Next.js.** No SSR, no server actions, no `route.ts`. |
| Routing | **react-router-dom v6** | Route guards via `src/auth/RequireRole.tsx`. |
| Data fetching | **TanStack Query v5** | All reads/writes go through hooks in `src/api/*`. |
| Backend | **Supabase** | Postgres + Auth + Edge Functions. Client-side `@supabase/supabase-js` only — anon key, RLS-enforced. |
| Styling | **CSS Modules + design tokens** | `src/styles/tokens.css`, `*.module.css`. **No Tailwind, no shadcn/ui.** |
| UI primitives | `src/components/ui/*` | `Button`, `Card`, `Dialog`, `Field`, `Notice` — use these, don't reinvent. |
| Maps | **MapLibre GL + Terra Draw** | GeoJSON zones (mow / no-go / feature / redline). Mapbox/Optimization API + OSRM for routing. |
| Offline | **vite-plugin-pwa (Workbox)** | `src/offline/` — write queue + reconnect flush. |
| Hosting | **Vercel** | |

**Key consequence:** this is a **client-only SPA**. There is no server layer in this repo. "Backend logic" lives in **Postgres RPCs** and **Supabase Edge Functions**, called from `src/api/*` hooks.

---

## Architecture — How Data Flows

```
Component (src/features/*)
   │  calls a hook
   ▼
src/api/<entity>.ts          ← TanStack Query hooks (useX query, useX mutation)
   │  isDemoMode()? → src/demo/api.ts (local store)   ← every hook has a demo branch
   │  else
   ▼
supabase.from() / supabase.rpc() / supabase.functions.invoke()
   │
   ▼
Postgres (RLS by role) + RPCs (plan_visit, mark_visit, clock_visit) + edge fn (optimise-run)
```

### Canonical patterns (match the existing code)

- **Reads**: `useQuery` in `src/api/*`, keyed by `['entity', ...args]`, returns typed rows from `src/lib/types.ts`.
- **Writes go through RPCs, never direct table UPDATE from crews.** `plan_visit`, `mark_visit`, `clock_visit` are the write paths. See `src/api/visits.ts`.
- **Every hook has a demo-mode branch** (`if (isDemoMode()) return <demo/api fn>`). Keep both paths in sync — a new mutation needs a demo implementation too.
- **Offline writes** (crew actions: mark-visit, clock, photos): when `isOffline()`, also `enqueue(...)` to the durable queue so it flushes on reconnect.
- **Cache invalidation**: mutations call `qc.invalidateQueries({ queryKey: [...] })` in `onSuccess` — there is no `revalidatePath` (that's Next.js).

---

## Security Model (single-tenant, role-based)

CrewRun is **one business** for now (open question in SPEC §9.2). There is **no `org_id`** — do not add org scoping.

- **Roles**: `admin` | `crew` (on `profiles.role`). Crews belong to a `crew_id`.
- **RLS helpers** (SECURITY DEFINER, avoid recursive `profiles` lookups): `public.auth_role()`, `public.auth_crew_id()`. Use these in policies — see `supabase/migrations/0002_rls.sql`.
- **Least privilege**: admin = full CRUD; crew = **SELECT only**, scoped to their own crew/visits, and **writes only via RPCs**.
- **Client uses the anon key** + user session. There is **no service-role key in the frontend** — ever. Service-role logic belongs in Edge Functions / RPCs.

---

## Production Standards

### Steal First, Write Second
- Before writing a new component/page/form/dialog/api module, find the closest existing one and copy its shape. Real exemplars beat abstractions:
  - api module → `src/api/visits.ts`
  - form dialog → `src/features/admin/SiteFormDialog.tsx`, `src/features/planner/AddVisitDialog.tsx`
  - feature page → `src/features/admin/Sites.tsx`
  - UI primitives → `src/components/ui/*`
- Check `.claude/templates/CATALOG.md` for the pattern index.

### Type Safety
- **Strict TypeScript, zero `any`.** Domain types live in `src/lib/types.ts` (hand-written; to be replaced by `supabase gen types typescript` later).
- No runtime schema lib (no Zod in deps). Validate inputs with plain guards/helpers; keep types as the contract.

### Error Handling
- Handle `.error` on **every** Supabase call — `if (error) throw error;` inside a `queryFn`/`mutationFn` (TanStack surfaces it), or return a typed result.
- Surface errors to the user (toast / `Notice`) — no silent failures.
- Avoid `console.log` in committed code. The one sanctioned exception is the env-missing warning in `src/lib/supabase.ts` (with `eslint-disable`).

### Supabase / Database
- Every table has **RLS enabled** with role-based policies (`auth_role()` / `auth_crew_id()`).
- New tables need **table-level GRANTs** (`GRANT ... TO authenticated`) in the migration — RLS alone gives `permission denied`.
- Migrations are ordered files in `supabase/migrations/` (`0001_init`, `0002_rls`, `0003_conflict_fns`, …). Schema changes are **paranoid** — see `jimmy schema`.
- Crew write paths are **RPCs**, not table grants.

### Conflict Logic (the heart of the app — don't regress it)
On saving a visit, four checks run (see `supabase/migrations/0003_conflict_fns.sql` + `src/lib/optimise.ts`):
1. **Site twice on a crew** (same site/date/crew) → **Block**
2. **Site on two crews** (same site/date, different crew) → **Block**
3. **Visited too soon** (within `frequency_days`) → **Warn** (override allowed)
4. **Day overloaded** (job + drive time > `working_day_mins`) → **Warn** (override allowed)

### React / PWA
- Loading + error + empty states on every data-fetching view.
- Clean up effects (map instances, subscriptions, listeners) — MapLibre instances especially.
- Keep the **demo path** and **offline queue** working — they're not optional extras, they're shipped features.

### Change Discipline (CRITICAL — prevents regressions)
1. **Surgical edits only** — use `Edit`, never `Write` to replace an existing file.
2. **Check `.claude/FIXED-REGISTRY.md`** before modifying any listed file.
3. **Scope lock** — define the change scope before editing; don't touch unrelated code.
4. **Verify after edit** — re-read the modified file; confirm no collateral damage.
5. **One concern per edit.**

**Anti-patterns (never):** `Write`-ing over an existing file, "while I'm here" changes, removing "looks unused" code without instruction.

---

## Mobile-First (crews use phones on site)

Crews open CrewRun outdoors, one-handed, on a phone, sometimes with no signal. Mobile is not an afterthought:
- 44px minimum touch targets; stack over truncate; thumb-reachable primary actions.
- Test the crew flow (Today's run → Job detail → mark done / clock / photo) at phone width and **offline**.
- Admin/planner is desktop-first (drag-drop week board) but must not break on tablet.

---

## Workflow

### Plan-First Development
Non-trivial work gets a plan in `.claude/plans/`; completed plans archive to `.claude/plans/completed/`.

### Git Workflow (Standing Authorization)
- **Committing is pre-authorized** after a coherent unit of work. Stage by path, conventional message, include the `Co-Authored-By: Claude Opus 4.8 (1M context)` trailer.
- **Pushing is NOT pre-authorized** — never `git push` / `gh pr create` without an explicit ask this turn.
- **Destructive ops always confirm**: `git reset --hard`, `git rebase -i`, `git branch -D`, force ops, amending pushed commits.
- **Never commit secrets** (`.env*`, keys).

---

## Key Files

| File | Purpose |
|------|---------|
| `SPEC.md` | Product spec (source of truth for scope) |
| `PLAN.md` / `PLAN-EXPANSION.md` | Phased implementation plans |
| `src/api/*` | TanStack Query hooks — the data layer |
| `src/lib/types.ts` | Domain types |
| `src/lib/supabase.ts` | Singleton Supabase client |
| `src/auth/` | `AuthProvider`, `useAuth`, `RequireRole` |
| `src/demo/` | Demo-mode store + api (every hook mirrors here) |
| `src/offline/` | PWA offline write queue |
| `supabase/migrations/` | Schema, RLS, conflict RPCs |
| `.claude/jimmy-commands.md` | Jimmy command reference (the coordinator) |
| `.claude/agents/` | Specialized agent definitions |
| `.claude/skills/` | Auto-loaded patterns + slash commands |
| `.claude/FIXED-REGISTRY.md` | Protected fixes — check before editing listed files |

---

## What's NOT here (intentionally)

Carried over from where Jimmy was first built (HortiTrack / Shwifttag) and **deliberately excluded** — if you reach for these, you're solving the wrong problem:
- **Next.js anything** — server actions, `route.ts`, `PageFrame`/`DataPageShell`, `revalidatePath`, `getUserAndOrg`. CrewRun is Vite SPA + Supabase RPCs.
- **`org_id` / multi-tenant scoping** — CrewRun is single-tenant by role.
- **Tailwind / shadcn/ui** — CrewRun uses CSS Modules + `src/components/ui/*`.
- **Zod / react-hook-form** — not in deps; forms are controlled inputs + `ui/Field`.
- **ZPL / label printing, IPM/pest, plant-batch (twin/trio) logic** — different product.
