import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { deleteCustomer, listCustomers, upsertCustomer } from '../demo/api';
import type { Customer } from '../lib/types';

export function useCustomers() {
  return useQuery({
    queryKey: ['customers'],
    queryFn: async (): Promise<Customer[]> => {
      if (isDemoMode()) return listCustomers();
      const { data, error } = await supabase
        .from('customers')
        .select('id, name, contact, created_at')
        .order('name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Customer[];
    },
  });
}

export type CustomerInput = Partial<Customer> & { name: string };

export function useUpsertCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CustomerInput): Promise<Customer> => {
      if (isDemoMode()) return upsertCustomer(input);
      const row = { name: input.name, contact: input.contact ?? null };
      const q = input.id
        ? supabase.from('customers').update(row).eq('id', input.id).select().single()
        : supabase.from('customers').insert(row).select().single();
      const { data, error } = await q;
      if (error) throw error;
      return data as Customer;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) return deleteCustomer(id);
      const { error } = await supabase.from('customers').delete().eq('id', id);
      if (error) throw error;
      return { ok: true as const };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      void qc.invalidateQueries({ queryKey: ['sites'] });
    },
  });
}
