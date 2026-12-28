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
    const rawHeaders = res.headers && typeof res.headers === 'object' ? res.headers : {};
    const lowerHeaders = new Map();
    for (const [k, v] of Object.entries(rawHeaders)) {
      lowerHeaders.set(String(k).toLowerCase(), String(v));
    }
    const setCookies = Array.isArray(res.setCookies) ? res.setCookies.map(String) : [];
    const bodyText = res.text || '';
    entry.resolve({
      ok: !!res.ok,
      status: res.status,
      text: async () => bodyText,
      json: async () => JSON.parse(bodyText || '{}'),
      arrayBuffer: async () => new TextEncoder().encode(bodyText).buffer,
      headers: {
        get: (name) => {
          const v = lowerHeaders.get(String(name || '').toLowerCase());
          return v !== undefined ? v : null;
        },
        getSetCookie: () => [...setCookies],
      },
    });
  } catch (err) {
    entry.reject(err);
  }
};

function normalizeHeaders(input) {
  const out = {};
  if (!input) return out;
  if (typeof Headers !== 'undefined' && input instanceof Headers) {
    input.forEach((v, k) => {
      out[k] = String(v);
    });
    return out;
  }
  if (Array.isArray(input)) {
    for (const pair of input) {
      if (Array.isArray(pair) && pair.length >= 2) out[String(pair[0])] = String(pair[1]);
    }
    return out;
  }
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined && v !== null) out[k] = String(v);
  }
  return out;
}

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
            redirect: options.redirect || 'follow',
            headers: normalizeHeaders(options.headers),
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
  const s = { ...structuredClone(DEFAULT_LOCAL_STATE), ...(raw && typeof raw === 'object' ? raw : {}) };
  const isValidAddr = (a) => a && typeof a === 'object' && Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lon)) && String(a.label || '').trim();
  s.addresses = Array.isArray(s.addresses) ? s.addresses.filter(isValidAddr) : [];
  if (!isValidAddr(s.address)) {
    s.address = s.addresses[0] || structuredClone(DEFAULT_LOCAL_STATE.address);
  }
  if (!s.addresses.length) s.addresses = [s.address];
  if (!s.deviceIds || typeof s.deviceIds !== 'object') s.deviceIds = {};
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

/** Parse province-wide search locations: lat,lon,label|lat,lon,label */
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

function applyBackupState(s, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanAddr = (a) => {
    if (!a || typeof a !== 'object') return null;
    const lat = Number(a.lat);
    const lon = Number(a.lon);
    const label = String(a.label || '').trim().slice(0, 100);
    if (!label || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { id: String(a.id || makeUuid()).slice(0, 80), label, lat, lon };
  };
  let addresses = Array.isArray(src.addresses) ? src.addresses.map(cleanAddr).filter(Boolean).slice(0, 20) : [];
  const seen = new Set();
  addresses = addresses.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  const active = cleanAddr(src.address) || addresses[0];
  if (active) {
    const stored = addresses.find((a) => a.id === active.id) || addresses.find((a) => a.label === active.label && a.lat === active.lat && a.lon === active.lon);
    if (stored) Object.assign(stored, { label: active.label, lat: active.lat, lon: active.lon });
    else addresses.push(active);
  }
  const activeStored = active
    ? addresses.find((a) => a.id === active.id) || addresses.find((a) => a.label === active.label && a.lat === active.lat && a.lon === active.lon) || addresses[0]
    : addresses[0];
  if (!activeStored) return false;
  const account = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const has = (k) => Object.prototype.hasOwnProperty.call(src, k);
  const deviceIds = src.deviceIds && typeof src.deviceIds === 'object' ? src.deviceIds : {};
  s.address = activeStored;
  s.addresses = addresses;
  s.searchAll = src.searchAll !== false;
  s.deviceIds = {
    okala: typeof deviceIds.okala === 'string' && deviceIds.okala ? deviceIds.okala : s.deviceIds?.okala || makeUuid(),
    snapp: typeof deviceIds.snapp === 'string' && deviceIds.snapp ? deviceIds.snapp : s.deviceIds?.snapp || makeUuid(),
  };
  // Backups from older versions have no account keys: keep the current sessions.
  s.okala = has('okala') ? account(src.okala) : account(s.okala);
  s.jet = has('jet') ? account(src.jet) : account(s.jet);
  s.snapp = has('snapp') ? account(src.snapp) : account(s.snapp);
  s.basalam = has('basalam') ? account(src.basalam) : account(s.basalam);
  return true;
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
const UPDATE_CHECK_TTL_MS = 3 * 60 * 60 * 1000;
let updateCheckCache = null;

async function loadModules() {
  if (cachedModules) return cachedModules;
  installNativeFetch();
  const [agg, geo, sug, jet, okala, snapp, basalam, digikala, snappfood, storesMod] = await Promise.all([
    import('./lib/aggregate.js'),
    import('./lib/geocode.js'),
    import('./lib/suggest.js'),
    import('./lib/sites/jet.js'),
    import('./lib/sites/okala.js'),
    import('./lib/sites/snapp.js'),
    import('./lib/sites/basalam.js'),
    import('./lib/sites/digikala.js'),
    import('./lib/sites/snappfood.js'),
    import('./lib/stores.js'),
  ]);
  cachedModules = {
    agg,
    geo,
    sug,
    storesMod,
    adapters: {
      jet: { name: 'دیجی‌کالا جت', mod: jet },
      okala: { name: 'اکالا', mod: okala },
      snapp: { name: 'اسنپ‌مارکت', mod: snapp },
      snappfood: { name: 'اسنپ فود', mod: snappfood },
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

  if (route === 'GET /api/backup') {
    return { app: 'takhfif-yab', exportedAt: new Date().toISOString(), server: s };
  }

  if (route === 'POST /api/backup') {
    if (!body || typeof body !== 'object' || (body.app && body.app !== 'takhfif-yab')) throw new Error('فایل پشتیبان معتبر نیست');
    const source = body.state && typeof body.state === 'object' ? body.state : body.server && typeof body.server === 'object' ? body.server : body;
    if (!applyBackupState(s, source)) throw new Error('فایل پشتیبان آدرس معتبری ندارد');
    saveLocalState(s);
    localCache.clear();
    return toPublic(s);
  }

  const { agg, geo, sug, adapters, storesMod } = await loadModules();

  if (route === 'POST /api/address') {
    let addr;
    if (body.lat !== undefined && body.lon !== undefined) {
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw new Error('مختصات نامعتبر است');
      }
      let label = String(body.label || '').trim();
      if (!label) {
        try {
          label = (await geo.reverseGeocode(lat, lon)).label;
        } catch {
          label = `موقعیت GPS (${lat.toFixed(4)}، ${lon.toFixed(4)})`;
        }
      }
      addr = { label: label || `موقعیت GPS (${lat.toFixed(4)}، ${lon.toFixed(4)})`, lat, lon };
    } else {
      const found = await geo.geocodeAddress(body.query);
      addr = { label: found.label, lat: found.lat, lon: found.lon };
    }
    const name = String(body.name || '').trim().slice(0, 40);
    if (name) addr.name = name;
    const existing = s.addresses.find((a) => {
      const aLat = Number(a.lat);
      const aLon = Number(a.lon);
      const bLat = Number(addr.lat);
      const bLon = Number(addr.lon);
      const sameCoords = aLat.toFixed(4) === bLat.toFixed(4) && aLon.toFixed(4) === bLon.toFixed(4);
      const nearSameLabel = a.label === addr.label && Math.abs(aLat - bLat) <= 0.01 && Math.abs(aLon - bLon) <= 0.01;
      return sameCoords || nearSameLabel;
    });
    const entry = existing ? { ...existing, ...addr, name: addr.name || existing.name || '' } : { id: makeUuid(), ...addr };
    if (!entry.name) delete entry.name;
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
    const id = String(body.id || '');
    const list = s.addresses.filter((a) => a.id !== id);
    if (list.length === s.addresses.length) throw new Error('آدرس پیدا نشد');
    if (!list.length) throw new Error('حداقل یک آدرس باید باقی بماند');
    s.addresses = list;
    if (s.address.id === id) s.address = list[0];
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

  if (route === 'POST /api/addresses/rename') {
    const id = String(body.id || '');
    const hasName = Object.prototype.hasOwnProperty.call(body, 'name');
    const name = hasName ? String(body.name || '').trim().slice(0, 40) : undefined;
    const label = body.label !== undefined ? String(body.label || '').trim().slice(0, 80) : undefined;
    if (label !== undefined && !label && !hasName) throw new Error('نام یا نشانی آدرس را وارد کنید');
    const found = s.addresses.find((a) => a.id === id);
    if (!found) throw new Error('آدرس پیدا نشد');
    const updated = { ...found };
    if (label) updated.label = label;
    if (hasName) {
      if (name) updated.name = name;
      else delete updated.name;
    }
    s.addresses = s.addresses.map((a) => (a.id === id ? updated : a));
    if (s.address.id === id) s.address = updated;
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

  if (route === 'GET /api/update-check') {
    const force = url.searchParams.get('force') === '1';
    if (!force && updateCheckCache && Date.now() - updateCheckCache.at < UPDATE_CHECK_TTL_MS) {
      return { ...updateCheckCache.value, cached: true };
    }
    try {
      const ghRes = await globalThis.__takhfifFetch('https://api.github.com/repos/aminsg/takhfifyab/releases/latest', {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'takhfif-yab/3.1',
        },
      });
      if (ghRes.status === 404) {
        return {
          ok: false,
          reason: 'not_found',
          message: 'نسخه منتشرشده‌ای در گیت‌هاب پیدا نشد یا مخزن خصوصی است.',
        };
      }
      if (!ghRes.ok) {
        return {
          ok: false,
          reason: 'http',
          status: ghRes.status,
          message: `پاسخ غیرمنتظره از گیت‌هاب (HTTP ${ghRes.status})`,
        };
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
      return payload;
    } catch {
      return { ok: false, reason: 'network', message: 'اتصال به گیت‌هاب برقرار نشد.' };
    }
  }

  if (route === 'GET /api/diagnostics') {
    const loc = s.address;
    const keys = Object.keys(adapters);
    const results = await Promise.all(
      keys.map(async (key) => {
        const { name, mod } = adapters[key];
        const started = Date.now();
        const loggedIn = key === 'digikala' ? null : !!s[key];
        try {
          const val = await mod.deals(loc, s[key] || undefined, {
            page: 1,
            deviceId: s.deviceIds[key],
            onSessionUpdate: (next) => {
              if (next) {
                s[key] = next;
                saveLocalState(s);
              }
            },
          });
          const list = Array.isArray(val) ? val : val?.offers || [];
          let detail = `${list.length} کالا دریافت شد`;
          if (!Array.isArray(val) && val?.authExpired) {
            detail = `نشست ورود منقضی شده (حالت مهمان) — ${list.length} کالا`;
          } else if (!Array.isArray(val) && val?.mode === 'category') {
            detail = `اتصال مهمان برقرار است — ${list.length} کالا`;
          }
          return {
            site: key,
            siteName: name,
            ok: true,
            status: 200,
            latencyMs: Date.now() - started,
            offersCount: list.length,
            loggedIn,
            detail,
          };
        } catch (err) {
          return {
            site: key,
            siteName: name,
            ok: false,
            status: err?.status || 0,
            latencyMs: Date.now() - started,
            offersCount: 0,
            loggedIn,
            detail: err?.message || 'خطای اتصال به فروشگاه',
          };
        }
      }),
    );
    return { checkedAt: new Date().toISOString(), address: loc?.label || '', results };
  }

  if (route === 'GET /api/barcode') {
    const code = String(url.searchParams.get('code') || '').replace(/[^\d]/g, '');
    if (code.length < 8 || code.length > 14) {
      throw new Error('بارکد معتبر نیست (باید بین ۸ تا ۱۴ رقم باشد)');
    }
    try {
      const offRes = await globalThis.__takhfifFetch(
        `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_fa,generic_name,generic_name_fa,brands,image_small_url`,
        { headers: { 'User-Agent': 'takhfif-yab/3.1 (amin.aghazadeh0098@gmail.com)' } },
      );
      if (!offRes.ok) return { found: false, barcode: code, query: code };
      const data = await offRes.json();
      const p = data?.status === 1 ? data.product : null;
      if (!p) return { found: false, barcode: code, query: code };
      const name = String(p.product_name_fa || p.product_name || p.generic_name_fa || p.generic_name || '').trim();
      const brand = String(p.brands || '').split(',')[0].trim();
      const query = [name, brand].filter(Boolean).join(' ').trim() || code;
      return {
        found: !!name,
        barcode: code,
        name,
        brand,
        query,
        image: typeof p.image_small_url === 'string' && /^https:\/\//i.test(p.image_small_url) ? p.image_small_url : '',
      };
    } catch {
      return { found: false, barcode: code, query: code };
    }
  }

  const locs = parseLocsParam(url) || (s.searchAll !== false && s.addresses.length > 1 ? s.addresses : [s.address]);
  const rawSiteKeys = String(url.searchParams.get('sites') || Object.keys(adapters).join(','))
    .split(',')
    .map((k) => k.trim())
    .filter((k) => adapters[k]);
  const siteKeys = rawSiteKeys.length ? rawSiteKeys : Object.keys(adapters);
  const sort = url.searchParams.get('sort') || 'discount';
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const fresh = url.searchParams.get('fresh') === '1';
  if (route === 'GET /api/stores') {
    const callOptsFor = (site) => ({
      deviceId: s.deviceIds[site],
      onSessionUpdate: (next) => {
        if (next) {
          s[site] = next;
          saveLocalState(s);
        }
      },
    });
    const result = await storesMod.collectStores({
      siteKeys,
      locs,
      session: s,
      adapters,
      callOptsFor,
    });
    return {
      title: 'فروشگاه‌های منطقه شما',
      addresses: locs.map((l) => ({ id: l.id, label: l.label })),
      count: result.stores.length,
      stores: result.stores,
      errors: result.errors,
      notes: result.notes,
      updatedAt: new Date().toISOString(),
    };
  }
  if (route === 'GET /api/store') {
    const site = String(url.searchParams.get('site') || '').trim();
    const id = String(url.searchParams.get('id') || '').trim();
    if (!adapters[site] || !id) throw new Error('فروشگاه پیدا نشد');
    const addrId = String(url.searchParams.get('addressId') || '').trim();
    const address = (addrId && s.addresses.find((a) => a.id === addrId)) || s.address;
    const callOptsFor = (key) => ({
      deviceId: s.deviceIds[key],
      onSessionUpdate: (next) => {
        if (next) {
          s[key] = next;
          saveLocalState(s);
        }
      },
    });
    try {
      return await storesMod.getStoreContent({
        site,
        id,
        address,
        query: String(url.searchParams.get('q') || '').trim(),
        category: String(url.searchParams.get('category') || '').trim(),
        page,
        session: s,
        adapters,
        callOptsFor,
      });
    } catch (err) {
      const map = { 401: 'نیاز به ورود مجدد حساب کاربری', 403: 'سایت دسترسی این شبکه را بست (در گوشی داخل ایران بدون واسط کار می‌کند)', 504: 'مهلت اتصال تمام شد؛ دوباره تلاش کنید' };
      throw new Error(map[err?.status] || err?.message || 'خطا در دریافت فروشگاه');
    }
  }

  const cacheKey = `${route}?${url.searchParams.toString()}:${JSON.stringify(locs)}`;
  if (!fresh) {
    const hit = localCache.get(cacheKey);
    if (hit && Date.now() - hit.at < LOCAL_CACHE_TTL) return hit.value;
  }

  let mode = 'deals';
  let query = '';
  let title = 'پیشنهادهای ویژه امروز';
  let extra = {};
  let adapterMode = 'deals';

  if (url.searchParams.get('isPro') === '1') extra.isPro = true;
  if (url.searchParams.get('includeNoDiscount') === '1') extra.includeNoDiscount = true;
  const sectionParam = String(url.searchParams.get('section') || '').trim();
  if (sectionParam) extra.section = sectionParam;
  const businessParam = String(url.searchParams.get('business') || '').trim();
  if (businessParam) extra.business = businessParam;
  if (url.searchParams.get('kalabarg') === '1') extra.kalabarg = true;

  if (route === 'GET /api/amazing') {
    mode = 'amazing';
    adapterMode = 'amazing';
    query = String(url.searchParams.get('q') || '').trim();
    title = query.length >= 2 ? `شگفت‌انگیزها — نتیجه جستجو برای «${query}»` : 'شگفت‌انگیزها';
  } else if (route === 'GET /api/search') {
    mode = 'search';
    adapterMode = 'search';
    query = String(url.searchParams.get('q') || '').trim();
    if (query.length < 2 && !extra.kalabarg) throw new Error('نام کالا را وارد کنید (حداقل ۲ حرف)');
    const province = String(url.searchParams.get('province') || '').trim().slice(0, 40);
    title = extra.kalabarg
      ? (query.length >= 2 ? `کالابرگی اکالا — «${query}»` : 'کالاهای مشمول کالابرگ (اکالا)')
      : province
        ? `ارزان‌ترین‌های استان ${province} برای «${query}»`
        : `نتیجه جستجو برای «${query}»`;
  } else if (route === 'GET /api/category') {
    const cat = CATEGORIES.find((c) => c.id === url.searchParams.get('id'));
    if (!cat) throw new Error('دسته‌بندی پیدا نشد');
    mode = 'category';
    adapterMode = 'search';
    const qParam = String(url.searchParams.get('q') || '').trim();
    query = qParam.length >= 2 ? qParam : cat.query;
    title = qParam.length >= 2 ? `دسته‌بندی ${cat.title} — «${qParam}»` : `دسته‌بندی ${cat.title}`;
    if (cat.business && !extra.business) extra.business = cat.business;
  } else {
    const qParam = String(url.searchParams.get('q') || '').trim();
    if (qParam.length >= 2) {
      adapterMode = 'search';
      query = qParam;
      title = extra.kalabarg ? `کالابرگی اکالا — «${qParam}»` : `پیشنهادهای ویژه — «${qParam}»`;
    } else if (extra.kalabarg) {
      title = 'کالاهای مشمول کالابرگ (اکالا)';
    }
  }

  const isFlatSearch = mode === 'search' && url.searchParams.get('flat') === '1' && !extra.kalabarg;
  const effectiveSiteKeys = extra.kalabarg ? ['okala'] : siteKeys;
  const NATIONWIDE_SITES = new Set(['basalam', 'digikala']);
  const tasks = [];
  for (const key of effectiveSiteKeys) {
    const targetLocs = NATIONWIDE_SITES.has(key) ? [locs[0]] : locs;
    for (const loc of targetLocs) tasks.push({ key, loc });
  }
  const amazingPromise = isFlatSearch
    ? Promise.allSettled(
        tasks.map(({ key, loc }) => {
          const mod = adapters[key].mod;
          const callOpts = {
            page: 1,
            ...extra,
            deviceId: s.deviceIds[key],
            onSessionUpdate: (next) => {
              if (next) {
                s[key] = next;
                saveLocalState(s);
              }
            },
          };
          return mod.amazing(loc, s[key] || undefined, callOpts);
        }),
      )
    : Promise.resolve([]);
  const [settled, amazingSettled] = await Promise.all([
    Promise.allSettled(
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
        if (adapterMode === 'deals') return mod.deals(loc, s[key] || undefined, callOpts);
        if (adapterMode === 'amazing') return mod.amazing(loc, s[key] || undefined, callOpts);
        return mod.search(query, loc, s[key] || undefined, callOpts);
      }),
    ),
    amazingPromise,
  ]);

  const offers = [];
  const errors = [];
  const notes = [];
  let hasMore = false;

  const multi = locs.length > 1;
  const addError = (key, loc, err) => {
    const suffix = multi && !NATIONWIDE_SITES.has(key) ? ` — آدرس: ${loc.label}` : '';
    const message = (err?.message || 'خطای اتصال') + suffix;
    if (!errors.some((e) => e.site === key && e.message === message)) {
      errors.push({ site: key, siteName: adapters[key].name, message });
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
        for (const o of list) {
          o.addressLabel = isNationwide ? 'ارسال سراسری' : loc.label;
          o.addressId = isNationwide ? 'nationwide' : loc.id;
        }
      }
      offers.push(...list);
      if (!Array.isArray(value) && value.authExpired) {
        addNote(key, 'نشست ورود منقضی شده؛ جستجو به‌صورت مهمان انجام شد');
      } else if (!Array.isArray(value) && value.mode === 'category') {
        addNote(key, 'بدون ورود، جستجوی اکالا فقط بر اساس دسته‌بندی‌ها انجام شد');
      }
      if (adapterMode === 'search' && key === 'snapp' && !list.length) {
        addNote(key, 'در این آدرس نتیجه‌ای ندارد؛ اسنپ‌مارکت فقط در بعضی شهرها فروشگاه دارد');
      }
    } else {
      addError(key, loc, r.reason);
    }
  });
  if (siteKeys.includes('basalam')) {
    addNote('basalam', 'باسلام فقط کالاهای دارای تخفیف را نشان می‌دهد');
  }
  if (siteKeys.includes('snappfood') && (adapterMode === 'deals' || adapterMode === 'amazing') && !offers.some((o) => o.site === 'snappfood')) {
    addNote('snappfood', 'فود پارتی اسنپ فود در این ساعت فعال نیست یا در این آدرس رستورانی ندارد');
  }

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
  if (isFlatSearch) {
    const amazingOffers = [];
    amazingSettled.forEach((r, i) => {
      if (r.status !== 'fulfilled') return;
      const { key, loc } = tasks[i];
      const value = r.value;
      const list = Array.isArray(value) ? value : value.offers || [];
      if (multi) {
        const isNationwide = NATIONWIDE_SITES.has(key);
        for (const o of list) {
          o.addressLabel = isNationwide ? 'ارسال سراسری' : loc.label;
          o.addressId = isNationwide ? 'nationwide' : loc.id;
        }
      }
      amazingOffers.push(...list);
    });
    const merged = agg.mergeFlatProvinceOffers(finalOffers, agg.dedupeOffers(amazingOffers), query);
    payload.rawCount = merged.rawCount;
    payload.amazingCount = merged.amazingCount;
    payload.offers = merged.offers;
  }
  localCache.set(cacheKey, { at: Date.now(), value: payload });
  return payload;
}
