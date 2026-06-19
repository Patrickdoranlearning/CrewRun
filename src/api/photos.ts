// Before/after photo hooks (Phase 8).
//
// Demo: compressed base64 data URLs in the in-memory store. Production: the same
// compressed Blob uploads to the Supabase Storage `visit-photos` bucket; the row
// keeps a `storage_path` and the gallery reads a time-limited signed URL.
//
// TODO(real backend): replace the demo store calls below with
//   supabase.storage.from('visit-photos').upload(path, blob)  (insert)
//   supabase.storage.from('visit-photos').createSignedUrl(path, 3600)  (read)
//   + a `visit_photos` table row written via RPC under RLS.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isDemoMode } from '../lib/demoMode';
import { addPhoto, deletePhoto, listPhotos } from '../demo/api';
import type { PhotoKind, VisitPhoto } from '../lib/types';
import { enqueue, isOffline } from '../offline/queue';

/** All photos for a visit (before + after), oldest first. */
export function usePhotos(visitId: string | null | undefined) {
  return useQuery({
    queryKey: ['photos', visitId],
    enabled: !!visitId,
    queryFn: async (): Promise<VisitPhoto[]> => {
      if (isDemoMode()) return listPhotos(visitId as string);
      // Real path: SELECT rows, then resolve each storage_path to a signed URL.
      throw new Error('Photos are demo-only until Supabase Storage is wired.');
    },
  });
}

export function useAddPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      visitId: string;
      kind: PhotoKind;
      dataUrl: string;
    }): Promise<VisitPhoto> => {
      if (isDemoMode()) {
        const photo = addPhoto(input);
        if (isOffline()) {
          enqueue({
            kind: 'add-photo',
            visitId: input.visitId,
            photoKind: input.kind,
            dataUrl: input.dataUrl,
          });
        }
        return photo;
      }
      throw new Error('Photo upload is demo-only until Supabase Storage is wired.');
    },
    onSuccess: (_p, input) => {
      void qc.invalidateQueries({ queryKey: ['photos', input.visitId] });
      void qc.invalidateQueries({ queryKey: ['run'] });
      void qc.invalidateQueries({ queryKey: ['visits-range'] });
    },
  });
}

export function useDeletePhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { photoId: string; visitId: string }) => {
      if (isDemoMode()) {
        const result = deletePhoto(input.photoId);
        if (isOffline()) {
          enqueue({
            kind: 'delete-photo',
            visitId: input.visitId,
            photoId: input.photoId,
          });
        }
        return result;
      }
      throw new Error('Photo delete is demo-only until Supabase Storage is wired.');
    },
    onSuccess: (_d, input) => {
      void qc.invalidateQueries({ queryKey: ['photos', input.visitId] });
      void qc.invalidateQueries({ queryKey: ['run'] });
      void qc.invalidateQueries({ queryKey: ['visits-range'] });
    },
  });
}
