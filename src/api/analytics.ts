import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { analyticsSummary } from '../demo/api';
import type { AnalyticsSummary } from '../lib/types';

/**
 * Revenue + job analytics for the admin dashboard. Demo computes the rollups
 * client-side from the store. The real path would call a Postgres aggregate
 * view / RPC (`revenue_summary`) — no new infra. TODO(real backend): wire the
 * RPC and drop the demo branch.
 */
export function useAnalytics() {
  return useQuery({
    queryKey: ['analytics'],
    queryFn: async (): Promise<AnalyticsSummary> => {
      if (isDemoMode()) return analyticsSummary();
      const { data, error } = await supabase.rpc('revenue_summary');
      if (error) throw error;
      return data as AnalyticsSummary;
    },
  });
}
