import { fetchJson, HttpError } from '../http.js';

const FOOD = 'https://snappfood.ir';
const APIGW = 'https://apigw.snappfood.ir';
const SITE = 'https://snappfood.ir';
const COMMON = { optionalClient: 'PWA', client: 'PWA', deviceType: 'PWA', appVersion: '6.0.0' };
const FOOD_PARTY_LIST = 23;

function headers() {
  return {
    Origin: SITE,
    Referer: `${SITE}/`,
    'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
  };
}

async function foodJson(url, params, opts = {}) {
  const target = new URL(url);
  for (const [k, v] of Object.entries({ ...COMMON, ...(params || {}) })) {
    if (v !== undefined && v !== null) target.searchParams.set(k, String(v));
  }
  try {
    return await fetchJson(target.toString(), { headers: headers(), timeout: opts.timeout || 15000 });
  } catch (err) {
    if (err.status === 403) {
      throw new HttpError('اسنپ فود دسترسی این شبکه را بست (در گوشی داخل ایران بدون واسط کار می‌کند)', 403);
    }
    if (err.status === 401) return { success: false, data: null };
    throw err;
  }
}

function toman(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

function deliveryFee(v) {
  if (!v || typeof v !== 'object') return null;
  const raw = v.isDeliveryFeeHasDiscount ? v.deliveryFeeAfterDiscount : (v.deliveryFee ?? v.delivery_fee);
  return raw === null || raw === undefined || raw === '' ? null : toman(raw);
}

function deliveryDiscount(v) {
  if (!v || typeof v !== 'object') return 0;
  if (v.isDeliveryFeeHasDiscount) {
    const orig = toman(v.deliveryFee ?? v.delivery_fee);
    const after = toman(v.deliveryFeeAfterDiscount);
    if (orig !== null && after !== null && orig > after) return orig - after;
  }
  const rawDisc = toman(v.deliveryDiscount ?? v.delivery_discount);
  return rawDisc && rawDisc > 0 ? rawDisc : 0;
}

function parseStock(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function stars(rating10) {
  const n = Number(rating10);
  return Number.isFinite(n) && n > 0 ? Math.round((n / 2) * 10) / 10 : null;
}

function vendorUrl(code) {
  return code ? `${SITE}/restaurant/${encodeURIComponent(code)}` : SITE;
}

function mapItem(item, vendorOverride) {
  const vendor = vendorOverride || item.vendor || {};
  const price = toman(item.price);
  const finalRaw = item.priceAfterDiscount ?? item.final_price;
  const discount = toman(item.discount) ?? 0;
  const final = toman(finalRaw) ?? (price !== null ? price - discount : null);
  if (!final || !price) return null;
  const pct = Number(item.discountRatio) || (discount > 0 && price > 0 ? Math.round((100 * discount) / price) : 0);
  const code = String(vendor.code || item.vendorCode || '').trim();
  const title = String(item.title || item.productVariationTitle || '').trim();
  if (!title) return null;
  const image = item.image || item.images?.[0]?.main || item.images?.[0]?.thumb || '';
  const remainingStock = parseStock(item.remaining);
  const dd = deliveryDiscount(vendorOverride || item);
  return {
    site: 'snappfood',
    siteName: 'اسنپ فود',
    id: String(item.id || item.productVariationId || ''),
    title,
    image,
    final,
    old: pct > 0 ? price : null,
    discountPct: pct,
    saving: Math.max(0, price - final),
    shop: String(vendor.title || item.vendorTitle || '').trim(),
    shopId: code,
    url: vendorUrl(code),
    inStock: remainingStock === null ? true : remainingStock > 0,
    remainingStock,
    deliveryFee: deliveryFee(vendorOverride || item),
    deliveryDiscount: dd > 0 ? dd : 0,
    deliveryTime: Number(vendor.eta || vendor.eta_min) || null,
    minOrder: toman(vendor.minOrder ?? vendor.min_order) ?? null,
    bestCoupon: vendor.best_coupon ? String(vendor.best_coupon) : '',
  };
}

function mapParty(p) {
  const final = toman(p.priceAfterDiscount);
  const price = toman(p.price);
  if (!final || !price) return null;
  const pct = Number(p.discountRatio) || Math.max(0, Math.round((100 * (price - final)) / price));
  const code = String(p.vendorCode || '').trim();
  const remainingStock = parseStock(p.remaining);
  const dd = deliveryDiscount(p);
  return {
    site: 'snappfood',
    siteName: 'اسنپ فود',
    id: String(p.id || p.productVariationId || ''),
    title: String(p.productVariationTitle || p.title || '').trim(),
    image: p.image || p.productImage || p.images?.[0]?.main || '',
    final,
    old: price,
    discountPct: pct,
    saving: Math.max(0, price - final),
    shop: String(p.vendorTitle || p.vendor || '').trim(),
    shopId: code,
    url: vendorUrl(code),
    inStock: remainingStock === null ? true : remainingStock > 0,
    remainingStock,
    deliveryFee: deliveryFee(p),
    deliveryDiscount: dd > 0 ? dd : 0,
    deliveryTime: Number(p.eta) || null,
    minOrder: toman(p.minOrder) ?? null,
    note: remainingStock !== null ? `فقط ${remainingStock} عدد باقی مانده` : '',
  };
}

/** Search dishes/restaurants near the point. */
export async function search(query, loc, session, opts = {}) {
  const page = Math.max(1, Number(opts.page) || 1);
  const includeAll = Boolean(opts.includeNoDiscount);
  const params = {
    lat: loc.lat,
    long: loc.lon,
    query,
    page: page - 1,
    page_size: 20,
  };
  if (!includeAll) params.filters = '["has_discount"]';
  const body = await foodJson(`${FOOD}/search/api/v5/search`, params);
  const pv = body?.data?.product_variations || {};
  const items = pv.items || [];
  const filtered = includeAll
    ? items
    : items.filter((it) => Number(it.discountRatio) > 0 || Number(it.discount) > 0);
  const offers = filtered.map((it) => mapItem(it)).filter(Boolean);
  return {
    offers,
    hasMore: items.length > 0 && page * 20 < Number(pv.total || 0),
  };
}

/** Snapp Food "FoodParty" flash deals near the point. */
export async function deals(loc, session, opts = {}) {
  if ((Number(opts.page) || 1) > 1) return [];
  const body = await foodJson(`${FOOD}/search/api/v4/food-party`, {
    lat: loc.lat,
    long: loc.lon,
    deal_project_list_id: FOOD_PARTY_LIST,
    page: 0,
    page_size: 500,
  });
  if (body?.success === false || !body?.data) return [];
  const rows = body.data.products || [];
  return rows.map(mapParty).filter(Boolean);
}

export async function amazing(loc, session, opts = {}) {
  return deals(loc, session, opts);
}

/** Restaurants delivering to this point (for the Stores section). */
export async function stores(loc, session, opts = {}) {
  const spAlias = typeof opts.spAlias === 'string' && opts.spAlias.trim() ? opts.spAlias.trim() : 'restaurant';
  const superType = typeof opts.superType === 'string' && /^\[\d+(,\d+)*\]$/.test(opts.superType.trim())
    ? opts.superType.trim()
    : '[1]';
  const body = await foodJson(`${FOOD}/search/api/v1/desktop/vendors-list`, {
    lat: loc.lat,
    long: loc.lon,
    page: 0,
    page_size: 100,
    sp_alias: spAlias,
    superType,
    filters: '{}',
    query: '',
  });
  const rows = (body?.data?.finalResult || [])
    .filter((x) => x?.type === 'VENDOR' && x.data)
    .map((x) => x.data);
  return rows
    .filter((v) => v.deliver !== false && (opts.includeClosed || v.is_open !== false))
    .map((v) => {
      const fee = deliveryFee(v);
      const dd = deliveryDiscount(v);
      const maxDiscountPct = Number(v.discountValueForView) || 0;
      const bestCoupon = v.best_coupon ? String(v.best_coupon).trim() : '';
      return {
        id: String(v.code || ''),
        title: String(v.title || '').trim(),
        subtitle: [v.category_title || v.activity_description, v.area].filter(Boolean).join(' · '),
        image: v.logo || v.media || '',
        url: vendorUrl(v.code),
        rating: stars(v.rating),
        open: v.is_open !== false,
        deliveryFee: fee,
        deliveryDiscount: dd > 0 ? dd : 0,
        deliveryTime: Number(v.eta) || null,
        minOrder: toman(v.minOrder) ?? null,
        discountPct: maxDiscountPct,
        maxDiscountPct,
        bestCoupon,
        coupons: bestCoupon ? [bestCoupon] : [],
        couponCount: bestCoupon ? 1 : 0,
        note: bestCoupon,
        labels: [],
      };
    })
    .filter((s) => s.id && s.title);
}

function norm(text) {
  return String(text || '')
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

function openNow(v, state) {
  if (v.is_open === false) return false;
  if (!state?.data) return v.is_open !== false;
  const d = state.data;
  if (d.preorder || d.reopeningTime) return false;
  return true;
}

/** One restaurant's menu (for the store detail sheet). */
export async function storeContent(params, session, opts = {}) {
  const id = String(params.id || '').trim();
  const loc = params.loc || {};
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 24;
  const baseParams = { lat: loc.lat, long: loc.lon };
  const [detailsRes, menuRes, stateRes] = await Promise.allSettled([
    foodJson(`${APIGW}/menu-read-model/vendor-details/${encodeURIComponent(id)}`, baseParams),
    foodJson(`${APIGW}/menu-read-model/${encodeURIComponent(id)}`, baseParams),
    foodJson(`${FOOD}/mobile/v2/restaurant/details/state`, { ...baseParams, vendorCode: id }),
  ]);
  const detailsBody = detailsRes.status === 'fulfilled' ? detailsRes.value : null;
  const menuBody = menuRes.status === 'fulfilled' ? menuRes.value : null;
  if (!detailsBody?.data) {
    if (detailsRes.status === 'rejected') throw detailsRes.reason;
    throw new HttpError('اطلاعات این رستوران پیدا نشد', 404);
  }
  const vendor = detailsBody.data;
  const menus = menuBody?.data?.menuCategories || [];
  const categories = menus
    .filter((m) => (m.id || 0) > 0 && m.title)
    .map((m) => ({ id: String(m.id), title: String(m.title) }));
  const catFilter = params.category ? String(params.category) : '';
  const queryTokens = norm(params.query).split(' ').filter(Boolean);
  const seen = new Set();
  const products = [];
  const vendorDD = deliveryDiscount(vendor);
  for (const menu of menus) {
    if (catFilter && String(menu.id) !== catFilter) continue;
    for (const product of menu.products || []) {
      const baseTitle = String(product.title || '').trim();
      for (const p of product.variations || []) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const variant = String(p.title || '').trim();
        const title = variant && !norm(baseTitle).includes(norm(variant)) ? `${baseTitle} - ${variant}` : variant || baseTitle;
        const available = Boolean(p.active) && !p.disabledUntil && p.stock !== 0;
        if (!available) continue;
        if (queryTokens.length && !queryTokens.every((t) => norm(title).includes(t))) continue;
        const price = toman(p.price);
        const discount = toman(p.discount?.amount) ?? 0;
        const final = price !== null ? Math.max(0, price - discount) : null;
        if (!final) continue;
        const pct = Number(p.discount?.ratio) || (discount > 0 && price > 0 ? Math.round((100 * discount) / price) : 0);
        const remainingStock = parseStock(p.stock);
        products.push({
          site: 'snappfood',
          siteName: 'اسنپ فود',
          id: String(p.id),
          title,
          image: p.image || product.image || '',
          final,
          old: pct > 0 ? price : null,
          discountPct: pct,
          saving: Math.max(0, (price || final) - final),
          shop: String(vendor.title || '').trim(),
          shopId: id,
          url: vendorUrl(id),
          inStock: true,
          remainingStock: remainingStock && remainingStock > 0 ? remainingStock : null,
          deliveryFee: deliveryFee(vendor),
          deliveryDiscount: vendorDD > 0 ? vendorDD : 0,
          deliveryTime: Number(vendor.eta) || null,
          minOrder: toman(vendor.minOrder) ?? null,
        });
      }
    }
  }
  const stateData = stateRes.status === 'fulfilled' ? stateRes.value : null;
  const delivery = stateData?.data?.delivery || {};
  const hasFee = delivery.fee !== undefined && delivery.fee !== null && delivery.fee !== '';
  const discAmt = Number(delivery.discount || 0);
  const feeRaw = hasFee ? Math.max(0, Number(delivery.fee) - discAmt) : null;
  const bestCoupon = vendor.best_coupon ? String(vendor.best_coupon).trim() : '';
  const start = (page - 1) * pageSize;
  return {
    title: String(vendor.title || '').trim(),
    categories,
    products: products.slice(start, start + pageSize),
    hasMore: start + pageSize < products.length,
    category: catFilter,
    supportsAll: true,
    meta: {
      rating: stars(vendor.rating),
      open: openNow(vendor, stateData),
      preorder: Boolean(stateData?.data?.preorder),
      reopeningTime: String(stateData?.data?.reopeningTime || ''),
      deliveryFee: feeRaw !== null && Number.isFinite(feeRaw) ? feeRaw : deliveryFee(vendor),
      deliveryDiscount: discAmt > 0 ? Math.round(discAmt) : vendorDD,
      deliveryTime: Number(delivery.eta) || Number(vendor.eta) || null,
      minOrder: toman(vendor.minOrder) ?? null,
      bestCoupon,
      coupons: bestCoupon ? [bestCoupon] : [],
      address: vendor.address || '',
      note: [vendor.category_title, vendor.area].filter(Boolean).join(' · '),
    },
  };
}
