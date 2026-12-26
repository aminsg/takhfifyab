/**
 * Server-less Android local execution bridge.
 * When `window.TakhfifNative` is injected by MainActivity.kt:
 *  - Routes all HTTP requests through Kotlin OkHttp (bypasses CORS, sends Origin/Referer/Cookie headers, handles DigiCDN 307 cookies).
 *  - Persists logins, refresh tokens, device IDs, and delivery addresses encrypted in Android Keystore (EncryptedSharedPreferences).
 *  - Executes all store adapters, geocoding, suggestions, and aggregation directly on-device with zero intermediary server.
 */

const SECURE_STATE_KEY = 'takhfif_secure_state_v1';

const CATEGORIES = [
  { id: 'dairy', title: 'لبنیات', icon: 'dairy', query: 'لبنیات' },
  { id: 'protein', title: 'گوشت و پروتئین', icon: 'protein', query: 'گوشت', business: 'meat_shop' },
  { id: 'fruit', title: 'میوه و سبزیجات', icon: 'fruit', query: 'میوه', business: 'produce' },
  { id: 'drinks', title: 'نوشیدنی‌ها', icon: 'drinks', query: 'نوشیدنی' },
  { id: 'snacks', title: 'تنقلات', icon: 'snacks', query: 'تنقلات' },
  { id: 'breakfast', title: 'صبحانه', icon: 'breakfast', query: 'صبحانه' },
  { id: 'groceries', title: 'خواربار', icon: 'groceries', query: 'خواربار' },
  { id: 'cleaning', title: 'شوینده و نظافت', icon: 'cleaning', query: 'شوینده' },
  { id: 'hygiene', title: 'بهداشتی', icon: 'hygiene', query: 'بهداشتی' },
];

const DEFAULT_LOCAL_STATE = {
  address: { id: 'default-tehran', label: 'تهران، ونک', lat: 35.7574525, lon: 51.409882 },
  addresses: [{ id: 'default-tehran', label: 'تهران، ونک', lat: 35.7574525, lon: 51.409882 }],
  searchAll: true,
  deviceIds: { okala: null, snapp: null },
  okala: null,
  jet: null,
  snapp: null,
  basalam: null,
};

const pendingHttp = new Map();
let httpCounter = 0;

window.__takhfifResolveHttp = (callbackId, rawJson) => {
  const entry = pendingHttp.get(callbackId);
  if (!entry) return;
  pendingHttp.delete(callbackId);
  try {
    const res = JSON.parse(rawJson);
    if (res.status === 0) {
      entry.reject(new Error(res.error || 'خطا در اتصال به شبکه'));
      return;
    }
    entry.resolve({
      ok: !!res.ok,
      status: res.status,
      text: async () => res.text || '',
      json: async () => JSON.parse(res.text || '{}'),
      headers: { get: () => null, getSetCookie: () => [] },
    });
  } catch (err) {
    entry.reject(err);
  }
};

export function isNativeAndroid() {
  return typeof window !== 'undefined' && typeof window.TakhfifNative?.httpRequest === 'function';
}

export function installNativeFetch() {
  if (!isNativeAndroid()) return false;
  globalThis.__takhfifFetch = (url, options = {}) => {
    const callbackId = `cb_${++httpCounter}_${Date.now()}`;
    return new Promise((resolve, reject) => {
      pendingHttp.set(callbackId, { resolve, reject });
      try {
        window.TakhfifNative.httpRequest(
          callbackId,
          JSON.stringify({
            url: String(url),
            method: options.method || 'GET',
            headers: options.headers || {},
            body: typeof options.body === 'string' ? options.body : options.body ? String(options.body) : null,
          }),
        );
      } catch (err) {
        pendingHttp.delete(callbackId);
        reject(err);
      }
    });
  };
  return true;
}

function makeUuid() {
  return globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadLocalState() {
  let raw = null;
  try {
    if (isNativeAndroid()) raw = JSON.parse(window.TakhfifNative.secureGet(SECURE_STATE_KEY) || 'null');
    else raw = JSON.parse(localStorage.getItem(SECURE_STATE_KEY) || 'null');
  } catch {
    raw = null;
  }
  const s = { ...structuredClone(DEFAULT_LOCAL_STATE), ...(raw || {}) };
  if (!Array.isArray(s.addresses) || !s.addresses.length) s.addresses = [s.address];
  if (!s.deviceIds) s.deviceIds = {};
  for (const k of ['okala', 'snapp']) {
    if (!s.deviceIds[k]) s.deviceIds[k] = makeUuid();
  }
  saveLocalState(s);
  return s;
}

function saveLocalState(s) {
  const txt = JSON.stringify(s);
  if (isNativeAndroid()) window.TakhfifNative.secureSet(SECURE_STATE_KEY, txt);
  else localStorage.setItem(SECURE_STATE_KEY, txt);
}

function maskMobile(m) {
  if (!m || m.length < 8) return '';
  return `${m.slice(0, 4)}***${m.slice(-4)}`;
}

function toPublic(s) {
  return {
    address: s.address,
    addresses: s.addresses,
    searchAll: s.searchAll !== false,
    okala: s.okala ? { loggedIn: true, mobile: s.okala.mobile, masked: maskMobile(s.okala.mobile) } : { loggedIn: false },
    jet: s.jet ? { loggedIn: true, mobile: s.jet.mobile || '', masked: maskMobile(s.jet.mobile || '') } : { loggedIn: false },
    snapp: s.snapp ? { loggedIn: true, mobile: s.snapp.mobile || '', masked: maskMobile(s.snapp.mobile || '') } : { loggedIn: false },
    basalam: s.basalam ? { loggedIn: true, mobile: s.basalam.mobile || '', masked: maskMobile(s.basalam.mobile || '') } : { loggedIn: false },
    categories: CATEGORIES,
  };
}

let cachedModules = null;
const localCache = new Map();
const LOCAL_CACHE_TTL = 120_000;

async function loadModules() {
  if (cachedModules) return cachedModules;
  installNativeFetch();
  const [agg, geo, sug, jet, okala, snapp, basalam, digikala] = await Promise.all([
    import('./lib/aggregate.js'),
    import('./lib/geocode.js'),
    import('./lib/suggest.js'),
    import('./lib/sites/jet.js'),
    import('./lib/sites/okala.js'),
    import('./lib/sites/snapp.js'),
    import('./lib/sites/basalam.js'),
    import('./lib/sites/digikala.js'),
  ]);
  cachedModules = {
    agg,
    geo,
    sug,
    adapters: {
      jet: { name: 'دیجی‌کالا جت', mod: jet },
      okala: { name: 'اکالا', mod: okala },
      snapp: { name: 'اسنپ‌مارکت', mod: snapp },
      basalam: { name: 'باسلام', mod: basalam },
      digikala: { name: 'هایپرمارکت دیجی‌کالا', mod: digikala },
    },
  };
  return cachedModules;
}

export async function nativeApi(path, options = {}) {
  const url = new URL(path, 'https://appassets.androidplatform.net');
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};
  const route = `${method} ${url.pathname}`;
  const s = loadLocalState();

  if (route === 'GET /api/state') return toPublic(s);

  const { agg, geo, sug, adapters } = await loadModules();

  if (route === 'POST /api/address') {
    let addr;
    if (body.lat !== undefined && body.lon !== undefined) {
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      let label = String(body.label || '').trim();
      if (!label) {
        try {
          label = (await geo.reverseGeocode(lat, lon)).label;
        } catch {
          label = `موقعیت GPS (${lat.toFixed(4)}، ${lon.toFixed(4)})`;
        }
      }
      addr = { label, lat, lon };
    } else {
      const found = await geo.geocodeAddress(body.query);
      addr = { label: found.label, lat: found.lat, lon: found.lon };
    }
    const existing = s.addresses.find(
      (a) =>
        (Number(a.lat).toFixed(4) === Number(addr.lat).toFixed(4) &&
          Number(a.lon).toFixed(4) === Number(addr.lon).toFixed(4)) ||
        a.label === addr.label,
    );
    const entry = existing ? { ...existing, ...addr } : { id: makeUuid(), ...addr };
    s.addresses = existing ? s.addresses.map((a) => (a.id === entry.id ? entry : a)) : [...s.addresses, entry];
    s.address = entry;
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  if (route === 'POST /api/addresses/select') {
    const found = s.addresses.find((a) => a.id === String(body.id || ''));
    if (!found) throw new Error('آدرس پیدا نشد');
    s.address = found;
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  if (route === 'POST /api/addresses/remove') {
    const list = s.addresses.filter((a) => a.id !== String(body.id || ''));
    if (!list.length) throw new Error('حداقل یک آدرس باید باقی بماند');
    s.addresses = list;
    if (s.address.id === String(body.id || '')) s.address = list[0];
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  if (route === 'POST /api/addresses/search-all') {
    s.searchAll = !!body.enabled;
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  const otpMatch = route.match(/^POST \/api\/(okala|jet|snapp|basalam)\/(request-otp|verify|logout)$/);
  if (otpMatch) {
    const [, site, action] = otpMatch;
    const mod = adapters[site].mod;
    if (action === 'logout') {
      s[site] = null;
      saveLocalState(s);
      localCache.clear();
      return toPublic(s);
    }
    if (action === 'request-otp') {
      const res = await mod.requestOtp(body.mobile, { deviceId: s.deviceIds[site] });
      return { ok: true, mobile: res.mobile };
    }
    const tokens = await mod.verifyOtp(body.mobile, body.code, { deviceId: s.deviceIds[site] });
    s[site] = tokens;
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  if (route === 'GET /api/suggest') {
    const list = await sug.suggestions(url.searchParams.get('q') || '');
    return { suggestions: list };
  }

  const locs = s.searchAll !== false && s.addresses.length > 1 ? s.addresses : [s.address];
  const siteKeys = String(url.searchParams.get('sites') || Object.keys(adapters).join(','))
    .split(',')
    .map((k) => k.trim())
    .filter((k) => adapters[k]);
  const sort = url.searchParams.get('sort') || 'discount';
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const fresh = url.searchParams.get('fresh') === '1';

  const cacheKey = `${route}?${url.searchParams.toString()}:${JSON.stringify(locs)}`;
  if (!fresh) {
    const hit = localCache.get(cacheKey);
    if (hit && Date.now() - hit.at < LOCAL_CACHE_TTL) return hit.value;
  }

  let mode = 'deals';
  let query = '';
  let title = 'پیشنهادهای ویژه امروز';
  let extra = {};

  if (route === 'GET /api/amazing') {
    mode = 'amazing';
    query = String(url.searchParams.get('q') || '').trim();
    title = query.length >= 2 ? `شگفت‌انگیزها — نتیجه جستجو برای «${query}»` : 'شگفت‌انگیزها';
  } else if (route === 'GET /api/search') {
    mode = 'search';
    query = String(url.searchParams.get('q') || '').trim();
    if (query.length < 2) throw new Error('نام کالا را وارد کنید (حداقل ۲ حرف)');
    title = `نتیجه جستجو برای «${query}»`;
  } else if (route === 'GET /api/category') {
    const cat = CATEGORIES.find((c) => c.id === url.searchParams.get('id'));
    if (!cat) throw new Error('دسته‌بندی پیدا نشد');
    mode = 'category';
    query = cat.query;
    title = `دسته‌بندی ${cat.title}`;
    if (cat.business) extra = { business: cat.business };
  }

  const tasks = [];
  for (const key of siteKeys) for (const loc of locs) tasks.push({ key, loc });
  const settled = await Promise.allSettled(
    tasks.map(({ key, loc }) => {
      const mod = adapters[key].mod;
      const callOpts = {
        page,
        ...extra,
        deviceId: s.deviceIds[key],
        onSessionUpdate: (next) => {
          if (next) {
            s[key] = next;
            saveLocalState(s);
          }
        },
      };
      if (mode === 'deals') return mod.deals(loc, s[key] || undefined, callOpts);
      if (mode === 'amazing') return mod.amazing(loc, s[key] || undefined, callOpts);
      return mod.search(query, loc, s[key] || undefined, callOpts);
    }),
  );

  const offers = [];
  const errors = [];
  const notes = [];
  let hasMore = false;

  settled.forEach((r, i) => {
    const { key, loc } = tasks[i];
    if (r.status === 'fulfilled') {
      const value = r.value;
      const list = Array.isArray(value) ? value : value.offers || [];
      if (!Array.isArray(value) && value.hasMore) hasMore = true;
      if (locs.length > 1) {
        for (const o of list) {
          o.addressLabel = loc.label;
          o.addressId = loc.id;
        }
      }
      offers.push(...list);
      if (!Array.isArray(value) && value.authExpired) {
        notes.push({ site: key, message: 'نشست ورود منقضی شده؛ جستجو به‌صورت مهمان انجام شد' });
      } else if (!Array.isArray(value) && value.mode === 'category') {
        notes.push({ site: key, message: 'بدون ورود، جستجوی اکالا فقط بر اساس دسته‌بندی‌ها انجام شد' });
      }
    } else {
      errors.push({ site: key, siteName: adapters[key].name, message: r.reason?.message || 'خطای اتصال' });
    }
  });

  let finalOffers = agg.dedupeOffers(offers);
  if (mode === 'amazing' && query.length >= 2) {
    const tokens = agg.tokenize(query);
    finalOffers = finalOffers.filter((o) => {
      const words = agg.normalizeText(o.title).split(' ');
      return tokens.every((t) => words.some((w) => w === t || (t.length >= 4 && w.startsWith(t))));
    });
    hasMore = false;
  }

  const groups = agg.markBestValues(agg.sortGroups(agg.groupOffers(finalOffers), sort));
  const payload = {
    title,
    mode,
    address: locs[0],
    addresses: locs.map((l) => ({ id: l.id, label: l.label })),
    page,
    hasMore,
    count: groups.length,
    offersCount: finalOffers.length,
    groups,
    errors,
    notes,
    updatedAt: new Date().toISOString(),
  };
  localCache.set(cacheKey, { at: Date.now(), value: payload });
  return payload;
}
