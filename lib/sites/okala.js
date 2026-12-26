import { fetchJson, HttpError } from '../http.js';

const BASE = 'https://apigateway.okala.com/api';
const SITE = 'https://www.okala.com';

// Public constants of the Okala web client.
const CLIENT = {
  client_id: 'customer_client_id',
  client_secret: "u_M{'57j!%LI21#",
  client_name: 'customer_client_name',
};
const DEVICE_TYPE_CODE = 10;

let fallbackDeviceId = null;
function resolveDeviceId(deviceId) {
  if (deviceId) return deviceId;
  if (!fallbackDeviceId) fallbackDeviceId = crypto.randomUUID();
  return fallbackDeviceId;
}

function baseHeaders(deviceId) {
  return {
    Origin: SITE,
    Referer: `${SITE}/`,
    source: 'okala',
    'ui-version': '2.0',
    'x-user-unique-id': resolveDeviceId(deviceId),
    'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
  };
}

async function api(path, { params, json, token, skipAuth = false, deviceId } = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const headers = baseHeaders(deviceId);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (skipAuth) headers['X-Skip-Authorization'] = 'true';
  const body = json !== undefined ? JSON.stringify(json) : undefined;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetchJson(url.toString(), { method: json !== undefined ? 'POST' : 'GET', headers, body });
  if (res && typeof res === 'object' && (res.success === false || res.isSuccess === false)) {
    throw new HttpError(res.message || res.errorMessage || 'اکالا پاسخی برنگرداند', 422);
  }
  return res;
}

function mapProduct(p, store) {
  const final = p?.okPrice ? Math.round(Number(p.okPrice) / 10) : 0;
  if (!final) return null;
  const hasPct = Number(p.discountPercent) > 0;
  const old = hasPct && p.price ? Math.round(Number(p.price) / 10) : null;
  const pct = hasPct ? Number(p.discountPercent) : 0;
  const inStock = p.hasQuantity !== undefined ? Boolean(p.hasQuantity) : Number(p.quantity || 0) > 0;
  return {
    site: 'okala',
    siteName: 'اکالا',
    id: String(p.id || p.productId),
    title: (p.name || '').trim(),
    image: p.imageUrl || p.image || '',
    final,
    old,
    discountPct: pct,
    saving: old ? Math.max(0, old - final) : 0,
    shop: store?.storeName || p.storeName || '',
    distanceKm:
      Number.isFinite(Number(store?.distance)) && store.distance !== null && store.distance !== undefined
        ? Math.round(Number(store.distance) * 10) / 10
        : null,
    url: `${SITE}/product/${p.id || p.productId}${store?.storeId ? `?storeId=${store.storeId}` : ''}`,
    inStock: inStock && p.supplyStatus !== 2,
  };
}

async function openStores(loc, deviceId) {
  const body = await api('/opex/v4/stores/nearby', {
    params: { latitude: loc.lat, longitude: loc.lon },
    deviceId,
  });
  const stores = body?.data?.stores || [];
  return stores.filter((s) => !(s.earliestSlot || {}).isClosed);
}

/** Run async tasks with bounded concurrency so multiple stores never stall serially. */
async function mapPool(items, concurrency, fn) {
  const results = [];
  let index = 0;
  const worker = async () => {
    while (index < items.length) {
      const i = index++;
      try {
        results[i] = { status: 'fulfilled', value: await fn(items[i], i) };
      } catch (reason) {
        results[i] = { status: 'rejected', reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

/**
 * Refresh an expired Okala access token using refresh_token.
 * Returns { mobile, access_token, refresh_token } or null if refresh fails.
 */
export async function refreshSession(session, deviceId) {
  if (!session?.refresh_token) return null;
  try {
    const form = new URLSearchParams({
      ...CLIENT,
      scope: 'offline_access',
      grant_type: 'refresh_token',
      refresh_token: session.refresh_token,
    });
    const res = await fetchJson(`${BASE}/v1/accounts/tokens`, {
      method: 'POST',
      headers: {
        ...baseHeaders(deviceId),
        'X-Skip-Authorization': 'true',
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });
    if (!res?.access_token) return null;
    return {
      mobile: session.mobile || '',
      access_token: res.access_token,
      refresh_token: res.refresh_token || session.refresh_token,
    };
  } catch {
    return null;
  }
}

/**
 * Home-page deal carousels across the open stores that deliver to the point.
 */
export async function deals(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return [];
  const deviceId = opts.deviceId;
  const stores = await openStores(loc, deviceId);
  if (!stores.length) return [];
  const ids = stores.slice(0, 20).map((s) => ({ id: s.storeId }));
  const storeById = new Map(stores.map((s) => [String(s.storeId), s]));
  const body = await api('/carousel/v4/offers', {
    json: { pageType: 'HomePage', stores: ids },
    deviceId,
  });
  const seen = new Map();
  for (const carousel of body?.carousels || []) {
    for (const p of carousel.products || []) {
      const st = storeById.get(String(p.storeId));
      const offer = mapProduct(p, {
        storeId: p.storeId,
        storeName: p.storeName || st?.storeName,
        distance: st?.distance,
      });
      if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
    }
  }
  return [...seen.values()];
}

/**
 * Highest-discount offers (Okala's "شگفت‌انگیز" / بیشترین تخفیف) fetched concurrently across nearby stores.
 */
export async function amazing(loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const deviceId = opts.deviceId;
  const stores = await openStores(loc, deviceId);
  if (!stores.length) return { offers: [], hasMore: false };
  const targetStores = stores.slice(0, 8);
  const settled = await mapPool(targetStores, 4, async (store) => {
    const body = await api('/carousel/v4/offers/highest-discount', {
      params: { take: 24, page, storeId: store.storeId },
      deviceId,
    });
    return { store, rows: body?.entities || [] };
  });
  const seen = new Map();
  let hasMore = false;
  let anyOk = false;
  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    anyOk = true;
    const { store, rows } = r.value;
    if (rows.length >= 24) hasMore = true;
    for (const p of rows) {
      const offer = mapProduct(p, { storeId: store.storeId, storeName: store.storeName, distance: store.distance });
      if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
    }
  }
  if (!anyOk && settled[0]?.reason) throw settled[0].reason;
  return { offers: [...seen.values()], hasMore };
}

function normalize(text) {
  return (text || '')
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

function flattenCategories(nodes, out = []) {
  for (const n of nodes || []) {
    if (n.latinName) out.push({ name: n.name || '', slug: n.latinName });
    if (n.children) flattenCategories(n.children, out);
  }
  return out;
}

function scoreCategory(tokens, name) {
  const words = normalize(name).split(' ').filter(Boolean);
  const joined = words.join('');
  let score = 0;
  for (const t of tokens) {
    if (words.includes(t)) score += 2;
    else if (joined.includes(t)) score += 1;
  }
  return score;
}

function collectNearby(body) {
  const offers = [];
  for (const group of body?.data || []) {
    const store = group.store || {};
    for (const p of group.products || []) {
      const offer = mapProduct(p, { storeId: store.storeId, storeName: store.storeName, distance: store.distance });
      if (offer && offer.inStock) offers.push(offer);
    }
  }
  return offers;
}

async function guestCategorySearch(query, loc, deviceId) {
  const tokens = normalize(query).split(' ').filter((t) => t.length > 1);
  const catsBody = await api('/unicorn/v3/categories/nearby', {
    params: { lat: loc.lat, lon: loc.lon },
    deviceId,
  });
  const cats = flattenCategories(catsBody?.data?.categories || []);
  const ranked = cats
    .map((c) => ({ c, score: scoreCategory(tokens, c.name) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
  if (!ranked.length) return { offers: [], mode: 'category' };
  const settled = await Promise.allSettled(
    ranked.map(({ c }) =>
      api('/unicorn/v2/products/nearby', {
        params: { slug: c.slug, lat: loc.lat, lon: loc.lon },
        deviceId,
      }),
    ),
  );
  const offers = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') offers.push(...collectNearby(r.value));
  }
  return { offers, mode: 'category' };
}

/**
 * Search products near the point.
 * Logged in: Okala's text search with automatic refresh_token retry & graceful guest fallback on 401.
 */
export async function search(query, loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return { offers: [], hasMore: false };
  const deviceId = opts.deviceId;
  const token = session?.access_token;
  if (token) {
    try {
      const body = await api('/unicorn/v2/cumulative/search/nearby', {
        params: { q: query, lat: loc.lat, lon: loc.lon },
        token,
        deviceId,
      });
      return { offers: collectNearby(body), mode: 'text' };
    } catch (err) {
      if (err.status !== 401) throw err;
      const refreshed = await refreshSession(session, deviceId);
      if (refreshed) {
        if (typeof opts.onSessionUpdate === 'function') opts.onSessionUpdate(refreshed);
        const body = await api('/unicorn/v2/cumulative/search/nearby', {
          params: { q: query, lat: loc.lat, lon: loc.lon },
          token: refreshed.access_token,
          deviceId,
        });
        return { offers: collectNearby(body), mode: 'text' };
      }
      // Token expired and cannot be refreshed: fall back smoothly to guest category search.
      const fallback = await guestCategorySearch(query, loc, deviceId);
      return { ...fallback, authExpired: true };
    }
  }
  return guestCategorySearch(query, loc, deviceId);
}

export function normalizeMobile(raw) {
  let digits = String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (digits.startsWith('98')) digits = `0${digits.slice(2)}`;
  else if (digits.startsWith('9')) digits = `0${digits}`;
  if (!/^09\d{9}$/.test(digits)) {
    throw new HttpError('شماره موبایل معتبر نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷', 400);
  }
  return digits;
}

export async function requestOtp(mobileRaw, opts = {}) {
  const mobile = normalizeMobile(mobileRaw);
  const res = await fetchJson(`${BASE}/voyager/C/CustomerAccount/OTPRegister`, {
    method: 'POST',
    headers: { ...baseHeaders(opts.deviceId), 'X-Skip-Authorization': 'true', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobile,
      deviceTypeCode: DEVICE_TYPE_CODE,
      confirmTerms: true,
      notRobot: false,
      otpType: 0,
      ValidationCodeCreateReason: 5,
      OtpApp: 0,
      IsAppOnly: false,
    }),
  });
  if (!res?.success) throw new HttpError(res?.message || 'اکالا کد تایید را نفرستاد', 422);
  return { mobile };
}

export async function verifyOtp(mobileRaw, codeRaw, opts = {}) {
  const mobile = normalizeMobile(mobileRaw);
  const code = String(codeRaw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (!code) throw new HttpError('کد پیامک‌شده را وارد کنید', 400);
  const form = new URLSearchParams({
    ...CLIENT,
    scope: 'offline_access',
    grant_type: 'customer_grant_type',
    mobile_number: mobile,
    otp_code: code,
    device_type_code: String(DEVICE_TYPE_CODE),
  });
  const res = await fetchJson(`${BASE}/v1/accounts/tokens`, {
    method: 'POST',
    headers: {
      ...baseHeaders(opts.deviceId),
      'X-Skip-Authorization': 'true',
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
  });
  if (!res?.access_token) {
    throw new HttpError(res?.error_description || res?.message || 'ورود ناموفق بود. کد را بررسی کنید', 422);
  }
  return { mobile, access_token: res.access_token, refresh_token: res.refresh_token || null };
}
