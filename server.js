import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

import { getState, getDeviceId, updateState, publicState } from './lib/state.js';

function normalizeBackupState(raw, current = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanAddr = (a) => {
    if (!a || typeof a !== 'object') return null;
    const lat = Number(a.lat);
    const lon = Number(a.lon);
    const label = String(a.label || '').trim().slice(0, 100);
    const name = String(a.name || '').trim().slice(0, 40);
    if (!label || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    const entry = { id: String(a.id || randomUUID()).slice(0, 80), label, lat, lon };
    if (name) entry.name = name;
    return entry;
  };
  let addresses = Array.isArray(src.addresses) ? src.addresses.map(cleanAddr).filter(Boolean).slice(0, 20) : [];
  const active = cleanAddr(src.address) || addresses[0];
  const seen = new Set();
  addresses = addresses.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  if (active) {
    const id = active.id;
    const stored = addresses.find((a) => a.id === id) || addresses.find((a) => a.label === active.label && a.lat === active.lat && a.lon === active.lon);
    if (stored) Object.assign(stored, { label: active.label, lat: active.lat, lon: active.lon, ...(active.name ? { name: active.name } : {}) });
    else addresses.push(active);
  }
  const activeStored = active ? addresses.find((a) => a.id === active.id) || addresses.find((a) => a.label === active.label && a.lat === active.lat && a.lon === active.lon) || addresses[0] : addresses[0];
  const account = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const has = (k) => Object.prototype.hasOwnProperty.call(src, k);
  const deviceIds = src.deviceIds && typeof src.deviceIds === 'object' ? src.deviceIds : {};
  const currentDevices = current.deviceIds && typeof current.deviceIds === 'object' ? current.deviceIds : {};
  const keepString = (v, fallback) => (typeof v === 'string' && v ? v : typeof fallback === 'string' && fallback ? fallback : randomUUID());
  return {
    address: activeStored || undefined,
    addresses,
    searchAll: src.searchAll !== false,
    deviceIds: {
      okala: keepString(deviceIds.okala, currentDevices.okala),
      snapp: keepString(deviceIds.snapp, currentDevices.snapp),
    },
    // Backups from older versions have no account keys: keep the current sessions.
    okala: has('okala') ? account(src.okala) : account(current.okala),
    jet: has('jet') ? account(src.jet) : account(current.jet),
    snapp: has('snapp') ? account(src.snapp) : account(current.snapp),
    basalam: has('basalam') ? account(src.basalam) : account(current.basalam),
  };
}

/** Parse explicit search locations sent by the province-wide search: lat,lon,label|lat,lon,label */
function parseLocsParam(url) {
  const raw = url.searchParams.get('locs');
  if (!raw) return null;
  const locs = [];
  for (const part of String(raw).split('|').slice(0, 8)) {
    const bits = part.split(',');
    if (bits.length < 2) continue;
    const lat = Number(bits[0]);
    const lon = Number(bits[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const label = bits.slice(2).join(',').trim().slice(0, 90) || `موقعیت (${lat.toFixed(3)}, ${lon.toFixed(3)})`;
    locs.push({ id: `province-${locs.length}`, label, lat, lon });
  }
  return locs.length ? locs : null;
}
import { HttpError, rawFetch } from './lib/http.js';
import { geocodeAddress, reverseGeocode } from './lib/geocode.js';
import { groupOffers, sortGroups, dedupeOffers, mergeFlatProvinceOffers, markBestValues, normalizeText, tokenize } from './lib/aggregate.js';
import * as jet from './lib/sites/jet.js';
import * as okala from './lib/sites/okala.js';
import * as snapp from './lib/sites/snapp.js';
import * as basalam from './lib/sites/basalam.js';
import * as digikala from './lib/sites/digikala.js';
import * as snappfood from './lib/sites/snappfood.js';
import { collectStores, getStoreContent, STORE_ADAPTERS } from './lib/stores.js';
import { suggestions } from './lib/suggest.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);

const ADAPTERS = {
  jet: { name: 'دیجی‌کالا جت', search: jet.search, deals: jet.deals, amazing: jet.amazing },
  okala: { name: 'اکالا', search: okala.search, deals: okala.deals, amazing: okala.amazing },
  snapp: { name: 'اسنپ‌مارکت', search: snapp.search, deals: snapp.deals, amazing: snapp.amazing },
  snappfood: { name: 'اسنپ فود', search: snappfood.search, deals: snappfood.deals, amazing: snappfood.amazing },
  basalam: { name: 'باسلام', search: basalam.search, deals: basalam.deals, amazing: basalam.amazing },
  digikala: {
    name: 'هایپرمارکت دیجی‌کالا',
    search: digikala.search,
    deals: digikala.deals,
    amazing: digikala.amazing,
  },
};

const DEFAULT_SITES = ['jet', 'okala', 'snapp', 'snappfood', 'basalam', 'digikala'];
const NATIONWIDE_SITES = new Set(['basalam', 'digikala']);

// Product categories with cohesive Material-style SVG icon identifiers.
const CATEGORIES = [
  { id: 'dairy', title: 'لبنیات', icon: 'dairy', query: 'لبنیات' },
  { id: 'protein', title: 'پروتئینی و گوشتی', icon: 'protein', query: 'گوشت پروتئین', business: 'meat_shop' },
  { id: 'poultry_fish', title: 'مرغ و ماهی', icon: 'fish', query: 'مرغ ماهی' },
  { id: 'fruit', title: 'میوه و سبزیجات', icon: 'fruit', query: 'میوه', business: 'produce' },
  { id: 'drinks', title: 'نوشیدنی‌ها', icon: 'drinks', query: 'نوشیدنی' },
  { id: 'snacks', title: 'تنقلات', icon: 'snacks', query: 'تنقلات' },
  { id: 'breakfast', title: 'صبحانه', icon: 'breakfast', query: 'صبحانه' },
  { id: 'groceries', title: 'خواربار', icon: 'groceries', query: 'خواربار' },
  { id: 'cleaning', title: 'شوینده و نظافت', icon: 'cleaning', query: 'شوینده' },
  { id: 'hygiene', title: 'بهداشتی', icon: 'hygiene', query: 'بهداشتی' },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const cache = new Map();
const CACHE_TTL = 120_000;
// GitHub Releases API is rate limited for unauthenticated calls, so keep successful
// update-check answers for a few hours. A manual check sends ?force=1 to bypass this.
const UPDATE_CHECK_TTL_MS = 3 * 60 * 60 * 1000;
let updateCheckCache = null;

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function assertSameOrigin(req) {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    throw new HttpError('درخواست از مبدا نامعتبر مجاز نیست', 403);
  }
  const origin = req.headers.origin;
  if (!origin) return;
  let originHost = '';
  try {
    originHost = new URL(String(origin)).host.toLowerCase();
  } catch {
    throw new HttpError('درخواست از مبدا نامعتبر مجاز نیست', 403);
  }
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (rawHost && originHost !== rawHost) {
    throw new HttpError('درخواست از مبدا نامعتبر مجاز نیست', 403);
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 100_000) {
        reject(new HttpError('درخواست خیلی بزرگ است', 413));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError('فرمت درخواست نامعتبر است', 400));
      }
    });
    req.on('error', reject);
  });
}

function selectedSites(raw) {
  const list = String(raw || DEFAULT_SITES.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter((s) => ADAPTERS[s]);
  return list.length ? list : DEFAULT_SITES;
}

function friendlySiteError(site, err) {
  if (err.status === 401) return 'نیاز به ورود مجدد حساب کاربری';
  if (err.status === 403) return 'سایت دسترسی این شبکه را بست (در گوشی داخل ایران بدون واسط کار می‌کند)';
  if (err.status === 504) return 'مهلت اتصال تمام شد؛ دوباره تلاش کنید';
  if (!err.status && /fetch failed|ENOTFOUND|ECONN|network/i.test(err.message || '')) {
    return 'اتصال به سایت برقرار نشد (اینترنت یا فیلترشکن را بررسی کنید)';
  }
  return err.message || 'خطای ناشناخته';
}

async function collectFromSites(siteKeys, mode, query, locs, page = 1, extra = {}) {
  const session = getState();
  const multi = locs.length > 1;
  const tasks = [];
  for (const key of siteKeys) {
    const targetLocs = NATIONWIDE_SITES.has(key) ? [locs[0]] : locs;
    for (const loc of targetLocs) tasks.push({ key, loc });
  }
  const settled = await Promise.allSettled(
    tasks.map(async ({ key, loc }) => {
      const adapter = ADAPTERS[key];
      const siteSession = session[key] || undefined;
      const callOpts = {
        page,
        ...extra,
        deviceId: key === 'okala' || key === 'snapp' ? getDeviceId(key) : undefined,
        onSessionUpdate: (nextSession) => {
          if (nextSession) updateState({ [key]: nextSession });
        },
      };
      if (mode === 'deals') return adapter.deals(loc, siteSession, callOpts);
      if (mode === 'amazing') return adapter.amazing(loc, siteSession, callOpts);
      return adapter.search(query, loc, siteSession, callOpts);
    }),
  );
  const offers = [];
  const errors = [];
  const notes = [];
  let hasMore = false;
  const addError = (key, loc, err) => {
    const suffix = multi && !NATIONWIDE_SITES.has(key) ? ` — آدرس: ${loc.label}` : '';
    const message = friendlySiteError(key, err) + suffix;
    if (!errors.some((e) => e.site === key && e.message === message)) {
      errors.push({ site: key, siteName: ADAPTERS[key].name, message });
    }
  };
  const addNote = (site, message) => {
    if (!notes.some((n) => n.site === site && n.message === message)) notes.push({ site, message });
  };
  settled.forEach((r, i) => {
    const { key, loc } = tasks[i];
    if (r.status === 'fulfilled') {
      const value = r.value;
      const list = Array.isArray(value) ? value : value.offers || [];
      if (!Array.isArray(value) && value.hasMore) hasMore = true;
      if (multi) {
        const isNationwide = NATIONWIDE_SITES.has(key);
        for (const offer of list) {
          offer.addressLabel = isNationwide ? 'ارسال سراسری' : loc.label;
          offer.addressId = isNationwide ? 'nationwide' : loc.id;
        }
      }
      offers.push(...list);
      if (!Array.isArray(value) && value.authExpired) {
        addNote(key, 'نشست ورود منقضی شده است؛ جستجو به‌صورت مهمان انجام شد');
      } else if (!Array.isArray(value) && value.mode === 'category') {
        addNote(key, 'بدون ورود، جستجوی اکالا فقط بر اساس دسته‌بندی‌ها انجام شد');
      }
      if (mode === 'search' && key === 'snapp' && !list.length) {
        addNote(key, 'در این آدرس نتیجه‌ای ندارد؛ اسنپ‌مارکت فقط در بعضی شهرها فروشگاه دارد');
      }
    } else {
      addError(key, loc, r.reason);
    }
  });
  if (siteKeys.includes('basalam')) {
    addNote('basalam', 'باسلام فقط کالاهای دارای تخفیف را نشان می‌دهد');
  }
  if (siteKeys.includes('snappfood') && (mode === 'deals' || mode === 'amazing') && !offers.some((o) => o.site === 'snappfood')) {
    addNote('snappfood', 'فود پارتی اسنپ فود در این ساعت فعال نیست یا در این آدرس رستورانی ندارد');
  }
  return { offers: dedupeOffers(offers), errors, notes, hasMore };
}

function buildResponse({ title, mode, offers, sort, errors, notes, locs, page = 1, hasMore = false }) {
  const groups = markBestValues(sortGroups(groupOffers(offers), sort));
  return {
    title,
    mode,
    address: locs[0],
    addresses: locs.map((l) => ({ id: l.id, label: l.label })),
    page,
    hasMore: !!hasMore,
    count: groups.length,
    offersCount: offers.length,
    groups,
    errors,
    notes,
    updatedAt: new Date().toISOString(),
  };
}

function pageParam(url) {
  return Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
}

/** Addresses to search with: all saved ones when «جستجو در همه آدرس‌ها» is on. */
function searchLocations() {
  const s = getState();
  if (s.searchAll !== false && s.addresses.length > 1) return s.addresses;
  return [s.address];
}

/** Make an address active and add it to the saved list (same place not added twice). */
function saveAddress(address) {
  const s = getState();
  const list = [...s.addresses];
  const same = list.find((a) => {
    const aLat = Number(a.lat);
    const aLon = Number(a.lon);
    const bLat = Number(address.lat);
    const bLon = Number(address.lon);
    const sameCoords = aLat.toFixed(4) === bLat.toFixed(4) && aLon.toFixed(4) === bLon.toFixed(4);
    const nearSameLabel =
      a.label === address.label && Math.abs(aLat - bLat) <= 0.01 && Math.abs(aLon - bLon) <= 0.01;
    return sameCoords || nearSameLabel;
  });
  const entry = same
    ? { ...same, ...address, name: address.name || same.name || '' }
    : { id: randomUUID(), ...address };
  if (!entry.name) delete entry.name;
  const idx = list.findIndex((a) => a.id === entry.id);
  if (idx >= 0) list[idx] = entry;
  else list.push(entry);
  updateState({ address: entry, addresses: list });
  cache.clear();
  return publicState();
}

async function handleApi(req, res, url) {
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /api/state') {
    return sendJson(res, 200, { ...publicState(), categories: CATEGORIES });
  }

  if (route === 'POST /api/address') {
    const body = await readBody(req);
    const name = String(body.name || '').trim().slice(0, 40);
    let address;
    if (body.lat !== undefined && body.lon !== undefined) {
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw new HttpError('مختصات نامعتبر است', 400);
      }
      let label = String(body.label || '').trim();
      if (!label) {
        try {
          const found = await reverseGeocode(lat, lon);
          label = found.label;
        } catch {
          label = `موقعیت GPS (${lat.toFixed(4)}، ${lon.toFixed(4)})`;
        }
      }
      address = { label: label || `موقعیت GPS (${lat.toFixed(4)}، ${lon.toFixed(4)})`, lat, lon };
    } else {
      const found = await geocodeAddress(body.query);
      address = { label: found.label, lat: found.lat, lon: found.lon };
    }
    if (name) address.name = name;
    return sendJson(res, 200, saveAddress(address));
  }

  if (route === 'POST /api/addresses/select') {
    const body = await readBody(req);
    const s = getState();
    const found = s.addresses.find((a) => a.id === String(body.id || ''));
    if (!found) throw new HttpError('آدرس پیدا نشد', 404);
    updateState({ address: found });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/addresses/remove') {
    const body = await readBody(req);
    const id = String(body.id || '');
    const s = getState();
    const list = s.addresses.filter((a) => a.id !== id);
    if (!list.length || list.length === s.addresses.length) throw new HttpError('آدرس پیدا نشد', 404);
    const address = s.address.id === id ? list[0] : s.address;
    updateState({ address, addresses: list });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/addresses/search-all') {
    const body = await readBody(req);
    updateState({ searchAll: !!body.enabled });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/addresses/rename') {
    const body = await readBody(req);
    const id = String(body.id || '');
    const hasName = Object.prototype.hasOwnProperty.call(body, 'name');
    const name = hasName ? String(body.name || '').trim().slice(0, 40) : undefined;
    const label = body.label !== undefined ? String(body.label || '').trim().slice(0, 80) : undefined;
    if (label !== undefined && !label && !hasName) throw new HttpError('نام یا نشانی آدرس را وارد کنید', 400);
    const s = getState();
    const idx = s.addresses.findIndex((a) => a.id === id);
    if (idx < 0) throw new HttpError('آدرس پیدا نشد', 404);
    const updated = { ...s.addresses[idx] };
    if (label) updated.label = label;
    if (hasName) {
      if (name) updated.name = name;
      else delete updated.name;
    }
    const list = [...s.addresses];
    list[idx] = updated;
    const address = s.address.id === id ? updated : s.address;
    updateState({ address, addresses: list });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/okala/request-otp') {
    const body = await readBody(req);
    const result = await okala.requestOtp(body.mobile, { deviceId: getDeviceId('okala') });
    return sendJson(res, 200, { ok: true, mobile: result.mobile });
  }

  if (route === 'POST /api/okala/verify') {
    const body = await readBody(req);
    const tokens = await okala.verifyOtp(body.mobile, body.code, { deviceId: getDeviceId('okala') });
    updateState({ okala: tokens });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/okala/logout') {
    updateState({ okala: null });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/jet/request-otp') {
    const body = await readBody(req);
    const result = await jet.requestOtp(body.mobile);
    return sendJson(res, 200, { ok: true, mobile: result.mobile });
  }

  if (route === 'POST /api/jet/verify') {
    const body = await readBody(req);
    const account = await jet.verifyOtp(body.mobile, body.code);
    updateState({ jet: account });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/jet/logout') {
    updateState({ jet: null });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/snapp/request-otp') {
    const body = await readBody(req);
    const result = await snapp.requestOtp(body.mobile);
    return sendJson(res, 200, { ok: true, mobile: result.mobile });
  }

  if (route === 'POST /api/snapp/verify') {
    const body = await readBody(req);
    const account = await snapp.verifyOtp(body.mobile, body.code, { deviceId: getDeviceId('snapp') });
    updateState({ snapp: account });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/snapp/logout') {
    updateState({ snapp: null });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/basalam/request-otp') {
    const body = await readBody(req);
    const result = await basalam.requestOtp(body.mobile);
    return sendJson(res, 200, { ok: true, mobile: result.mobile });
  }

  if (route === 'POST /api/basalam/verify') {
    const body = await readBody(req);
    const account = await basalam.verifyOtp(body.mobile, body.code);
    updateState({ basalam: account });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'POST /api/basalam/logout') {
    updateState({ basalam: null });
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'GET /api/suggest') {
    const q = String(url.searchParams.get('q') || '').trim();
    const list = await suggestions(q);
    return sendJson(res, 200, { suggestions: list });
  }

  const extractExtraOpts = (searchParams, base = {}) => {
    const out = { ...base };
    if (searchParams.get('isPro') === '1') out.isPro = true;
    if (searchParams.get('includeNoDiscount') === '1') out.includeNoDiscount = true;
    const section = String(searchParams.get('section') || '').trim();
    if (section) out.section = section;
    const business = String(searchParams.get('business') || '').trim();
    if (business && !out.business) out.business = business;
    if (searchParams.get('kalabarg') === '1') out.kalabarg = true;
    return out;
  };
  const extraCacheTag = (extra) => {
    const parts = [];
    if (extra.isPro) parts.push('pro');
    if (extra.includeNoDiscount) parts.push('all');
    if (extra.section) parts.push(`sec=${extra.section}`);
    if (extra.business) parts.push(`biz=${extra.business}`);
    if (extra.kalabarg) parts.push('kb');
    return parts.length ? `:${parts.join('&')}` : '';
  };

  if (route === 'GET /api/deals') {
    const locs = searchLocations();
    const sort = url.searchParams.get('sort') || 'discount';
    const siteKeys = selectedSites(url.searchParams.get('sites'));
    const page = pageParam(url);
    const q = String(url.searchParams.get('q') || '').trim();
    const fresh = url.searchParams.get('fresh') === '1';
    const extra = extractExtraOpts(url.searchParams);
    const key = `deals:${q}:${JSON.stringify(locs)}:${sort}:${siteKeys.join(',')}:p${page}${extraCacheTag(extra)}`;
    const cached = fresh ? null : cacheGet(key);
    if (cached) return sendJson(res, 200, cached);
    const useSearch = q.length >= 2;
    const targetSites = extra.kalabarg ? siteKeys.filter((k) => k === 'okala') : siteKeys;
    const finalSites = targetSites.length ? targetSites : extra.kalabarg ? ['okala'] : siteKeys;
    const { offers, errors, notes, hasMore } = useSearch
      ? await collectFromSites(finalSites, 'search', q, locs, page, extra)
      : await collectFromSites(finalSites, 'deals', '', locs, page, extra);
    const title = extra.kalabarg
      ? (useSearch ? `کالابرگی اکالا — «${q}»` : 'کالاهای مشمول کالابرگ (اکالا)')
      : (useSearch ? `پیشنهادهای ویژه — «${q}»` : 'پیشنهادهای ویژه امروز');
    const data = buildResponse({ title, mode: 'deals', offers, sort, errors, notes, locs, page, hasMore });
    cacheSet(key, data);
    return sendJson(res, 200, data);
  }

  if (route === 'GET /api/amazing') {
    const locs = searchLocations();
    const sort = url.searchParams.get('sort') || 'discount';
    const siteKeys = selectedSites(url.searchParams.get('sites'));
    const page = pageParam(url);
    const q = String(url.searchParams.get('q') || '').trim();
    const fresh = url.searchParams.get('fresh') === '1';
    const extra = extractExtraOpts(url.searchParams);
    const key = `amazing:${q}:${JSON.stringify(locs)}:${sort}:${siteKeys.join(',')}:p${page}${extraCacheTag(extra)}`;
    const cached = fresh ? null : cacheGet(key);
    if (cached) return sendJson(res, 200, cached);
    const targetSites = extra.kalabarg ? ['okala'] : siteKeys;
    const { offers, errors, notes, hasMore } = await collectFromSites(targetSites, 'amazing', '', locs, page, extra);
    const tokens = q.length >= 2 ? tokenize(q) : [];
    const filtered = tokens.length
      ? offers.filter((o) => {
          const words = normalizeText(o.title).split(' ');
          return tokens.every((t) => words.some((w) => w === t || (t.length >= 4 && w.startsWith(t))));
        })
      : offers;
    const title = tokens.length ? `شگفت‌انگیزها — نتیجه جستجو برای «${q}»` : 'شگفت‌انگیزها';
    const data = buildResponse({ title, mode: 'amazing', offers: filtered, sort, errors, notes, locs, page, hasMore: hasMore && !tokens.length });
    cacheSet(key, data);
    return sendJson(res, 200, data);
  }

  if (route === 'GET /api/search') {
    const q = String(url.searchParams.get('q') || '').trim();
    const extra = extractExtraOpts(url.searchParams);
    if (q.length < 2 && !extra.kalabarg) throw new HttpError('نام کالا را وارد کنید (حداقل ۲ حرف)', 400);
    const locs = parseLocsParam(url) || searchLocations();
    const province = String(url.searchParams.get('province') || '').trim().slice(0, 40);
    const sort = url.searchParams.get('sort') || 'discount';
    const siteKeys = selectedSites(url.searchParams.get('sites'));
    const page = pageParam(url);
    const fresh = url.searchParams.get('fresh') === '1';
    const flat = url.searchParams.get('flat') === '1';
    const key = `search:${q}:${province}:${JSON.stringify(locs)}:${sort}:${siteKeys.join(',')}:p${page}${flat ? ':flat' : ''}${extraCacheTag(extra)}`;
    const cached = fresh ? null : cacheGet(key);
    if (cached) return sendJson(res, 200, cached);
    const targetSites = extra.kalabarg ? ['okala'] : siteKeys;
    const [searchRes, amazingRes] = await Promise.all([
      collectFromSites(targetSites, 'search', q, locs, page, extra),
      flat && !extra.kalabarg ? collectFromSites(targetSites, 'amazing', '', locs, 1, extra) : Promise.resolve(null),
    ]);
    const { offers, errors, notes, hasMore } = searchRes;
    const title = extra.kalabarg
      ? (q.length >= 2 ? `کالابرگی اکالا — «${q}»` : 'کالاهای مشمول کالابرگ (اکالا)')
      : province
        ? `ارزان‌ترین‌های استان ${province} برای «${q}»`
        : `نتیجه جستجو برای «${q}»`;
    const data = buildResponse({ title, mode: 'search', offers, sort, errors, notes, locs, page, hasMore });
    if (flat && !extra.kalabarg) {
      const merged = mergeFlatProvinceOffers(offers, amazingRes?.offers || [], q);
      data.rawCount = merged.rawCount;
      data.amazingCount = merged.amazingCount;
      data.offers = merged.offers;
    }
    cacheSet(key, data);
    return sendJson(res, 200, data);
  }

  if (route === 'GET /api/backup') {
    assertSameOrigin(req);
    return sendJson(res, 200, {
      app: 'takhfif-yab',
      exportedAt: new Date().toISOString(),
      server: getState(),
    });
  }

  if (route === 'POST /api/backup') {
    assertSameOrigin(req);
    const body = await readBody(req);
    if (!body || typeof body !== 'object' || (body.app && body.app !== 'takhfif-yab')) {
      throw new HttpError('فایل پشتیبان معتبر نیست', 400);
    }
    const source = body.state && typeof body.state === 'object' ? body.state : body.server && typeof body.server === 'object' ? body.server : body;
    const next = normalizeBackupState(source, getState());
    if (!next.addresses.length) throw new HttpError('فایل پشتیبان آدرس معتبری ندارد', 400);
    updateState(next);
    cache.clear();
    return sendJson(res, 200, publicState());
  }

  if (route === 'GET /api/category') {
    const cat = CATEGORIES.find((c) => c.id === url.searchParams.get('id'));
    if (!cat) throw new HttpError('دسته‌بندی پیدا نشد', 404);
    const locs = searchLocations();
    const sort = url.searchParams.get('sort') || 'discount';
    const siteKeys = selectedSites(url.searchParams.get('sites'));
    const page = pageParam(url);
    const q = String(url.searchParams.get('q') || '').trim();
    const fresh = url.searchParams.get('fresh') === '1';
    const extra = extractExtraOpts(url.searchParams, cat.business ? { business: cat.business } : {});
    const key = `category:${cat.id}:${q}:${JSON.stringify(locs)}:${sort}:${siteKeys.join(',')}:p${page}${extraCacheTag(extra)}`;
    const cached = fresh ? null : cacheGet(key);
    if (cached) return sendJson(res, 200, cached);
    const targetSites = extra.kalabarg ? ['okala'] : siteKeys;
    const searchTerm = q.length >= 2 ? q : cat.query;
    const { offers, errors, notes, hasMore } = await collectFromSites(targetSites, 'search', searchTerm, locs, page, extra);
    const title = q.length >= 2 ? `دسته‌بندی ${cat.title} — «${q}»` : `دسته‌بندی ${cat.title}`;
    const data = buildResponse({ title, mode: 'category', offers, sort, errors, notes, locs, page, hasMore });
    cacheSet(key, data);
    return sendJson(res, 200, data);
  }

  if (route === 'GET /api/stores') {
    const locs = searchLocations();
    const siteKeys = selectedSites(url.searchParams.get('sites'));
    const fresh = url.searchParams.get('fresh') === '1';
    const key = `stores:${JSON.stringify(locs)}:${siteKeys.join(',')}`;
    const cached = fresh ? null : cacheGet(key);
    if (cached) return sendJson(res, 200, cached);
    const session = getState();
    const callOptsFor = (site) => ({
      deviceId: site === 'okala' || site === 'snapp' ? getDeviceId(site) : undefined,
      onSessionUpdate: (next) => {
        if (next) updateState({ [site]: next });
      },
    });
    const result = await collectStores({ siteKeys, locs, session, adapters: STORE_ADAPTERS, callOptsFor });
    const data = {
      title: 'فروشگاه‌های منطقه شما',
      addresses: locs.map((l) => ({ id: l.id, label: l.label })),
      count: result.stores.length,
      stores: result.stores,
      errors: result.errors,
      notes: result.notes,
      updatedAt: new Date().toISOString(),
    };
    cacheSet(key, data);
    return sendJson(res, 200, data);
  }

  if (route === 'GET /api/store') {
    const site = String(url.searchParams.get('site') || '').trim();
    const id = String(url.searchParams.get('id') || '').trim();
    if (!STORE_ADAPTERS[site] || !id) throw new HttpError('فروشگاه پیدا نشد', 404);
    const s = getState();
    const addrId = String(url.searchParams.get('addressId') || '').trim();
    const address = (addrId && s.addresses.find((a) => a.id === addrId)) || s.address;
    const session = getState();
    const callOptsFor = (key) => ({
      deviceId: key === 'okala' || key === 'snapp' ? getDeviceId(key) : undefined,
      onSessionUpdate: (next) => {
        if (next) updateState({ [key]: next });
      },
    });
    try {
      const data = await getStoreContent({
        site,
        id,
        address,
        query: String(url.searchParams.get('q') || '').trim(),
        category: String(url.searchParams.get('category') || '').trim(),
        page: pageParam(url),
        session,
        adapters: STORE_ADAPTERS,
        callOptsFor,
      });
      return sendJson(res, 200, data);
    } catch (err) {
      const message = friendlySiteError(site, err);
      throw new HttpError(message, err.status || 500);
    }
  }

  if (route === 'GET /api/update-check') {
    const force = url.searchParams.get('force') === '1';
    if (!force && updateCheckCache && Date.now() - updateCheckCache.at < UPDATE_CHECK_TTL_MS) {
      return sendJson(res, 200, { ...updateCheckCache.value, cached: true });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const ghRes = await rawFetch('https://api.github.com/repos/aminsg/takhfifyab/releases/latest', {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'takhfif-yab/3.1',
        },
        signal: controller.signal,
      });
      if (ghRes.status === 404) {
        return sendJson(res, 200, {
          ok: false,
          reason: 'not_found',
          message: 'نسخه منتشرشده‌ای در گیت‌هاب پیدا نشد یا مخزن خصوصی است.',
        });
      }
      if (!ghRes.ok) {
        return sendJson(res, 200, {
          ok: false,
          reason: 'http',
          status: ghRes.status,
          message: `پاسخ غیرمنتظره از گیت‌هاب (HTTP ${ghRes.status})`,
        });
      }
      const rel = await ghRes.json();
      const assets = Array.isArray(rel?.assets) ? rel.assets : [];
      const apkAsset = assets.find((a) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk'));
      const safeGhUrl = (raw) =>
        typeof raw === 'string' && /^https:\/\/github\.com\/aminsg\/takhfifyab(\/|$)/i.test(raw) ? raw : '';
      const payload = {
        ok: true,
        latestTag: String(rel?.tag_name || ''),
        version: String(rel?.tag_name || '').replace(/^v/i, ''),
        name: String(rel?.name || rel?.tag_name || ''),
        body: String(rel?.body || '').slice(0, 600),
        htmlUrl: safeGhUrl(rel?.html_url),
        apkUrl: safeGhUrl(apkAsset?.browser_download_url),
        apkName: apkAsset ? String(apkAsset.name) : '',
        publishedAt: String(rel?.published_at || ''),
      };
      updateCheckCache = { at: Date.now(), value: payload };
      return sendJson(res, 200, payload);
    } catch {
      return sendJson(res, 200, {
        ok: false,
        reason: 'network',
        message: 'اتصال به گیت‌هاب برقرار نشد.',
      });
    } finally {
      clearTimeout(timer);
    }
  }

  if (route === 'GET /api/diagnostics') {
    const s = getState();
    const loc = s.address;
    const results = await Promise.all(
      DEFAULT_SITES.map(async (key) => {
        const adapter = ADAPTERS[key];
        const started = Date.now();
        const loggedIn = key === 'digikala' ? null : !!s[key];
        try {
          const val = await adapter.deals(loc, s[key] || undefined, {
            page: 1,
            deviceId: key === 'okala' || key === 'snapp' ? getDeviceId(key) : undefined,
            onSessionUpdate: (next) => {
              if (next) updateState({ [key]: next });
            },
          });
          const list = Array.isArray(val) ? val : val?.offers || [];
          const latencyMs = Date.now() - started;
          let detail = `${list.length} کالا دریافت شد`;
          if (!Array.isArray(val) && val?.authExpired) {
            detail = `نشست ورود منقضی شده (حالت مهمان) — ${list.length} کالا`;
          } else if (!Array.isArray(val) && val?.mode === 'category') {
            detail = `اتصال مهمان برقرار است — ${list.length} کالا`;
          }
          return {
            site: key,
            siteName: adapter.name,
            ok: true,
            status: 200,
            latencyMs,
            offersCount: list.length,
            loggedIn,
            detail,
          };
        } catch (err) {
          return {
            site: key,
            siteName: adapter.name,
            ok: false,
            status: err?.status || 0,
            latencyMs: Date.now() - started,
            offersCount: 0,
            loggedIn,
            detail: friendlySiteError(key, err),
          };
        }
      }),
    );
    return sendJson(res, 200, {
      checkedAt: new Date().toISOString(),
      address: loc?.label || '',
      results,
    });
  }

  if (route === 'GET /api/barcode') {
    const code = String(url.searchParams.get('code') || '').replace(/[^\d]/g, '');
    if (code.length < 8 || code.length > 14) {
      throw new HttpError('بارکد معتبر نیست (باید بین ۸ تا ۱۴ رقم باشد)', 400);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const offRes = await rawFetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_fa,generic_name,generic_name_fa,brands,image_small_url`, {
        headers: { 'User-Agent': 'takhfif-yab/3.1 (amin.aghazadeh0098@gmail.com)' },
        signal: controller.signal,
      });
      if (!offRes.ok) {
        return sendJson(res, 200, { found: false, barcode: code, query: code });
      }
      const data = await offRes.json();
      const p = data?.status === 1 ? data.product : null;
      if (!p) return sendJson(res, 200, { found: false, barcode: code, query: code });
      const name = String(p.product_name_fa || p.product_name || p.generic_name_fa || p.generic_name || '').trim();
      const brand = String(p.brands || '').split(',')[0].trim();
      const query = [name, brand].filter(Boolean).join(' ').trim() || code;
      return sendJson(res, 200, {
        found: !!name,
        barcode: code,
        name,
        brand,
        query,
        image: typeof p.image_small_url === 'string' && /^https:\/\//i.test(p.image_small_url) ? p.image_small_url : '',
      });
    } catch {
      return sendJson(res, 200, { found: false, barcode: code, query: code });
    } finally {
      clearTimeout(timer);
    }
  }

  if (route === 'GET /api/image-proxy') {
    const rawUrl = String(url.searchParams.get('url') || '').trim();
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new HttpError('آدرس تصویر نامعتبر است', 400);
    }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.port && parsed.port !== '443')) {
      throw new HttpError('آدرس تصویر مجاز نیست', 400);
    }
    const allowedSuffixes = [
      '.snapp.express',
      '.snapp.market',
      '.snappmarket.com',
      '.snappfood.ir',
      '.snapp.ir',
      '.digikala.com',
      '.dkstatics.com',
      '.okala.com',
      '.okala.ir',
      '.basalam.com',
      '.bsstatic.ir',
      '.openfoodfacts.org',
    ];
    const host = parsed.hostname.toLowerCase();
    if (!allowedSuffixes.some((s) => host === s.slice(1) || host.endsWith(s))) {
      throw new HttpError('دامنه تصویر مجاز نیست', 403);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6_000);
    try {
      const imgRes = await rawFetch(parsed.toString(), {
        redirect: 'error',
        headers: { Accept: 'image/*' },
        signal: controller.signal,
      });
      if (!imgRes.ok) {
        throw new HttpError('دریافت تصویر ناموفق بود', 502);
      }
      const ctype = String(imgRes.headers.get('content-type') || '').toLowerCase();
      if (!ctype.startsWith('image/')) {
        throw new HttpError('پاسخ سرور تصویر نیست', 415);
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (!buf.length || buf.length > 2_500_000) {
        throw new HttpError('حجم تصویر مجاز نیست', 413);
      }
      res.writeHead(200, {
        'Content-Type': ctype.split(';')[0],
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(buf);
      return;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError('خطا در دریافت تصویر', 502);
    } finally {
      clearTimeout(timer);
    }
  }

  throw new HttpError('مسیر پیدا نشد', 404);
}

function serveStatic(req, res, url) {
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad Request');
  }
  if (rel === '/') rel = '/index.html';
  const filePath = path.resolve(PUBLIC_DIR, `.${rel}`);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url);
    }
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (!res.headersSent) sendJson(res, status, { error: err.message || 'خطای سرور' });
    else res.end();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Takhfif-Yab is running on http://localhost:${PORT}`);
});
