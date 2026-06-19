import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import {
  changeVisitCharge,
  changeVisitDuration,
  clockInVisit,
  clockOutVisit,
  daySummary,
  deleteVisit,
  getVisit,
  listRun,
  listVisitsInRange,
  markVisit,
  moveVisit,
  optimiseRun,
  planVisit,
  reorderVisit,
} from '../demo/api';
import type {
  DaySummary,
  OptimiseResult,
  PlanVisitResult,
  VisitStatus,
  VisitWithSite,
} from '../lib/types';
import { enqueue, isOffline } from '../offline/queue';

// --- Queries --------------------------------------------------------------

/** Visits for one crew on one date, ordered by sequence (a "run"). */
export function useRun(crewId: string | null | undefined, date: string) {
  return useQuery({
    queryKey: ['run', crewId, date],
    enabled: !!crewId,
    queryFn: async (): Promise<VisitWithSite[]> => {
      if (isDemoMode()) return listRun(crewId as string, date);
      const { data, error } = await supabase
        .from('visits')
        .select(
          'id, site_id, crew_id, date, sequence, est_duration_mins, status, notes, charge_amount, actual_start_at, actual_end_at, created_at, site:sites(id, name, address, lat, lng, customer_id, eircode, w3w)',
        )
        .eq('crew_id', crewId as string)
        .eq('date', date)
        .order('sequence', { ascending: true });

      if (error) throw error;
      return (data ?? []) as unknown as VisitWithSite[];
    },
  });
}

/** All visits in a [start, end] date range — the week board. */
export function useVisitsInRange(startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['visits-range', startDate, endDate],
    queryFn: async (): Promise<VisitWithSite[]> => {
      if (isDemoMode()) return listVisitsInRange(startDate, endDate);
      const { data, error } = await supabase
        .from('visits')
        .select(
          'id, site_id, crew_id, date, sequence, est_duration_mins, status, notes, charge_amount, actual_start_at, actual_end_at, created_at, site:sites(id, name, address, lat, lng, customer_id, eircode, w3w)',
        )
        .gte('date', startDate)
        .lte('date', endDate)
        .order('sequence', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as VisitWithSite[];
    },
  });
}

/** Single visit (job detail). Demo-only join; real path would mirror it. */
export function useVisit(visitId: string | null | undefined) {
  return useQuery({
    queryKey: ['visit', visitId],
    enabled: !!visitId,
    queryFn: async (): Promise<VisitWithSite | null> => {
      if (isDemoMode()) return getVisit(visitId as string);
      const { data, error } = await supabase
        .from('visits')
        .select(
          'id, site_id, crew_id, date, sequence, est_duration_mins, status, notes, charge_amount, actual_start_at, actual_end_at, created_at, site:sites(id, name, address, lat, lng, customer_id, eircode, w3w)',
        )
        .eq('id', visitId as string)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as VisitWithSite) ?? null;
    },
  });
}

/** Day-total summary for the planner bar. Demo computes locally. */
export function useDaySummary(crewId: string, date: string): DaySummary {
  // Cheap synchronous compute in demo; kept as a plain helper (no query) so the
  // planner can call it per crew/day without N queries.
  return daySummary(crewId, date);
}

// --- Mutations ------------------------------------------------------------

export interface PlanVisitInput {
  siteId: string;
  crewId: string;
  date: string;
  durationMins?: number;
  /** Money layer: € charge for this visit (defaults from the site). */
  chargeAmount?: number;
  driveMins?: number;
  override?: boolean;
}

function invalidateBoard(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ['run'] });
  void qc.invalidateQueries({ queryKey: ['visits-range'] });
}

/** Calls the plan_visit RPC (the only write path for planning). */
export function usePlanVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PlanVisitInput): Promise<PlanVisitResult> => {
      if (isDemoMode()) {
        return planVisit({
          siteId: input.siteId,
          crewId: input.crewId,
          date: input.date,
          durationMins: input.durationMins,
          chargeAmount: input.chargeAmount,
          driveMins: input.driveMins,
          override: input.override,
        });
      }
      const { data, error } = await supabase.rpc('plan_visit', {
        p_site_id: input.siteId,
        p_crew_id: input.crewId,
        p_date: input.date,
        p_duration: input.durationMins ?? null,
        p_charge: input.chargeAmount ?? null,
        p_override: input.override ?? false,
      });
      if (error) throw error;
      return data as PlanVisitResult;
    },
    onSuccess: (result) => {
      if (result.ok) invalidateBoard(qc);
    },
  });
}

export interface MarkVisitInput {
  visitId: string;
  status: VisitStatus;
  note?: string;
}

/** Calls the mark_visit RPC (the only write path for crews). */
export function useMarkVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: MarkVisitInput) => {
      if (isDemoMode()) {
        // Apply optimistically to the local store either way; when offline also
        // record the write so it can sync to the backend on reconnect.
        const result = markVisit(input.visitId, input.status, input.note);
        if (isOffline()) {
          enqueue({
            kind: 'mark-visit',
            visitId: input.visitId,
            status: input.status,
            note: input.note,
          });
        }
        return result;
      }
      const { data, error } = await supabase.rpc('mark_visit', {
        p_visit_id: input.visitId,
        p_status: input.status,
        p_note: input.note ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, input) => {
      void qc.invalidateQueries({ queryKey: ['visit', input.visitId] });
      invalidateBoard(qc);
    },
  });
}

/**
 * Phase 8 — crew clock in / out. Stamps actual_start_at / actual_end_at.
 * Real path: a `clock_visit` RPC (crews never UPDATE visits directly).
 */
export function useClockVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string; action: 'in' | 'out' }) => {
      if (isDemoMode()) {
        const result =
          input.action === 'in'
            ? clockInVisit(input.visitId)
            : clockOutVisit(input.visitId);
        if (isOffline()) {
          enqueue({ kind: 'clock', visitId: input.visitId, action: input.action });
        }
        return result;
      }
      const { data, error } = await supabase.rpc('clock_visit', {
        p_visit_id: input.visitId,
        p_action: input.action,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, input) => {
      void qc.invalidateQueries({ queryKey: ['visit', input.visitId] });
      invalidateBoard(qc);
    },
  });
}

/** Reorder a visit within its crew/day run (drag-to-reorder). */
export function useReorderVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string; targetVisitId: string | null }) => {
      if (isDemoMode()) return reorderVisit(input.visitId, input.targetVisitId);
      // Real path (Wave 2): bulk sequence update RPC.
      throw new Error('Reorder is demo-only for now.');
    },
    onSuccess: () => invalidateBoard(qc),
  });
}

/** Move a visit to a different crew/date (re-runs conflict checks). */
export function useMoveVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      visitId: string;
      toCrewId: string;
      toDate: string;
      override?: boolean;
    }): Promise<PlanVisitResult> => {
      if (isDemoMode()) return moveVisit(input);
      throw new Error('Move is demo-only for now.');
    },
    onSuccess: (result) => {
      if (result.ok) invalidateBoard(qc);
    },
  });
}

/** Change a visit's estimated duration. */
export function useChangeVisitDuration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string; mins: number }) => {
      if (isDemoMode()) return changeVisitDuration(input.visitId, input.mins);
      throw new Error('Edit duration is demo-only for now.');
    },
    onSuccess: () => invalidateBoard(qc),
  });
}

/** Change a visit's € charge (money layer). */
export function useChangeVisitCharge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string; amount: number }) => {
      if (isDemoMode()) return changeVisitCharge(input.visitId, input.amount);
      throw new Error('Edit charge is demo-only for now.');
    },
    onSuccess: () => invalidateBoard(qc),
  });
}

/**
 * Optimise a crew's run for a day (round trip from depot). Reorders the
 * sequence and returns total drive minutes. The real path would invoke the
 * `optimise-run` edge function; demo runs OSRM (with fallback) client-side.
 */
export function useOptimiseRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { crewId: string; date: string }): Promise<OptimiseResult> => {
      if (isDemoMode()) return optimiseRun(input.crewId, input.date);
      const { data, error } = await supabase.functions.invoke('optimise-run', {
        body: { crew_id: input.crewId, date: input.date },
      });
      if (error) throw error;
      return data as OptimiseResult;
    },
    onSuccess: () => invalidateBoard(qc),
  });
}

/** Remove a visit from the board. */
export function useDeleteVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string }) => {
      if (isDemoMode()) return deleteVisit(input.visitId);
      throw new Error('Delete is demo-only for now.');
    },
    onSuccess: () => invalidateBoard(qc),
  });
}
