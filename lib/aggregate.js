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
    // Only convert simple standalone fractions (e.g. 1/2, 1/4, 3/4), never dates like 1404/02/15 or x/0.
    .replace(/(?<![\d\/])([1-9])\s*\/\s*([1-9])(?![\d\/])/g, (_, a, b) => {
      const val = Number(a) / Number(b);
      return Number.isFinite(val) ? String(val) : `${a}/${b}`;
    })
    .replace(/نیم\s*(کیلو|لیتر)/g, '0.5 $1');

  // Detect multipack prefix like "بسته 6 عددی 1.5 لیتری" or "6×1.5 لیتر"
  const packMatch = norm.match(/(?:بسته|پک|کارتن|جعبه|باکس)?\s*(\d{1,2})\s*(?:عددی|تایی|x|×|\*)\s*(?=\d+(?:\.\d+)?\s*(?:کیلوگرم(?:ی)?|کیلو(?:یی)?|گرم(?:ی)?|میلی\s*لیتر(?:ی)?|لیتر(?:ی)?|سی\s*سی|kg|gr|g|ml|cc|l)(?=$|[^\p{L}\p{N}]))/iu);
  const packMult = packMatch ? Math.min(48, Math.max(1, Number(packMatch[1]))) : 1;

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
    const effectiveMult = base === 'عدد' ? 1 : packMult;
    const totalBase = rawNum * mult * effectiveMult;
    // Skip implausible tiny or massive measurements (e.g., year "1404" or barcode noise)
    if ((base === 'کیلو' || base === 'لیتر') && (totalBase < 0.01 || totalBase > 100)) continue;
    if (base === 'عدد' && (totalBase < 2 || totalBase > 500)) continue;
    const unitPrice = Math.round(price / totalBase);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) continue;
    const unitText = base === 'عدد' ? 'عدد' : m[2].replace(/\s+/g, ' ').trim();
    return {
      amount: rawNum,
      packCount: effectiveMult,
      totalBase,
      baseUnit: base,
      pricePerUnit: unitPrice,
      label,
      measureText: effectiveMult > 1 ? `${effectiveMult}×${rawNum} ${unitText}` : `${rawNum} ${unitText}`,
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

/** Extract numeric measure tokens for strict conflict checks (avoid merging 500g with 1000g or 12kg with 12.1kg). */
function measureSignature(title) {
  const u = extractUnitPrice(title, 1000);
  if (!u) return null;
  const normalizedQty = u.baseUnit === 'عدد' ? u.amount : Math.round(u.totalBase * 1000);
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
  } else if (sort === 'total_cost') {
    const extraFees = (best) => {
      let sum = 0;
      let known = false;
      for (const raw of [best?.deliveryFee, best?.serviceFee, best?.packagingFee]) {
        if (raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw))) {
          sum += Math.max(0, Number(raw));
          if (raw === best?.deliveryFee) known = true;
        }
      }
      return { known, sum };
    };
    list.sort((a, b) => {
      const fa = extraFees(a.best);
      const fb = extraFees(b.best);
      if (fa.known !== fb.known) return fa.known ? -1 : 1;
      const ta = a.best.final + (fa.known ? fa.sum : 0);
      const tb = b.best.final + (fb.known ? fb.sum : 0);
      return ta - tb || a.best.final - b.best.final;
    });
  } else if (sort === 'remaining_asc') {
    list.sort((a, b) => {
      const sa = Number(a.best?.remainingStock);
      const sb = Number(b.best?.remainingStock);
      const knownA = Number.isFinite(sa) && sa > 0;
      const knownB = Number.isFinite(sb) && sb > 0;
      if (knownA !== knownB) return knownA ? -1 : 1;
      if (knownA && knownB && sa !== sb) return sa - sb;
      return (b.best.discountPct || 0) - (a.best.discountPct || 0) || a.best.final - b.best.final;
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

const MEASURE_UNIT_TOKENS = new Set(['گرم', 'کیلو', 'لیتر', 'میلی', 'سیسی', 'عدد', 'برگ', 'لوله']);

function isNumericToken(t) {
  return /^\d+(?:\.\d+)?$/.test(t);
}

function tokensMatch(a, b) {
  if (a === b) return true;
  if (isNumericToken(a) || isNumericToken(b)) return false;
  if (Math.min(a.length, b.length) < 4) return false;
  return a === `${b}ی` || b === `${a}ی`;
}

/**
 * Keep only offers that genuinely match the target product title (used by province-wide
 * cheapest search so unrelated upstream search results never pollute the comparison list).
 */
export function filterMatchingOffers(offers, targetTitle) {
  const list = Array.isArray(offers) ? offers : [];
  const targetTokens = [...new Set(tokenize(targetTitle))];
  if (!targetTokens.length) return [];
  const targetWords = targetTokens.filter((t) => !isNumericToken(t) && !MEASURE_UNIT_TOKENS.has(t));
  const targetNums = targetTokens.filter(isNumericToken);
  const targetSig = measureSignature(targetTitle);

  const matched = [];
  for (const o of list) {
    const title = String(o?.title || '').trim();
    if (!title) continue;
    const offerSig = measureSignature(title);
    if (targetSig && offerSig && targetSig !== offerSig) continue;

    const offerTokens = [...new Set(tokenize(title))];
    if (!offerTokens.length) continue;

    if (targetWords.length === 0) {
      if (targetNums.length > 0 && targetNums.every((n) => offerTokens.includes(n))) matched.push(o);
      continue;
    }

    let matchedWords = 0;
    for (const tw of targetWords) {
      if (offerTokens.some((ow) => tokensMatch(tw, ow))) matchedWords++;
    }

    let matchedAll = 0;
    for (const tt of targetTokens) {
      if (offerTokens.some((ot) => tokensMatch(tt, ot))) matchedAll++;
    }
    const union = targetTokens.length + offerTokens.length - matchedAll;
    const jaccard = union > 0 ? matchedAll / union : 0;
    const coverage = matchedWords / targetWords.length;

    let ok = false;
    if (targetWords.length >= 4) {
      ok = coverage >= 0.75 && jaccard >= 0.6;
    } else if (targetWords.length === 3) {
      ok = matchedWords === 3 || (matchedWords >= 2 && jaccard >= 0.65);
    } else {
      ok = matchedWords === targetWords.length;
    }

    if (ok) matched.push(o);
  }
  return matched;
}

/**
 * Combine regular search offers and amazing/flash-deal offers for province-wide cheapest search.
 * Keeps both the cheaper amazing offer and the regular (unlimited) offer from the same store when
 * their prices differ so shoppers can see limited flash deals without hiding unlimited stock.
 */
export function mergeFlatProvinceOffers(regularOffers, amazingOffers, query) {
  const regList = Array.isArray(regularOffers) ? regularOffers : [];
  const amzList = (Array.isArray(amazingOffers) ? amazingOffers : []).map((o) => ({
    ...o,
    isAmazing: true,
  }));

  const matchedReg = filterMatchingOffers(regList, query);
  const matchedAmz = filterMatchingOffers(amzList, query);

  const byProduct = new Map();
  const upsert = (o) => {
    const baseKey = `${o.site}:${o.shop}:${o.id}`;
    const slot = byProduct.get(baseKey) || { reg: null, amz: null };
    if (o.isAmazing) {
      if (!slot.amz || o.final < slot.amz.final) slot.amz = o;
    } else if (!slot.reg || o.final < slot.reg.final) {
      slot.reg = o;
    }
    byProduct.set(baseKey, slot);
  };

  for (const o of matchedReg) upsert(o);
  for (const o of matchedAmz) upsert(o);

  const out = [];
  let amazingCount = 0;
  for (const { reg, amz } of byProduct.values()) {
    if (amz && reg) {
      if (amz.final < reg.final) {
        // Keep both: limited cheaper amazing deal + unlimited regular offer from the same shop.
        out.push({ ...amz, isAmazing: true });
        amazingCount++;
        out.push({ ...reg, hasAmazingVariant: true });
      } else {
        // Same or higher price: keep single cheapest offer, retaining amazing metadata if it won.
        const best = reg.final <= amz.final ? reg : amz;
        if (best.isAmazing) amazingCount++;
        out.push(best);
      }
    } else if (amz) {
      out.push({ ...amz, isAmazing: true });
      amazingCount++;
    } else if (reg) {
      if (reg.isAmazing) amazingCount++;
      out.push(reg);
    }
  }

  out.sort(
    (a, b) =>
      a.final - b.final ||
      (b.discountPct || 0) - (a.discountPct || 0) ||
      Number(Boolean(b.isAmazing)) - Number(Boolean(a.isAmazing)),
  );
  return { offers: out.slice(0, 80), amazingCount, rawCount: regList.length + amzList.length };
}


