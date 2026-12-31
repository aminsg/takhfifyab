import { fetchJson, rawFetch, HttpError } from '../http.js';

const BASE = 'https://svc.snapp.market';
const SITE = 'https://snapp.market';
const COMMON = { client: 'PWA', deviceType: 'PWA', appVersion: '1.403.1' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

let tokenCache = null; // { token, expiresAt }
let fallbackDeviceUid = null;

function resolveDeviceUid(deviceId) {
  if (deviceId) return deviceId;
  if (!fallbackDeviceUid) fallbackDeviceUid = crypto.randomUUID();
  return fallbackDeviceUid;
}

function headers(token) {
  const h = { Origin: SITE, Referer: `${SITE}/`, 'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function parseDeliveryFee(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseDistanceKm(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round((n / 1000) * 10) / 10 : null;
}

async function getToken(force = false, deviceId) {
  if (!force && tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const qs = new URLSearchParams(COMMON);
  const body = await fetchJson(`${BASE}/oauth2/default/token?${qs}`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: {
        device_uid: resolveDeviceUid(deviceId),
        client_id: 'snappfood_pwa',
        client_secret: 'snappfood_pwa_secret',
        grant_type: 'client_credentials',
        scope: 'mobile_v2 mobile_v1 webview',
      },
    }),
  });
  const token = body?.data?.access_token;
  if (!token) throw new HttpError('اسنپ‌مارکت توکن دسترسی نداد', 502);
  tokenCache = { token, expiresAt: Date.now() + 6 * 3600 * 1000 };
  return token;
}

export async function refreshSession(session, deviceId) {
  if (!session?.refresh_token) return null;
  try {
    const qs = new URLSearchParams(COMMON);
    const body = await fetchJson(`${BASE}/oauth2/default/token?${qs}`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          device_uid: resolveDeviceUid(deviceId),
          client_id: 'snappfood_pwa',
          client_secret: 'snappfood_pwa_secret',
          grant_type: 'refresh_token',
          refresh_token: session.refresh_token,
          scope: 'mobile_v2 mobile_v1 webview',
        },
      }),
    });
    const access = body?.data?.access_token;
    if (!access) return null;
    return {
      mobile: session.mobile || '',
      access_token: String(access),
      refresh_token: body?.data?.refresh_token || session.refresh_token,
    };
  } catch {
    return null;
  }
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

/** Form POST used by the login endpoints; returns the parsed JSON body. */
async function postForm(path, form) {
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await rawFetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'User-Agent': UA,
        Accept: 'application/json',
        ...headers(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new HttpError('مهلت اتصال به اسنپ‌مارکت تمام شد؛ دوباره تلاش کنید', 504);
    }
    throw new HttpError('اتصال به اسنپ‌مارکت برقرار نشد (اینترنت یا فیلترشکن را بررسی کنید)', 502);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new HttpError(body?.error?.message || body?.message || `خطای اسنپ‌مارکت (HTTP ${res.status})`, res.status);
  }
  return body || {};
}

/** Send the login SMS code to a mobile number. */
export async function requestOtp(mobileRaw) {
  const mobile = normalizeMobile(mobileRaw);
  const qs = new URLSearchParams(COMMON);
  const form = new URLSearchParams({ captcha: '', cellphone: mobile, optionalLoginToken: 'true' });
  const body = await postForm(`/mobile/v4/user/loginMobileWithNoPass?${qs}`, form);
  if (body?.status !== true) {
    throw new HttpError(body?.error?.message || body?.message || 'اسنپ‌مارکت کد تایید را نفرستاد', 422);
  }
  return { mobile };
}

/** Check the SMS code and return the user tokens. */
export async function verifyOtp(mobileRaw, codeRaw, opts = {}) {
  const mobile = normalizeMobile(mobileRaw);
  const code = String(codeRaw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (!code) throw new HttpError('کد پیامک‌شده را وارد کنید', 400);
  const qs = new URLSearchParams({ ...COMMON, UDID: resolveDeviceUid(opts.deviceId) });
  const form = new URLSearchParams({ cellphone: mobile, code });
  const body = await postForm(`/mobile/v2/user/loginMobileWithToken?${qs}`, form);
  const tokens = body?.data?.oauth2_token || body?.data?.oauth2Token;
  const access = tokens?.access_token || tokens?.accessToken;
  if (body?.status !== true || !access) {
    throw new HttpError(body?.error?.message || body?.message || 'ورود ناموفق بود. کد را بررسی کنید', 422);
  }
  return { mobile, access_token: String(access), refresh_token: tokens?.refresh_token || tokens?.refreshToken || null };
}

/** Use the logged-in user's token (auto-refresh on 401), falling back to the anonymous token. */
async function callWithAuth(url, session, opts = {}) {
  const userToken = session?.access_token;
  if (userToken) {
    try {
      return await fetchJson(url, { headers: headers(userToken) });
    } catch (err) {
      if (err.status !== 401) throw err;
      const refreshed = await refreshSession(session, opts.deviceId);
      if (refreshed) {
        if (typeof opts.onSessionUpdate === 'function') opts.onSessionUpdate(refreshed);
        return fetchJson(url, { headers: headers(refreshed.access_token) });
      }
    }
  }
  try {
    return await fetchJson(url, { headers: headers(await getToken(false, opts.deviceId)) });
  } catch (err) {
    if (err.status !== 401) throw err;
    return fetchJson(url, { headers: headers(await getToken(true, opts.deviceId)) });
  }
}

const vendorDeliveryCache = new Map();
const VENDOR_DELIVERY_TTL = 3 * 60 * 1000;

async function getVendorDeliveryMap(loc, session, opts = {}) {
  const key = `${Number(loc?.lat || 0).toFixed(3)},${Number(loc?.lon || 0).toFixed(3)}`;
  const cached = vendorDeliveryCache.get(key);
  if (cached && Date.now() - cached.at < VENDOR_DELIVERY_TTL) return cached.data;
  try {
    const list = await stores(loc, session, opts);
    const byId = new Map();
    const byTitle = new Map();
    for (const s of list) {
      const info = {
        deliveryFee: s.deliveryFee,
        deliveryTime: s.deliveryTime,
        minOrder: s.minOrder ?? null,
        coupons: s.coupons || [],
        isPro: Boolean(s.isPro),
      };
      if (s.id) byId.set(s.id, info);
      if (s.title) byTitle.set(s.title.trim(), info);
    }
    const data = { byId, byTitle };
    if (vendorDeliveryCache.size >= 30) {
      const oldest = vendorDeliveryCache.keys().next().value;
      vendorDeliveryCache.delete(oldest);
    }
    vendorDeliveryCache.set(key, { at: Date.now(), data });
    return data;
  } catch {
    return { byId: new Map(), byTitle: new Map() };
  }
}

function mapProduct(p, vendorMap = null, extra = {}) {
  const price = Number(p?.price || 0);
  const discount = Number(p?.discount || 0);
  const final = Math.max(0, price - discount);
  if (!final) return null;
  const pct = Number(p.discountRatio) || (discount > 0 && price > 0 ? Math.round((100 * discount) / price) : 0);
  const vendorCode = p.vendorCode || '';
  const shopTitle = (p.vendorTitle || '').trim();
  const matched =
    (vendorCode && vendorMap?.byId?.get(vendorCode)) ||
    (shopTitle && vendorMap?.byTitle?.get(shopTitle)) ||
    null;
  const fee = parseDeliveryFee(p.deliveryFee ?? p.delivery_fee ?? matched?.deliveryFee);
  const time = Number(p.deliveryTime ?? p.delivery_time ?? matched?.deliveryTime) || null;
  const stockNum = p.stock !== undefined && p.stock !== null && p.stock !== '' ? Number(p.stock) : NaN;
  const capNum = Number(p.capacity ?? p.max_order_count ?? p.maxOrderCount);
  return {
    site: 'snapp',
    siteName: 'اسنپ‌مارکت',
    id: String(p.productVariationId || p.id || ''),
    title: (p.title || p.productVariationTitle || '').trim(),
    image: p.image || p.main_image || '',
    final,
    old: pct > 0 ? price : null,
    discountPct: pct,
    saving: Math.max(0, discount),
    shop: shopTitle,
    url: vendorCode ? `${SITE}/vendor/${vendorCode}` : SITE,
    inStock: !p.is_out_of_stock,
    deliveryFee: fee,
    deliveryTime: time,
    minOrder: matched?.minOrder ?? null,
    coupons: matched?.coupons || [],
    isPro: Boolean(matched?.isPro || p.is_pro),
    isPersonalized: Boolean(extra?.isPersonalized),
    isAmazing: true,
    remainingStock: Number.isFinite(stockNum) && stockNum > 0 ? Math.floor(stockNum) : null,
    orderLimit: Number.isFinite(capNum) && capNum > 0 ? capNum : null,
  };
}

/**
 * "Market party" flash deals near the point, biggest discount first.
 */
export async function deals(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return [];
  const params = new URLSearchParams({
    ...COMMON,
    deal_type: 'supermarket',
    isPro: opts.isPro ? 'true' : 'false',
  });
  const url = `${BASE}/landing/market-party/${loc.lat}/${loc.lon}?${params}`;
  const [body, vendorMap] = await Promise.all([
    callWithAuth(url, session, opts),
    getVendorDeliveryMap(loc, session, opts),
  ]);
  const data = body?.data || {};
  const seen = new Map();
  for (const group of ['products', 'personalizedProducts']) {
    const isPersonalized = group === 'personalizedProducts';
    for (const p of data?.[group]?.List || []) {
      const offer = mapProduct(p, vendorMap, { isPersonalized });
      if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
      else if (isPersonalized && prev) prev.isPersonalized = true;
    }
  }
  return [...seen.values()];
}

/** Snapp Market's flash deals ("حراج") are its highest-discount section. */
export async function amazing(loc, session, opts = {}) {
  return deals(loc, session, opts);
}

function mapSearchProduct(p, store) {
  const price = Number(p?.price || 0);
  const discount = Number(p?.discount || 0);
  const final = Math.max(0, price - discount);
  if (!final) return null;
  const pct = Number(p.discountRatio) || (discount > 0 && price > 0 ? Math.round((100 * discount) / price) : 0);
  const stockNum = p.stock !== undefined && p.stock !== null && p.stock !== '' ? Number(p.stock) : NaN;
  const stock = Number.isFinite(stockNum) ? stockNum : 1;
  const capNum = Number(p.capacity ?? p.max_order_count ?? p.maxOrderCount);
  return {
    site: 'snapp',
    siteName: 'اسنپ‌مارکت',
    id: String(p.product_variation_id || p.id || ''),
    title: (p.title || '').trim(),
    image: p.images?.[0]?.main || p.images?.[0]?.thumb || '',
    final,
    old: pct > 0 ? price : null,
    discountPct: pct,
    saving: Math.max(0, discount),
    shop: store?.title || '',
    url: store?.code ? `${SITE}/vendor/${store.code}` : SITE,
    inStock: stock > 0 && !p.is_out_of_stock,
    deliveryFee: parseDeliveryFee(store?.deliveryFee ?? store?.delivery_fee),
    deliveryTime: Number(store?.deliveryTime) || null,
    minOrder: Number(store?.minimumOrderValue ?? store?.minOrder) || null,
    coupons: Array.isArray(store?.coupons) ? store.coupons : [],
    isPro: Boolean(store?.isPro || store?.is_pro),
    isAmazing: Boolean(p.is_amazing || p.isAmazing),
    remainingStock: Number.isFinite(stockNum) && stockNum > 0 ? Math.floor(stockNum) : null,
    orderLimit: Number.isFinite(capNum) && capNum > 0 ? capNum : null,
  };
}

/**
 * Text search across open Snapp Market stores that deliver to the point (one page of stores per call).
 */
export async function search(query, loc, session, opts = {}) {
  const logicalPage = Math.max(1, Number(opts.page) || 1);
  const page = logicalPage - 1;
  const size = 12;
  const params = new URLSearchParams({
    ...COMMON,
    query,
    lat: String(loc.lat),
    long: String(loc.lon),
    superType: '[4]',
    new_search: '1',
    page: String(page),
    size: String(size),
  });
  const url = `${BASE}/mobile/v3/search?${params}`;
  const body = await callWithAuth(url, session, opts);
  const vpv = body?.data?.vendor_product_variations || {};
  const items = vpv.items || [];
  const seen = new Map();
  for (const store of items) {
    if (!store.is_open || store.deliver === false || store.does_deliver === false) continue;
    for (const p of store.products || []) {
      const offer = mapSearchProduct(p, store);
      if (!offer || !offer.inStock || !offer.title) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
    }
  }
  const totalVendor = Number(vpv.total_vendor || 0);
  return {
    offers: [...seen.values()],
    hasMore: items.length > 0 && (page + 1) * size < totalVendor,
  };
}

function starSnapp(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round((n > 5 ? n / 2 : n) * 10) / 10;
}

function cleanSnappText(v) {
  const s = String(v || '').trim();
  return !s || /^(fixme|todo|tbd|n\/a|none|null|undefined|-+|\.+)$/i.test(s) ? '' : s;
}

function mapVendorRow(d) {
  const fee = parseDeliveryFee(d.deliveryFee ?? d.delivery_fee);
  const time = Number(d.deliveryTime ?? d.delivery_time) || null;
  const minOrder = Number(d.minimumOrderValue ?? d.minOrder) || null;
  const area = cleanSnappText(d.area);
  const subParts = [area, d.is_pro ? 'فروشگاه پرو' : ''].filter(Boolean);
  const coupons = [...new Set((d.coupons || []).map((c) => cleanSnappText(c.title)).filter(Boolean))];
  return {
    id: String(d.code || d.vendorCode || '').trim(),
    title: cleanSnappText(d.title || d.vendorTitle),
    subtitle: [...new Set(subParts)].join(' · '),
    image: d.logo || d.logoUrl || d.media || '',
    url: d.code ? `${SITE}/vendor/${d.code}` : SITE,
    rating: starSnapp(d.rating),
    open: d.isOpen !== false && d.is_open !== false,
    deliveryFee: fee,
    deliveryTime: time,
    minOrder,
    distanceKm: parseDistanceKm(d.distance),
    isPro: Boolean(d.is_pro),
    maxDiscountPct: Number(d.max_discount_percentage ?? d.discountValueForView) || 0,
    coupons: coupons.slice(0, 5),
    couponCount: coupons.length,
    labels: coupons.slice(0, 3),
    note: d.is_pro ? 'فروشگاه پرو' : '',
  };
}

/** Stores delivering to the point, with delivery fee, ETA and minimum order. */
export async function stores(loc, session, opts = {}) {
  const params = new URLSearchParams({
    ...COMMON,
    lat: String(loc.lat),
    long: String(loc.lon),
    sort: 'lowest_delivery_price',
    page: '0',
    page_size: '50',
    is_home: 'false',
    page_type: 'vendor_list',
    'extra-filter[vendor_collection]': '-1',
  });
  const body = await callWithAuth(`${BASE}/express-vendor/general/vendors-list?${params}`, session, opts);
  const rows = (body?.data?.finalResult || [])
    .filter((item) => item?.type === 'VENDOR' && item.data)
    .map((item) => item.data);
  return rows
    .map(mapVendorRow)
    .filter((s) => s.id && s.title && (opts.includeClosed || s.open !== false));
}

function normSnapp(text) {
  return String(text || '')
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

/** Categories and products of one Snapp Market store. */
export async function storeContent(params, session, opts = {}) {
  const id = String(params.id || '').trim();
  const loc = params.loc || {};
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 20;
  const base = { ...COMMON, lat: String(loc.lat), long: String(loc.lon) };
  const [infoRes, catsRes] = await Promise.allSettled([
    callWithAuth(`${BASE}/express-home/vendor/${encodeURIComponent(id)}?${new URLSearchParams({ ...base, variable: id })}`, session, opts),
    callWithAuth(`${BASE}/mobile/search/categories?${new URLSearchParams({ ...base, vendorCode: id })}`, session, opts),
  ]);
  if (infoRes.status === 'rejected' && catsRes.status === 'rejected') throw infoRes.reason;
  const info = infoRes.status === 'fulfilled' ? infoRes.value || {} : {};
  const vendor = info.vendorInfo || info.data?.vendorInfo || {};
  const delivery = vendor.deliveryData || info.deliveryData || {};
  const catsRaw = catsRes.status === 'fulfilled' ? catsRes.value?.items || catsRes.value?.data?.items || [] : [];
  const categories = catsRaw
    .filter((c) => c && c.id !== undefined && c.id !== null && c.title)
    .map((c) => ({ id: String(c.id), title: String(c.title) }));
  const storeTitle = String(vendor.title || params.title || '').trim();
  const storeFee = parseDeliveryFee(delivery.deliveryFee ?? vendor.deliveryFee ?? vendor.delivery_fee);
  const storeTime =
    Number(delivery.deliveryTime ?? vendor.deliveryTime) ||
    Number(delivery.detail?.driveTime) ||
    Number(delivery.pickupDetail?.drive_time) ||
    Number(delivery.expressVendorDeliveryDetail?.drive_time) ||
    null;
  const storeForMap = { code: id, title: storeTitle, deliveryFee: storeFee, deliveryTime: storeTime };
  const query = String(params.query || '').trim();
  let products = [];
  let hasMore = false;
  let selectedCategory = '';
  if (query) {
    const p = new URLSearchParams({ ...base, vendorCode: id, query, page: String(page - 1), page_size: String(pageSize), size: String(pageSize) });
    let body = null;
    try {
      body = await callWithAuth(`${BASE}/mobile/v2/product-variation/search?${p}`, session, opts);
    } catch (err) {
      if (err.status !== 204) throw err;
    }
    const rows = body?.data?.result || [];
    products = rows.map((item) => mapSearchProduct(item, storeForMap)).filter((o) => o && o.inStock && o.title);
    hasMore = rows.length > 0 && page * pageSize < Number(body?.data?.total || 0);
  } else {
    const category = params.category || (categories.find((c) => c.id !== '99999999') || categories[0] || {}).id || '';
    selectedCategory = category;
    if (category) {
      const p = new URLSearchParams({ ...base, vendor_code: id, category_id: category, page: String(page - 1), size: String(pageSize) });
      let body = null;
      try {
        body = await callWithAuth(`${BASE}/express-search/product-list/vendor?${p}`, session, opts);
      } catch (err) {
        if (err.status !== 204) throw err;
      }
      const rows = (body?.data?.finalResult || []).map((x) => x?.data).filter(Boolean);
      products = rows.map((item) => mapSearchProduct(item, storeForMap)).filter((o) => o && o.inStock && o.title);
      hasMore = page * pageSize < Number(body?.data?.count || 0);
    }
  }
  return {
    title: storeTitle,
    categories,
    products,
    hasMore,
    category: selectedCategory,
    supportsAll: false,
    meta: {
      rating: starSnapp(vendor.rating),
      open: vendor.isOpen !== false && vendor.is_open !== false,
      deliveryFee: storeFee,
      deliveryTime: storeTime,
      minOrder: Number(vendor.minimumOrderValue ?? vendor.minOrder) || null,
      distanceKm: parseDistanceKm(delivery.distance),
      isPro: Boolean(vendor.is_pro),
      coupons: [...new Set((vendor.coupons || []).map((c) => cleanSnappText(c.title)).filter(Boolean))].slice(0, 5),
      address: vendor.address || '',
      note: [vendor.vendorStateText, vendor.area].filter(Boolean).join(' · '),
    },
  };
}
