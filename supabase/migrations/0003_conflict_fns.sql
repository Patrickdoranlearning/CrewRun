-- 0003_conflict_fns.sql — conflict engine RPCs
-- Per PLAN.md section 3. Phase 1 implements Rules 1 & 2 (hard block).
-- Rules 3 & 4 (warnings) are stubbed below for Phase 3.

-- plan_visit ---------------------------------------------------------------
-- The ONLY write path for planning a visit. SECURITY DEFINER so it can insert
-- past visits RLS after authorizing the caller as admin.
--
-- Returns JSON, one of:
--   { ok: true,  visit: {...} }
--   { ok: false, block: 'site_already_scheduled', message: '...' }
--   { ok: false, warn:  'visited_too_soon' | 'day_overloaded', message: '...' }  (Phase 3)
create or replace function public.plan_visit(
  p_site_id  uuid,
  p_crew_id  uuid,
  p_date     date,
  p_duration integer default null,
  p_override boolean default false
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_duration integer;
  v_next_seq integer;
  v_visit    visits;
begin
  -- Authorize: only admins may plan visits.
  if public.auth_role() is distinct from 'admin' then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  -- Resolve duration: explicit arg, else the site's default.
  v_duration := coalesce(
    p_duration,
    (select default_duration_mins from sites where id = p_site_id),
    60
  );

  -- Rules 1 & 2 (BLOCK): a site already on the board for this date — whether
  -- on this crew (Rule 1) or any other crew (Rule 2). The unique index
  -- visits_site_date_uniq is the race-proof backstop; this is the friendly check.
  if exists (select 1 from visits where site_id = p_site_id and date = p_date) then
    return json_build_object(
      'ok', false,
      'block', 'site_already_scheduled',
      'message', 'This site is already scheduled for that day. A site can only be on the board once per day.'
    );
  end if;

  -- ====================================================================
  -- Rule 3 (WARN) — visited too soon (within frequency_days). Phase 3.
  --   if not p_override and exists (
  --     select 1 from visits v join sites s on s.id = v.site_id
  --     where v.site_id = p_site_id
  --       and abs(v.date - p_date) < s.frequency_days
  --   ) then
  --     return json_build_object('ok', false, 'warn', 'visited_too_soon', 'message', '...');
  --   end if;
  --
  -- Rule 4 (WARN) — day overloaded (job time + drive time > working_day_mins).
  -- Phase 3, two-tier drive time (PostGIS straight-line first, Mapbox later).
  --   if not p_override and (
  --     coalesce((select sum(est_duration_mins) from visits
  --               where crew_id = p_crew_id and date = p_date), 0)
  --     + v_duration + <drive_mins>
  --   ) > (select working_day_mins from crews where id = p_crew_id) then
  --     return json_build_object('ok', false, 'warn', 'day_overloaded', 'message', '...');
  --   end if;
  -- ====================================================================

  -- Pass (or overridden): append to the run.
  select coalesce(max(sequence), 0) + 1
    into v_next_seq
    from visits
   where crew_id = p_crew_id and date = p_date;

  insert into visits (site_id, crew_id, date, sequence, est_duration_mins, status)
  values (p_site_id, p_crew_id, p_date, v_next_seq, v_duration, 'planned')
  returning * into v_visit;

  return json_build_object('ok', true, 'visit', row_to_json(v_visit));

exception
  -- Backstop for the race: two tabs inserting the same (site, date) at once.
  when unique_violation then
    return json_build_object(
      'ok', false,
      'block', 'site_already_scheduled',
      'message', 'This site is already scheduled for that day.'
    );
end;
$$;

-- mark_visit ---------------------------------------------------------------
-- The ONLY write path for crews. SECURITY DEFINER: crews have no UPDATE policy
-- on visits, so status changes flow through here, scoped to the caller's crew.
create or replace function public.mark_visit(
  p_visit_id uuid,
  p_status   text,
  p_note     text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.auth_role();
  v_crew uuid := public.auth_crew_id();
  v_visit visits;
begin
  if p_status not in ('planned', 'done', 'skipped') then
    raise exception 'invalid status %', p_status using errcode = '22023';
  end if;

  -- Admins may mark any visit; crews only their own crew's visits.
  if v_role = 'admin' then
    update visits
       set status = p_status,
           notes  = coalesce(p_note, notes)
     where id = p_visit_id
     returning * into v_visit;
  elsif v_role = 'crew' then
    update visits
       set status = p_status,
           notes  = coalesce(p_note, notes)
     where id = p_visit_id
       and crew_id = v_crew
     returning * into v_visit;
  else
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if v_visit.id is null then
    raise exception 'visit not found or not permitted' using errcode = '42501';
  end if;

  return json_build_object('ok', true, 'visit', row_to_json(v_visit));
end;
$$;

-- Let authenticated users call the RPCs (the functions self-authorize inside).
grant execute on function public.plan_visit(uuid, uuid, date, integer, boolean) to authenticated;
grant execute on function public.mark_visit(uuid, text, text) to authenticated;
