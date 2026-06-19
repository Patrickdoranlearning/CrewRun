# CrewRun — Expansion Plan (v0.1)

*Companion to SPEC.md and PLAN.md. Goal: reach feature parity with HubScape, then beyond (invoicing). Picks up after MVP Phase 6.*

## 0. Decisions locked

- **Revenue scope: pricing + invoicing.** Go beyond HubScape — completed visits roll up into invoices (PDF, paid/unpaid). Stripe payment links optional later.
- **Mobile: PWA**, not native. Installable + offline service worker. Also closes SPEC Open Question #1 (crews on poor-signal sites).
- Reuse existing stack — no new platform. New infra is limited to **Supabase Storage** (photos), **Supabase Realtime** (live status), and one transactional **email provider (Resend — EU region)**.

---

## 1. Gap analysis (HubScape → CrewRun)

| HubScape feature | CrewRun MVP | Work |
|---|---|---|
| Drag visits days/teams + auto travel time | ✅ Phase 5/6 | none |
| One-tap route optimisation | ✅ Phase 5 | none |
| Filter/search by date, client, postcode | ⚠️ partial | small (Phase 11) |
| Job details synced | ✅ | none |
| what3words location | ❌ | small (Phase 11) |
| Red-line drawings | ⚠️ polygons only | small (Phase 11) |
| Real-time completion status | ✅ mark-done; ⚠️ not live | Realtime (Phase 10) |
| Finish notifications | ❌ | Phase 10 |
| On-site time tracking | ❌ | Phase 8 |
| Before/after photos | ❌ | Phase 8 |
| Completion reports emailed to client | ❌ | Phase 9 |
| Revenue / job analytics | ❌ | Phase 7 |
| Owner vs member roles | ✅ admin/crew | none |
| iOS/Android/web/tablet | ⚠️ responsive web | PWA (Phase 12) |

---

## 2. Schema deltas

**Alter existing**
- `visits`: `actual_start_at timestamptz`, `actual_end_at timestamptz`, `charge_amount numeric(10,2)`
- `sites`: `price_per_visit numeric(10,2)`, `w3w text`, `eircode text`
- `customers`: `email text` (recipient for reports/invoices)
- `site_zones`: extend `type` check to include `'redline'` (stored as LineString in the existing `geometry(Geometry,4326)` column)

**New tables**
- `visit_photos` — `id`, `visit_id fk`, `kind ('before'|'after')`, `storage_path`, `taken_at`, `created_at`
- `invoices` — `id`, `customer_id fk`, `period_start`, `period_end`, `total numeric`, `status ('draft'|'sent'|'paid')`, `pdf_path`, `sent_at`, `created_at`
- `invoice_lines` — `id`, `invoice_id fk`, `visit_id fk`, `description`, `amount`

**Storage**
- Supabase bucket `visit-photos` (private). RLS: crew can upload to own crew's visits; admin reads all; customer report links are signed URLs.

**RLS** — same pattern as MVP: SECURITY DEFINER helpers, write paths via RPC. Crews write photos + clock in/out through RPCs, never direct UPDATE.

---

## 3. Phases

### Phase 7 — Money: pricing, analytics, invoicing
*Biggest business value; beyond HubScape.*
- Add price fields; `charge_amount` defaults from `site.price_per_visit` at plan time.
- **Analytics dashboard** (admin): completed visits + revenue by day/week/month/year — Postgres aggregates, no new infra.
- **Invoicing:** select a customer + date range → generate `invoice` + `invoice_lines` from completed visits → **PDF** (edge function, e.g. server-side render) → mark sent/paid.
- *Optional later:* Stripe payment link per invoice.

### Phase 8 — Time tracking & photos
- Crew **clock in/out** on a visit → `actual_start_at/end_at` via `mark_visit`-style RPC; show actual vs estimated.
- **Before/after photos:** capture on mobile → upload to `visit-photos` bucket → thumbnails on job detail + planner visit card.

### Phase 9 — Completion reports + client email
- Edge function assembles a report (time on site, notes, before/after photos via signed URLs) → emails customer via **Resend**.
- **Site history** view (customer → site → past visits + reports) — data already exists.

### Phase 10 — Notifications + realtime
- **Supabase Realtime** subscription so admin planner shows status flip live (replaces any polling).
- **Notify on done:** web push + email to admin when a crew marks a visit done (extends the Phase 9 edge function).

### Phase 11 — Quick wins
- Planner **filter/search** by client + Eircode/postcode.
- **what3words** field on site form (free w3w API) + crew navigate deep-link.
- **Red-line draw mode** (LineString, red) beside mow/no-go/feature.

### Phase 12 — PWA
- Web manifest + service worker → installable ("add to home screen"), app-like crew shell.
- **Offline run view:** cache today's run + zones; queue mark-done / clock / photo writes and sync on reconnect (closes SPEC Open Q #1).

---

## 4. Suggested order & rationale

1. **Phase 11 first** (1–2 days) — cheap wins, immediate parity feel (search, what3words, red-line).
2. **Phase 8** — time + photos; they're the raw material every later phase consumes.
3. **Phase 9** — reports (needs photos + time from Phase 8).
4. **Phase 10** — notifications/realtime (small once Phase 9's edge fn exists).
5. **Phase 7** — money + invoicing (largest; do when ops features are solid so revenue numbers are real).
6. **Phase 12** — PWA/offline last, hardening pass.

*If revenue matters more than polish, swap Phase 7 to the front — it's independent of 8–10.*

---

## 5. New risks

1. **Photo upload on poor signal** (the offline use case). → Resumable upload + offline queue; compress client-side before upload.
2. **Invoice PDF generation in an edge function** (no native browser). → Use a lightweight server-side renderer or an HTML-to-PDF service; keep the template simple.
3. **Email deliverability** (reports/invoices to customers). → Resend with a verified sending domain + SPF/DKIM; start with admin-cc to self.
4. **Storage RLS + signed URLs** for customer-facing report photos. → Time-limited signed URLs only; never expose the bucket.

## 6. New dependencies
- `resend` (or REST from edge fn) — transactional email
- Supabase Storage + Realtime (already in your project, just enable)
- A PDF approach for invoices (server-side renderer or HTML→PDF service)
- `vite-plugin-pwa` — manifest + service worker (Phase 12)
