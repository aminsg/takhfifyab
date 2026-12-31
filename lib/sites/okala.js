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

function extractStoreDelivery(store) {
  if (!store || typeof store !== 'object') {
    return { deliveryFee: null, deliveryTime: null, deliveryTimeText: '', serviceFee: null, packagingFee: null, minOrder: null };
  }
  const slot = store.earliestSlot || {};
  const rawFee = store.deliveryFee !== undefined ? store.deliveryFee : toToman(store.deliveryPrice ?? store.cost);
  const fee = rawFee === null || rawFee === undefined || rawFee === '' ? null : Number(rawFee);
  const deliveryFee = fee !== null && Number.isFinite(fee) && fee >= 0 ? Math.round(fee) : null;
  const deliveryTimeText = String(store.deliveryTimeText || slot.caption || '').trim();
  const deliveryTime = store.deliveryTime ?? etaMinutes(store.onDemandEta, deliveryTimeText);
  const serviceFee = store.serviceFee !== undefined ? store.serviceFee : toToman(store.operationPrice);
  const packagingFee = store.packagingFee !== undefined ? store.packagingFee : toToman(store.packagingPrice);
  const minOrder = store.minOrder !== undefined ? store.minOrder : toToman(store.minimumOrder ?? store.minOrderValue);
  return {
    deliveryFee,
    deliveryTime: deliveryTime || null,
    deliveryTimeText,
    serviceFee: serviceFee !== null && Number.isFinite(Number(serviceFee)) && Number(serviceFee) >= 0 ? Math.round(Number(serviceFee)) : null,
    packagingFee: packagingFee !== null && Number.isFinite(Number(packagingFee)) && Number(packagingFee) >= 0 ? Math.round(Number(packagingFee)) : null,
    minOrder: minOrder !== null && Number.isFinite(Number(minOrder)) && Number(minOrder) > 0 ? Math.round(Number(minOrder)) : null,
  };
}

function mapProduct(p, store, extra = {}) {
  const final = p?.okPrice ? Math.round(Number(p.okPrice) / 10) : 0;
  if (!final) return null;
  const hasPct = Number(p.discountPercent) > 0;
  const old = hasPct && p.price ? Math.round(Number(p.price) / 10) : null;
  const pct = hasPct ? Number(p.discountPercent) : 0;
  const qtyNum = p.quantity !== undefined && p.quantity !== null && p.quantity !== '' ? Number(p.quantity) : NaN;
  const inStock = p.hasQuantity !== undefined && p.hasQuantity !== null ? Boolean(p.hasQuantity) : qtyNum > 0;
  const del = extractStoreDelivery(store);
  const limitRaw = Number(p.maxOrderLimit ?? p.max_order_limit);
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
    distanceKm: parseDistanceKm(store?.distance),
    deliveryFee: del.deliveryFee,
    deliveryTime: del.deliveryTime,
    deliveryTimeText: del.deliveryTimeText,
    serviceFee: del.serviceFee,
    packagingFee: del.packagingFee,
    minOrder: del.minOrder,
    isAmazing: Boolean(extra?.isAmazing || p.isAmazing),
    isKalabarg: Boolean(extra?.isKalabarg),
    remainingStock: Number.isFinite(qtyNum) && qtyNum > 0 ? Math.floor(qtyNum) : null,
    orderLimit: Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : null,
    url: `${SITE}/product/${p.id || p.productId}${store?.storeId ? `?storeId=${store.storeId}` : ''}`,
    inStock: inStock && p.supplyStatus !== 2,
  };
}

const nearbyStoresCache = new Map();
const NEARBY_STORES_TTL = 2 * 60 * 1000;

function locKey(loc) {
  return `${Number(loc?.lat || 0).toFixed(3)},${Number(loc?.lon || 0).toFixed(3)}`;
}

async function openStores(loc, deviceId) {
  const key = locKey(loc);
  const cached = nearbyStoresCache.get(key);
  if (cached && Date.now() - cached.at < NEARBY_STORES_TTL) return cached.stores;
  const body = await api('/opex/v4/stores/nearby', {
    params: { latitude: loc.lat, longitude: loc.lon },
    deviceId,
  });
  const stores = (body?.data?.stores || []).filter((s) => !(s.earliestSlot || {}).isClosed);
  if (nearbyStoresCache.size >= 30) {
    const oldest = nearbyStoresCache.keys().next().value;
    nearbyStoresCache.delete(oldest);
  }
  nearbyStoresCache.set(key, { at: Date.now(), stores });
  return stores;
}

async function getStoreMapSafe(loc, deviceId) {
  try {
    const stores = await openStores(loc, deviceId);
    return new Map(stores.map((s) => [String(s.storeId), s]));
  } catch {
    return new Map();
  }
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
  if (opts.kalabarg) return search('', loc, session, opts);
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
        ...(st || {}),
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
  if (opts.kalabarg) return search('', loc, session, opts);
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
      const offer = mapProduct(p, store, { isAmazing: true });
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

function collectNearby(body, storeById = new Map(), extra = {}) {
  const offers = [];
  for (const group of body?.data || []) {
    const rawStore = group.store || {};
    const groupStoreId = rawStore.storeId ?? rawStore.id;
    const known = groupStoreId ? storeById.get(String(groupStoreId)) : null;
    for (const p of group.products || []) {
      const pidStore = p.storeId ? storeById.get(String(p.storeId)) : null;
      const st = known || pidStore || null;
      const offer = mapProduct(
        p,
        {
          ...(st || {}),
          ...rawStore,
          storeId: groupStoreId || p.storeId || st?.storeId,
          storeName: rawStore.storeName || p.storeName || st?.storeName,
          distance: rawStore.distance ?? st?.distance,
          deliveryPrice: rawStore.deliveryPrice ?? rawStore.cost ?? st?.deliveryPrice,
          operationPrice: rawStore.operationPrice ?? st?.operationPrice,
          packagingPrice: rawStore.packagingPrice ?? st?.packagingPrice,
          minimumOrder: rawStore.minimumOrder ?? st?.minimumOrder,
          onDemandEta: rawStore.onDemandEta ?? st?.onDemandEta,
          earliestSlot: rawStore.earliestSlot || st?.earliestSlot,
        },
        extra,
      );
      if (offer && offer.inStock) offers.push(offer);
    }
  }
  return offers;
}

async function guestCategorySearch(query, loc, deviceId) {
  const tokens = normalize(query).split(' ').filter((t) => t.length > 1);
  const [catsBody, storeById] = await Promise.all([
    api('/unicorn/v3/categories/nearby', {
      params: { lat: loc.lat, lon: loc.lon },
      deviceId,
    }),
    getStoreMapSafe(loc, deviceId),
  ]);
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
    if (r.status === 'fulfilled') offers.push(...collectNearby(r.value, storeById));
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
  if (opts.kalabarg) {
    const [body, storeById] = await Promise.all([
      api('/unicorn/v2/products/nearby', {
        params: { slug: 'kalabarg', lat: loc.lat, lon: loc.lon },
        deviceId,
      }),
      getStoreMapSafe(loc, deviceId),
    ]);
    const list = collectNearby(body, storeById, { isKalabarg: true });
    const qTokens = query ? normalize(query).split(' ').filter((t) => t.length > 1) : [];
    const filtered = qTokens.length
      ? list.filter((o) => {
          const normTitle = normalize(o.title);
          return qTokens.every((t) => normTitle.includes(t));
        })
      : list;
    return { offers: filtered, mode: 'kalabarg', hasMore: false };
  }
  const token = session?.access_token;
  if (token) {
    const storeMapPromise = getStoreMapSafe(loc, deviceId);
    try {
      const [body, storeById] = await Promise.all([
        api('/unicorn/v2/cumulative/search/nearby', {
          params: { q: query, lat: loc.lat, lon: loc.lon },
          token,
          deviceId,
        }),
        storeMapPromise,
      ]);
      return { offers: collectNearby(body, storeById), mode: 'text' };
    } catch (err) {
      if (err.status !== 401) throw err;
      const refreshed = await refreshSession(session, deviceId);
      if (refreshed) {
        if (typeof opts.onSessionUpdate === 'function') opts.onSessionUpdate(refreshed);
        const [body, storeById] = await Promise.all([
          api('/unicorn/v2/cumulative/search/nearby', {
            params: { q: query, lat: loc.lat, lon: loc.lon },
            token: refreshed.access_token,
            deviceId,
          }),
          storeMapPromise,
        ]);
        return { offers: collectNearby(body, storeById), mode: 'text' };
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

function toToman(rial) {
  if (rial === null || rial === undefined || rial === '') return null;
  const n = Number(rial);
  return Number.isFinite(n) && n >= 0 ? Math.round(n / 10) : null;
}

function parseDistanceKm(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
}

function etaMinutes(rawEta, caption) {
  const m = String(rawEta || '').match(/^(\d+):(\d+)/);
  if (m) {
    const mins = Number(m[1]) * 60 + Number(m[2]);
    if (mins > 0) return mins;
  }
  const c = String(caption || '');
  const digits = c.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).match(/\d+/);
  return digits ? Number(digits[0]) : null;
}

/** Nearby stores that deliver to the point (open stores only by default). */
export async function stores(loc, session, opts = {}) {
  const body = await api('/opex/v4/stores/nearby', {
    params: { latitude: loc.lat, longitude: loc.lon },
    deviceId: opts.deviceId,
  });
  const rows = body?.data?.stores || [];
  return rows
    .filter((s) => {
      if (!s.storeId || !s.storeName) return false;
      if (opts.includeClosed) return true;
      return s.isServes !== false && !(s.earliestSlot || {}).isClosed;
    })
    .map((s) => {
      const slot = s.earliestSlot || {};
      const fee = toToman(s.deliveryPrice);
      const subParts = [];
      for (const raw of [s.storeCategoryName, s.partnerName]) {
        const clean = String(raw || '').trim();
        if (!clean || /^(fixme|todo|tbd|n\/a|none|null|undefined|-+|\.+)$/i.test(clean)) continue;
        if (!subParts.some((p) => p.toLowerCase() === clean.toLowerCase())) subParts.push(clean);
      }
      return {
        id: String(s.storeId),
        title: String(s.storeName || '').trim(),
        subtitle: subParts.join(' · '),
        image: s.logo || s.logoUrl || '',
        url: `${SITE}/store/${s.storeId}`,
        rating: Number(s.rate) || null,
        open: !slot.isClosed,
        deliveryFee: fee,
        deliveryTime: etaMinutes(s.onDemandEta, slot.caption),
        deliveryTimeText: slot.caption || '',
        minOrder: toToman(s.minimumOrder ?? s.minOrderValue),
        distanceKm: parseDistanceKm(s.distance),
        serviceFee: toToman(s.operationPrice),
        packagingFee: toToman(s.packagingPrice),
        statusMessage: String(s.storeStatusMessage || '').trim(),
        labels: [...new Set((s.storeLabels || []).map((l) => String(l.title || '').trim()).filter(Boolean))].slice(0, 3),
        note: s.isServes === false ? 'به این آدرس سرویس نمی‌دهد' : String(s.storeStatusMessage || '').trim(),
      };
    });
}

function pickOkalaCategory(cats) {
  const list = (cats || []).filter((c) => c && c.latinName);
  return (list.find((c) => c.latinName !== 'kalabarg') || list[0] || {}).latinName || '';
}

function normOkala(text) {
  return String(text || '')
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

/** Categories and products of one Okala store. */
export async function storeContent(params, session, opts = {}) {
  const id = String(params.id || '').trim();
  const loc = params.loc || {};
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 24;
  const deviceId = opts.deviceId;
  const [detailsRes, catsRes] = await Promise.allSettled([
    api('/opex/v2/stores/details', {
      params: { Latitude: loc.lat, longitude: loc.lon, StoreId: id, customerSegments: 'null' },
      deviceId,
    }),
    api('/unicorn/v3/categories/nearby', { params: { sId: id, ch: 'false' }, deviceId }),
  ]);
  const details = detailsRes.status === 'fulfilled' ? detailsRes.value?.data || {} : {};
  if (detailsRes.status === 'rejected' && catsRes.status === 'rejected') throw detailsRes.reason;
  const rawCats = catsRes.status === 'fulfilled' ? catsRes.value?.data?.categories || [] : [];
  const categories = rawCats.filter((c) => c && c.latinName).map((c) => ({ id: c.latinName, title: c.name || c.latinName }));
  const storeName = details.storeName || params.title || '';
  const store = {
    storeId: id,
    storeName,
    distance: details.distance,
    deliveryPrice: details.deliveryPrice ?? details.cost,
    operationPrice: details.operationPrice,
    packagingPrice: details.packagingPrice,
    minimumOrder: details.minimumOrder,
    onDemandEta: details.onDemandEta,
    earliestSlot: details.earliestSlot,
  };
  const query = String(params.query || '').trim();
  let products = [];
  let hasMore = false;
  let selectedCategory = params.category || '';
  if (query) {
    let authSearchSucceeded = false;
    if (session?.access_token) {
      try {
        const body = await api(`/unicorn/v2/search/store/${encodeURIComponent(id)}`, {
          params: { q: query, s: 3 },
          token: session.access_token,
          deviceId,
        });
        products = (body?.data || []).map((p) => mapProduct(p, store)).filter((o) => o && o.inStock);
        authSearchSucceeded = true;
      } catch (err) {
        if (err.status !== 401) throw err;
        const refreshed = await refreshSession(session, deviceId);
        if (refreshed) {
          if (typeof opts.onSessionUpdate === 'function') opts.onSessionUpdate(refreshed);
          const body = await api(`/unicorn/v2/search/store/${encodeURIComponent(id)}`, {
            params: { q: query, s: 3 },
            token: refreshed.access_token,
            deviceId,
          });
          products = (body?.data || []).map((p) => mapProduct(p, store)).filter((o) => o && o.inStock);
          authSearchSucceeded = true;
        }
      }
    }
    if (!authSearchSucceeded) {
      const tokens = normOkala(query).split(' ').filter(Boolean);
      const allSlugs = rawCats.filter((c) => c && c.latinName).map((c) => c.latinName);
      const fallbackSlug = pickOkalaCategory(rawCats);
      const slugs = (params.category ? [params.category] : allSlugs.length ? allSlugs : [fallbackSlug]).filter(Boolean);
      if (slugs.length) {
        const seen = new Set();
        const parts = await mapPool(slugs, 5, async (slug) => {
          const body = await api(`/unicorn/v2/products/store/${encodeURIComponent(id)}`, {
            params: { slug, Sort: 3 },
            deviceId,
          });
          return (body?.data || [])
            .map((p) => mapProduct(p, store))
            .filter((o) => o && o.inStock && tokens.every((t) => normOkala(o.title).includes(t)));
        });
        const failed = parts.filter((r) => r.status === 'rejected');
        if (failed.length && failed.length === parts.length) throw failed[0].reason;
        for (const r of parts) {
          if (r.status !== 'fulfilled') continue;
          for (const o of r.value) {
            const key = o.id || o.url || o.title;
            if (seen.has(key)) continue;
            seen.add(key);
            products.push(o);
          }
        }
      }
      if (params.category) selectedCategory = params.category;
    }
  } else {
    const slug = params.category || pickOkalaCategory(rawCats);
    selectedCategory = slug;
    if (slug) {
      const body = await api(`/unicorn/v2/products/store/${encodeURIComponent(id)}`, {
        params: { slug, Sort: 3 },
        deviceId,
      });
      products = (body?.data || []).map((p) => mapProduct(p, store)).filter((o) => o && o.inStock);
      const start = (page - 1) * pageSize;
      hasMore = start + pageSize < products.length;
      products = products.slice(start, start + pageSize);
    }
  }
  const slot = details.earliestSlot || {};
  return {
    title: storeName,
    categories,
    products,
    hasMore,
    category: selectedCategory,
    supportsAll: false,
    meta: {
      rating: Number(details.rate) || null,
      open: slot.isClosed ? false : true,
      deliveryFee: toToman(details.deliveryPrice ?? details.cost),
      deliveryTime: etaMinutes(details.onDemandEta, slot.caption),
      deliveryTimeText: slot.caption || '',
      minOrder: toToman(details.minimumOrder),
      serviceFee: toToman(details.operationPrice),
      packagingFee: toToman(details.packagingPrice),
      distanceKm: parseDistanceKm(details.distance),
      statusMessage: String(details.storeStatusMessage || '').trim(),
      address: details.storeAddress || '',
      note: [details.storeStatusMessage, ...(details.storeLabels || []).map((l) => l.title).filter(Boolean)].filter(Boolean).join(' · '),
    },
  };
}
