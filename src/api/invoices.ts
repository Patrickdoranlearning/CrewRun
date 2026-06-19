import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import {
  billableVisits,
  deleteInvoice,
  generateInvoice,
  listInvoices,
  setInvoiceStatus,
} from '../demo/api';
import type { InvoiceStatus, InvoiceWithLines, VisitWithSite } from '../lib/types';

// All invoice operations are demo-store backed. The real path would be RPCs
// (`generate_invoice`) + an edge function for server-side PDF + Resend email.
// TODO(real backend): replace the demo branches below with Supabase calls.

/** All invoices, newest first, joined with customer + lines. */
export function useInvoices() {
  return useQuery({
    queryKey: ['invoices'],
    queryFn: async (): Promise<InvoiceWithLines[]> => {
      if (isDemoMode()) return listInvoices();
      const { data, error } = await supabase
        .from('invoices')
        .select(
          'id, customer_id, period_start, period_end, total, status, created_at, sent_at, customer:customers(name, email), lines:invoice_lines(id, invoice_id, visit_id, description, amount)',
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as InvoiceWithLines[];
    },
  });
}

/**
 * Preview a customer's billable (completed, unbilled) visits in a date range.
 * `enabled` only once a customer + valid range are chosen.
 */
export function useBillableVisits(
  customerId: string | null,
  start: string,
  end: string,
) {
  return useQuery({
    queryKey: ['billable', customerId, start, end],
    enabled: !!customerId && !!start && !!end && start <= end,
    queryFn: async (): Promise<VisitWithSite[]> => {
      if (isDemoMode()) return billableVisits(customerId as string, start, end);
      // TODO(real backend): a `billable_visits` RPC mirroring the demo filter.
      throw new Error('Billable-visit preview is demo-only for now.');
    },
  });
}

export function useGenerateInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      customerId: string;
      start: string;
      end: string;
      /** Visits to drop from this invoice (stay billable; schedule untouched). */
      excludeVisitIds?: string[];
      /** Per-visit description/amount overrides for this invoice only. */
      overrides?: Record<string, { description?: string; amount?: number }>;
    }): Promise<InvoiceWithLines> => {
      if (isDemoMode()) return generateInvoice(input);
      const { data, error } = await supabase.rpc('generate_invoice', {
        p_customer_id: input.customerId,
        p_start: input.start,
        p_end: input.end,
        p_exclude_visit_ids: input.excludeVisitIds ?? [],
        p_overrides: input.overrides ?? {},
      });
      if (error) throw error;
      return data as InvoiceWithLines;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      void qc.invalidateQueries({ queryKey: ['billable'] });
    },
  });
}

export function useSetInvoiceStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; status: InvoiceStatus }) => {
      if (isDemoMode()) return setInvoiceStatus(input.id, input.status);
      const { error } = await supabase
        .from('invoices')
        .update({
          status: input.status,
          ...(input.status === 'sent' ? { sent_at: new Date().toISOString() } : {}),
        })
        .eq('id', input.id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['invoices'] }),
  });
}

export function useDeleteInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) return deleteInvoice(id);
      const { error } = await supabase.from('invoices').delete().eq('id', id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['invoices'] }),
  });
}
