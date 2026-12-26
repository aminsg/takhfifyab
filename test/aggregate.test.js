import test from 'node:test';
import assert from 'node:assert/strict';
import { groupOffers, sortGroups, tokenize, dedupeOffers } from '../lib/aggregate.js';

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

test('dedupe keeps the cheapest offer of the same shop and product', () => {
  const merged = dedupeOffers([
    offer({ id: 'x', final: 120 }),
    offer({ id: 'x', final: 100 }),
    offer({ id: 'x', shop: 'other', final: 130 }),
  ]);
  assert.equal(merged.length, 2);
  assert.equal(Math.min(...merged.map((m) => m.final)), 100);
});
