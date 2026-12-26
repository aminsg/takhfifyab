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

function mapProduct(p) {
  const price = Number(p?.price || 0);
  const discount = Number(p?.discount || 0);
  const final = Math.max(0, price - discount);
  if (!final) return null;
  const pct = Number(p.discountRatio) || (discount > 0 && price > 0 ? Math.round((100 * discount) / price) : 0);
  const vendorCode = p.vendorCode || '';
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
    shop: p.vendorTitle || '',
    url: vendorCode ? `${SITE}/vendor/${vendorCode}` : SITE,
    inStock: !p.is_out_of_stock,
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
    isPro: 'false',
  });
  const url = `${BASE}/landing/market-party/${loc.lat}/${loc.lon}?${params}`;
  const body = await callWithAuth(url, session, opts);
  const data = body?.data || {};
  const seen = new Map();
  for (const group of ['products', 'personalizedProducts']) {
    for (const p of data?.[group]?.List || []) {
      const offer = mapProduct(p);
      if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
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
  const stock = p.stock === undefined ? 1 : Number(p.stock);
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
