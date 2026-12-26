const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const STOPWORDS = new Set([
  'و', 'با', 'در', 'از', 'به', 'برای', 'مدل', 'بسته', 'نوع', 'یک', 'تک', 'پک',
]);

/** Convert Persian/Arabic digits to ASCII digits. */
export function toAsciiDigits(text) {
  return String(text || '')
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

/** Unify Persian text: letters, digits, spacing, and separate attached numbers from units. */
export function normalizeText(text) {
  return toAsciiDigits(text)
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    // Separate numbers attached to Persian/Latin letters (e.g., "500گرمی" -> "500 گرمی", "1.5لیتر" -> "1.5 لیتر")
    .replace(/(\d+(?:\.\d+)?)\s*([\p{L}]+)/gu, '$1 $2')
    .replace(/([\p{L}]+)\s*(\d+(?:\.\d+)?)/gu, '$1 $2')
    .replace(/(\d)\.(\d)/g, '$1DECIMAL$2')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/DECIMAL/g, '.')
    .trim()
    .toLowerCase();
}

const UNIT_ALIASES = new Map([
  ['لیتری', 'لیتر'],
  ['لیتر', 'لیتر'],
  ['ل', 'لیتر'],
  ['گرمی', 'گرم'],
  ['گرم', 'گرم'],
  ['گ', 'گرم'],
  ['کیلویی', 'کیلو'],
  ['کیلوگرمی', 'کیلو'],
  ['کیلوگرم', 'کیلو'],
  ['کیلو', 'کیلو'],
  ['کگ', 'کیلو'],
  ['میلیلیتری', 'میلی'],
  ['میلیلیتر', 'میلی'],
  ['میلی', 'میلی'],
  ['سیسی', 'سیسی'],
  ['عددی', 'عدد'],
  ['عدد', 'عدد'],
  ['تایی', 'عدد'],
  ['برگ', 'برگ'],
  ['برگی', 'برگ'],
  ['لوله', 'لوله'],
]);

function normalizeUnit(token) {
  if (UNIT_ALIASES.has(token)) return UNIT_ALIASES.get(token);
  return token;
}

export function tokenize(text) {
  const raw = normalizeText(text).split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (STOPWORDS.has(t)) continue;
    // Merge "میلی" + "لیتر" into "میلی" and "سی" + "سی" into "سیسی"
    if (t === 'میلی' && (raw[i + 1] === 'لیتر' || raw[i + 1] === 'لیتری')) {
      out.push('میلی');
      i++;
      continue;
    }
    if (t === 'سی' && raw[i + 1] === 'سی') {
      out.push('سیسی');
      i++;
      continue;
    }
    if (t.length > 1 || /^\d+(?:\.\d+)?$/.test(t)) {
      out.push(normalizeUnit(t));
    }
  }
  return out;
}

/**
 * Extract weight, volume, or item count from a Persian product title to compute unit price.
 * Returns { value, baseUnit, pricePerUnit, label } or null when no unambiguous measure is found.
 */
export function extractUnitPrice(title, finalPrice) {
  const price = Number(finalPrice);
  if (!Number.isFinite(price) || price <= 0) return null;
  const norm = toAsciiDigits(title)
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/(\d+)\s*[\/]\s*(\d+)/g, (_, a, b) => String(Number(a) / Number(b)))
    .replace(/نیم\s*(کیلو|لیتر)/g, '0.5 $1');

  // Check for multipack prefix like "بسته 6 عددی 1.5 لیتری" -> ignore tiny count if a volume/weight exists
  const patterns = [
    { re: /(\d+(?:\.\d+)?)\s*(کیلوگرم(?:ی)?|کیلو(?:یی)?|kg)(?=$|[^\p{L}\p{N}])/iu, mult: 1, base: 'کیلو', label: 'هر کیلو' },
    { re: /(\d+(?:\.\d+)?)\s*(گرم(?:ی)?|gr|g)(?=$|[^\p{L}\p{N}])/iu, mult: 0.001, base: 'کیلو', label: 'هر کیلو' },
    { re: /(\d+(?:\.\d+)?)\s*(میلی\s*لیتر(?:ی)?|ml|سی\s*سی|cc)(?=$|[^\p{L}\p{N}])/iu, mult: 0.001, base: 'لیتر', label: 'هر لیتر' },
    { re: /(\d+(?:\.\d+)?)\s*(لیتر(?:ی)?|l)(?=$|[^\p{L}\p{N}])/iu, mult: 1, base: 'لیتر', label: 'هر لیتر' },
    { re: /(\d+(?:\.\d+)?)\s*(عدد(?:ی)?|تایی|برگ(?:ی)?)(?=$|[^\p{L}\p{N}])/iu, mult: 1, base: 'عدد', label: 'هر عدد' },
  ];

  for (const { re, mult, base, label } of patterns) {
    const m = norm.match(re);
    if (!m) continue;
    const rawNum = Number(m[1]);
    if (!Number.isFinite(rawNum) || rawNum <= 0) continue;
    const totalBase = rawNum * mult;
    // Skip implausible tiny or massive measurements (e.g., year "1404" or barcode noise)
    if ((base === 'کیلو' || base === 'لیتر') && (totalBase < 0.01 || totalBase > 50)) continue;
    if (base === 'عدد' && (totalBase < 2 || totalBase > 500)) continue;
    const unitPrice = Math.round(price / totalBase);
    if (unitPrice <= 0) continue;
    return {
      amount: rawNum,
      baseUnit: base,
      pricePerUnit: unitPrice,
      label,
      measureText: `${rawNum} ${base === 'عدد' ? 'عدد' : m[2].replace(/\s+/g, ' ').trim()}`,
    };
  }
  return null;
}

/** Build a stable key for Favorites/Cart/Price History that survives shop-best switches. */
export function canonicalProductKey(title) {
  const tokens = tokenize(title).filter((t) => t !== 'عدد');
  const unique = [...new Set(tokens)].sort();
  return unique.join('|') || normalizeText(title);
}

/** Extract numeric measure tokens for strict conflict checks (avoid merging 500g with 1000g). */
function measureSignature(title) {
  const u = extractUnitPrice(title, 1000);
  if (!u) return null;
  const normalizedQty = u.baseUnit === 'عدد' ? u.amount : Math.round((1000 / u.pricePerUnit) * 1000);
  return `${u.baseUnit}:${normalizedQty}`;
}

export function similarity(a, b) {
  if (!a.size || !b.size) return { jaccard: 0, inter: 0 };
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return { jaccard: union > 0 ? inter / union : 0, inter };
}

/**
 * Merge offers of the same product (same site/shop duplicates and across sites).
 * Guards against merging distinct weights/volumes even if their titles share most words.
 */
export function groupOffers(offers, { threshold = 0.72 } = {}) {
  const sorted = [...offers].sort(
    (a, b) => (b.discountPct || 0) - (a.discountPct || 0) || a.final - b.final || a.title.localeCompare(b.title),
  );
  const groups = [];
  for (const offer of sorted) {
    const tokens = new Set(tokenize(offer.title));
    const sig = measureSignature(offer.title);
    let target = null;
    for (const g of groups) {
      // Never merge two products with explicitly different weights/volumes
      if (sig && g.sig && sig !== g.sig) continue;
      const { jaccard, inter } = similarity(tokens, g.tokens);
      if (jaccard >= threshold && inter >= 2) {
        target = g;
        break;
      }
    }
    if (target) {
      target.offers.push(offer);
      if (!target.sig && sig) target.sig = sig;
    } else {
      groups.push({ tokens, sig, offers: [offer] });
    }
  }
  return groups.map((g) => buildGroup(g.offers));
}

const MAX_OFFERS_PER_GROUP = 12;

function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[mid - 1] + s[mid]) / 2) : s[mid];
}

function buildGroup(offers) {
  const enriched = offers.map((o) => {
    const unitPrice = o.unitPrice !== undefined ? o.unitPrice : extractUnitPrice(o.title, o.final);
    return unitPrice ? { ...o, unitPrice } : { ...o };
  });
  const list = [...enriched].sort(
    (a, b) => (b.discountPct || 0) - (a.discountPct || 0) || a.final - b.final,
  );
  const best = list[0];
  const cheapest = [...list].sort((a, b) => a.final - b.final)[0];
  const prices = list.map((o) => o.final).filter((p) => p > 0);
  const med = median(prices);
  const canonicalKey = canonicalProductKey(best.title);

  // Flag suspicious/fake discounts: claimed discount > 0, but final price is actually higher than the group median by >3%
  const isRealDiscount =
    (best.discountPct || 0) > 0 &&
    (list.length === 1 || best.final <= med * 1.03);

  // Keep discounted offers when any exist; cap list size so huge store lists stay light.
  const discounted = list.filter((o) => (o.discountPct || 0) > 0);
  const shown = (discounted.length ? discounted : list).slice(0, MAX_OFFERS_PER_GROUP);
  return {
    id: `${best.site}:${best.id}:${best.shop}`,
    canonicalKey,
    title: best.title,
    image: list.find((o) => o.image)?.image || '',
    best,
    cheapest,
    unitPrice: best.unitPrice || null,
    medianPrice: med,
    realDiscount: isRealDiscount,
    offers: shown,
    offerCount: discounted.length || list.length,
    sites: [...new Set(list.map((o) => o.site))],
    shopCount: new Set(list.map((o) => `${o.site}:${o.shop}`)).size,
  };
}

export function sortGroups(groups, sort) {
  const list = [...groups];
  if (sort === 'price') {
    list.sort((a, b) => a.best.final - b.best.final || (b.best.discountPct || 0) - (a.best.discountPct || 0));
  } else if (sort === 'price_desc') {
    list.sort((a, b) => b.best.final - a.best.final || (b.best.discountPct || 0) - (a.best.discountPct || 0));
  } else if (sort === 'saving') {
    list.sort((a, b) => (b.best.saving || 0) - (a.best.saving || 0) || (b.best.discountPct || 0) - (a.best.discountPct || 0));
  } else if (sort === 'unit_price') {
    list.sort((a, b) => {
      const ua = a.unitPrice?.pricePerUnit ?? Infinity;
      const ub = b.unitPrice?.pricePerUnit ?? Infinity;
      return ua - ub || a.best.final - b.best.final;
    });
  } else {
    list.sort(
      (a, b) =>
        (b.best.discountPct || 0) - (a.best.discountPct || 0) ||
        (b.best.saving || 0) - (a.best.saving || 0) ||
        a.best.final - b.best.final,
    );
  }
  return list;
}

/**
 * Mark the best-value products of a result page: high discount and the cheapest price in their group.
 */
export function markBestValues(groups, { ratio = 0.1, min = 3, max = 12, minDiscount = 25 } = {}) {
  const eligible = groups
    .filter((g) => (g.best.discountPct || 0) >= minDiscount && g.best.final <= g.cheapest.final && g.realDiscount !== false)
    .sort((a, b) => (b.best.discountPct || 0) - (a.best.discountPct || 0) || (b.best.saving || 0) - (a.best.saving || 0));
  const limit = Math.max(1, Math.min(max, Math.max(min, Math.ceil(groups.length * ratio))));
  const chosen = new Set(eligible.slice(0, limit).map((g) => g.canonicalKey || g.id));
  for (const g of groups) {
    g.value = chosen.has(g.canonicalKey || g.id);
    if (g.best) g.best.value = g.value;
  }
  return groups;
}

/** Merge offers coming from several sites: dedupe same site+shop+id (keep the cheapest). */
export function dedupeOffers(offers) {
  const map = new Map();
  for (const o of offers) {
    const key = `${o.site}:${o.shop}:${o.id}${o.addressId ? `:${o.addressId}` : ''}`;
    const prev = map.get(key);
    if (!prev || o.final < prev.final) map.set(key, o);
  }
  return [...map.values()];
}
