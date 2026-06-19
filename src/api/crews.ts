import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Crew } from '../lib/types';

export function useCrews() {
  return useQuery({
    queryKey: ['crews'],
    queryFn: async (): Promise<Crew[]> => {
      const { data, error } = await supabase
        .from('crews')
        .select('id, name, colour, depot_lat, depot_lng, working_day_mins, created_at')
        .order('name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Crew[];
    },
  });
}
