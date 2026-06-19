// Tap-to-navigate deep links. On iOS we prefer Apple Maps; otherwise Google
// Maps. Both fall back gracefully to the web map if the app isn't installed.

export function navigateUrl(lat: number, lng: number, label?: string): string {
  const isApple =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  if (isApple) {
    const q = label ? `&q=${encodeURIComponent(label)}` : '';
    return `https://maps.apple.com/?daddr=${lat},${lng}${q}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
