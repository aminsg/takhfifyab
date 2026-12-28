import { HttpError, rawFetch } from '../http.js';

const API = 'https://api.digikala.com';
const SITE = 'https://www.digikala.com';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Shared CDN cookie snapshot; each request clones into its own Map to avoid concurrent mutation races.
const sharedCookies = new Map();

function baseHeaders() {
  return {
    'User-Agent': UA,
    Accept: 'application/json',
    'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
    Origin: SITE,
    Referer: `${SITE}/`,
    'x-web-client': 'desktop',
    'x-web-client-id': 'web',
  };
}

function mergeCookiesInto(target, header) {
  const pairs = String(header || '')
    .split(/,(?=[^;,]+=)/)
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c.includes('='));
  for (const p of pairs) {
    const eq = p.indexOf('=');
    const k = p.slice(0, eq);
    target.set(k, p);
    sharedCookies.set(k, p);
  }
}

async function getJson(path, params = {}) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  let currentUrl = url;
  const localCookies = new Map(sharedCookies);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const headers = baseHeaders();
      if (localCookies.size) headers.Cookie = [...localCookies.values()].join('; ');
      const res = await rawFetch(currentUrl, { headers, redirect: 'manual', signal: controller.signal });
      const setCookie =
        typeof res.headers.getSetCookie === 'function'
          ? res.headers.getSetCookie().join(', ')
          : res.headers.get('set-cookie');
      if (setCookie) mergeCookiesInto(localCookies, setCookie);
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        await res.arrayBuffer().catch(() => {});
        try {
          const next = new URL(location, currentUrl);
          if (next.protocol === 'https:' && /(^|\.)digikala\.com$/i.test(next.hostname)) {
            currentUrl = next;
          }
        } catch {
          /* keep currentUrl for same-URL cookie challenge */
        }
        continue;
      }
      const text = await res.text();
      if (!res.ok) throw new HttpError(`HTTP ${res.status}: ${text.slice(0, 160)}`, res.status);
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        throw new HttpError(`پاسخ نامعتبر از سرور (HTTP ${res.status})`, res.status);
      }
      if (body && typeof body === 'object' && body.status && body.status !== 200) {
        throw new HttpError(body.message || `خطای دیجی‌کالا (${body.status})`, body.status);
      }
      return body;
    }
    throw new HttpError('دیجی‌کالا پاسخ نداد', 502);
  } catch (err) {
    if (err.name === 'AbortError') throw new HttpError('مهلت اتصال به سایت تمام شد', 504);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

const ALLOWED_SORTS = new Set([4, 7, 20, 21, 22, 23, 25]);

function resolveSort(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && ALLOWED_SORTS.has(n) ? n : fallback;
}

function mapProduct(p) {
  const price = p?.default_variant?.price || p?.price || null;
  const selling = Number(price?.selling_price || 0);
  if (!selling || selling <= 0 || p?.status !== 'marketable') return null;
  const final = Math.round(selling / 10);
  const pct = Number(price.discount_percent) || 0;
  const rrp = Number(price.rrp_price || 0);
  const hasDiscount = pct > 0 && rrp > selling;
  const old = hasDiscount ? Math.round(rrp / 10) : null;
  const id = String(p.id);
  const uri = p?.url?.uri || `/product/dkp-${id}/`;
  const rawQty = Number(p?.default_variant?.stock?.quantity);
  const remainingStock = Number.isFinite(rawQty) && rawQty > 0 ? Math.floor(rawQty) : null;
  return {
    site: 'digikala',
    siteName: 'هایپرمارکت دیجی‌کالا',
    id,
    title: (p.title_fa || '').trim(),
    image: p?.images?.main?.url?.[0] || p?.images?.main?.webp_url?.[0] || '',
    final,
    old,
    discountPct: hasDiscount ? pct : 0,
    saving: old ? Math.max(0, old - final) : 0,
    shop: p?.default_variant?.seller?.title || '',
    url: uri.startsWith('http') ? uri : `${SITE}${uri.startsWith('/') ? '' : '/'}${uri}`,
    inStock: true,
    remainingStock,
  };
}

function collect(products) {
  const seen = new Map();
  for (const p of products) {
    const offer = mapProduct(p);
    if (!offer || !offer.inStock || !offer.title) continue;
    const key = `${offer.id}:${offer.shop}`;
    const prev = seen.get(key);
    if (!prev || offer.final < prev.final) seen.set(key, offer);
  }
  return [...seen.values()];
}

/**
 * Text search in Digikala Supermarket (Fresh). One page per call (for infinite scroll).
 */
export async function search(query, loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const body = await getJson('/fresh/v1/search/', {
    q: query,
    page,
    sort: resolveSort(opts.sort, 22),
    has_selling_stock: 1,
  });
  const rows = body?.data?.products || [];
  const pager = body?.data?.pager || {};
  return {
    offers: collect(rows),
    hasMore: rows.length > 0 && page < (pager.total_pages || 1),
  };
}

/**
 * Today's Supermarket "شگفت‌انگیز" offers (incredible offers), biggest discount first.
 */
export async function deals(loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const body = await getJson('/fresh/v1/incredible-offers/products/', {
    page,
    sort: resolveSort(opts.sort, 7),
    has_selling_stock: 1,
  });
  const rows = body?.data?.products || [];
  const pager = body?.data?.pager || {};
  return {
    offers: collect(rows).filter((o) => o.discountPct > 0),
    hasMore: rows.length > 0 && page < (pager.total_pages || 1),
  };
}

/** The supermarket's high-discount offers are the same incredible offers list. */
export async function amazing(loc, session, opts = {}) {
  return deals(loc, session, opts);
}

/** Autocomplete keywords from Digikala (used for search suggestions). */
export async function autocomplete(query) {
  const body = await getJson('/discovery/api/v2/autocomplete', { q: query });
  const items = body?.data?.auto_complete || [];
  return items.map((k) => String(k.title || '').trim()).filter(Boolean);
}

/** Digikala Hypermarket is an online store that ships nationwide. */
export async function stores(loc, session, opts = {}) {
  return [
    {
      id: 'online',
      title: 'هایپرمارکت دیجی‌کالا (آنلاین)',
      subtitle: 'فروشگاه اینترنتی — ارسال به سراسر کشور',
      image: '',
      url: SITE + '/fresh/',
      rating: null,
      open: true,
      deliveryFee: null,
      deliveryTime: null,
      minOrder: null,
      online: true,
      labels: ['آنلاین'],
      note: 'هزینه و زمان ارسال بر اساس شهر در صفحهٔ سبد نمایش داده می‌شود.',
    },
  ];
}

export async function storeContent(params, session, opts = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const query = String(params.query || '').trim();
  const val = query.length >= 2 ? await search(query, params.loc, session, { page }) : await deals(params.loc, session, { page });
  const offers = Array.isArray(val) ? val : val.offers || [];
  return {
    title: 'هایپرمارکت دیجی‌کالا (آنلاین)',
    categories: [],
    products: offers,
    hasMore: !!val.hasMore,
    meta: { online: true, open: true, note: 'فروشگاه اینترنتی سراسری؛ جستجو برای دیدن کالاهای بیشتر.' },
  };
}
