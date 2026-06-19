import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { deleteSite, listSites, listZonesForSite, upsertSite } from '../demo/api';
import type { Site, SiteZone } from '../lib/types';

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

/** Zones for a site (Wave 2 wires up the map editor; read-only here). */
export function useSiteZones(siteId: string | null | undefined) {
  return useQuery({
    queryKey: ['site-zones', siteId],
    enabled: !!siteId,
    queryFn: async (): Promise<SiteZone[]> => {
      if (isDemoMode()) return listZonesForSite(siteId as string);
      const { data, error } = await supabase
        .from('site_zones')
        .select('id, site_id, type, geojson, label, notes, created_at')
        .eq('site_id', siteId as string);
      if (error) throw error;
      return (data ?? []) as SiteZone[];
    },
  });
}

export type SiteInput = Partial<Site> & { customer_id: string; name: string };

export function useUpsertSite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SiteInput): Promise<Site> => {
      if (isDemoMode()) return upsertSite(input);
      const row = {
        customer_id: input.customer_id,
        name: input.name,
        address: input.address ?? null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        frequency_days: input.frequency_days ?? 14,
        default_duration_mins: input.default_duration_mins ?? 60,
      };
      const q = input.id
        ? supabase.from('sites').update(row).eq('id', input.id).select().single()
        : supabase.from('sites').insert(row).select().single();
      const { data, error } = await q;
      if (error) throw error;
      return data as Site;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['sites'] }),
  });
}

export function useDeleteSite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) return deleteSite(id);
      const { error } = await supabase.from('sites').delete().eq('id', id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sites'] });
      void qc.invalidateQueries({ queryKey: ['visits-range'] });
    },
  });
}
