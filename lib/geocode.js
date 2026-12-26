import { fetchJson, HttpError } from './http.js';

/**
 * Turn a Persian address or place name into coordinates (OpenStreetMap Nominatim, limited to Iran).
 */
export async function geocodeAddress(query) {
  const q = String(query || '').trim();
  if (q.length < 2) throw new HttpError('آدرس یا نام محله را وارد کنید', 400);
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '3');
  url.searchParams.set('countrycodes', 'ir');
  url.searchParams.set('accept-language', 'fa');
  const rows = await fetchJson(url.toString(), {
    headers: { 'User-Agent': 'takhfif-yab/1.0 (local discount comparer)' },
  });
  if (!Array.isArray(rows) || !rows.length) {
    throw new HttpError('این آدرس پیدا نشد. نام محله یا شهر را دقیق‌تر وارد کنید.', 404);
  }
  const top = rows[0];
  return {
    label: shortLabel(top.display_name),
    fullLabel: top.display_name,
    lat: Number(top.lat),
    lon: Number(top.lon),
  };
}

function shortLabel(displayName) {
  const parts = String(displayName || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts.slice(0, 3).join('، ');
}

/** Turn coordinates into a short Persian label (best effort, may throw). */
export async function reverseGeocode(lat, lon) {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('format', 'json');
  url.searchParams.set('accept-language', 'fa');
  const data = await fetchJson(url.toString(), {
    headers: { 'User-Agent': 'takhfif-yab/1.0 (local discount comparer)' },
  });
  const label = shortLabel(data?.display_name);
  if (!label) throw new HttpError('نقطه پیدا نشد', 404);
  return { label, fullLabel: data?.display_name || label, lat: Number(data?.lat || lat), lon: Number(data?.lon || lon) };
}
