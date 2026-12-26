import * as digikala from './sites/digikala.js';

const POPULAR = [
  'شیر کم چرب', 'شیر پرچرب', 'شیر خشک', 'ماست', 'ماست چکیده', 'پنیر', 'پنیر سفید', 'کره', 'خامه', 'دوغ',
  'کشک', 'تخم مرغ', 'مرغ', 'گوشت', 'گوشت چرخ کرده', 'ماهی', 'میگو', 'برنج', 'برنج ایرانی', 'ماکارونی',
  'رشته', 'روغن', 'روغن زیتون', 'روغن آفتابگردان', 'شکر', 'نمک', 'چای', 'قهوه', 'نسکافه', 'آب معدنی',
  'نوشابه', 'آبمیوه', 'دلستر', 'نوشیدنی انرژی زا', 'نان', 'نان تست', 'نان لواش', 'بیسکویت', 'چیپس',
  'پفک', 'شکلات', 'آجیل', 'خرما', 'عسل', 'مربا', 'حلوا شکری', 'کنسرو', 'رب گوجه', 'سس مایونز', 'سس کچاپ',
  'ادویه', 'زعفران', 'زردچوبه', 'فلفل سیاه', 'پودر لباسشویی', 'مایع ظرفشویی', 'دستمال کاغذی', 'دستمال توالت',
  'شامپو', 'صابون', 'مایع دستشویی', 'خمیر دندان', 'مسواک', 'پوشک', 'پد بهداشتی', 'دستکش', 'کیسه زباله',
  'پودر شوینده', 'سفیدکننده', 'جرم گیر', 'اسفنج', 'دستمال مرطوب', 'بستنی', 'یخمک', 'غذای کودک',
  'شیر خشک نوزاد', 'ویفر', 'کیک', 'کلوچه', 'گز', 'لواشک', 'ترشی', 'خیارشور', 'زیتون', 'قارچ', 'سیب', 'موز',
  'پرتقال', 'نارنگی', 'خیار', 'گوجه', 'سیب زمینی', 'پیاز', 'سیر', 'هویج', 'کاهو', 'سبزی', 'لیمو',
];

function normalize(text) {
  return String(text || '')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

/**
 * Search suggestions: local grocery keywords first, then Digikala autocomplete.
 */
export async function suggestions(query) {
  const q = normalize(query);
  if (q.length < 2) return [];
  const hit = cache.get(q);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  const local = POPULAR.filter((t) => normalize(t).startsWith(q)).slice(0, 6);
  let remote = [];
  try {
    const terms = await digikala.autocomplete(q);
    remote = terms.filter((t) => normalize(t).includes(q));
  } catch {
    remote = [];
  }
  const seen = new Set();
  const out = [];
  for (const term of [...local, ...POPULAR.filter((t) => normalize(t).includes(q)), ...remote]) {
    const key = normalize(term);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(term);
    if (out.length >= 8) break;
  }
  cache.set(q, { at: Date.now(), value: out });
  return out;
}
