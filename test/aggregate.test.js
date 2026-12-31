import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupOffers,
  sortGroups,
  tokenize,
  dedupeOffers,
  filterMatchingOffers,
  mergeFlatProvinceOffers,
  similarity,
  extractUnitPrice,
  canonicalProductKey,
  markBestValues,
  computeDoubleProfitScore,
} from '../lib/aggregate.js';
import { collectStores } from '../lib/stores.js';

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

test('extractUnitPrice ignores dates and divide-by-zero fractions', () => {
  assert.equal(extractUnitPrice('رب گوجه فرنگی تولید 1404/02/15', 85000), null);
  assert.equal(extractUnitPrice('محصول کد 1/0 ویژه', 50000), null);
  const half = extractUnitPrice('گوشت گوسفندی 1/2 کیلو', 300000);
  assert.equal(half.baseUnit, 'کیلو');
  assert.equal(half.totalBase, 0.5);
  assert.equal(half.pricePerUnit, 600000);
});

test('extractUnitPrice computes multipack totals including suffixed Persian units', () => {
  const pack = extractUnitPrice('بسته 6 عددی 1.5 لیتری آب معدنی', 90000);
  assert.equal(pack.baseUnit, 'لیتر');
  assert.equal(pack.packCount, 6);
  assert.equal(pack.totalBase, 9);
  assert.equal(pack.pricePerUnit, 10000);

  const countOnly = extractUnitPrice('بسته 10 عددی دستمال کاغذی', 100000);
  assert.equal(countOnly.baseUnit, 'عدد');
  assert.equal(countOnly.packCount, 1);
  assert.equal(countOnly.pricePerUnit, 10000);
});

test('groupOffers keeps 12 kg and 12.1 kg products in separate groups', () => {
  const groups = groupOffers([
    offer({ site: 'jet', id: 'k1', title: 'کیسه برنج ایرانی طارم هاشمی ممتاز 12 کیلوگرم', final: 1200000, shop: 's1' }),
    offer({ site: 'okala', id: 'k2', title: 'کیسه برنج ایرانی طارم هاشمی ممتاز 12.1 کیلوگرم', final: 1210000, shop: 's2' }),
  ]);
  assert.equal(groups.length, 2);
});

test('filterMatchingOffers keeps matching product offers and excludes unrelated items', () => {
  const target = 'بستنی چوبی وانیلی با روکش شکلات کاله 60 گرمی';
  const candidates = [
    offer({ id: '1', site: 'snapp', title: 'بستنی چوبی وانیلی با روکش شکلات کاله 60 گرمی', final: 47500 }),
    offer({ id: '2', site: 'okala', title: 'بستنی چوبی وانیلی روکش شکلاتی کاله ۶۰ گرم', final: 46000 }),
    offer({ id: '3', site: 'basalam', title: 'بستنی خشک وانیل با کیک براونی (پک خودتو بساز)', final: 14240 }),
    offer({ id: '4', site: 'snapp', title: 'بستنی چوبی یخی کیوی شیرین عسل 60 گرمی', final: 15000 }),
    offer({ id: '5', site: 'snapp', title: 'بستنی شیری چوبی سیلور شیرین عسل 50 گرمی', final: 24000 }),
    offer({ id: '6', site: 'okala', title: 'بستنی چوبی یخی فالوده ای دومینو 70 گرمی', final: 29900 }),
    offer({ id: '7', site: 'snapp', title: 'بستنی چوبی شکلاتی کاله 75 گرمی', final: 47500 }),
  ];
  const matched = filterMatchingOffers(candidates, target);
  assert.deepEqual(matched.map((m) => m.id), ['1', '2']);
});

test('mergeFlatProvinceOffers keeps both cheaper amazing offer and regular offer from same store', () => {
  const target = 'نوشابه کوکاکولا 1.5 لیتری';
  const regular = [
    offer({ id: 's1', site: 'snapp', shop: 'هایپر گیل', title: 'نوشابه کوکاکولا 1.5 لیتری', final: 25000, discountPct: 20 }),
    offer({ id: 's2', site: 'okala', shop: 'باستان', title: 'نوشابه کوکاکولا 1.5 لیتری', final: 28000, discountPct: 10 }),
  ];
  const amazing = [
    offer({ id: 's1', site: 'snapp', shop: 'هایپر گیل', title: 'نوشابه کوکاکولا 1.5 لیتری', final: 20000, discountPct: 35, orderLimit: 2 }),
    offer({ id: 's2', site: 'okala', shop: 'باستان', title: 'نوشابه کوکاکولا 1.5 لیتری', final: 28000, discountPct: 10 }),
    offer({ id: 'u1', site: 'snapp', shop: 'هایپر گیل', title: 'نوشابه فانتا 1.5 لیتری', final: 15000, discountPct: 40 }),
  ];
  const res = mergeFlatProvinceOffers(regular, amazing, target);
  assert.equal(res.offers.length, 3);
  assert.equal(res.amazingCount, 1);
  assert.equal(res.offers[0].final, 20000);
  assert.equal(res.offers[0].isAmazing, true);
  assert.equal(res.offers[0].orderLimit, 2);
  assert.equal(res.offers[1].final, 25000);
  assert.equal(res.offers[1].hasAmazingVariant, true);
  assert.equal(res.offers[2].final, 28000);
});

test('sortGroups supports total_cost ordering by product price plus delivery fee', () => {
  const groups = [
    { id: 'a', best: offer({ id: 'a', final: 40000, deliveryFee: 25000 }) },
    { id: 'b', best: offer({ id: 'b', final: 50000, deliveryFee: 0 }) },
    { id: 'c', best: offer({ id: 'c', final: 42000, deliveryFee: 10000 }) },
    { id: 'd', best: offer({ id: 'd', final: 30000, deliveryFee: null }) },
  ];
  const sorted = sortGroups(groups, 'total_cost');
  assert.deepEqual(sorted.map((g) => g.id), ['b', 'c', 'a', 'd']);
});

test('sortGroups total_cost includes serviceFee and packagingFee', () => {
  const groups = [
    { id: 'okala_high_fee', best: offer({ id: '1', final: 40000, deliveryFee: 0, serviceFee: 12000, packagingFee: 5000 }) },
    { id: 'jet_clean', best: offer({ id: '2', final: 45000, deliveryFee: 8000 }) },
    { id: 'unknown', best: offer({ id: '3', final: 20000, deliveryFee: null }) },
  ];
  const sorted = sortGroups(groups, 'total_cost');
  assert.deepEqual(sorted.map((g) => g.id), ['jet_clean', 'okala_high_fee', 'unknown']);
});

test('sortGroups remaining_asc sorts lowest positive stock first and unknowns last', () => {
  const groups = [
    { id: 'none', best: offer({ id: '1', final: 10000, discountPct: 40, remainingStock: null }) },
    { id: 'ten', best: offer({ id: '2', final: 10000, discountPct: 10, remainingStock: 10 }) },
    { id: 'two', best: offer({ id: '3', final: 10000, discountPct: 10, remainingStock: 2 }) },
    { id: 'zero', best: offer({ id: '4', final: 10000, discountPct: 30, remainingStock: 0 }) },
  ];
  const sorted = sortGroups(groups, 'remaining_asc');
  assert.deepEqual(sorted.map((g) => g.id), ['two', 'ten', 'none', 'zero']);
});

test('doubleProfitScore rewards real discount + free delivery + coupons + low stock and penalizes fake/high-fee deals', () => {
  const groups = groupOffers([
    offer({
      site: 'jet',
      id: 'dp_best',
      title: 'قهوه فوری گلد 200 گرمی',
      final: 180000,
      old: 300000,
      discountPct: 40,
      deliveryFee: 0,
      serviceFee: 0,
      packagingFee: 0,
      deliveryDiscount: 15000,
      remainingStock: 3,
      isAmazing: true,
      coupons: [{ code: 'GOLD10' }],
      shop: 'shopBest',
    }),
    offer({
      site: 'okala',
      id: 'dp_fee',
      title: 'چای سیاه ممتاز 500 گرمی',
      final: 200000,
      old: 250000,
      discountPct: 20,
      deliveryFee: 40000,
      serviceFee: 12000,
      packagingFee: 8000,
      remainingStock: 50,
      shop: 'shopFee',
    }),
    offer({
      site: 'jet',
      id: 'dp_real1',
      title: 'روغن سرخ کردنی اویلا 1 لیتر',
      final: 100000,
      old: 110000,
      discountPct: 9,
      shop: 's1',
    }),
    offer({
      site: 'okala',
      id: 'dp_real2',
      title: 'روغن سرخ کردنی اویلا 1 لیتر',
      final: 102000,
      old: 110000,
      discountPct: 7,
      shop: 's2',
    }),
    offer({
      site: 'snapp',
      id: 'dp_fake',
      title: 'روغن سرخ کردنی اویلا 1 لیتر',
      final: 145000,
      old: 290000,
      discountPct: 50,
      shop: 's3',
    }),
    offer({
      site: 'jet',
      id: 'dp_elite',
      title: 'روغن آفتابگردان لادن 1 لیتر',
      final: 65000,
      old: 130000,
      discountPct: 50,
      deliveryFee: 0,
      remainingStock: 2,
      isAmazing: true,
      coupons: [{ code: 'OIL10' }],
      shop: 'shopElite1',
    }),
    offer({
      site: 'okala',
      id: 'dp_elite2',
      title: 'روغن آفتابگردان لادن 1 لیتر',
      final: 95000,
      old: 110000,
      discountPct: 14,
      shop: 'shopElite2',
    }),
  ]);
  markBestValues(groups);
  const sorted = sortGroups(groups, 'double_profit');
  assert.equal(sorted[0].best.id, 'dp_elite');
  assert.ok(sorted[0].doubleProfitScore >= 78, `expected elite >= 78, got ${sorted[0].doubleProfitScore}`);
  assert.equal(sorted[0].doubleProfitTier, 'elite');
  assert.equal(sorted[1].best.id, 'dp_best');
  assert.ok(sorted[1].doubleProfitScore >= 62, `expected great >= 62, got ${sorted[1].doubleProfitScore}`);
  assert.ok(sorted[1].doubleProfitBreakdown.discount > 0);
  assert.ok(sorted[1].doubleProfitBreakdown.delivery > 0);

  const feeGroup = groups.find((g) => g.best.id === 'dp_fee');
  assert.ok(sorted[1].doubleProfitScore > feeGroup.doubleProfitScore);

  const fakeGroup = groups.find((g) => g.best.id === 'dp_fake');
  assert.equal(fakeGroup.realDiscount, false);
  assert.ok(fakeGroup.doubleProfitScore <= 45, `fake discount should be capped <= 45, got ${fakeGroup.doubleProfitScore}`);

  const direct = computeDoubleProfitScore(sorted[0]);
  assert.equal(direct.score > 0, true);
});

test('collectStores excludes closed stores by default and includes them when requested', async () => {
  const mockAdapters = {
    okala: {
      name: 'اکالا',
      mod: {
        stores: async () => [
          { id: '1', title: 'فروشگاه باز', open: true },
          { id: '2', title: 'فروشگاه بسته', open: false },
        ],
      },
    },
  };
  const locs = [{ id: 'a1', label: 'تهران', lat: 35.75, lon: 51.41 }];
  const defaultRes = await collectStores({ siteKeys: ['okala'], locs, adapters: mockAdapters });
  assert.deepEqual(defaultRes.stores.map((s) => s.id), ['1']);

  const withClosedRes = await collectStores({ siteKeys: ['okala'], locs, adapters: mockAdapters, includeClosed: true });
  assert.deepEqual(withClosedRes.stores.map((s) => s.id), ['1', '2']);
});



