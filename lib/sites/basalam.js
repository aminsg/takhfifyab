import { fetchJson, rawFetch, HttpError } from '../http.js';

const BASE = 'https://services.basalam.com/web/v1/search/product/search';
const EXPLORE_BASE = 'https://services.basalam.com/web/v1/explore/component';
const AUTH = 'https://auth.basalam.com';
const SITE = 'https://basalam.com';
const AMAZING_SECTIONS = [
  'takhfif-toofani-food',
  'takhfif-toofani-drink',
  'takhfif-toofani-sweets-snacks',
  'takhfif-toofani-spice',
];

function headers(session) {
  const h = {
    Origin: SITE,
    Referer: `${SITE}/`,
    'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
  };
  if (session?.access_token) h.Authorization = `Bearer ${session.access_token}`;
  return h;
}

export function normalizeMobile(raw) {
  let digits = String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (digits.startsWith('98')) digits = `0${digits.slice(2)}`;
  else if (digits.startsWith('9')) digits = `0${digits}`;
  if (!/^09\d{9}$/.test(digits)) {
    throw new HttpError('شماره موبایل معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹', 400);
  }
  return digits;
}

async function authPost(path, payload) {
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await rawFetch(`${AUTH}${path}`, {
      method: 'POST',
      headers: { ...headers(), Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new HttpError('مهلت اتصال به باسلام تمام شد؛ دوباره تلاش کنید', 504);
    }
    throw new HttpError('اتصال به باسلام برقرار نشد (اینترنت یا فیلترشکن را بررسی کنید)', 502);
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
    const msg = body?.messages?.[0]?.message || body?.message || `خطای باسلام (HTTP ${res.status})`;
    throw new HttpError(msg, res.status);
  }
  return body || {};
}

/** Find the access/refresh tokens in the login response, wherever the API puts them. */
function findTokens(value, depth = 0, out = {}) {
  if (!value || typeof value !== 'object' || depth > 4) return out;
  for (const [key, val] of Object.entries(value)) {
    if (typeof val === 'string' && val.length > 12) {
      if (!out.access && /^(access_?token|token|jwt|auth_?token)$/i.test(key)) out.access = val;
      if (!out.refresh && /^refresh_?token$/i.test(key)) out.refresh = val;
    } else if (val && typeof val === 'object') {
      findTokens(val, depth + 1, out);
    }
  }
  return out;
}

/** Send the login SMS code to a mobile number. */
export async function requestOtp(mobileRaw) {
  const mobile = normalizeMobile(mobileRaw);
  await authPost('/otp-request', { mobile });
  return { mobile };
}

/** Check the SMS code and return the user tokens. */
export async function verifyOtp(mobileRaw, codeRaw) {
  const mobile = normalizeMobile(mobileRaw);
  const code = String(codeRaw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
  if (!code) throw new HttpError('کد پیامک‌شده را وارد کنید', 400);
  const body = await authPost('/otp-login', { mobile, otp_code: code, client_id: '11' });
  const tokens = findTokens(body);
  if (!tokens.access) throw new HttpError('ورود ناموفق بود. کد را بررسی کنید', 422);
  return { mobile, access_token: tokens.access, refresh_token: tokens.refresh || null };
}

function mapProduct(p, extra = {}) {
  const rial = Number(p?.price || 0);
  if (!rial || rial <= 0) return null;
  const oldRial = Number(p?.primaryPrice || 0);
  const hasDiscount = oldRial > rial;
  const final = Math.round(rial / 10);
  const old = hasDiscount ? Math.round(oldRial / 10) : null;
  const pct = hasDiscount ? Math.round((100 * (oldRial - rial)) / oldRial) : 0;
  const id = String(p.id);
  const rawStock = Number(p?.stock);
  const remainingStock = Number.isFinite(rawStock) && rawStock > 0 ? Math.floor(rawStock) : null;
  const vendorCity = String(p?.vendor?.city?.name || p?.vendor?.owner?.city?.name || '').trim();
  const rawRating = Number(p?.vendor?.rating?.average ?? p?.vendor?.rate ?? 0);
  const vendorRating = Number.isFinite(rawRating) && rawRating > 0 ? Math.round(rawRating * 10) / 10 : null;
  return {
    site: 'basalam',
    siteName: 'باسلام',
    id,
    title: (p.name || '').trim(),
    image: p.photo?.MEDIUM || p.photo?.SMALL || '',
    final,
    old,
    discountPct: pct,
    saving: old ? Math.max(0, old - final) : 0,
    shop: p.vendor?.name ? String(p.vendor.name).trim() : '',
    url: `${SITE}/p/${id}`,
    inStock: p.IsAvailable !== false && p.stock !== 0,
    remainingStock,
    vendorCity,
    vendorRating,
    amazingSection: extra.section || '',
  };
}

const PAGE_SIZE = 48;

async function searchRaw(params, session) {
  const body = await fetchJson(`${BASE}?${new URLSearchParams(params)}`, { headers: headers(session) });
  const rows = body?.products || [];
  const seen = new Map();
  for (const p of rows) {
    const offer = mapProduct(p);
    if (!offer || !offer.inStock || !offer.title || offer.discountPct <= 0) continue;
    const key = `${offer.id}:${offer.shop}`;
    const prev = seen.get(key);
    if (!prev || offer.final < prev.final) seen.set(key, offer);
  }
  return { offers: [...seen.values()], rawCount: rows.length };
}

/** Text search (Basalam is nationwide, so the delivery point is not used). Only discounted items. */
export async function search(query, loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const { offers, rawCount } = await searchRaw({
    q: query,
    sort: 'rank',
    from: String((page - 1) * PAGE_SIZE),
    size: String(PAGE_SIZE),
    'filters.hasDiscount': 'true',
  }, session);
  return { offers, hasMore: rawCount >= PAGE_SIZE };
}

/** Discounted food products (Basalam category 1 = food), biggest discount first. */
export async function deals(loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const { offers, rawCount } = await searchRaw({
    sort: 'discount',
    from: String((page - 1) * PAGE_SIZE),
    size: String(PAGE_SIZE),
    'filters.hasDiscount': 'true',
    'filters.categories': '1',
  }, session);
  return { offers, hasMore: rawCount >= PAGE_SIZE };
}

/** Basalam's "تخفیف توفانی" (amazing) sections for groceries: food, drinks, sweets and spices. */
export async function amazing(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return { offers: [], hasMore: false };
  const requested = typeof opts.section === 'string' ? opts.section.trim() : '';
  const sections = AMAZING_SECTIONS.includes(requested) ? [requested] : AMAZING_SECTIONS;
  const settled = await Promise.allSettled(
    sections.map((section) =>
      fetchJson(`${EXPLORE_BASE}/${section}/0`, {
        method: 'POST',
        headers: { ...headers(session), 'Content-Type': 'application/json' },
        body: JSON.stringify({ size: 24, cursor: null }),
      }).then((val) => ({ section, val })),
    ),
  );
  const seen = new Map();
  let anyOk = false;
  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    anyOk = true;
    const { section, val } = r.value;
    for (const item of val?.items || []) {
      for (const p of item.result || []) {
        const offer = mapProduct(p, { section });
        if (!offer || !offer.inStock || !offer.title || offer.discountPct <= 0) continue;
        const key = `${offer.id}:${offer.shop}`;
        const prev = seen.get(key);
        if (!prev || offer.final < prev.final) seen.set(key, offer);
      }
    }
  }
  if (!anyOk && settled[0]?.reason) throw settled[0].reason;
  return { offers: [...seen.values()], hasMore: false };
}

/** Basalam is a nationwide marketplace; shipping depends on each seller. */
export async function stores(loc, session, opts = {}) {
  return [
    {
      id: 'online',
      title: 'باسلام (بازارگاه سراسری)',
      subtitle: 'فروشندگان سراسر کشور',
      image: '',
      url: SITE,
      rating: null,
      open: true,
      deliveryFee: null,
      deliveryTime: null,
      minOrder: null,
      online: true,
      labels: ['ارسال سراسری'],
      note: 'هزینه و زمان ارسال بستگی به فروشنده دارد و در صفحهٔ کالا نمایش داده می‌شود.',
    },
  ];
}

export async function storeContent(params, session, opts = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const query = String(params.query || '').trim();
  const val = query.length >= 2 ? await search(query, params.loc, session, { page }) : await deals(params.loc, session, { page });
  const offers = Array.isArray(val) ? val : val.offers || [];
  return {
    title: 'باسلام (بازارگاه سراسری)',
    categories: [],
    products: offers,
    hasMore: !!val.hasMore,
    meta: { online: true, open: true, note: 'بازارگاه سراسری با فروشندگان مختلف.' },
  };
}
