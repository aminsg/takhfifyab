import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupOffers,
  sortGroups,
  tokenize,
  dedupeOffers,
  similarity,
  extractUnitPrice,
  canonicalProductKey,
  markBestValues,
} from '../lib/aggregate.js';

const offer = (over) => ({
  site: 'jet',
  siteName: 'x',
  id: '1',
  title: 'شیر کم چرب کاله 1 لیتر',
  image: '',
  final: 100000,
  old: 120000,
  discountPct: 17,
  saving: 20000,
  shop: 's1',
  url: 'https://example.com',
  inStock: true,
  ...over,
});

test('normalizes Persian letters and digits', () => {
  assert.deepEqual(tokenize('شير كم‌چرب ۱ ليتري'), ['شیر', 'کم', 'چرب', '1', 'لیتر']);
});

test('separates attached digits from Persian units before tokenizing', () => {
  assert.deepEqual(tokenize('پنیر فتا 500گرمی'), ['پنیر', 'فتا', '500', 'گرم']);
  assert.deepEqual(tokenize('آب معدنی 1.5لیتری'), ['اب', 'معدنی', '1.5', 'لیتر']);
});

test('similarity returns zero object for empty token sets', () => {
  assert.deepEqual(similarity(new Set(), new Set(['شیر'])), { jaccard: 0, inter: 0 });
  assert.deepEqual(similarity(new Set(['شیر']), new Set()), { jaccard: 0, inter: 0 });
  assert.deepEqual(similarity(new Set(), new Set()), { jaccard: 0, inter: 0 });
});

test('same product across sites goes into one group with the best discount first', () => {
  const offers = [
    offer({ site: 'jet', id: 'a', title: 'شیر کم چرب کاله 1 لیتر', discountPct: 17, final: 100000, shop: 'shopA' }),
    offer({ site: 'okala', id: 'b', title: 'شیر کم چرب کاله ۱ لیتری', discountPct: 25, final: 90000, old: 120000, shop: 'shopB' }),
    offer({ site: 'snapp', id: 'c', title: 'شیر پرچرب میهن 200 میلی لیتر', discountPct: 40, final: 50000, old: 83000, shop: 'shopC' }),
  ];
  const groups = groupOffers(offers);
  assert.equal(groups.length, 2);
  const milk = groups.find((g) => g.offers.length === 2);
  assert.equal(milk.best.site, 'okala');
  assert.equal(milk.best.discountPct, 25);
  assert.deepEqual(milk.sites.sort(), ['jet', 'okala']);
  const sorted = sortGroups(groups, 'discount');
  assert.equal(sorted[0].best.discountPct, 40);
});

test('does not merge products with different explicit weights or volumes', () => {
  const groups = groupOffers([
    offer({ site: 'jet', id: 'w1', title: 'پنیر سفید ایرانی کم نمک صباح بسته 500گرمی', final: 90000, shop: 's1' }),
    offer({ site: 'okala', id: 'w2', title: 'پنیر سفید ایرانی کم نمک صباح بسته 1000گرمی', final: 170000, shop: 's2' }),
  ]);
  assert.equal(groups.length, 2);
});

test('extractUnitPrice calculates normalized price per kg, liter, and item', () => {
  const g = extractUnitPrice('پنیر خامه ای 250 گرمی', 50000);
  assert.equal(g.baseUnit, 'کیلو');
  assert.equal(g.pricePerUnit, 200000);

  const ml = extractUnitPrice('نوشابه کوکاکولا 500 میلی لیتر', 25000);
  assert.equal(ml.baseUnit, 'لیتر');
  assert.equal(ml.pricePerUnit, 50000);

  const cnt = extractUnitPrice('دستمال کاغذی 10 عددی', 100000);
  assert.equal(cnt.baseUnit, 'عدد');
  assert.equal(cnt.pricePerUnit, 10000);

  assert.equal(extractUnitPrice('نان سنتی تازه', 15000), null);
});

test('flags inflated fake discounts above group median and marks only real best values', () => {
  const groups = groupOffers([
    offer({ site: 'jet', id: 'f1', title: 'روغن سرخ کردنی اویلا 1 لیتر', final: 100000, old: 110000, discountPct: 9, shop: 's1' }),
    offer({ site: 'okala', id: 'f2', title: 'روغن سرخ کردنی اویلا 1 لیتر', final: 102000, old: 110000, discountPct: 7, shop: 's2' }),
    offer({ site: 'snapp', id: 'f3', title: 'روغن سرخ کردنی اویلا 1 لیتر', final: 140000, old: 250000, discountPct: 44, shop: 's3' }),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].realDiscount, false);
  markBestValues(groups, { minDiscount: 25 });
  assert.equal(groups[0].value, false);
});

test('sortGroups supports unit_price ordering and pushes unknown unit prices last', () => {
  const groups = groupOffers([
    offer({ id: 'u1', title: 'برنج هاشمی 2 کیلوگرم', final: 300000, shop: 's1' }), // 150k/kg
    offer({ id: 'u2', title: 'برنج طارم 1 کیلوگرم', final: 120000, shop: 's2' }), // 120k/kg
    offer({ id: 'u3', title: 'برنج محلی بسته ویژه', final: 90000, shop: 's3' }), // null
  ]);
  const sorted = sortGroups(groups, 'unit_price');
  assert.equal(sorted[0].best.id, 'u2');
  assert.equal(sorted[1].best.id, 'u1');
  assert.equal(sorted[2].best.id, 'u3');
});

test('canonicalProductKey produces identical keys regardless of word order or Persian variants', () => {
  assert.equal(
    canonicalProductKey('شير كم‌چرب كاله ۱ ليتري'),
    canonicalProductKey('کاله 1 لیتر شیر کم چرب'),
  );
});

test('dedupe keeps the cheapest offer of the same shop and product', () => {
  const merged = dedupeOffers([
    offer({ id: 'x', final: 120 }),
    offer({ id: 'x', final: 100 }),
    offer({ id: 'x', shop: 'other', final: 130 }),
  ]);
  assert.equal(merged.length, 2);
  assert.equal(Math.min(...merged.map((m) => m.final)), 100);
});
