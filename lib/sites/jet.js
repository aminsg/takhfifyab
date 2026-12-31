import { fetchJson, rawFetch, HttpError } from '../http.js';

const BASE = 'https://api.digikalajet.ir';
const SITE = 'https://www.digikalajet.com';

// Product results only carry the shop id; shop title and delivery info come from the shop header and are cached.
const shopNames = new Map();
const shopDelivery = new Map();
const SHOP_NAME_TTL = 6 * 60 * 60 * 1000;
const SHOP_DELIVERY_TTL = 3 * 60 * 1000;

function shopDeliveryKey(id, loc) {
  return `${id}:${Number(loc?.lat || 0).toFixed(2)},${Number(loc?.lon || 0).toFixed(2)}`;
}

async function fetchShopInfo(id, loc, session) {
  const now = Date.now();
  const cachedName = shopNames.get(id);
  const dKey = shopDeliveryKey(id, loc);
  const cachedDel = shopDelivery.get(dKey);
  if (
    cachedName && now - cachedName.at < SHOP_NAME_TTL &&
    cachedDel && now - cachedDel.at < SHOP_DELIVERY_TTL
  ) {
    return { title: cachedName.title, deliveryFee: cachedDel.deliveryFee, deliveryTime: cachedDel.deliveryTime, open: cachedDel.open };
  }
  const params = new URLSearchParams({ latitude: String(loc.lat), longitude: String(loc.lon) });
  const body = await fetchJson(`${BASE}/shop/${id}/header/?${params}`, { headers: headers(session), timeout: 10000 });
  const shop = body?.data?.shop || {};
  const title = String(shop.title || '').trim();
  const deliveryFee = tomanJet(shop.delivery?.cost);
  const deliveryTime = Number(shop.delivery?.estimate_time) || null;
  const ws = shop.working_status || {};
  const open = ws.is_open !== undefined || ws.is_closed !== undefined ? ws.is_open !== false && !ws.is_closed : true;
  if (title) shopNames.set(id, { at: now, title });
  if (shopDelivery.size >= 120) {
    const oldest = shopDelivery.keys().next().value;
    shopDelivery.delete(oldest);
  }
  shopDelivery.set(dKey, { at: now, deliveryFee, deliveryTime, open });
  return { title: title || cachedName?.title || '', deliveryFee, deliveryTime, open };
}

/** Replace "فروشگاه <id>" with the real shop name and attach shop delivery fee/ETA. */
async function resolveShopNames(offers, loc, session) {
  const ids = [...new Set(offers.map((o) => o.shopId).filter(Boolean))];
  const infos = new Map();
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      try {
        const info = await fetchShopInfo(id, loc, session);
        if (info) infos.set(id, info);
      } catch {
        /* keep the fallback label */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker));
  for (const offer of offers) {
    const info = infos.get(offer.shopId);
    if (!info) continue;
    if (info.title) offer.shop = info.title;
    if (info.deliveryFee !== null && info.deliveryFee !== undefined) offer.deliveryFee = info.deliveryFee;
    if (info.deliveryTime) offer.deliveryTime = info.deliveryTime;
    if (info.open === false) offer.shopOpen = false;
  }
  return offers.filter((o) => o.shopOpen !== false);
}

function headers(session) {
  const h = { Origin: SITE, Referer: `${SITE}/` };
  if (session?.token) h.Cookie = `token=${session.token}`;
  return h;
}

// Pending OTP logins. The login-register response gives a short-lived token that
// confirm-phone needs together with the SMS code.
const pendingOtp = new Map();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * The login endpoints sit behind a DigiCDN challenge: the first answer is a 307
 * redirect with a `digicdn_cookie`, and the same request must be sent again with
 * that cookie. Node's fetch does not keep cookies between redirects, so follow
 * the redirects here and carry the cookies by hand.
 */
async function postJson(path, payload) {
  const base = headers();
  let cookie = base.Cookie || '';
  try {
    for (let i = 0; i < 5; i++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      let res;
      try {
        res = await rawFetch(`${BASE}${path}`, {
          method: 'POST',
          headers: {
            'User-Agent': UA,
            Accept: 'application/json',
            ...base,
            ...(cookie ? { Cookie: cookie } : {}),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          redirect: 'manual',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      const jar = new Map(cookie.split('; ').filter(Boolean).map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)]));
      const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const line of setCookies) {
        const pair = line.split(';')[0];
        const eq = pair.indexOf('=');
        if (eq > 0) jar.set(pair.slice(0, eq), pair.slice(eq + 1));
      }
      if (jar.size) cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      if (res.status >= 300 && res.status < 400) continue;
      const text = await res.text();
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
      if (!res.ok) throw new HttpError(body?.message || `HTTP ${res.status}`, res.status);
      if (!body) throw new HttpError('پاسخ نامعتبر از سرور جت', 502);
      return body;
    }
    throw new HttpError('اتصال به جت برقرار نشد؛ دوباره تلاش کنید', 502);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new HttpError('مهلت اتصال به جت تمام شد؛ دوباره تلاش کنید', 504);
    }
    throw new HttpError('اتصال به جت برقرار نشد (اینترنت یا فیلترشکن را بررسی کنید)', 502);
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

const OTP_TTL_MS = 10 * 60 * 1000;
function prunePendingOtp() {
  const now = Date.now();
  for (const [k, v] of pendingOtp.entries()) {
    if (now - v.at > OTP_TTL_MS) pendingOtp.delete(k);
  }
}

/** Send the Jet login SMS code to a mobile number. */
export async function requestOtp(mobileRaw) {
  prunePendingOtp();
  const mobile = normalizeMobile(mobileRaw);
  const res = await postJson('/user/login-register/', { phone: mobile });
  const data = res?.data;
  if (!data?.token) throw new HttpError(res?.message || 'جت کد تایید را نفرستاد', 422);
  pendingOtp.set(mobile, { token: data.token, at: Date.now() });
  return { mobile };
}

/** Check the SMS code and return the token that the Jet website keeps in its `token` cookie. */
export async function verifyOtp(mobileRaw, codeRaw) {
  prunePendingOtp();
  const mobile = normalizeMobile(mobileRaw);
  const code = String(codeRaw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (!code) throw new HttpError('کد پیامک‌شده را وارد کنید', 400);
  const entry = pendingOtp.get(mobile);
  if (!entry) throw new HttpError('اول دکمه «دریافت کد پیامکی» را بزنید (یا کد منقضی شده)', 400);
  const res = await postJson('/user/confirm-phone/', { token: entry.token, code, phone: mobile });
  const data = res?.data;
  if (!data?.token) throw new HttpError(res?.message || 'ورود ناموفق بود. کد را بررسی کنید', 422);
  pendingOtp.delete(mobile);
  return { mobile, token: data.token, refresh_token: data.refresh_token || null };
}

function mapProduct(p) {
  const rial = Number(p?.price?.price || 0);
  const discount = Number(p?.price?.discount || 0);
  if (!rial || rial <= 0) return null;
  const finalRial = Math.max(0, rial - discount);
  const pct = Number(p?.price?.discount_percentage) || (discount > 0 ? Math.round((100 * discount) / rial) : 0);
  return {
    site: 'jet',
    siteName: 'دیجی‌کالا جت',
    id: String(p.id),
    title: (p.title || '').trim(),
    image: p.media || '',
    final: Math.round(finalRial / 10),
    old: pct > 0 ? Math.round(rial / 10) : null,
    discountPct: pct,
    saving: Math.round(discount / 10),
    shopId: p.shop?.id ? String(p.shop.id) : '',
    shop: p.shop?.id ? `فروشگاه ${p.shop.id}` : '',
    // Jet product pages live under the shop: /shop/product/<shopId>/<productId>/
    url: p.shop?.id ? `${SITE}/shop/product/${p.shop.id}/${p.id}/` : `${SITE}/product/${p.id}`,
    inStock: p.stock ? p.stock.has_stock !== false : true,
    deliveryFee: null,
    deliveryTime: null,
    isAmazing: Boolean(p?.badges?.is_amazing || p?.badges?.is_dynamic_amazing),
    remainingStock: Number(p?.dynamic_amazing?.remaining_stock) > 0 ? Math.floor(Number(p.dynamic_amazing.remaining_stock)) : null,
    orderLimit: Number(p?.super_coin_basket_limit) > 0 ? Math.floor(Number(p.super_coin_basket_limit)) : null,
  };
}

/**
 * Text search near a point. One page per call (for infinite scroll); keeps in-stock items.
 */
export async function search(query, loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const params = new URLSearchParams({
    latitude: String(loc.lat),
    longitude: String(loc.lon),
    page: String(page),
  });
  if (opts.business) params.set('business', opts.business);
  if (query) params.set('q', query);
  const body = await fetchJson(`${BASE}/products/search/all/?${params}`, { headers: headers(session) });
  const rows = body?.data?.result || [];
  const pager = body?.data?.pager || {};
  const offers = [];
  for (const p of rows) {
    const offer = mapProduct(p);
    if (offer && offer.inStock && offer.title) offers.push(offer);
  }
  await resolveShopNames(offers, loc, session);
  return { offers, hasMore: rows.length > 0 && page < (pager.total_pages || 1) };
}

/**
 * Today's supermarket deals page (dynamic page "enfejarshahrivar"), discounted items only.
 */
export async function deals(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return [];
  const params = new URLSearchParams({
    latitude: String(loc.lat),
    longitude: String(loc.lon),
  });
  const body = await fetchJson(`${BASE}/v1/dynamic-pages/enfejarshahrivar/?${params}`, { headers: headers(session) });
  const seen = new Map();
  for (const comp of body?.data?.components || []) {
    for (const p of comp?.data?.products || []) {
      const offer = mapProduct(p);
      if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
      const key = `${offer.id}:${offer.shop}`;
      const prev = seen.get(key);
      if (!prev || offer.final < prev.final) seen.set(key, offer);
    }
  }
  const offers = await resolveShopNames([...seen.values()], loc, session);
  return offers;
}

/**
 * "Amazing" (شگفت‌انگیز) page products. If the amazing list is empty, today's deals are used instead.
 */
export async function amazing(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return [];
  const params = new URLSearchParams({
    add_cart_source: 'dynamic_amazing_deal_zone_button',
    ch: 'jj',
    latitude: String(loc.lat),
    longitude: String(loc.lon),
  });
  let body = null;
  try {
    body = await fetchJson(`${BASE}/dynamic-amazing/?${params}`, { headers: headers(session) });
  } catch (err) {
    if (err.status !== 466 && err.status !== 400) throw err;
  }
  const seen = new Map();
  for (const p of body?.data?.products || []) {
    const offer = mapProduct(p);
    if (!offer || !offer.inStock || offer.discountPct <= 0) continue;
    const key = `${offer.id}:${offer.shop}`;
    const prev = seen.get(key);
    if (!prev || offer.final < prev.final) seen.set(key, offer);
  }
  if (seen.size) return resolveShopNames([...seen.values()], loc, session);
  return deals(loc, session, opts);
}

function tomanJet(rial) {
  if (rial === null || rial === undefined || rial === '') return null;
  const n = Number(rial);
  return Number.isFinite(n) && n >= 0 ? Math.round(n / 10) : null;
}

/** Digikala Jet shops that deliver to the point (in-range shops only). */
export async function stores(loc, session, opts = {}) {
  const pages = [1, 2, 3];
  const settled = await Promise.allSettled(
    pages.map((page) => {
      const params = new URLSearchParams({
        q: '',
        page: String(page),
        latitude: String(loc.lat),
        longitude: String(loc.lon),
      });
      return fetchJson(`${BASE}/search/shop/?${params}`, { headers: headers(session), timeout: 12000 });
    }),
  );
  if (settled.every((r) => r.status === 'rejected')) throw settled[0].reason;
  const seen = new Set();
  const list = [];
  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    for (const s of r.value?.data?.result || []) {
      if (s.is_in_range === false) continue;
      if (s.status && s.status !== 'active') continue;
      const id = String(s.id || '').trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const ws = s.working_status || {};
      const isOpen = ws.is_open !== false && !ws.is_closed;
      if (!opts.includeClosed && !isOpen) continue;
      const fee = tomanJet(s.delivery?.cost);
      const maxDiscountPct = Number(s.max_discount_percentage) || 0;
      const couponCount = Number(s.coupon_count) || 0;
      list.push({
        id,
        title: String(s.title || '').trim(),
        subtitle: String(s.activity_description || '').trim(),
        image: s.media || '',
        url: `${SITE}/shop/${id}/`,
        rating: Number(s.rating?.rate) || null,
        open: isOpen,
        deliveryFee: fee,
        deliveryTime: Number(s.delivery?.estimate_time) || null,
        minOrder: null,
        maxDiscountPct,
        couponCount,
        labels: [
          s.dynamic_badge,
          maxDiscountPct > 0 ? `تا ${faDigits(maxDiscountPct)}٪ تخفیف` : '',
          couponCount > 0 ? `${faDigits(couponCount)} کوپن فعال` : '',
        ]
          .filter(Boolean)
          .slice(0, 3),
        note: ws.is_closed ? 'فعلاً بسته است' : '',
      });
    }
  }
  return list.filter((s) => s.title);
}

function faDigits(n) {
  return String(n ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** Products of one Jet shop (optionally filtered by search text or category). */
export async function storeContent(params, session, opts = {}) {
  const id = String(params.id || '').trim();
  const loc = params.loc || {};
  const page = Math.max(1, Number(params.page) || 1);
  let path = `${BASE}/products/search/shop/${encodeURIComponent(id)}/`;
  if (params.category) path += `category/${encodeURIComponent(params.category)}/`;
  const sp = new URLSearchParams({
    latitude: String(loc.lat),
    longitude: String(loc.lon),
    page: String(page),
  });
  const query = String(params.query || '').trim();
  if (query) sp.set('q', query);
  const [body, infoRes] = await Promise.all([
    fetchJson(`${path}?${sp}`, { headers: headers(session), timeout: 15000 }),
    fetchShopInfo(id, loc, session).catch(() => null),
  ]);
  const rows = body?.data?.result || [];
  const offers = rows.map(mapProduct).filter((o) => o && o.inStock && o.title);
  const title = String(body?.data?.shop?.title || infoRes?.title || '').trim();
  const deliveryFee = infoRes?.deliveryFee ?? tomanJet(body?.data?.shop?.delivery?.cost);
  const deliveryTime = infoRes?.deliveryTime ?? (Number(body?.data?.shop?.delivery?.estimate_time) || null);
  for (const offer of offers) {
    if (title) offer.shop = title;
    if (deliveryFee !== null && deliveryFee !== undefined) offer.deliveryFee = deliveryFee;
    if (deliveryTime) offer.deliveryTime = deliveryTime;
  }
  let categories = [];
  const extraFilters = [];
  for (const f of body?.data?.filters || []) {
    if (f.key === 'categories' && Array.isArray(f.options)) {
      categories = f.options
        .map((x) => ({ id: String(x.id), title: String(x.title_fa || x.title || '').trim() }))
        .filter((x) => x.id && x.title);
    } else if (f.key && f.title_fa) {
      extraFilters.push({ key: String(f.key), title: String(f.title_fa) });
    }
  }
  const shopWs = body?.data?.shop?.working_status || {};
  const shopOpen = infoRes?.open !== undefined
    ? infoRes.open
    : shopWs.is_open !== undefined || shopWs.is_closed !== undefined
      ? shopWs.is_open !== false && !shopWs.is_closed
      : true;
  const pager = body?.data?.pager || {};
  return {
    title: title || `فروشگاه ${id}`,
    categories,
    extraFilters,
    products: offers,
    hasMore: rows.length > 0 && page < (pager.total_pages || 1),
    category: params.category || '',
    supportsAll: true,
    meta: { open: shopOpen, note: shopOpen ? '' : 'فعلاً بسته است', address: '', deliveryFee, deliveryTime },
  };
}
