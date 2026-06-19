import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { deleteZone, listZones, upsertZone } from '../demo/api';
import type { SiteZone } from '../lib/types';

/** All zones for a site (the map editor + read-only crew map both use this). */
export function useZones(siteId: string | null | undefined) {
  return useQuery({
    queryKey: ['zones', siteId],
    enabled: !!siteId,
    queryFn: async (): Promise<SiteZone[]> => {
      if (isDemoMode()) return listZones(siteId as string);
      const { data, error } = await supabase
        .from('site_zones')
        .select('id, site_id, type, geojson, label, notes, created_at')
        .eq('site_id', siteId as string);
      if (error) throw error;
      return (data ?? []) as SiteZone[];
    },
  });
}

export type ZoneInput = Partial<SiteZone> & {
  site_id: string;
  type: SiteZone['type'];
  geojson: string;
};

export function useUpsertZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ZoneInput): Promise<SiteZone> => {
      if (isDemoMode()) return upsertZone(input);
      const row = {
        site_id: input.site_id,
        type: input.type,
        geojson: input.geojson,
        label: input.label ?? null,
        notes: input.notes ?? null,
      };
      const q = input.id
        ? supabase.from('site_zones').update(row).eq('id', input.id).select().single()
        : supabase.from('site_zones').insert(row).select().single();
      const { data, error } = await q;
      if (error) throw error;
      return data as SiteZone;
    },
    onSuccess: (z) => {
      void qc.invalidateQueries({ queryKey: ['zones', z.site_id] });
      void qc.invalidateQueries({ queryKey: ['site-zones', z.site_id] });
    },
  });
}

export function useDeleteZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; siteId: string }) => {
      if (isDemoMode()) return deleteZone(input.id);
      const { error } = await supabase.from('site_zones').delete().eq('id', input.id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: (_data, input) => {
      void qc.invalidateQueries({ queryKey: ['zones', input.siteId] });
      void qc.invalidateQueries({ queryKey: ['site-zones', input.siteId] });
    },
  });
}
