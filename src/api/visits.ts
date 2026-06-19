import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { listRun, markVisit, planVisit } from '../demo/api';
import type {
  PlanVisitResult,
  VisitStatus,
  VisitWithSite,
} from '../lib/types';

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
          'id, site_id, crew_id, date, sequence, est_duration_mins, status, notes, created_at, site:sites(id, name, address, lat, lng)',
        )
        .eq('crew_id', crewId as string)
        .eq('date', date)
        .order('sequence', { ascending: true });

      if (error) throw error;
      return (data ?? []) as unknown as VisitWithSite[];
    },
  });
}

// --- Mutations ------------------------------------------------------------

export interface PlanVisitInput {
  siteId: string;
  crewId: string;
  date: string;
  durationMins?: number;
  override?: boolean;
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
          override: input.override,
        });
      }
      const { data, error } = await supabase.rpc('plan_visit', {
        p_site_id: input.siteId,
        p_crew_id: input.crewId,
        p_date: input.date,
        p_duration: input.durationMins ?? null,
        p_override: input.override ?? false,
      });
      if (error) throw error;
      return data as PlanVisitResult;
    },
    onSuccess: (result, input) => {
      if (result.ok) {
        void qc.invalidateQueries({ queryKey: ['run', input.crewId, input.date] });
      }
    },
  });
}

export interface MarkVisitInput {
  visitId: string;
  status: VisitStatus;
  note?: string;
  // For cache invalidation only.
  crewId: string;
  date: string;
}

/** Calls the mark_visit RPC (the only write path for crews). */
export function useMarkVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: MarkVisitInput) => {
      if (isDemoMode()) {
        return markVisit(input.visitId, input.status, input.note);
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
      void qc.invalidateQueries({ queryKey: ['run', input.crewId, input.date] });
    },
  });
}
