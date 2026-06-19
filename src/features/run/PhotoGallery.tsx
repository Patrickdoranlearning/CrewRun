// Before/after photo capture + gallery for a visit (Phase 8) — crew mobile.
//
// Capture uses <input type="file" accept="image/*" capture="environment"> so it
// opens the rear camera on phones. Each picked file is downscaled + JPEG-
// compressed client-side (lib/imageCompress) before it's stored, so we never
// stash multi-MB blobs. Tap a thumbnail to view it full-size.

import { useRef, useState } from 'react';
import type { PhotoKind, VisitPhoto } from '../../lib/types';
import { useAddPhoto, useDeletePhoto, usePhotos } from '../../api/photos';
import { compressImageFile } from '../../lib/imageCompress';
import { Dialog, Notice } from '../../components/ui';
import styles from './PhotoGallery.module.css';

export function PhotoGallery({ visitId }: { visitId: string }) {
  const photosQ = usePhotos(visitId);
  const photos = photosQ.data ?? [];
  const before = photos.filter((p) => p.kind === 'before');
  const after = photos.filter((p) => p.kind === 'after');

  const [viewing, setViewing] = useState<VisitPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className={styles.wrap}>
      <div className={styles.title}>Before / after photos</div>

      {error && (
        <Notice tone="warn" title="Couldn’t add photo.">
          {error}
        </Notice>
      )}

      <div className={styles.cols}>
        <PhotoColumn
          visitId={visitId}
          kind="before"
          label="Before"
          photos={before}
          onView={setViewing}
          onError={setError}
        />
        <PhotoColumn
          visitId={visitId}
          kind="after"
          label="After"
          photos={after}
          onView={setViewing}
          onError={setError}
        />
      </div>

      <Dialog
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing ? `${cap(viewing.kind)} photo` : 'Photo'}
        width={34}
      >
        {viewing && (
          <img className={styles.full} src={viewing.data_url} alt={`${viewing.kind} photo`} />
        )}
      </Dialog>
    </div>
  );
}

function PhotoColumn({
  visitId,
  kind,
  label,
  photos,
  onView,
  onError,
}: {
  visitId: string;
  kind: PhotoKind;
  label: string;
  photos: VisitPhoto[];
  onView: (p: VisitPhoto) => void;
  onError: (msg: string | null) => void;
}) {
  const add = useAddPhoto();
  const del = useDeletePhoto();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;
    onError(null);
    setBusy(true);
    try {
      const dataUrl = await compressImageFile(file, { maxEdge: 1280, quality: 0.7 });
      await add.mutateAsync({ visitId, kind, dataUrl });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.col}>
      <div className={styles.colHead}>
        <span className={styles.colLabel}>{label}</span>
        <span className={styles.colCount}>{photos.length}</span>
      </div>

      <div className={styles.thumbs}>
        {photos.map((p) => (
          <div key={p.id} className={styles.thumb}>
            <button
              type="button"
              className={styles.thumbBtn}
              onClick={() => onView(p)}
              aria-label={`View ${kind} photo`}
            >
              <img src={p.data_url} alt={`${kind} thumbnail`} loading="lazy" />
            </button>
            <button
              type="button"
              className={styles.thumbDel}
              onClick={() => del.mutate({ photoId: p.id, visitId })}
              aria-label="Delete photo"
              title="Delete"
            >
              ×
            </button>
          </div>
        ))}

        <button
          type="button"
          className={styles.addBtn}
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? '…' : '＋'}
          <span>{busy ? 'Adding' : 'Add'}</span>
        </button>
      </div>

      {/* capture="environment" opens the rear camera on phones; falls back to
          the file picker on desktop. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className={styles.fileInput}
        onChange={onPick}
      />
    </div>
  );
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
