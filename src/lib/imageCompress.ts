// Client-side image compression (Phase 8).
//
// Crew phones produce multi-MB photos; we never want those in localStorage (or,
// later, uploaded raw). We downscale to a sensible long-edge and re-encode as
// JPEG before storing. Works fully offline — pure canvas, no libs, no network.
//
// TODO(real backend): the same compressed Blob feeds a Supabase Storage upload
// (`supabase.storage.from('visit-photos').upload(path, blob)`); the DB row keeps
// a `storage_path` and the UI reads a time-limited signed URL instead of the
// inline data URL we use in demo mode.

export interface CompressOptions {
  /** Longest edge in px after downscale. */
  maxEdge?: number;
  /** JPEG quality 0..1. */
  quality?: number;
}

/**
 * Read a File (typically from <input type="file" capture>), downscale it so its
 * longest edge is ~`maxEdge`px, and return a compressed JPEG data URL.
 */
export async function compressImageFile(
  file: File,
  { maxEdge = 1280, quality = 0.7 }: CompressOptions = {},
): Promise<string> {
  const bitmap = await loadBitmap(file);
  const { width, height } = bitmap;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    // Last-resort fallback: hand back the original as a data URL.
    return fileToDataUrl(file);
  }
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, w, h);
  if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();

  return canvas.toDataURL('image/jpeg', quality);
}

/** Decode a File to something drawable, preferring the fast createImageBitmap path. */
async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode image'));
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
