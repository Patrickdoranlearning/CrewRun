// Site visit-history hook (Phase 9). Surfaces existing visit data per site.
//
// TODO(real backend): SELECT visits for the site joined with a photo count +
// report_sent flag (a `site_history` view), ordered by date desc.

import { useQuery } from '@tanstack/react-query';
import { isDemoMode } from '../lib/demoMode';
import { listSiteHistory } from '../demo/api';
import type { SiteHistoryRow } from '../demo/api';

export function useSiteHistory(siteId: string | null | undefined) {
  return useQuery({
    queryKey: ['site-history', siteId],
    enabled: !!siteId,
    queryFn: async (): Promise<SiteHistoryRow[]> => {
      if (isDemoMode()) return listSiteHistory(siteId as string);
      throw new Error('Site history is demo-only until the backend is wired.');
    },
  });
}

export type { SiteHistoryRow };
