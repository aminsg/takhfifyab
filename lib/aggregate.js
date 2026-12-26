const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const STOPWORDS = new Set([
  'و', 'با', 'در', 'از', 'به', 'برای', 'مدل', 'بسته', 'عدد', 'عددی', 'نوع', 'یک', 'تک', 'پک',
]);

/** Unify Persian text: letters, digits, spacing. */
export function normalizeText(text) {
  return String(text || '')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

const UNIT_FORMS = [
  ['لیتری', 'لیتر'],
  ['گرمی', 'گرم'],
  ['کیلویی', 'کیلو'],
  ['عدد', 'عدد'],
];

function normalizeUnit(token) {
  for (const [suffix, unit] of UNIT_FORMS) {
    if (token.length >= suffix.length && token.endsWith(suffix)) return unit;
  }
  return token;
}

export function tokenize(text) {
  return normalizeText(text)
    .split(' ')
    .filter((t) => (t.length > 1 || /^\d$/.test(t)) && !STOPWORDS.has(t))
    .map(normalizeUnit);
}

export function similarity(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return { jaccard: inter / union, inter };
}

/**
 * Merge offers of the same product (same site/shop duplicates and across sites).
 * Returns groups ordered by the best discount (highest percentage first).
 */
export function groupOffers(offers, { threshold = 0.72 } = {}) {
  const sorted = [...offers].sort(
    (a, b) => b.discountPct - a.discountPct || a.final - b.final || a.title.localeCompare(b.title),
  );
  const groups = [];
  for (const offer of sorted) {
    const tokens = new Set(tokenize(offer.title));
    let target = null;
    for (const g of groups) {
      const { jaccard, inter } = similarity(tokens, g.tokens);
      if (jaccard >= threshold && inter >= 2) {
        target = g;
        break;
      }
    }
    if (target) {
      target.offers.push(offer);
    } else {
      groups.push({ tokens, offers: [offer] });
    }
  }
  return groups.map((g) => buildGroup(g.offers));
}

const MAX_OFFERS_PER_GROUP = 12;

function buildGroup(offers) {
  const list = [...offers].sort(
    (a, b) => b.discountPct - a.discountPct || a.final - b.final,
  );
  const best = list[0];
  const cheapest = [...list].sort((a, b) => a.final - b.final)[0];
  // Keep the discounted offers when there are any; cap the list so huge store lists stay light.
  const discounted = list.filter((o) => o.discountPct > 0);
  const shown = (discounted.length ? discounted : list).slice(0, MAX_OFFERS_PER_GROUP);
  return {
    id: `${best.site}:${best.id}:${best.shop}`,
    title: best.title,
    image: list.find((o) => o.image)?.image || '',
    best,
    cheapest,
    offers: shown,
    offerCount: discounted.length || list.length,
    sites: [...new Set(list.map((o) => o.site))],
    shopCount: new Set(list.map((o) => `${o.site}:${o.shop}`)).size,
  };
}

export function sortGroups(groups, sort) {
  const list = [...groups];
  if (sort === 'price') {
    list.sort((a, b) => a.best.final - b.best.final || b.best.discountPct - a.best.discountPct);
  } else if (sort === 'price_desc') {
    list.sort((a, b) => b.best.final - a.best.final || b.best.discountPct - a.best.discountPct);
  } else if (sort === 'saving') {
    list.sort((a, b) => b.best.saving - a.best.saving || b.best.discountPct - a.best.discountPct);
  } else {
    list.sort(
      (a, b) => b.best.discountPct - a.best.discountPct || b.best.saving - a.best.saving || a.best.final - b.best.final,
    );
  }
  return list;
}

/**
 * Mark the best-value products of a result page: high discount and the cheapest price in their group.
 * Only the top slice gets the "ارزش خرید" badge.
 */
export function markBestValues(groups, { ratio = 0.1, min = 3, max = 12, minDiscount = 25 } = {}) {
  const eligible = groups
    .filter((g) => (g.best.discountPct || 0) >= minDiscount && g.best.final <= g.cheapest.final)
    .sort((a, b) => b.best.discountPct - a.best.discountPct || b.best.saving - a.best.saving);
  const limit = Math.max(1, Math.min(max, Math.max(min, Math.ceil(groups.length * ratio))));
  const chosen = new Set(eligible.slice(0, limit).map((g) => g.id));
  for (const g of groups) {
    g.value = chosen.has(g.id);
    if (g.best) g.best.value = g.value;
  }
  return groups;
}

/** Merge offers coming from several sites: dedupe same site+shop+id (keep the cheapest). */
export function dedupeOffers(offers) {
  const map = new Map();
  for (const o of offers) {
    // When searching several addresses, the same product at two addresses stays as two offers.
    const key = `${o.site}:${o.shop}:${o.id}${o.addressId ? `:${o.addressId}` : ''}`;
    const prev = map.get(key);
    if (!prev || o.final < prev.final) map.set(key, o);
  }
  return [...map.values()];
}
