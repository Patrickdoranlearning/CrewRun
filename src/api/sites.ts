import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { listSites } from '../demo/api';
import type { Site } from '../lib/types';

export function useSites() {
  return useQuery({
    queryKey: ['sites'],
    queryFn: async (): Promise<Site[]> => {
      if (isDemoMode()) return listSites();
      const { data, error } = await supabase
        .from('sites')
        .select(
          'id, customer_id, name, address, lat, lng, frequency_days, default_duration_mins, created_at',
        )
        .order('name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Site[];
    },
  });
}
