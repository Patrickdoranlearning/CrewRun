import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { deleteCrew, listCrews, upsertCrew } from '../demo/api';
import type { Crew } from '../lib/types';

export function useCrews() {
  return useQuery({
    queryKey: ['crews'],
    queryFn: async (): Promise<Crew[]> => {
      if (isDemoMode()) return listCrews();
      const { data, error } = await supabase
        .from('crews')
        .select('id, name, colour, depot_lat, depot_lng, working_day_mins, created_at')
        .order('name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Crew[];
    },
  });
}

export type CrewInput = Partial<Crew> & { name: string };

export function useUpsertCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CrewInput): Promise<Crew> => {
      if (isDemoMode()) return upsertCrew(input);
      const row = {
        name: input.name,
        colour: input.colour ?? null,
        depot_lat: input.depot_lat ?? null,
        depot_lng: input.depot_lng ?? null,
        working_day_mins: input.working_day_mins ?? 480,
      };
      const q = input.id
        ? supabase.from('crews').update(row).eq('id', input.id).select().single()
        : supabase.from('crews').insert(row).select().single();
      const { data, error } = await q;
      if (error) throw error;
      return data as Crew;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['crews'] }),
  });
}

export function useDeleteCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) return deleteCrew(id);
      const { error } = await supabase.from('crews').delete().eq('id', id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['crews'] });
      void qc.invalidateQueries({ queryKey: ['visits-range'] });
    },
  });
}
