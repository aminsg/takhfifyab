import * as jet from './sites/jet.js';
import * as okala from './sites/okala.js';
import * as snapp from './sites/snapp.js';
import * as basalam from './sites/basalam.js';
import * as digikala from './sites/digikala.js';
import * as snappfood from './sites/snappfood.js';

export const STORE_ADAPTERS = {
  jet: { name: 'دیجی‌کالا جت', mod: jet },
  okala: { name: 'اکالا', mod: okala },
  snapp: { name: 'اسنپ‌مارکت', mod: snapp },
  basalam: { name: 'باسلام', mod: basalam },
  digikala: { name: 'هایپرمارکت دیجی‌کالا', mod: digikala },
  snappfood: { name: 'اسنپ فود', mod: snappfood },
};

const JUNK_TEXT_RE = /^(fixme|todo|tbd|n\/a|none|null|undefined|-+|\.+)$/i;

export function cleanStoreText(raw) {
  const s = String(raw ?? '').trim();
  if (!s || JUNK_TEXT_RE.test(s)) return '';
  return s;
}

export function cleanStoreSubtitle(raw) {
  if (!raw) return '';
  const seen = new Set();
  const parts = [];
  for (const part of String(raw).split(/[·|•]+/)) {
    const clean = cleanStoreText(part);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(clean);
  }
  return parts.join(' · ');
}

export function cleanStoreLabels(list, limit = 4) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = cleanStoreText(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

function friendlyError(err) {
  if (err?.status === 401) return 'نیاز به ورود مجدد حساب کاربری';
  if (err?.status === 403) return 'سایت دسترسی این شبکه را بست (در گوشی داخل ایران بدون واسط کار می‌کند)';
  if (err?.status === 504) return 'مهلت اتصال تمام شد؛ دوباره تلاش کنید';
  if (!err?.status && /fetch failed|ENOTFOUND|ECONN|network/i.test(err?.message || '')) {
    return 'اتصال به سایت برقرار نشد (اینترنت یا فیلترشکن را بررسی کنید)';
  }
  return err?.message || 'خطای ناشناخته';
}

export function storeUrl(site, id) {
  const safe = encodeURIComponent(String(id || ''));
  switch (site) {
    case 'jet':
      return `https://www.digikalajet.com/shop/${safe}/`;
    case 'okala':
      return `https://www.okala.com/store/${safe}`;
    case 'snapp':
      return `https://snapp.market/vendor/${safe}`;
    case 'snappfood':
      return `https://snappfood.ir/restaurant/${safe}`;
    case 'digikala':
      return 'https://www.digikala.com/fresh/';
    case 'basalam':
      return 'https://basalam.com';
    default:
      return '';
  }
}

/**
 * Collect stores for every site x address. Stores that serve several addresses are merged
 * into one group with one entry per address so conditions can be compared.
 */
export async function collectStores({ siteKeys, locs, session = {}, adapters = STORE_ADAPTERS, callOptsFor, includeClosed = false }) {
  const tasks = [];
  for (const key of siteKeys) {
    if (!adapters[key]?.mod?.stores) continue;
    for (const loc of locs) tasks.push({ key, loc });
  }
  const settled = await Promise.allSettled(
    tasks.map(({ key, loc }) => {
      const baseOpts = callOptsFor ? callOptsFor(key) : {};
      return adapters[key].mod.stores(loc, session[key] || undefined, { ...baseOpts, includeClosed });
    }),
  );
  const groups = new Map();
  const errors = [];
  const notes = [];
  const multi = locs.length > 1;
  const addError = (key, loc, err) => {
    const message = friendlyError(err) + (multi ? ` — آدرس: ${loc.label}` : '');
    if (!errors.some((e) => e.site === key && e.message === message)) {
      errors.push({ site: key, siteName: adapters[key].name, message });
    }
  };
  settled.forEach((r, i) => {
    const { key, loc } = tasks[i];
    if (r.status !== 'fulfilled') {
      addError(key, loc, r.reason);
      return;
    }
    const list = Array.isArray(r.value) ? r.value : [];
    for (const store of list) {
      const id = String(store?.id || '').trim();
      const cleanTitle = cleanStoreText(store.title);
      const cleanSubtitle = cleanStoreSubtitle(store.subtitle);
      const cleanLabels = cleanStoreLabels(store.labels, 4);
      const cleanNote = cleanStoreText(store.note);
      const rawCoupons = Array.isArray(store.coupons)
        ? store.coupons.map((c) => (typeof c === 'string' ? c : c?.title || c?.label || c?.code || '')).filter(Boolean)
        : [];
      const cleanCoupons = cleanStoreLabels(rawCoupons, 6);
      const bestCoupon = cleanStoreText(store.bestCoupon) || cleanCoupons[0] || '';
      const maxDiscountPct = Math.max(0, Number(store.maxDiscountPct ?? store.discountPct) || 0);
      const couponCount = Math.max(cleanCoupons.length, Number(store.couponCount) || 0);
      const statusMessage = cleanStoreText(store.statusMessage);
      const reopeningTime = cleanStoreText(store.reopeningTime);
      const deliveryDisc = Math.max(0, Number(store.deliveryDiscount) || 0);
      const isPro = Boolean(store.isPro);
      const preorder = Boolean(store.preorder);
      const isOpen = store.open !== false;
      if (!id || !cleanTitle) continue;
      if (!includeClosed && !isOpen) continue;
      const groupKey = `${key}:${id}`;
      let group = groups.get(groupKey);
      if (!group) {
        group = {
          key: groupKey,
          site: key,
          siteName: adapters[key].name,
          id,
          title: cleanTitle,
          subtitle: cleanSubtitle,
          image: store.image || '',
          url: store.url || storeUrl(key, id),
          rating: store.rating || null,
          online: !!store.online,
          isPro,
          maxDiscountPct,
          couponCount,
          coupons: cleanCoupons,
          bestCoupon,
          labels: cleanLabels,
          locations: [],
        };
        groups.set(groupKey, group);
      } else {
        if (!group.image && store.image) group.image = store.image;
        if (!group.rating && store.rating) group.rating = store.rating;
        if (!group.subtitle && cleanSubtitle) group.subtitle = cleanSubtitle;
        if (store.online) group.online = true;
        if (isPro) group.isPro = true;
        if (maxDiscountPct > (group.maxDiscountPct || 0)) group.maxDiscountPct = maxDiscountPct;
        group.coupons = cleanStoreLabels([...(group.coupons || []), ...cleanCoupons], 6);
        group.couponCount = Math.max(group.couponCount || 0, couponCount, group.coupons.length);
        if (!group.bestCoupon && bestCoupon) group.bestCoupon = bestCoupon;
        group.labels = cleanStoreLabels([...group.labels, ...cleanLabels], 4);
      }
      group.locations.push({
        addressId: loc.id || '',
        addressLabel: loc.label || '',
        open: isOpen,
        preorder,
        reopeningTime,
        deliveryFee: store.deliveryFee ?? null,
        deliveryDiscount: deliveryDisc,
        deliveryTime: store.deliveryTime ?? null,
        deliveryTimeText: cleanStoreText(store.deliveryTimeText),
        minOrder: store.minOrder ?? null,
        distanceKm: store.distanceKm ?? null,
        serviceFee: store.serviceFee ?? null,
        packagingFee: store.packagingFee ?? null,
        maxDiscountPct,
        couponCount,
        coupons: cleanCoupons,
        bestCoupon,
        isPro,
        statusMessage,
        note: cleanNote,
      });
    }
  });
  const stores = [...groups.values()].filter((g) => includeClosed || g.locations.some((l) => l.open !== false));
  return { stores, errors, notes };
}

/** Categories and products of one store at a specific address. */
export async function getStoreContent({
  site,
  id,
  address,
  query = '',
  category = '',
  page = 1,
  session = {},
  adapters = STORE_ADAPTERS,
  callOptsFor,
}) {
  const adapter = adapters[site];
  if (!adapter?.mod?.storeContent) {
    const err = new Error('این فروشگاه قابل مرور نیست');
    err.status = 404;
    throw err;
  }
  const raw = await adapter.mod.storeContent(
    { id, loc: address, query, category, page },
    session[site] || undefined,
    callOptsFor ? callOptsFor(site) : {},
  );
  const products = (raw.products || []).map((o) => ({
    ...o,
    site: o.site || site,
    siteName: o.siteName || adapter.name,
  }));
  return {
    store: {
      key: `${site}:${id}`,
      site,
      siteName: adapter.name,
      id,
      title: raw.title || '',
      url: storeUrl(site, id),
      online: !!raw.meta?.online,
    },
    address: { id: address?.id || '', label: address?.label || '' },
    categories: raw.categories || [],
    category: raw.category || '',
    supportsAll: !!raw.supportsAll,
    products,
    meta: raw.meta || {},
    page: Math.max(1, Number(page) || 1),
    hasMore: !!raw.hasMore,
  };
}
