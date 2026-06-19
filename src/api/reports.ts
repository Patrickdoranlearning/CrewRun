// Completion report hooks (Phase 9).
//
// Demo: assembles the report from the in-memory store; "send" just records a
// timestamp so the UI can confirm — NO real email (Resend needs a key).
//
// TODO(real backend): a `send-report` Supabase edge function renders the PDF
// server-side and emails the customer via Resend (EU region); this hook then
// just invokes it and reads back sent_at.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isDemoMode } from '../lib/demoMode';
import { getVisitReport, markReportSent } from '../demo/api';
import type { VisitReport } from '../demo/api';

export function useVisitReport(visitId: string | null | undefined) {
  return useQuery({
    queryKey: ['report', visitId],
    enabled: !!visitId,
    queryFn: async (): Promise<VisitReport | null> => {
      if (isDemoMode()) return getVisitReport(visitId as string);
      throw new Error('Reports are demo-only until the edge function is wired.');
    },
  });
}

export function useSendReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { visitId: string }) => {
      if (isDemoMode()) return markReportSent(input.visitId);
      // Real path: supabase.functions.invoke('send-report', { body: { visit_id } })
      throw new Error('Sending reports is demo-only until Resend is wired.');
    },
    onSuccess: (_d, input) => {
      void qc.invalidateQueries({ queryKey: ['report', input.visitId] });
    },
  });
}

export type { VisitReport };
