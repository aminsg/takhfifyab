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
    headers: { 'User-Agent': 'takhfif-yab/2.5 (amin.aghazadeh0098@gmail.com)' },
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

function labelFromAddress(addr) {
  if (!addr || typeof addr !== 'object') return '';
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || addr.state || '';
  const area = addr.neighbourhood || addr.suburb || addr.quarter || addr.district || addr.city_district || '';
  const place = addr.road || addr.square || addr.amenity || addr.residential || addr.pedestrian || '';
  const parts = [];
  for (const p of [city, area, place]) {
    const clean = String(p || '').trim();
    if (clean && !parts.includes(clean)) parts.push(clean);
  }
  return parts.join('، ');
}

/** Turn coordinates into a short Persian label (best effort, may throw). */
export async function reverseGeocode(lat, lon) {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('format', 'json');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('zoom', '17');
  url.searchParams.set('accept-language', 'fa');
  const data = await fetchJson(url.toString(), {
    headers: { 'User-Agent': 'takhfif-yab/2.5 (amin.aghazadeh0098@gmail.com)' },
  });
  const label = labelFromAddress(data?.address) || shortLabel(data?.display_name);
  if (!label) throw new HttpError('نقطه پیدا نشد', 404);
  return { label, fullLabel: data?.display_name || label, lat: Number(data?.lat || lat), lon: Number(data?.lon || lon) };
}
