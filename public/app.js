import { icon, sparklineSvg } from './icons.js';
import { isNativeAndroid, nativeApi } from './native-bridge.js';
import { decodeBarcodeFromImageData } from './barcode-decoder.js';

const SITE_NAMES = {
  jet: 'دیجی‌کالا جت',
  okala: 'اکالا',
  snapp: 'اسنپ‌مارکت',
  snappfood: 'اسنپ فود',
  basalam: 'باسلام',
  digikala: 'هایپرمارکت دیجی‌کالا',
};

const SITE_KEYS = ['jet', 'okala', 'snapp', 'snappfood', 'basalam', 'digikala'];

const FALLBACK_CATEGORIES = [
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

const SORT_OPTIONS = [
  { value: 'discount', label: 'بیشترین تخفیف' },
  { value: 'saving', label: 'بیشترین صرفه‌جویی' },
  { value: 'price', label: 'ارزان‌ترین' },
  { value: 'unit_price', label: 'به‌صرفه‌ترین (هر کیلو/لیتر)' },
  { value: 'price_desc', label: 'گران‌ترین' },
];

const PRESET_CITIES = [
  { label: 'تهران، ونک', lat: 35.7574525, lon: 51.409882 },
  { label: 'تهران، تجریش', lat: 35.7998, lon: 51.4346 },
  { label: 'تهران، صادقیه', lat: 35.7078, lon: 51.3421 },
  { label: 'کرج', lat: 35.84, lon: 50.9391 },
  { label: 'مشهد', lat: 36.2605, lon: 59.6168 },
  { label: 'اصفهان', lat: 32.6546, lon: 51.668 },
  { label: 'شیراز', lat: 29.5918, lon: 52.5837 },
  { label: 'قم', lat: 34.6416, lon: 50.8746 },
  { label: 'قزوین', lat: 36.2688, lon: 50.0041 },
  { label: 'رشت', lat: 37.2808, lon: 49.5832 },
  { label: 'تبریز', lat: 38.0962, lon: 46.2738 },
  { label: 'اهواز', lat: 31.3183, lon: 48.6706 },
  { label: 'ساری', lat: 36.5633, lon: 53.0601 },
  { label: 'گرگان', lat: 36.8427, lon: 54.4439 },
  { label: 'بابل', lat: 36.5513, lon: 52.679 },
  { label: 'کرمانشاه', lat: 34.3142, lon: 47.065 },
  { label: 'همدان', lat: 34.7983, lon: 48.5146 },
  { label: 'یزد', lat: 31.8974, lon: 54.3569 },
  { label: 'ارومیه', lat: 37.5527, lon: 45.0761 },
  { label: 'زنجان', lat: 36.6764, lon: 48.4963 },
  { label: 'بندرعباس', lat: 27.1832, lon: 56.2666 },
];

const PROVINCE_CITIES = {
  'تهران': [
    ['تهران', 35.6892, 51.389], ['اسلامشهر', 35.552, 51.235], ['شهریار', 35.659, 51.059],
    ['ورامین', 35.324, 51.646], ['رباط‌کریم', 35.484, 51.083], ['دماوند', 35.718, 52.065],
  ],
  'البرز': [['کرج', 35.84, 50.9391], ['فردیس', 35.724, 50.985], ['نظرآباد', 35.95, 50.61]],
  'خراسان رضوی': [['مشهد', 36.2605, 59.6168], ['نیشابور', 36.213, 58.796], ['سبزوار', 36.212, 57.681], ['تربت حیدریه', 35.274, 59.219]],
  'اصفهان': [['اصفهان', 32.6546, 51.668], ['کاشان', 33.983, 51.436], ['خمینی‌شهر', 32.7, 51.52], ['نجف‌آباد', 32.633, 51.366], ['شهرضا', 32.009, 51.864]],
  'فارس': [['شیراز', 29.5918, 52.5837], ['مرودشت', 29.875, 52.803], ['کازرون', 29.62, 51.65], ['جهرم', 28.5, 53.56]],
  'قم': [['قم', 34.6416, 50.8746]],
  'قزوین': [['قزوین', 36.2688, 50.0041], ['الوند', 36.168, 50.067]],
  'گیلان': [['رشت', 37.2808, 49.5832], ['لاهیجان', 37.207, 50.004], ['بندر انزلی', 37.472, 49.462], ['لنگرود', 37.197, 50.153]],
  'آذربایجان شرقی': [['تبریز', 38.0962, 46.2738], ['مراغه', 37.392, 46.24], ['مرند', 38.423, 45.775], ['اهر', 38.476, 47.07]],
  'خوزستان': [['اهواز', 31.3183, 48.6706], ['دزفول', 32.381, 48.405], ['آبادان', 30.339, 48.304], ['خرمشهر', 30.44, 48.184]],
  'مازندران': [['ساری', 36.5633, 53.0601], ['بابل', 36.5513, 52.679], ['آمل', 36.47, 52.35], ['قائم‌شهر', 36.463, 52.86], ['نوشهر', 36.65, 51.5]],
  'گلستان': [['گرگان', 36.8427, 54.4439], ['گنبد کاووس', 37.25, 55.167]],
  'کرمانشاه': [['کرمانشاه', 34.3142, 47.065]],
  'همدان': [['همدان', 34.7983, 48.5146], ['ملایر', 34.296, 48.823]],
  'یزد': [['یزد', 31.8974, 54.3569], ['میبد', 32.25, 54.017]],
  'آذربایجان غربی': [['ارومیه', 37.5527, 45.0761], ['خوی', 38.55, 44.95], ['بوکان', 36.52, 46.21]],
  'زنجان': [['زنجان', 36.6764, 48.4963], ['ابهر', 36.146, 49.224]],
  'هرمزگان': [['بندرعباس', 27.1832, 56.2666], ['قشم', 26.949, 56.269], ['میناب', 27.1, 57.08]],
  'کرمان': [['کرمان', 30.2839, 57.0834], ['رفسنجان', 30.407, 55.99], ['سیرجان', 29.452, 55.681]],
  'سیستان و بلوچستان': [['زاهدان', 29.496, 60.863], ['چابهار', 25.29, 60.643]],
  'کردستان': [['سنندج', 35.311, 46.996], ['مریوان', 35.527, 46.176]],
  'لرستان': [['خرم‌آباد', 33.487, 48.356], ['بروجرد', 33.898, 48.751]],
  'بوشهر': [['بوشهر', 28.923, 50.838], ['برازجان', 29.27, 51.22]],
  'اردبیل': [['اردبیل', 38.249, 48.294]],
  'مرکزی': [['اراک', 34.095, 49.69], ['ساوه', 35.021, 50.356]],
  'چهارمحال و بختیاری': [['شهرکرد', 32.326, 50.857]],
  'خراسان شمالی': [['بجنورد', 37.475, 57.33]],
  'خراسان جنوبی': [['بیرجند', 32.866, 59.221]],
  'ایلام': [['ایلام', 33.637, 46.423]],
  'کهگیلویه و بویراحمد': [['یاسوج', 30.669, 51.588]],
  'سمنان': [['سمنان', 35.577, 53.392], ['شاهرود', 36.418, 54.976]],
};

const VIEW_MODES = ['grid', 'list', 'compact', 'showcase'];
const VIEW_MODE_LABELS = {
  grid: 'شبکه‌ای',
  list: 'لیستی',
  compact: 'فشرده',
  showcase: 'ویترینی',
};
const THEME_PALETTES = [
  { id: 'red', name: 'قرمز', color: '#e23744' },
  { id: 'ocean', name: 'اقیانوس', color: '#2563eb' },
  { id: 'emerald', name: 'زمرد', color: '#0d9488' },
  { id: 'violet', name: 'بنفش', color: '#7c3aed' },
  { id: 'amber', name: 'کهربایی', color: '#d97706' },
];

const AUTO_REFRESH_MS = 180000;
const THEME_KEY = 'takhfif:theme';
const PALETTE_KEY = 'takhfif:palette';
const SITES_KEY = 'takhfif:selectedSites';
const FAV_KEY = 'takhfif:favorites';
const CART_KEY = 'takhfif:cart';
const HISTORY_KEY = 'takhfif:searchHistory';
const PRICE_HISTORY_KEY = 'takhfif:priceHistory';
const VIEW_KEY = 'takhfif:viewMode';
const FEED_CACHE_KEY = 'takhfif:feedCache';
const FEED_CACHE_MAX = 6;
const UPDATE_CHECK_KEY = 'takhfif:updateCheck';
const UPDATE_CHECK_CACHE_MS = 6 * 60 * 60 * 1000;
const APP_VERSION_FALLBACK = '3.0.0';

const state = {
  app: null,
  selectedSites: new Set(SITE_KEYS),
  sort: 'discount',
  mode: 'deals',
  category: null,
  viewMode: 'grid',
  loading: false,
  loadingMore: false,
  reqSeq: 0,
  page: 1,
  emptyPagesStreak: 0,
  hasMore: false,
  query: '',
  feedTitle: '',
  updatedAt: null,
  shownCount: 0,
  seenKeys: new Set(),
  filters: { minDiscount: 0, minPrice: null, maxPrice: null, maxDistance: null, realOnly: false, freeDeliveryOnly: false },
  filtersActive: false,
  visibleCount: 0,
  prefetch: null,
  favorites: [],
  cart: [],
  searchHistory: [],
  priceHistory: {},
  multiAddress: false,
  storeFilter: 'all',
  storeFilterText: '',
  storeOpenOnly: false,
  storeData: null,
  storeView: null,
  provinceLocs: null,
  provinceLabel: '',
};

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString('fa-IR');
const faNum = (n) => String(n ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Strict URL validation to block javascript:/data: injection in upstream API URLs. */
function safeUrl(raw) {
  const s = String(raw || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

/**
 * Ask image CDNs for a small thumbnail instead of the heavy original file.
 * Digikala/Jet (dkstatics) use Alibaba OSS image processing; Okala uses rs:fill/size.
 */
function optimizeImageUrl(raw, size = 200) {
  const u = safeUrl(raw);
  if (!u) return '';
  const process = `image/resize,m_lfit,h_${size},w_${size}/quality,q_85`;
  if (/^https?:\/\/[^/]*dkstatics[^/]*\.digikala\.com\//i.test(u)) {
    if (/[?&]x-oss-process=/i.test(u)) {
      return u.replace(/([?&])x-oss-process=[^&#]*/i, `$1x-oss-process=${process}`);
    }
    return `${u}${u.includes('?') ? '&' : '?'}x-oss-process=${process}`;
  }
  if (/^https?:\/\/asset\.okala\.com\//i.test(u)) {
    if (/\/size:\d+:\d+\//i.test(u)) return u.replace(/\/size:\d+:\d+\//i, `/size:${size}:${size}/`);
    return u.replace(/\/rs:fill\//i, `/rs:fill/size:${size}:${size}/`);
  }
  return u;
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const name = el.dataset.icon;
    const size = el.closest('.bottom-nav') ? 22 : el.classList.contains('chev-sm') ? 15 : 18;
    el.innerHTML = icon(name, size);
  });
}

async function api(path, options = {}) {
  if (isNativeAndroid()) {
    return nativeApi(path, options);
  }
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error(data?.error || `خطای سرور (${faNum(res.status)})`);
  }
  return data;
}

/* ---------- Local Persistence Helpers ---------- */

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore quota errors */
  }
}

function recordPriceSnapshots(groups) {
  const now = Date.now();
  let changed = false;
  for (const g of groups) {
    const key = g.canonicalKey || groupKey(g);
    const price = Number(g.best?.final || 0);
    if (!key || !price) continue;
    const list = state.priceHistory[key] || [];
    const last = list[list.length - 1];
    // Record if price changed or more than 12 hours elapsed since previous snapshot
    if (!last || last.price !== price || now - last.at > 12 * 3600 * 1000) {
      list.push({ price, at: now });
      if (list.length > 10) list.splice(0, list.length - 10);
      state.priceHistory[key] = list;
      changed = true;
    }
  }
  if (changed) {
    // Keep local price history bounded to 250 items
    const keys = Object.keys(state.priceHistory);
    if (keys.length > 250) {
      for (const oldKey of keys.slice(0, keys.length - 250)) delete state.priceHistory[oldKey];
    }
    saveJson(PRICE_HISTORY_KEY, state.priceHistory);
  }
  checkPriceAlerts(groups);
}

const alertedTargetsSession = new Set();

function checkPriceAlerts(groups) {
  if (!state.favorites.length || !Array.isArray(groups) || !groups.length) return;
  const byKey = new Map();
  for (const g of groups) {
    const k = g.canonicalKey || groupKey(g);
    const p = Number(g.best?.final || 0);
    if (k && p > 0) {
      byKey.set(k, {
        price: p,
        old: g.best?.old ?? null,
        discountPct: Number(g.best?.discountPct || 0),
        title: g.title,
        site: g.best?.site,
      });
    }
  }
  let favChanged = false;
  for (const fav of state.favorites) {
    const hit = byKey.get(fav.id);
    if (!hit) continue;
    if (
      hit.price !== fav.price ||
      hit.old !== (fav.old ?? null) ||
      hit.discountPct !== Number(fav.discountPct || 0)
    ) {
      fav.price = hit.price;
      fav.old = hit.old;
      fav.discountPct = hit.discountPct;
      if (hit.site) fav.site = hit.site;
      favChanged = true;
    }
    const target = Number(fav.targetPrice || 0);
    if (target > 0 && hit.price <= target && !alertedTargetsSession.has(fav.id)) {
      alertedTargetsSession.add(fav.id);
      showToast(`هشدار قیمت: «${fav.title.slice(0, 28)}» به ${fmt(hit.price)} تومان رسید!`);
    }
  }
  if (favChanged) saveJson(FAV_KEY, state.favorites);
}

function getPreviousDrop(canonicalKey, currentPrice) {
  const hist = state.priceHistory[canonicalKey];
  if (!Array.isArray(hist) || hist.length < 2) return 0;
  const prev = hist[hist.length - 2]?.price;
  if (prev && prev > currentPrice && (prev - currentPrice) / prev >= 0.03) {
    return prev - currentPrice;
  }
  return 0;
}

/* ---------- Toast Notification with Undo ---------- */

let toastTimer = null;
let toastUndoAction = null;

function showToast(text, undoFn = null) {
  const el = $('toast');
  const txt = $('toastText');
  const undoBtn = $('toastUndoBtn');
  if (!el || !txt) return;
  clearTimeout(toastTimer);
  txt.textContent = text;
  toastUndoAction = typeof undoFn === 'function' ? undoFn : null;
  undoBtn.classList.toggle('hidden', !toastUndoAction);
  el.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    el.classList.add('hidden');
    toastUndoAction = null;
  }, toastUndoAction ? 4200 : 2800);
}

function setNotice(text, type = 'info') {
  const el = $('noticeBar');
  if (!el) return;
  const msg = String(text || '').trim();
  if (!msg) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.className = `notice-bar${type === 'error' ? ' error' : ''}`;
  el.innerHTML = `<div class="notice-bar-content">${icon(type === 'error' ? 'alert' : 'shield', 16)}<span>${escapeHtml(msg)}</span></div><button type="button" class="notice-close" aria-label="بستن اعلان" title="بستن">${icon('close', 16)}</button>`;
  el.querySelector('.notice-close')?.addEventListener('click', () => {
    el.hidden = true;
    el.innerHTML = '';
  });
}

/* ---------- Numeric Parsing & Thousand Separators ---------- */

function parsePrice(raw) {
  const digits = String(raw ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function formatInputWithCommas(input) {
  const n = parsePrice(input.value);
  input.value = n ? n.toLocaleString('en-US') : '';
}

function groupKey(group) {
  return String(group.canonicalKey || group.title || '')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function itemFromGroup(group) {
  const b = group.best;
  return {
    id: group.canonicalKey || group.id,
    title: group.title,
    image: safeUrl(group.image || b.image),
    price: b.final,
    old: b.old || null,
    discountPct: b.discountPct || 0,
    site: b.site,
    shop: b.shop || '',
    deliveryFee: b.deliveryFee ?? null,
    url: safeUrl(b.url),
    address: state.multiAddress && b.addressLabel ? b.addressLabel : '',
    offers: (group.offers || [b]).slice(0, 8).map((o) => ({
      site: o.site,
      shop: o.shop || '',
      final: o.final,
      deliveryFee: o.deliveryFee ?? null,
      url: safeUrl(o.url),
    })),
  };
}

function updateCounts() {
  const favLen = state.favorites.length;
  const pendingQty = state.cart.reduce((n, i) => n + (i.checked ? 0 : i.qty || 1), 0);
  if ($('favCount')) $('favCount').textContent = faNum(favLen);
  if ($('profileFavCount')) $('profileFavCount').textContent = faNum(favLen);
  if ($('cartCount')) $('cartCount').textContent = faNum(pendingQty);
  if ($('sidebarFavCount')) {
    $('sidebarFavCount').textContent = faNum(favLen);
    $('sidebarFavCount').classList.toggle('hidden', favLen <= 0);
  }
  if ($('sidebarCartCount')) {
    $('sidebarCartCount').textContent = faNum(pendingQty);
    $('sidebarCartCount').classList.toggle('hidden', pendingQty <= 0);
  }
  const navBadge = $('navCartBadge');
  if (navBadge) {
    navBadge.textContent = faNum(pendingQty);
    navBadge.classList.toggle('hidden', pendingQty <= 0);
  }
}

function syncFavButtons() {
  document.querySelectorAll('.fav-btn').forEach((btn) => {
    const on = state.favorites.some((f) => f.id === btn.dataset.favId);
    btn.classList.toggle('active', on);
    btn.innerHTML = icon(on ? 'heartFilled' : 'heart', 17);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function toggleFavorite(item) {
  const idx = state.favorites.findIndex((f) => f.id === item.id);
  if (idx >= 0) {
    const removed = state.favorites.splice(idx, 1)[0];
    saveJson(FAV_KEY, state.favorites);
    updateCounts();
    syncFavButtons();
    showToast('از علاقه‌مندی‌ها حذف شد', () => {
      state.favorites.splice(idx, 0, removed);
      saveJson(FAV_KEY, state.favorites);
      updateCounts();
      syncFavButtons();
    });
  } else {
    state.favorites.unshift({ ...item, savedAt: Date.now() });
    saveJson(FAV_KEY, state.favorites);
    updateCounts();
    syncFavButtons();
    showToast('به علاقه‌مندی‌ها اضافه شد');
  }
}

function addToCart(item) {
  const found = state.cart.find((c) => c.id === item.id);
  if (found) found.qty = (found.qty || 1) + 1;
  else state.cart.unshift({ ...item, qty: 1, checked: false });
  saveJson(CART_KEY, state.cart);
  updateCounts();
  showToast(`«${item.title.slice(0, 28)}» به سبد اضافه شد`);
}

function openExternal(url) {
  const safe = safeUrl(url);
  if (!safe) return;
  if (isNativeAndroid() && typeof window.TakhfifNative?.openExternalUrl === 'function') {
    window.TakhfifNative.openExternalUrl(safe);
    return;
  }
  const a = document.createElement('a');
  a.href = safe;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function shareLink(url, title) {
  if (isNativeAndroid() && typeof window.TakhfifNative?.shareText === 'function') {
    window.TakhfifNative.shareText(title || 'تخفیف‌یاب', `${title ? `${title}\n` : ''}${url}`);
    return;
  }
  try {
    if (navigator.share) {
      await navigator.share({ title: title || 'تخفیف‌یاب', url });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      showToast('لینک کپی شد');
      return;
    }
  } catch {
    /* fallback below */
  }
  const ta = document.createElement('textarea');
  ta.value = url;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  showToast(ok ? 'لینک کپی شد' : 'کپی لینک ممکن نشد');
}

function shareCurrent() {
  const params = new URLSearchParams();
  params.set('mode', state.mode);
  params.set('sort', state.sort);
  params.set('sites', sitesParam());
  if (state.mode === 'category' && state.category) params.set('cat', state.category.id);
  if (state.query) params.set('q', state.query);
  if (state.mode === 'search' && state.provinceLocs?.length) {
    params.set('province', state.provinceLabel || '');
    params.set(
      'locs',
      state.provinceLocs
        .map((l) => `${Number(l.lat).toFixed(4)},${Number(l.lon).toFixed(4)},${String(l.label || '').replace(/[|,]/g, ' ').trim()}`)
        .join('|'),
    );
  }
  const url = `${location.origin}${location.pathname}?${params.toString()}`;
  return shareLink(url, state.feedTitle || 'تخفیف‌یاب');
}

/* ---------- Favorites & Smart Basket Comparison ---------- */

function renderFavorites() {
  const box = $('favList');
  box.innerHTML = '';
  if (!state.favorites.length) {
    box.innerHTML = `<div class="list-empty">هنوز کالایی ذخیره نکرده‌اید. روی آیکون قلب کارت‌ها بزنید.</div>`;
    return;
  }
  for (const item of state.favorites) {
    const row = document.createElement('div');
    row.className = 'list-row';
    const imgUrl = optimizeImageUrl(item.image);
    const spark = sparklineSvg(state.priceHistory[item.id] || []);
    const siteName = SITE_NAMES[item.site] || item.site;
    const linkHref = safeUrl(item.url);

    const target = Number(item.targetPrice || 0);
    const hitTarget = target > 0 && Number(item.price || 0) <= target;
    row.innerHTML = `
      ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}
      <div class="list-info">
        ${linkHref ? `<a class="list-title" href="${escapeHtml(linkHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>` : `<span class="list-title">${escapeHtml(item.title)}</span>`}
        <span class="list-meta">
          <span>${fmt(item.price)} تومان</span>
          ${item.discountPct ? `<span>· ${faNum(item.discountPct)}٪</span>` : ''}
          <span>· ${escapeHtml(siteName)}</span>
          ${spark}
        </span>
        <div class="fav-alert-row">
          <span class="icon-slot">${icon('bell', 13)}</span>
          <input type="text" inputmode="numeric" class="fav-alert-input" placeholder="قیمت هدف (تومان)" value="${target > 0 ? target.toLocaleString('en-US') : ''}" />
          ${
            target > 0
              ? hitTarget
                ? `<span class="fav-alert-badge">به هدف رسید!</span>`
                : `<span class="fav-alert-badge waiting">هدف: ${fmt(target)}</span>`
              : ''
          }
        </div>
      </div>
    `;
    const alertInput = row.querySelector('.fav-alert-input');
    if (alertInput) {
      alertInput.addEventListener('change', () => {
        const nextTarget = parsePrice(alertInput.value);
        item.targetPrice = nextTarget || null;
        alertedTargetsSession.delete(item.id);
        saveJson(FAV_KEY, state.favorites);
        renderFavorites();
        if (nextTarget) showToast(`هشدار قیمت روی ${fmt(nextTarget)} تومان تنظیم شد`);
      });
    }
    const actions = document.createElement('div');
    actions.className = 'list-actions';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'icon-btn';
    addBtn.title = 'افزودن به سبد خرید';
    addBtn.innerHTML = icon('cart', 16);
    addBtn.addEventListener('click', () => addToCart(item));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn';
    delBtn.title = 'حذف';
    delBtn.innerHTML = icon('trash', 16);
    delBtn.addEventListener('click', () => {
      const removed = item;
      state.favorites = state.favorites.filter((f) => f.id !== item.id);
      saveJson(FAV_KEY, state.favorites);
      updateCounts();
      syncFavButtons();
      renderFavorites();
      showToast('از علاقه‌مندی‌ها حذف شد', () => {
        state.favorites.unshift(removed);
        saveJson(FAV_KEY, state.favorites);
        updateCounts();
        syncFavButtons();
        renderFavorites();
      });
    });
    actions.append(addBtn, delBtn);
    row.appendChild(actions);
    box.appendChild(row);
  }
}

function renderBasketComparison() {
  const box = $('basketCompareBox');
  const pending = state.cart.filter((c) => !c.checked);
  if (!pending.length) {
    box.classList.add('hidden');
    return;
  }

  // Group offers by (site, shop) so delivery fees from unrelated shops are never mixed.
  const perShop = new Map();
  for (const item of pending) {
    const qty = item.qty || 1;
    const candidates = Array.isArray(item.offers) && item.offers.length
      ? item.offers
      : [{ site: item.site, shop: item.shop || '', final: item.price, deliveryFee: item.deliveryFee ?? null }];

    const bestByShop = new Map();
    for (const o of candidates) {
      const shopKey = `${o.site}||${String(o.shop || '').trim()}`;
      const prev = bestByShop.get(shopKey);
      if (!prev || o.final < prev.final) bestByShop.set(shopKey, o);
    }
    for (const [shopKey, offer] of bestByShop.entries()) {
      const entry = perShop.get(shopKey) || {
        key: shopKey,
        site: offer.site,
        shop: String(offer.shop || '').trim(),
        total: 0,
        items: 0,
        deliveryFee: null,
      };
      entry.total += offer.final * qty;
      entry.items += 1;
      if (offer.deliveryFee !== null && offer.deliveryFee !== undefined) {
        entry.deliveryFee = entry.deliveryFee === null ? Number(offer.deliveryFee) : Math.max(entry.deliveryFee, Number(offer.deliveryFee));
      }
      perShop.set(shopKey, entry);
    }
  }

  // Keep the best (highest coverage, then lowest grand total) shop per site for display.
  const perSite = new Map();
  for (const entry of perShop.values()) {
    const prev = perSite.get(entry.site);
    const entryGrand = entry.total + (entry.deliveryFee ?? 0);
    const prevGrand = prev ? prev.total + (prev.deliveryFee ?? 0) : Infinity;
    if (!prev || entry.items > prev.items || (entry.items === prev.items && entryGrand < prevGrand)) {
      perSite.set(entry.site, entry);
    }
  }

  const rows = [...perSite.values()].sort((a, b) => b.items - a.items || (a.total + (a.deliveryFee ?? 0)) - (b.total + (b.deliveryFee ?? 0)));
  if (!rows.length) {
    box.classList.add('hidden');
    return;
  }
  const shopList = [...perShop.keys()];
  let splitHtml = '';
  if (pending.length >= 2 && shopList.length >= 2) {
    const fullSingle = [...perShop.values()].filter((r) => r.items === pending.length);
    const knownFullSingle = fullSingle.filter((r) => r.deliveryFee !== null);
    const bestSingleGrand = knownFullSingle.length
      ? Math.min(...knownFullSingle.map((r) => r.total + r.deliveryFee))
      : fullSingle.length
        ? Math.min(...fullSingle.map((r) => r.total))
        : Infinity;
    const singleFeeUnknown = fullSingle.length > 0 && knownFullSingle.length === 0;

    const itemOffers = pending.map((item) => {
      const qty = item.qty || 1;
      const candidates = Array.isArray(item.offers) && item.offers.length
        ? item.offers
        : [{ site: item.site, shop: item.shop || '', final: item.price, deliveryFee: item.deliveryFee ?? null }];
      const map = new Map();
      for (const o of candidates) {
        const shopKey = `${o.site}||${String(o.shop || '').trim()}`;
        const prev = map.get(shopKey);
        if (!prev || o.final < prev.final) map.set(shopKey, { final: o.final * qty, deliveryFee: o.deliveryFee ?? null });
      }
      return map;
    });

    let bestSplit = null;
    for (let i = 0; i < shopList.length; i++) {
      for (let j = i + 1; j < shopList.length; j++) {
        const kA = shopList[i];
        const kB = shopList[j];
        const shopA = perShop.get(kA);
        const shopB = perShop.get(kB);
        let total = 0;
        let countA = 0;
        let countB = 0;
        let covered = 0;
        for (const m of itemOffers) {
          const oA = m.get(kA);
          const oB = m.get(kB);
          if (!oA && !oB) continue;
          covered++;
          if (oA && (!oB || oA.final <= oB.final)) {
            total += oA.final;
            countA++;
          } else {
            total += oB.final;
            countB++;
          }
        }
        if (covered !== pending.length || !countA || !countB) continue;
        const feeUnknown = shopA.deliveryFee === null || shopB.deliveryFee === null;
        const feeA = shopA.deliveryFee ?? 0;
        const feeB = shopB.deliveryFee ?? 0;
        const grand = total + feeA + feeB;
        if (!bestSplit || grand < bestSplit.grand) {
          bestSplit = { shopA, shopB, countA, countB, feeA, feeB, feeUnknown, grand };
        }
      }
    }

    if (bestSplit && (bestSingleGrand === Infinity || bestSplit.grand < bestSingleGrand)) {
      const canCompareExact = bestSingleGrand !== Infinity && !bestSplit.feeUnknown && !singleFeeUnknown;
      const diff = canCompareExact ? bestSingleGrand - bestSplit.grand : 0;
      const labelFor = (sh) => `${SITE_NAMES[sh.site] || sh.site}${sh.shop ? ` (${sh.shop})` : ''}`;
      splitHtml = `
        <div class="split-basket-box">
          <div class="split-basket-title">${icon('split', 15)}<span>پیشنهاد خرید ترکیبی (۲ فروشگاه)</span></div>
          <div class="split-basket-detail">
            <b>${escapeHtml(labelFor(bestSplit.shopA))}</b> (${faNum(bestSplit.countA)} کالا)
            + <b>${escapeHtml(labelFor(bestSplit.shopB))}</b> (${faNum(bestSplit.countB)} کالا)
            = <strong>${fmt(bestSplit.grand)} تومان</strong>
            ${bestSplit.feeUnknown ? '<br><small class="hint">هزینه ارسال یکی از فروشگاه‌ها مشخص نیست</small>' : ''}
            ${diff > 0 ? `<br><span class="cart-saving-badge">${fmt(diff)} تومان ارزان‌تر از خرید از یک فروشگاه!</span>` : ''}
          </div>
        </div>
      `;
    }
  }

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="basket-compare-title">${icon('scale', 16)}<span>مقایسه سبد بر اساس فروشگاه</span></div>
    ${rows
      .map((r) => {
        const feeText = r.deliveryFee === 0 ? 'ارسال رایگان' : r.deliveryFee > 0 ? `+ ${fmt(r.deliveryFee)} ارسال` : 'ارسال نامشخص';
        const grand = r.total + (r.deliveryFee ?? 0);
        const shopSuffix = r.shop ? ` · ${escapeHtml(r.shop)}` : '';
        return `
          <div class="basket-row">
            <span class="other-site ${r.site}">${escapeHtml(SITE_NAMES[r.site] || r.site)}${shopSuffix} (${faNum(r.items)} از ${faNum(pending.length)} کالا)</span>
            <span><small class="hint">${feeText}</small> <strong>${fmt(grand)} تومان</strong></span>
          </div>
        `;
      })
      .join('')}
    ${splitHtml}
  `;
}

function renderCart() {
  const box = $('cartList');
  box.innerHTML = '';
  renderBasketComparison();
  if (!state.cart.length) {
    box.innerHTML = `<div class="list-empty">لیست خرید خالی است. روی آیکون سبد کارت‌ها بزنید تا کالاها مقایسه شوند.</div>`;
    $('cartSummary').textContent = '';
    return;
  }
  const save = () => {
    saveJson(CART_KEY, state.cart);
    updateCounts();
    renderCart();
  };
  for (const item of state.cart) {
    const row = document.createElement('div');
    row.className = `list-row${item.checked ? ' checked' : ''}`;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!item.checked;
    cb.setAttribute('aria-label', 'خریده شد');
    cb.addEventListener('change', () => {
      item.checked = cb.checked;
      save();
    });
    row.appendChild(cb);

    const imgUrl = optimizeImageUrl(item.image);
    if (imgUrl) {
      const img = document.createElement('img');
      img.src = imgUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      row.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'list-info';
    const linkHref = safeUrl(item.url);
    const spark = sparklineSvg(state.priceHistory[item.id] || []);
    info.innerHTML = `
      ${linkHref ? `<a class="list-title" href="${escapeHtml(linkHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>` : `<span class="list-title">${escapeHtml(item.title)}</span>`}
      <span class="list-meta"><span>${fmt(item.price)} تومان · ${escapeHtml(SITE_NAMES[item.site] || item.site)}</span>${spark}</span>
    `;
    row.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'list-actions';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'qty-btn';
    minus.textContent = '−';
    minus.addEventListener('click', () => {
      item.qty = Math.max(1, (item.qty || 1) - 1);
      save();
    });
    const qty = document.createElement('span');
    qty.className = 'qty-num';
    qty.textContent = faNum(item.qty || 1);
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'qty-btn';
    plus.textContent = '+';
    plus.addEventListener('click', () => {
      item.qty = (item.qty || 1) + 1;
      save();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.title = 'حذف';
    del.innerHTML = icon('trash', 16);
    del.addEventListener('click', () => {
      const removed = item;
      state.cart = state.cart.filter((c) => c.id !== item.id);
      save();
      showToast('از لیست خرید حذف شد', () => {
        state.cart.unshift(removed);
        save();
      });
    });
    actions.append(minus, qty, plus, del);
    row.appendChild(actions);
    box.appendChild(row);
  }
  const pending = state.cart.filter((c) => !c.checked);
  const total = pending.reduce((sum, c) => sum + c.price * (c.qty || 1), 0);
  const saving = pending.reduce((sum, c) => {
    const oldP = Number(c.old || 0);
    return sum + (oldP > c.price ? (oldP - c.price) * (c.qty || 1) : 0);
  }, 0);
  const count = pending.reduce((n, c) => n + (c.qty || 1), 0);
  $('cartSummary').innerHTML = `
    <span>${faNum(count)} کالا در انتظار خرید</span>
    <span>جمع بهترین قیمت‌ها: ${fmt(total)} تومان${saving > 0 ? ` <span class="cart-saving-badge">(صرفه‌جویی ${fmt(saving)} تومان)</span>` : ''}</span>
  `;
}

async function shareCartAsText() {
  if (!state.cart.length) {
    showToast('لیست خرید خالی است');
    return;
  }
  const lines = ['لیست خرید تخفیف‌یاب:'];
  let total = 0;
  let saving = 0;
  for (const c of state.cart) {
    if (c.checked) continue;
    const qty = c.qty || 1;
    const lineTotal = c.price * qty;
    total += lineTotal;
    if (c.old > c.price) saving += (c.old - c.price) * qty;
    lines.push(`• ${c.title} (${faNum(qty)}×) — ${fmt(lineTotal)} تومان [${SITE_NAMES[c.site] || c.site}]`);
  }
  if (lines.length === 1) {
    showToast('همه کالاها خریداری شده‌اند');
    return;
  }
  lines.push(`جمع کل: ${fmt(total)} تومان`);
  if (saving > 0) lines.push(`مجموع صرفه‌جویی: ${fmt(saving)} تومان`);
  const text = lines.join('\n');
  try {
    if (isNativeAndroid() && typeof window.TakhfifNative?.shareText === 'function') {
      window.TakhfifNative.shareText('لیست خرید تخفیف‌یاب', text);
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: 'لیست خرید تخفیف‌یاب', text });
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('لیست خرید کپی شد');
      return;
    }
  } catch {
    // Fall through to toast fallback
  }
  showToast('کپی لیست خرید در این مرورگر در دسترس نیست');
}

/* ---------- Search History ---------- */

function addSearchHistory(term) {
  const clean = String(term || '').trim();
  if (clean.length < 2) return;
  state.searchHistory = [clean, ...state.searchHistory.filter((t) => t !== clean)].slice(0, 8);
  saveJson(HISTORY_KEY, state.searchHistory);
  renderSearchHistory();
}

function renderSearchHistory() {
  const row = $('historyRow');
  if (!row) return;
  if (!state.searchHistory.length) {
    row.classList.add('hidden');
    return;
  }
  row.classList.remove('hidden');
  row.innerHTML = '';
  for (const term of state.searchHistory) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-chip';
    btn.innerHTML = `${icon('history', 13)}<span>${escapeHtml(term)}</span>`;
    btn.addEventListener('click', () => {
      $('searchInput').value = term;
      $('clearSearchBtn').classList.remove('hidden');
      doSearch(term);
    });
    row.appendChild(btn);
  }
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'history-clear';
  clear.textContent = 'پاک‌کردن تاریخچه';
  clear.addEventListener('click', () => {
    state.searchHistory = [];
    saveJson(HISTORY_KEY, []);
    renderSearchHistory();
  });
  row.appendChild(clear);
}

/* ---------- Addresses & Accounts ---------- */

function searchingAddresses() {
  const all = state.app?.addresses || [];
  const a = state.app?.address;
  if (!a) return [];
  return all.length > 1 && state.app?.searchAll !== false ? all : [a];
}

function formatCoords(a) {
  if (!a || !Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(a.lon))) return '';
  return `${Number(a.lat).toFixed(4)}, ${Number(a.lon).toFixed(4)}`;
}

function isGenericGpsLabel(label) {
  const s = String(label || '').trim();
  return !s || s === 'موقعیت فعلی من (GPS)' || s.startsWith('موقعیت GPS (');
}

function renderAddress() {
  const a = state.app?.address;
  if (!a) return;
  const list = searchingAddresses();
  const displayLabel = a.label === 'موقعیت فعلی من (GPS)' ? `موقعیت GPS (${formatCoords(a)})` : a.label;
  const label = list.length > 1 ? `${displayLabel} (+${faNum(list.length - 1)})` : displayLabel;
  if ($('addressTriggerLabel')) $('addressTriggerLabel').textContent = label;
  const extra = list.length > 1 ? ` — جستجو در ${faNum(list.length)} آدرس` : '';
  const coordsText = formatCoords(a);
  const currentEl = $('currentAddress');
  if (currentEl) {
    currentEl.innerHTML = `<span>آدرس فعال: ${escapeHtml(displayLabel + extra)}</span>${
      coordsText ? `<small class="current-address-coords">${escapeHtml(coordsText)}</small>` : ''
    }`;
  }
  renderAddressList();
  syncSidebar();
}

let editingAddressId = null;
let confirmDeleteAddressId = null;

function renderAddressList() {
  const box = $('addressList');
  if (!box) return;
  const all = state.app?.addresses || [];
  const activeId = state.app?.address?.id;
  box.innerHTML = '';
  for (const addr of all) {
    const row = document.createElement('div');
    row.className = `address-item${addr.id === activeId ? ' active' : ''}`;

    if (editingAddressId === addr.id) {
      const wrap = document.createElement('div');
      wrap.className = 'address-edit-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.value = addr.label || '';
      input.placeholder = 'مثلاً خانه یا محل کار';
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn primary btn-sm';
      saveBtn.textContent = 'ذخیره';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn ghost btn-sm';
      cancelBtn.textContent = 'لغو';
      const doRename = () => renameAddress(addr.id, input.value);
      saveBtn.addEventListener('click', doRename);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') doRename();
        if (e.key === 'Escape') {
          editingAddressId = null;
          renderAddressList();
        }
      });
      cancelBtn.addEventListener('click', () => {
        editingAddressId = null;
        renderAddressList();
      });
      wrap.append(input, saveBtn, cancelBtn);
      row.appendChild(wrap);
      box.appendChild(row);
      setTimeout(() => input.focus(), 20);
      continue;
    }

    if (confirmDeleteAddressId === addr.id) {
      const wrap = document.createElement('div');
      wrap.className = 'address-confirm-row';
      const msg = document.createElement('span');
      msg.textContent = `حذف «${addr.label}»؟`;
      const btns = document.createElement('div');
      btns.className = 'address-confirm-actions';
      const yes = document.createElement('button');
      yes.type = 'button';
      yes.className = 'btn primary btn-sm';
      yes.textContent = 'بله، حذف شود';
      yes.addEventListener('click', () => {
        confirmDeleteAddressId = null;
        removeAddress(addr.id);
      });
      const no = document.createElement('button');
      no.type = 'button';
      no.className = 'btn ghost btn-sm';
      no.textContent = 'انصراف';
      no.addEventListener('click', () => {
        confirmDeleteAddressId = null;
        renderAddressList();
      });
      btns.append(yes, no);
      wrap.append(msg, btns);
      row.appendChild(wrap);
      box.appendChild(row);
      continue;
    }

    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'address-pick';
    const labelText = addr.label === 'موقعیت فعلی من (GPS)' ? `موقعیت GPS (${formatCoords(addr)})` : addr.label;
    const coords = formatCoords(addr);
    const cityHint = activeCityLabelFor(addr);
    const subParts = [];
    if (isGenericGpsLabel(addr.label) && cityHint) subParts.push(`نزدیک ${cityHint}`);
    if (coords && !labelText.includes(coords)) subParts.push(coords);
    pick.innerHTML = `<span>${escapeHtml(labelText)}${addr.id === activeId ? ' (فعال)' : ''}</span>${
      subParts.length ? `<small class="address-pick-sub">${escapeHtml(subParts.join(' · '))}</small>` : ''
    }`;
    pick.addEventListener('click', () => selectAddress(addr.id));
    row.appendChild(pick);

    const actions = document.createElement('div');
    actions.className = 'address-actions';
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn';
    editBtn.innerHTML = icon('edit', 15);
    editBtn.setAttribute('aria-label', 'ویرایش نام آدرس');
    editBtn.title = 'ویرایش نام';
    editBtn.addEventListener('click', () => {
      confirmDeleteAddressId = null;
      editingAddressId = addr.id;
      renderAddressList();
    });
    actions.appendChild(editBtn);

    if (all.length > 1) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.innerHTML = icon('trash', 16);
      del.setAttribute('aria-label', 'حذف آدرس');
      del.title = 'حذف';
      del.addEventListener('click', () => {
        editingAddressId = null;
        confirmDeleteAddressId = addr.id;
        renderAddressList();
      });
      actions.appendChild(del);
    }
    row.appendChild(actions);
    box.appendChild(row);
  }
  $('searchAllWrap')?.classList.toggle('hidden', all.length < 2);
  if ($('searchAll')) $('searchAll').checked = state.app?.searchAll !== false;
}

async function renameAddress(id, rawLabel) {
  const label = String(rawLabel || '').trim();
  if (!label) {
    showToast('نام آدرس نمی‌تواند خالی باشد');
    return;
  }
  try {
    state.app = await api('/api/addresses/rename', { method: 'POST', body: JSON.stringify({ id, label }) });
    editingAddressId = null;
    renderAddress();
    showToast('نام آدرس ویرایش شد');
  } catch (err) {
    showToast(err.message || 'ویرایش نام آدرس ناموفق بود');
  }
}

function afterAddressesChanged() {
  renderAddress();
  renderPresetCities();
  reloadCurrent();
}

async function selectAddress(id) {
  if (id === state.app?.address?.id) return;
  try {
    state.app = await api('/api/addresses/select', { method: 'POST', body: JSON.stringify({ id }) });
    closeModal('addressModal');
    afterAddressesChanged();
    showToast('آدرس تحویل تغییر کرد');
  } catch (err) {
    setNotice(err.message, 'error');
  }
}

async function removeAddress(id) {
  try {
    state.app = await api('/api/addresses/remove', { method: 'POST', body: JSON.stringify({ id }) });
    afterAddressesChanged();
    showToast('آدرس حذف شد');
  } catch (err) {
    setNotice(err.message, 'error');
  }
}

async function toggleSearchAll() {
  try {
    state.app = await api('/api/addresses/search-all', {
      method: 'POST',
      body: JSON.stringify({ enabled: $('searchAll').checked }),
    });
    afterAddressesChanged();
  } catch (err) {
    setNotice(err.message, 'error');
  }
}

function cityDistanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function activeCityLabelFor(a) {
  if (!a) return null;
  const exact = PRESET_CITIES.find((c) => c.label === a.label);
  if (exact) return exact.label;
  let best = null;
  let bestKm = Infinity;
  for (const c of PRESET_CITIES) {
    const km = cityDistanceKm(a, c);
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return best && bestKm <= 25 ? best.label : null;
}

function activeCityLabel() {
  return activeCityLabelFor(state.app?.address);
}

function normalizePlaceName(s) {
  return String(s || '')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
}

function provinceForAddress(a) {
  if (!a) return '';
  const label = normalizePlaceName(a.label);
  const tokens = new Set(label.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  const candidates = [];
  for (const [province, cities] of Object.entries(PROVINCE_CITIES)) {
    for (const [name] of cities) {
      candidates.push({ province, norm: normalizePlaceName(name) });
    }
  }
  candidates.sort((x, y) => y.norm.length - x.norm.length);
  for (const { province, norm } of candidates) {
    if (!norm) continue;
    if (norm.includes(' ')) {
      const escaped = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u').test(label)) return province;
    } else if (tokens.has(norm)) {
      return province;
    }
  }
  const lat = Number(a.lat);
  const lon = Number(a.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    let best = '';
    let bestKm = Infinity;
    for (const [province, cities] of Object.entries(PROVINCE_CITIES)) {
      for (const [, cLat, cLon] of cities) {
        const km = cityDistanceKm({ lat, lon }, { lat: cLat, lon: cLon });
        if (km < bestKm) {
          bestKm = km;
          best = province;
        }
      }
    }
    if (bestKm <= 45) return best;
  }
  return '';
}

/** Province of the active address plus up to 5 city points to search across. */
function currentProvinceInfo() {
  const addr = state.app?.address;
  const province = provinceForAddress(addr);
  if (!province) return { province: '', locs: [] };
  const locs = [];
  const add = (lat, lon, label) => {
    if (locs.length >= 5) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (locs.some((l) => Math.abs(l.lat - lat) < 0.05 && Math.abs(l.lon - lon) < 0.05)) return;
    locs.push({ lat, lon, label: label || province });
  };
  for (const [name, lat, lon] of PROVINCE_CITIES[province] || []) add(lat, lon, `${name}، ${province}`);
  for (const a of state.app?.addresses || []) {
    if (provinceForAddress(a) === province) add(Number(a.lat), Number(a.lon), a.label || province);
  }
  if (addr && Number.isFinite(Number(addr.lat))) add(Number(addr.lat), Number(addr.lon), addr.label || province);
  return { province, locs };
}

let provinceReqSeq = 0;

function provinceMetaHtml(q, info, count = null) {
  const parts = [
    `<span class="cond-chip note">${icon('tag', 12)} ${escapeHtml(q)}</span>`,
    `<span class="cond-chip note">${icon('pin', 12)} استان ${escapeHtml(info.province)}</span>`,
    `<span class="cond-chip note">${icon('map', 12)} ${faNum(info.locs.length)} شهر</span>`,
  ];
  if (count !== null) parts.push(`<span class="cond-chip ok">${faNum(count)} پیشنهاد</span>`);
  return parts.join('');
}

function renderProvinceResults(data, q, info) {
  const box = $('provinceResults');
  const meta = $('provinceModalMeta');
  if (!box) return;
  const offers = Array.isArray(data?.offers) ? data.offers : [];
  if (meta) meta.innerHTML = provinceMetaHtml(q, info, offers.length);
  if (!offers.length) {
    box.innerHTML = `<div class="empty"><b>پیشنهاد مطابق پیدا نشد</b>دقیقاً «${escapeHtml(q)}» در فروشگاه‌های استان ${escapeHtml(info.province)} پیدا نشد. سایر پیشنهادهای نامرتبط برای جلوگیری از اشتباه نمایش داده نشدند.</div>`;
    return;
  }
  box.innerHTML = '';
  const best = offers[0];
  const bestStore = SITE_NAMES[best.site] || best.siteName || best.site || '';
  const banner = document.createElement('div');
  banner.className = 'province-best';
  banner.innerHTML = `${icon('checkCircle', 16)}<span>ارزان‌ترین: ${fmt(best.final)} تومان در ${escapeHtml(bestStore)}${
    best.shop ? ` (${escapeHtml(best.shop)})` : ''
  }</span>`;
  box.appendChild(banner);

  for (const o of offers.slice(0, 80)) {
    const row = document.createElement('div');
    row.className = 'province-offer';
    const imgUrl = optimizeImageUrl(o.image);
    const url = safeUrl(o.url);
    const store = SITE_NAMES[o.site] || o.siteName || o.site || '';
    const metaParts = [`<span>${escapeHtml(store)}</span>`];
    if (o.shop) metaParts.push(`<span>· ${escapeHtml(o.shop)}</span>`);
    if (o.addressLabel) metaParts.push(`<span>· ${escapeHtml(o.addressLabel)}</span>`);
    if (o.deliveryFee === 0) metaParts.push('<span class="cond-chip free">ارسال رایگان</span>');
    else if (o.deliveryFee > 0) metaParts.push(`<span>· ارسال ${fmt(o.deliveryFee)} تومان</span>`);
    row.innerHTML = `
      <div class="province-offer-thumb">${
        imgUrl
          ? `<img src="${escapeHtml(imgUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
          : icon('imageOff', 20)
      }</div>
      <div class="province-offer-info">
        ${url ? `<a class="province-offer-title" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(o.title || q)}</a>` : `<span class="province-offer-title">${escapeHtml(o.title || q)}</span>`}
        <div class="province-offer-meta">${metaParts.join('')}</div>
        <div class="province-offer-price-row">
          <span class="province-offer-price">${fmt(o.final)} تومان</span>
          ${o.old && o.old > o.final ? `<span class="province-offer-old">${fmt(o.old)}</span>` : ''}
          ${o.discountPct > 0 ? `<span class="province-offer-off">${faNum(o.discountPct)}٪</span>` : ''}
        </div>
      </div>
      ${url ? `<a class="btn primary btn-sm province-offer-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">مشاهده</a>` : ''}
    `;
    const img = row.querySelector('img');
    img?.addEventListener('error', () => {
      const holder = row.querySelector('.province-offer-thumb');
      if (holder) holder.innerHTML = icon('imageOff', 20);
    });
    if (isNativeAndroid() && url) {
      row.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          openExternal(url);
        });
      });
    }
    box.appendChild(row);
  }
}

// Opens the province-wide cheapest search inside its own sheet without changing the main feed.
async function startProvinceSearch(title) {
  const q = String(title || '').trim();
  if (q.length < 2) return;
  const info = currentProvinceInfo();
  if (!info.province) {
    showToast('استان آدرس فعال مشخص نشد');
    return;
  }
  if (!state.selectedSites.size) {
    showToast('حداقل یک فروشگاه را فعال کنید');
    return;
  }
  const seq = ++provinceReqSeq;
  $('provinceModalTitle').textContent = `ارزان‌ترین در استان ${info.province}`;
  $('provinceModalMeta').innerHTML = provinceMetaHtml(q, info);
  $('provinceResults').innerHTML = `<div class="province-loading">در حال جستجو در فروشگاه‌های استان ${escapeHtml(info.province)}…</div>`;
  openModal('provinceModal');

  const params = new URLSearchParams({ q, sort: 'price', sites: sitesParam(), province: info.province, flat: '1', page: '1' });
  params.set(
    'locs',
    info.locs
      .map((l) => `${Number(l.lat).toFixed(4)},${Number(l.lon).toFixed(4)},${String(l.label || '').replace(/[|,]/g, ' ').trim()}`)
      .join('|'),
  );
  try {
    const data = await api(`/api/search?${params.toString()}`);
    if (seq !== provinceReqSeq) return;
    renderProvinceResults(data, q, info);
  } catch (err) {
    if (seq !== provinceReqSeq) return;
    $('provinceResults').innerHTML = `<div class="empty"><b>جستجو در استان ناموفق بود</b>${escapeHtml(err?.message || 'دوباره تلاش کنید')}</div>`;
  }
}

function renderPresetCities() {
  const box = $('cityChips');
  if (!box) return;
  box.innerHTML = '';
  const active = activeCityLabel();
  for (const city of PRESET_CITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${city.label === active ? ' active' : ''}`;
    btn.textContent = city.label;
    btn.addEventListener('click', () => setPresetCity(city));
    box.appendChild(btn);
  }
}

async function setPresetCity(city) {
  try {
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: city.lat, lon: city.lon, label: city.label }),
    });
    $('addressInput').value = '';
    closeModal('addressModal');
    afterAddressesChanged();
    showToast(`آدرس به «${city.label}» تغییر کرد`);
  } catch (err) {
    setNotice(err.message, 'error');
  }
}

async function useMyLocation() {
  if (!navigator.geolocation) {
    showToast('موقعیت مکانی در این مرورگر پشتیبانی نمی‌شود');
    return;
  }
  const btn = $('locationBtn');
  const prev = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'در حال دریافت موقعیت و نام محله…';
  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      });
    });
    // Omit label so server/native-bridge reverse-geocodes the exact Persian street/neighborhood
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
    });
    closeModal('addressModal');
    afterAddressesChanged();
    const resolved = state.app?.address?.label;
    showToast(resolved ? `موقعیت ثبت شد: ${resolved}` : 'موقعیت فعلی ثبت شد');
  } catch (err) {
    let msg = err.message || 'دریافت موقعیت ممکن نشد';
    if (err.code === 1) msg = 'دسترسی به موقعیت رد شد';
    showToast(msg);
  } finally {
    btn.disabled = false;
    btn.innerHTML = prev;
  }
}

async function upgradeLegacyGpsLabel() {
  const a = state.app?.address;
  if (!a || !isGenericGpsLabel(a.label)) return;
  if (!Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(a.lon))) return;
  const attemptKey = `takhfif:gpsUpgrade:${Number(a.lat).toFixed(4)},${Number(a.lon).toFixed(4)}`;
  try {
    if (sessionStorage.getItem(attemptKey) === '1') return;
    sessionStorage.setItem(attemptKey, '1');
  } catch {
    /* ignore sessionStorage failures */
  }
  try {
    const updated = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: Number(a.lat), lon: Number(a.lon) }),
    });
    if (updated?.address && updated.address.label && updated.address.label !== a.label) {
      state.app = updated;
      renderAddress();
      renderPresetCities();
    }
  } catch {
    /* ignore offline/rate-limit errors */
  }
}

async function submitAddress() {
  const query = $('addressInput').value.trim();
  if (query.length < 2) {
    showToast('نام محله یا شهر را وارد کنید');
    return;
  }
  const btn = $('addressBtn');
  btn.disabled = true;
  try {
    state.app = await api('/api/address', { method: 'POST', body: JSON.stringify({ query }) });
    $('addressInput').value = '';
    closeModal('addressModal');
    afterAddressesChanged();
    showToast('آدرس جدید ثبت شد');
  } catch (err) {
    setNotice(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

/* ---------- Map Picker (centered on user's active address with live GPS pan button) ---------- */

let mapInstance = null;
let mapMarker = null;
let mapUserMarker = null;
let mapSelected = null;

function openMapPicker() {
  openModal('mapModal');
  const msg = $('mapModalMsg');
  if (msg) msg.textContent = '';
  const hint = $('mapModalHint');
  if (hint) hint.textContent = 'روی نقشه بزنید تا نقطه تحویل مشخص شود. دکمه موقعیت‌یاب نقشه را بدون انتخاب به مکان فعلی شما می‌برد.';
  const cur = state.app?.address;
  const center = cur && Number.isFinite(cur.lat) && Number.isFinite(cur.lon) ? [cur.lat, cur.lon] : [35.6892, 51.389];
  if (typeof L === 'undefined') {
    if (msg) msg.textContent = 'نقشه در این لحظه بارگذاری نشد. اتصال اینترنت را بررسی کنید یا آدرس را دستی وارد کنید.';
    showToast('بارگذاری نقشه ناموفق بود');
    $('mapSelectedCoords').textContent = 'نقشه در دسترس نیست';
    $('mapPickConfirm').disabled = true;
    return;
  }
  if (!mapInstance) {
    mapInstance = L.map('mapContainer').setView(center, 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(mapInstance);
    mapInstance.on('click', (e) => {
      mapSelected = { lat: e.latlng.lat, lon: e.latlng.lng };
      if (mapMarker) mapMarker.setLatLng(e.latlng);
      else mapMarker = L.marker(e.latlng).addTo(mapInstance);
      $('mapSelectedCoords').textContent = `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
      $('mapPickConfirm').disabled = false;
    });
  } else {
    mapInstance.setView(center, 14);
  }
  setTimeout(() => mapInstance.invalidateSize(), 160);
  mapSelected = null;
  if (mapMarker) {
    mapInstance.removeLayer(mapMarker);
    mapMarker = null;
  }
  $('mapGpsBtn')?.classList.remove('active');
  $('mapSelectedCoords').textContent = 'هیچ نقطه‌ای انتخاب نشده';
  $('mapPickConfirm').disabled = true;
}

async function goToMapGps() {
  if (!navigator.geolocation) {
    showToast('موقعیت مکانی در این مرورگر پشتیبانی نمی‌شود');
    return;
  }
  const btn = $('mapGpsBtn');
  const msg = $('mapModalMsg');
  if (btn) btn.disabled = true;
  if (msg) {
    msg.classList.remove('ok');
    msg.textContent = 'در حال دریافت موقعیت فعلی…';
  }
  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 30000,
      });
    });
    const latlng = [pos.coords.latitude, pos.coords.longitude];
    if (mapInstance) {
      mapInstance.flyTo(latlng, 16, { duration: 0.7 });
      if (mapUserMarker) mapUserMarker.setLatLng(latlng);
      else {
        mapUserMarker = L.circleMarker(latlng, {
          radius: 9,
          color: '#ffffff',
          weight: 3,
          fillColor: '#2563eb',
          fillOpacity: 1,
        }).addTo(mapInstance);
      }
    }
    btn?.classList.add('active');
    if (msg) {
      msg.classList.add('ok');
      msg.textContent = 'نقشه روی موقعیت فعلی شما قرار گرفت؛ برای انتخاب، روی نقطه دلخواه بزنید.';
    }
  } catch (err) {
    let txt = err.message || 'دریافت موقعیت ممکن نشد';
    if (err.code === 1) txt = 'دسترسی به موقعیت رد شد';
    if (msg) msg.textContent = txt;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function confirmMapPick() {
  if (!mapSelected) return;
  const btn = $('mapPickConfirm');
  btn.disabled = true;
  btn.textContent = 'در حال ذخیره…';
  try {
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: mapSelected.lat, lon: mapSelected.lon }),
    });
    closeModal('mapModal');
    closeModal('addressModal');
    afterAddressesChanged();
    showToast('موقعیت روی نقشه ثبت شد');
  } catch (err) {
    $('mapModalMsg').textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'تأیید موقعیت';
  }
}

/* ---------- Accounts ---------- */

function renderAccounts() {
  const box = $('accounts');
  if (!box) return;
  box.innerHTML = '';
  const storageNote = $('storageModeNote');
  if (storageNote) {
    storageNote.textContent = isNativeAndroid()
      ? 'تمام نشست‌های ورود، توکن‌ها و آدرس‌ها به‌صورت رمزنگاری‌شده (Android Keystore) روی خود گوشی ذخیره می‌شوند.'
      : 'بدون ورود هم برنامه کار می‌کند. ورود به اکالا جستجوی متنی دقیق را فعال می‌کند.';
  }

  const list = [
    { key: 'okala', name: 'اکالا', guest: 'مهمان (جستجو بر اساس دسته‌بندی)', modal: 'okala' },
    { key: 'jet', name: 'دیجی‌کالا جت', guest: 'بدون ورود (جستجو فعال است)', modal: 'jet' },
    { key: 'snapp', name: 'اسنپ‌مارکت', guest: 'مهمان (جستجو و حراج‌ها فعال)', modal: 'snapp' },
    { key: 'basalam', name: 'باسلام', guest: 'مهمان (کالاهای دارای تخفیف)', modal: 'basalam' },
    { key: 'digikala', name: 'هایپرمارکت دیجی‌کالا', guest: 'بدون نیاز به ورود', modal: null },
  ];

  for (const item of list) {
    const acc = state.app?.[item.key] || {};
    const card = document.createElement('div');
    card.className = 'account-card';
    card.innerHTML = `
      <div class="account-info">
        <span class="account-name">${escapeHtml(item.name)}</span>
        <span class="account-state${acc.loggedIn ? ' logged' : ''}">${acc.loggedIn ? `متصل با ${escapeHtml(acc.masked || '')}` : escapeHtml(item.guest)}</span>
      </div>
    `;
    const actions = document.createElement('div');
    actions.className = 'account-actions';
    if (acc.loggedIn && item.modal) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost';
      btn.textContent = 'خروج';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          state.app = await api(`/api/${item.key}/logout`, { method: 'POST', body: '{}' });
          renderAccounts();
          reloadCurrent();
          showToast(`از ${item.name} خارج شدید`);
        } finally {
          btn.disabled = false;
        }
      });
      actions.appendChild(btn);
    } else if (item.modal) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost';
      btn.textContent = 'ورود با پیامک';
      btn.addEventListener('click', () => openOtpModal(item.modal));
      actions.appendChild(btn);
    }
    card.appendChild(actions);
    box.appendChild(card);
  }
}

/* ---------- Unified OTP Modals ---------- */

const OTP_MESSAGES = {
  okala: 'ورود به اکالا انجام شد؛ جستجوی متنی دقیق فعال شد.',
  jet: 'ورود به دیجی‌کالا جت انجام شد.',
  snapp: 'ورود به اسنپ‌مارکت انجام شد.',
  basalam: 'ورود به باسلام انجام شد.',
};

function openOtpModal(site) {
  $(`${site}StepPhone`).classList.remove('hidden');
  $(`${site}StepCode`).classList.add('hidden');
  $(`${site}ModalMsg`).textContent = '';
  $(`${site}Code`).value = '';
  openModal(`${site}Modal`);
}

async function otpSendCode(site) {
  const mobile = $(`${site}Mobile`).value.trim();
  const msg = $(`${site}ModalMsg`);
  msg.textContent = 'در حال ارسال کد…';
  msg.classList.remove('ok');
  try {
    const res = await api(`/api/${site}/request-otp`, { method: 'POST', body: JSON.stringify({ mobile }) });
    $(`${site}MaskedMobile`).textContent = faNum(String(res.mobile).replace(/^(\d{4})\d+(\d{4})$/, '$1***$2'));
    $(`${site}StepPhone`).classList.add('hidden');
    $(`${site}StepCode`).classList.remove('hidden');
    msg.textContent = 'کد تایید پیامک شد.';
    msg.classList.add('ok');
  } catch (err) {
    msg.textContent = err.message;
  }
}

async function otpVerify(site) {
  const mobile = $(`${site}Mobile`).value.trim();
  const code = $(`${site}Code`).value.trim();
  const msg = $(`${site}ModalMsg`);
  msg.textContent = 'در حال بررسی کد…';
  msg.classList.remove('ok');
  try {
    state.app = await api(`/api/${site}/verify`, { method: 'POST', body: JSON.stringify({ mobile, code }) });
    renderAccounts();
    closeModal(`${site}Modal`);
    showToast(OTP_MESSAGES[site]);
    // Reload immediately for ALL stores including Okala & Jet
    reloadCurrent();
  } catch (err) {
    msg.textContent = err.message;
  }
}

/* ---------- Modal / Sheet Stack (supports Escape & Android Back) ---------- */

const openModalsStack = [];

function openModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('hidden');
  if (!openModalsStack.includes(id)) openModalsStack.push(id);
}

function closeModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.add('hidden');
  if (id === 'barcodeModal') stopBarcodeScanner();
  if (id === 'storeModal') state.storeView = null;
  const idx = openModalsStack.lastIndexOf(id);
  if (idx >= 0) openModalsStack.splice(idx, 1);
}

window.__takhfifHandleBack = () => {
  if (sidebarOpen) {
    closeSidebar();
    return true;
  }
  if (openModalsStack.length) {
    closeModal(openModalsStack[openModalsStack.length - 1]);
    return true;
  }
  if (!$('suggestList').classList.contains('hidden')) {
    hideSuggest();
    return true;
  }
  return false;
};

/* ---------- Professional Side Drawer ---------- */

let sidebarOpen = false;

function renderSidebarCategories() {
  const box = $('sidebarCategories');
  if (!box) return;
  box.innerHTML = '';
  const cats = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
  for (const cat of cats) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sidebar-cat-chip${state.mode === 'category' && state.category?.id === cat.id ? ' active' : ''}`;
    btn.innerHTML = `${icon(cat.icon || 'tag', 14)}<span>${escapeHtml(cat.title)}</span>`;
    btn.addEventListener('click', () => {
      closeSidebar();
      loadCategory(cat);
    });
    box.appendChild(btn);
  }
}

function syncSidebar() {
  const addr = state.app?.address;
  const label = !addr
    ? 'آدرس ثبت نشده'
    : addr.label === 'موقعیت فعلی من (GPS)'
      ? `موقعیت GPS (${formatCoords(addr)})`
      : addr.label;
  if ($('sidebarAddressLabel')) $('sidebarAddressLabel').textContent = label;
  const favLen = state.favorites.length;
  const pendingQty = state.cart.reduce((n, i) => n + (i.checked ? 0 : i.qty || 1), 0);
  if ($('sidebarFavCount')) {
    $('sidebarFavCount').textContent = faNum(favLen);
    $('sidebarFavCount').classList.toggle('hidden', favLen <= 0);
  }
  if ($('sidebarCartCount')) {
    $('sidebarCartCount').textContent = faNum(pendingQty);
    $('sidebarCartCount').classList.toggle('hidden', pendingQty <= 0);
  }
  document.querySelectorAll('#sidebar [data-sidebar-action]').forEach((btn) => {
    const action = btn.dataset.sidebarAction;
    const active =
      (action === 'deals' && state.mode === 'deals' && !state.query && !state.category) ||
      (action === 'amazing' && state.mode === 'amazing') ||
      (action === 'stores' && state.mode === 'stores');
    btn.classList.toggle('active', active);
  });
  const themeBtn = $('sidebarThemeBtn');
  if (themeBtn) {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeBtn.innerHTML = `${icon(dark ? 'sun' : 'moon', 16)}<span>${dark ? 'حالت روشن' : 'حالت تاریک'}</span>`;
  }
  const verEl = $('sidebarVersion');
  if (verEl) verEl.textContent = `نسخه ${faNum(currentAppVersion())}`;
  renderSidebarCategories();
}

function openSidebar() {
  sidebarOpen = true;
  syncSidebar();
  $('sidebar')?.classList.add('open');
  $('sidebarBackdrop')?.classList.add('open');
  $('sidebar')?.setAttribute('aria-hidden', 'false');
  $('sidebarBtn')?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('sidebar-open');
}

function closeSidebar() {
  if (!sidebarOpen) return;
  sidebarOpen = false;
  $('sidebar')?.classList.remove('open');
  $('sidebarBackdrop')?.classList.remove('open');
  $('sidebar')?.setAttribute('aria-hidden', 'true');
  $('sidebarBtn')?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('sidebar-open');
}

/* ---------- Rendering Modes, Categories, Sort, Sites ---------- */

function syncBottomNav() {
  document.querySelectorAll('.nav-tab').forEach((tab) => {
    const key = tab.dataset.nav;
    const active =
      (key === 'deals' && state.mode === 'deals') ||
      (key === 'amazing' && state.mode === 'amazing') ||
      (key === 'search' && state.mode === 'search');
    tab.classList.toggle('active', active);
  });
}

function renderCategories() {
  const box = $('categoryChips');
  box.innerHTML = '';

  const dealsBtn = document.createElement('button');
  dealsBtn.type = 'button';
  dealsBtn.className = `category-chip accent-mode${state.mode === 'deals' && !state.category ? ' active' : ''}`;
  dealsBtn.innerHTML = `${icon('flame', 18)}<span>پیشنهادهای ویژه</span>`;
  dealsBtn.addEventListener('click', loadDeals);
  box.appendChild(dealsBtn);

  const amazingBtn = document.createElement('button');
  amazingBtn.type = 'button';
  amazingBtn.className = `category-chip accent-mode${state.mode === 'amazing' ? ' active' : ''}`;
  amazingBtn.innerHTML = `${icon('bolt', 18)}<span>شگفت‌انگیزها</span>`;
  amazingBtn.addEventListener('click', () => loadAmazing());
  box.appendChild(amazingBtn);

  const storesBtn = document.createElement('button');
  storesBtn.type = 'button';
  storesBtn.className = `category-chip accent-mode${state.mode === 'stores' ? ' active' : ''}`;
  storesBtn.innerHTML = `${icon('store', 18)}<span>فروشگاه‌ها</span>`;
  storesBtn.addEventListener('click', () => loadStores());
  box.appendChild(storesBtn);

  for (const cat of state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-chip${state.category?.id === cat.id ? ' active' : ''}`;
    btn.innerHTML = `${icon(cat.icon || 'tag', 18)}<span>${escapeHtml(cat.title)}</span>`;
    btn.addEventListener('click', () => loadCategory(cat));
    box.appendChild(btn);
  }
}

function renderSortChips() {
  const box = $('sortChips');
  box.innerHTML = '';
  for (const opt of SORT_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `sort-chip${state.sort === opt.value ? ' active' : ''}`;
    btn.setAttribute('aria-selected', String(state.sort === opt.value));
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      if (state.sort === opt.value) return;
      state.sort = opt.value;
      renderSortChips();
      reloadCurrent();
    });
    box.appendChild(btn);
  }
}

function renderSiteToggles() {
  const box = $('siteToggles');
  box.innerHTML = '';
  for (const key of SITE_KEYS) {
    const on = state.selectedSites.has(key);
    const label = document.createElement('label');
    label.className = `site-toggle${on ? ' active' : ''}`;
    label.dataset.site = key;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = on;
    cb.addEventListener('change', () => {
      if (cb.checked) {
        state.selectedSites.add(key);
      } else {
        if (state.selectedSites.size <= 1) {
          cb.checked = true;
          showToast('حداقل یک فروشگاه باید فعال بماند');
          return;
        }
        state.selectedSites.delete(key);
      }
      label.classList.toggle('active', cb.checked);
      saveJson(SITES_KEY, [...state.selectedSites]);
      reloadCurrent();
    });
    label.innerHTML = `<span class="swatch"></span><span>${SITE_NAMES[key]}</span>`;
    label.prepend(cb);
    box.appendChild(label);
  }
}

/* ---------- Feed Fetching & Rendering ---------- */

function sitesParam() {
  return [...state.selectedSites].join(',');
}

function parseProvinceLocs(raw) {
  if (!raw) return null;
  const locs = [];
  for (const part of String(raw).split('|').slice(0, 8)) {
    const bits = part.split(',');
    if (bits.length < 2) continue;
    const lat = Number(bits[0]);
    const lon = Number(bits[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    locs.push({ lat, lon, label: bits.slice(2).join(',').trim() || `موقعیت (${lat.toFixed(3)}, ${lon.toFixed(3)})` });
  }
  return locs.length ? locs : null;
}

function provinceLocsParam() {
  if (!state.provinceLocs?.length) return '';
  const encoded = state.provinceLocs
    .map((l) => `${Number(l.lat).toFixed(4)},${Number(l.lon).toFixed(4)},${String(l.label || '').replace(/[|,]/g, ' ').trim()}`)
    .join('|');
  return `&province=${encodeURIComponent(state.provinceLabel || '')}&locs=${encodeURIComponent(encoded)}`;
}

function feedUrl(page, fresh = false) {
  const sort = encodeURIComponent(state.sort);
  const sites = sitesParam();
  const freshPart = fresh ? '&fresh=1' : '';
  const qPart = state.query && state.query.length >= 2 ? `&q=${encodeURIComponent(state.query)}` : '';
  if (state.mode === 'category' && state.category) {
    return `/api/category?id=${encodeURIComponent(state.category.id)}&sort=${sort}&sites=${sites}&page=${page}${qPart}${freshPart}`;
  }
  if (state.mode === 'amazing') {
    return `/api/amazing?sort=${sort}&sites=${sites}&page=${page}${qPart}${freshPart}`;
  }
  if (state.mode === 'search') {
    return `/api/search?q=${encodeURIComponent(state.query || '')}&sort=${sort}&sites=${sites}&page=${page}${provinceLocsParam()}${freshPart}`;
  }
  return `/api/deals?sort=${sort}&sites=${sites}&page=${page}${qPart}${freshPart}`;
}

function showSkeletons(n = 6) {
  const box = $('results');
  box.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const card = document.createElement('div');
    card.className = 'skeleton-card';
    card.innerHTML = `
      <div class="skeleton sk-img"></div>
      <div class="skeleton-body">
        <div class="skeleton sk-line w40"></div>
        <div class="skeleton sk-line w90"></div>
        <div class="skeleton sk-line w60"></div>
      </div>
    `;
    box.appendChild(card);
  }
}

function currentAppVersion() {
  const raw = isNativeAndroid() && typeof window.TakhfifNative?.getAppVersion === 'function'
    ? window.TakhfifNative.getAppVersion()
    : APP_VERSION_FALLBACK;
  return String(raw || APP_VERSION_FALLBACK).trim().replace(/^v/i, '');
}

function compareVersions(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

function feedCacheKey(mode, category, query) {
  const addrIds = state.app?.addresses
    ? (state.app.searchAll !== false && state.app.addresses.length > 1
        ? state.app.addresses.map((a) => a.id).sort().join(',')
        : state.app.address?.id || '')
    : '';
  return [
    mode,
    category?.id || '',
    String(query || '').trim(),
    state.sort,
    [...state.selectedSites].sort().join(','),
    addrIds,
    state.provinceLabel || '',
    (state.provinceLocs || []).map((l) => `${Number(l.lat).toFixed(2)},${Number(l.lon).toFixed(2)}`).join(';'),
  ].join('|');
}

function setCacheChip(text = '') {
  const chip = $('cacheStatusChip');
  if (!chip) return;
  if (!text) {
    chip.hidden = true;
    chip.textContent = '';
    return;
  }
  chip.hidden = false;
  chip.textContent = text;
}

function readFeedCache(key) {
  const store = loadJson(FEED_CACHE_KEY, {});
  const hit = store && typeof store === 'object' ? store[key] : null;
  if (!hit || !hit.data || !Array.isArray(hit.data.groups)) return null;
  return hit;
}

function writeFeedCache(key, data) {
  if (!data || !Array.isArray(data.groups) || !data.groups.length) return;
  try {
    const store = loadJson(FEED_CACHE_KEY, {});
    const next = store && typeof store === 'object' ? { ...store } : {};
    // Keep cache compact (max 40 groups per feed, max FEED_CACHE_MAX feeds)
    const compact = {
      ...data,
      groups: data.groups.slice(0, 40),
    };
    next[key] = { at: Date.now(), data: compact };
    const entries = Object.entries(next).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0));
    const pruned = {};
    for (const [k, v] of entries.slice(0, FEED_CACHE_MAX)) pruned[k] = v;
    localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(pruned));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

const pendingApkInstalls = new Map();

window.__takhfifResolveApk = (callbackId, rawJson) => {
  const entry = pendingApkInstalls.get(callbackId);
  if (!entry) return;
  pendingApkInstalls.delete(callbackId);
  let data = {};
  try {
    data = JSON.parse(rawJson);
  } catch {
    data = { ok: false, error: 'پاسخ نامعتبر از برنامه اندروید' };
  }
  entry.resolve(data);
};

function canInstallApkInApp() {
  return isNativeAndroid() && typeof window.TakhfifNative?.downloadAndInstallApk === 'function';
}

function downloadAndInstallApk(url) {
  return new Promise((resolve, reject) => {
    const callbackId = `apk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    pendingApkInstalls.set(callbackId, { resolve, reject });
    try {
      window.TakhfifNative.downloadAndInstallApk(callbackId, String(url));
    } catch (err) {
      pendingApkInstalls.delete(callbackId);
      reject(err);
    }
  });
}

function setUpdateStatus(text, type = 'info') {
  const statusBox = $('updateCheckStatus');
  if (!statusBox) return;
  statusBox.hidden = false;
  statusBox.className = `update-check-status ${type}`;
  statusBox.textContent = text;
}

// In the Android app, download the APK inside the app and open the system installer.
async function startApkInstall(url) {
  const safe = safeUrl(url);
  if (!safe) return;
  if (!canInstallApkInApp()) {
    openExternal(safe);
    return;
  }
  setUpdateStatus('در حال دانلود نسخه جدید… لطفاً صبر کنید.', 'info');
  showToast('در حال دانلود نسخه جدید…');
  try {
    const res = await downloadAndInstallApk(safe);
    if (!res?.ok) {
      const msg = res?.error || 'دانلود نسخه جدید ناموفق بود.';
      setUpdateStatus(msg, 'error');
      showToast(msg);
      return;
    }
    if (res.install === 'settings') {
      const msg = 'برای نصب، اجازه «نصب برنامه‌های ناشناس» برای تخفیف‌یاب را روشن کنید و دوباره دکمه نصب را بزنید.';
      setUpdateStatus(msg, 'info');
      showToast(msg);
      return;
    }
    const okMsg = 'فایل نسخه جدید دانلود شد؛ پنجره نصب اندروید باز شد.';
    setUpdateStatus(okMsg, 'ok');
    showToast(okMsg);
  } catch (err) {
    const msg = err?.message || 'دانلود نسخه جدید ناموفق بود.';
    setUpdateStatus(msg, 'error');
    showToast(msg);
  }
}

// The automatic check is cached for a few hours to avoid GitHub API rate limits.
// A manual check always asks for fresh data.
async function fetchUpdateInfo(force = false) {
  const stored = loadJson(UPDATE_CHECK_KEY, null);
  if (!force && stored?.at && stored?.data?.ok && Date.now() - stored.at < UPDATE_CHECK_CACHE_MS) {
    return stored.data;
  }
  const res = await api(force ? '/api/update-check?force=1' : '/api/update-check');
  if (res?.ok) saveJson(UPDATE_CHECK_KEY, { at: Date.now(), data: res });
  return res;
}

async function checkForUpdates(manual = false) {
  const statusBox = $('updateCheckStatus');
  const btn = $('checkUpdateBtn');
  if (manual && statusBox) {
    statusBox.hidden = false;
    statusBox.className = 'update-check-status info';
    statusBox.textContent = 'در حال بررسی آخرین نسخه در گیت‌هاب…';
  }
  if (manual && btn) btn.disabled = true;
  try {
    const res = await fetchUpdateInfo(manual);
    if (!res?.ok) {
      if (manual && statusBox) {
        statusBox.hidden = false;
        statusBox.className = 'update-check-status error';
        statusBox.textContent = res?.message || 'بررسی نسخه جدید ناموفق بود.';
      }
      return;
    }
    const localVer = currentAppVersion();
    const remoteVer = String(res.version || res.latestTag || '').replace(/^v/i, '');
    const isNewer = remoteVer && compareVersions(remoteVer, localVer) > 0;
    const downloadUrl = safeUrl(res.apkUrl || res.htmlUrl);
    if (isNewer) {
      const apkDirect = !!(canInstallApkInApp() && safeUrl(res.apkUrl));
      const actionLabel = apkDirect ? 'دریافت و نصب نسخه جدید' : `دانلود ${escapeHtml(res.apkName || 'نسخه جدید')}`;
      if (statusBox) {
        statusBox.hidden = false;
        statusBox.className = 'update-check-status ok';
        statusBox.innerHTML = `نسخه جدید <b>${escapeHtml(res.latestTag || remoteVer)}</b> در دسترس است (نسخه فعلی: ${escapeHtml(localVer)}).` +
          (downloadUrl
            ? `<br><a href="${escapeHtml(downloadUrl)}"${apkDirect ? ' data-apk-install="1"' : ' target="_blank" rel="noopener noreferrer"'}>${icon('download', 15)} ${actionLabel}</a>`
            : '');
      }
      const banner = $('updateBanner');
      const bannerText = $('updateBannerText');
      const bannerLink = $('updateBannerLink');
      const webReloadBtn = $('webUpdateReloadBtn');
      if (banner && bannerText && bannerLink) {
        bannerText.textContent = `نسخه جدید تخفیف‌یاب (${faNum(remoteVer)}) آماده دانلود است`;
        if (webReloadBtn) webReloadBtn.hidden = true;
        if (downloadUrl) {
          bannerLink.href = downloadUrl;
          if (apkDirect) bannerLink.dataset.apkInstall = '1';
          else delete bannerLink.dataset.apkInstall;
          bannerLink.textContent = apkDirect ? 'دریافت و نصب نسخه جدید' : 'دانلود APK';
          bannerLink.hidden = false;
        } else {
          bannerLink.hidden = true;
        }
        banner.hidden = false;
      }
    } else if (manual && statusBox) {
      statusBox.hidden = false;
      statusBox.className = 'update-check-status ok';
      statusBox.textContent = `شما از آخرین نسخه برنامه (${faNum(localVer)}) استفاده می‌کنید.`;
    }
  } catch (err) {
    if (manual && statusBox) {
      statusBox.hidden = false;
      statusBox.className = 'update-check-status error';
      statusBox.textContent = err?.message || 'خطا در بررسی نسخه جدید.';
    }
  } finally {
    if (manual && btn) btn.disabled = false;
  }
}

/* ---------- Web/PWA update prompt ---------- */

function showWebUpdateBanner() {
  const banner = $('updateBanner');
  const bannerText = $('updateBannerText');
  const reloadBtn = $('webUpdateReloadBtn');
  const downloadLink = $('updateBannerLink');
  if (!banner || !bannerText) return;
  bannerText.textContent = 'نسخه جدید وب تخفیف‌یاب آماده است؛ برای استفاده، روی «به‌روزرسانی» بزنید.';
  if (reloadBtn) reloadBtn.hidden = false;
  if (downloadLink) downloadLink.hidden = true;
  banner.hidden = false;
}

function watchServiceWorkerUpdates() {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // First install also fires controllerchange (clients.claim); prompt only for real updates.
    if (!hadController) return;
    showWebUpdateBanner();
  });
  $('webUpdateReloadBtn')?.addEventListener('click', () => location.reload());
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      const check = () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', check);
      setInterval(check, 30 * 60 * 1000);
    })
    .catch(() => {});
}

async function runDiagnostics() {
  const list = $('diagnosticsList');
  const meta = $('diagnosticsMeta');
  const btn = $('runDiagnosticsBtn');
  if (!list) return;
  if (btn) btn.disabled = true;
  if (meta) meta.textContent = 'در حال تست هم‌زمان ۶ فروشگاه…';
  list.innerHTML = SITE_KEYS.map(
    (k) => `<div class="diag-item"><div class="diag-main"><div class="diag-title">${escapeHtml(SITE_NAMES[k])}</div><div class="diag-detail">در حال بررسی…</div></div><div class="diag-metrics"><span class="skeleton sk-line" style="width:52px;height:18px;border-radius:999px"></span></div></div>`,
  ).join('');
  try {
    const res = await api('/api/diagnostics');
    const rows = Array.isArray(res?.results) ? res.results : [];
    const okCount = rows.filter((r) => r.ok).length;
    list.innerHTML = rows
      .map((r) => {
        const cls = r.ok ? 'ok' : 'fail';
        const badge = r.ok ? 'متصل' : r.status ? `خطا ${faNum(r.status)}` : 'قطع';
        const latency = `${faNum(Math.round(r.latencyMs || 0))} ms`;
        const loginNote = r.loggedIn === true ? ' · وارد شده' : r.loggedIn === false ? ' · مهمان' : '';
        return `
          <div class="diag-item ${cls}">
            <div class="diag-main">
              <div class="diag-title">
                ${icon(r.ok ? 'checkCircle' : 'alert', 16)}
                <span>${escapeHtml(r.siteName || SITE_NAMES[r.site] || r.site)}</span>
              </div>
              <div class="diag-detail">${escapeHtml(r.detail || '')}${loginNote}</div>
            </div>
            <div class="diag-metrics">
              <span class="diag-badge ${cls}">${badge}</span>
              <span class="diag-latency">${latency}</span>
            </div>
          </div>`;
      })
      .join('');
    const reportLines = [
      `گزارش تست اتصال تخفیف‌یاب (نسخه ${currentAppVersion()})`,
      `آدرس: ${res?.address || 'نامشخص'}`,
      ...rows.map((r) => {
        const stateLbl = r.ok ? 'OK' : `FAIL${r.status ? ` HTTP ${r.status}` : ''}`;
        return `- ${r.siteName || r.site}: [${stateLbl}] ${Math.round(r.latencyMs || 0)}ms — ${r.detail || ''}`;
      }),
    ];
    lastDiagnosticsReport = reportLines.join('\n');
    if (meta) {
      meta.textContent = `${faNum(okCount)} از ${faNum(rows.length)} فروشگاه متصل · ${res?.address || ''}`;
    }
  } catch (err) {
    lastDiagnosticsReport = `گزارش تست اتصال تخفیف‌یاب (نسخه ${currentAppVersion()})\nخطا: ${err?.message || 'اتصال برقرار نشد'}`;
    list.innerHTML = `<div class="empty"><b>خطا در اجرای تست</b>${escapeHtml(err?.message || 'اتصال برقرار نشد')}</div>`;
    if (meta) meta.textContent = '';
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openDiagnosticsModal() {
  openModal('diagnosticsModal');
  runDiagnostics();
}

let barcodeStream = null;
let barcodeTimer = null;
let barcodeBusy = false;

function stopBarcodeScanner() {
  if (barcodeTimer) {
    clearTimeout(barcodeTimer);
    barcodeTimer = null;
  }
  if (barcodeStream) {
    barcodeStream.getTracks().forEach((t) => t.stop());
    barcodeStream = null;
  }
  const video = $('barcodeVideo');
  if (video) video.srcObject = null;
  barcodeBusy = false;
}

function setBarcodeStatus(text, isError = false) {
  const el = $('barcodeStatus');
  if (!el) return;
  el.textContent = text || '';
  el.className = `modal-msg${isError ? ' err' : ''}`;
}

async function submitBarcode(rawCode) {
  const code = String(rawCode || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (code.length < 8 || code.length > 14) {
    setBarcodeStatus('بارکد باید بین ۸ تا ۱۴ رقم باشد.', true);
    return;
  }
  if (barcodeBusy) return;
  barcodeBusy = true;
  stopBarcodeScanner();
  setBarcodeStatus(`بارکد ${faNum(code)} شناسایی شد — در حال یافتن نام کالا…`);
  try {
    const info = await api(`/api/barcode?code=${encodeURIComponent(code)}`);
    const term = (info?.query || code).trim();
    closeModal('barcodeModal');
    const searchInput = $('searchInput');
    const clearBtn = $('clearSearchBtn');
    if (searchInput) searchInput.value = term;
    if (clearBtn) clearBtn.classList.remove('hidden');
    if (info?.found) showToast(`محصول شناسایی شد: ${info.name}`);
    else showToast(`نام کالا پیدا نشد؛ جستجو با بارکد ${faNum(code)}`);
    await doSearch(term);
  } catch (err) {
    barcodeBusy = false;
    setBarcodeStatus(err?.message || 'خطا در جستجوی بارکد', true);
  }
}

let lastDiagnosticsReport = '';

async function exportBackupJson() {
  let serverState = null;
  try {
    const res = await api('/api/backup');
    serverState = res?.server || null;
  } catch {
    serverState = null;
  }
  const themeMode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const payload = {
    app: 'takhfif-yab',
    version: currentAppVersion(),
    exportedAt: new Date().toISOString(),
    settings: {
      theme: themeMode,
      palette: currentPalette(),
      viewMode: state.viewMode,
      sort: state.sort,
      selectedSites: [...state.selectedSites],
    },
    favorites: state.favorites,
    cart: state.cart,
    searchHistory: state.searchHistory,
    priceHistory: state.priceHistory,
    theme: themeMode,
    viewMode: state.viewMode,
    addresses: Array.isArray(state.app?.addresses) ? state.app.addresses : [],
    server: serverState,
  };
  const jsonText = JSON.stringify(payload, null, 2);
  const fileName = `takhfif-yab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (isNativeAndroid() && typeof window.TakhfifNative?.saveBackupFile === 'function') {
    window.TakhfifNative.saveBackupFile(fileName, jsonText);
  } else {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  showToast(
    serverState
      ? 'پشتیبان کامل (شامل حساب‌ها، آدرس‌ها و تنظیمات) ذخیره شد'
      : 'پشتیبان ذخیره شد؛ اطلاعات حساب‌ها دریافت نشد',
  );
}

async function importBackupJson(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || data.app !== 'takhfif-yab') {
      throw new Error('فایل انتخاب‌شده معتبر نیست');
    }
    if (Array.isArray(data.favorites)) {
      state.favorites = data.favorites
        .filter((f) => f && typeof f === 'object' && f.id && f.title)
        .slice(0, 200);
      saveJson(FAV_KEY, state.favorites);
    }
    if (Array.isArray(data.cart)) {
      state.cart = data.cart
        .filter((c) => c && typeof c === 'object' && c.id && c.title)
        .slice(0, 200);
      saveJson(CART_KEY, state.cart);
    }
    if (Array.isArray(data.searchHistory)) {
      state.searchHistory = data.searchHistory.filter((t) => typeof t === 'string' && t.trim().length >= 2).slice(0, 8);
      saveJson(HISTORY_KEY, state.searchHistory);
      renderSearchHistory();
    }
    if (data.priceHistory && typeof data.priceHistory === 'object' && !Array.isArray(data.priceHistory)) {
      const cleaned = {};
      for (const [k, v] of Object.entries(data.priceHistory).slice(0, 250)) {
        if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && Array.isArray(v)) {
          cleaned[k] = v.filter((p) => p && Number(p.price) > 0).slice(-10);
        }
      }
      state.priceHistory = cleaned;
      saveJson(PRICE_HISTORY_KEY, state.priceHistory);
    }
    // Restore the complete device/server state: accounts, tokens, addresses, active address, searchAll
    const serverState =
      data.server && typeof data.server === 'object'
        ? data.server
        : Array.isArray(data.addresses) && data.addresses.length
          ? { addresses: data.addresses }
          : null;
    let partialRestore = false;
    if (serverState) {
      try {
        state.app = await api('/api/backup', {
          method: 'POST',
          body: JSON.stringify({ app: 'takhfif-yab', state: serverState }),
        });
        renderAddress();
        renderAccounts();
      } catch {
        partialRestore = true;
        // Fallback for older servers: add addresses one by one
        if (Array.isArray(data.addresses)) {
          for (const a of data.addresses.slice(0, 12)) {
            const lat = Number(a?.lat);
            const lon = Number(a?.lon);
            const label = String(a?.label || '').trim().slice(0, 80);
            if (Number.isFinite(lat) && Number.isFinite(lon) && label) {
              await api('/api/address', { method: 'POST', body: JSON.stringify({ lat, lon, label }) }).catch(() => {});
            }
          }
          state.app = await api('/api/state').catch(() => state.app);
          renderAddress();
        }
      }
    }
    const settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
    const theme = settings.theme || data.theme;
    if (theme === 'dark' || theme === 'light') {
      setThemeMode(theme === 'dark');
    }
    if (settings.palette) {
      applyPalette(settings.palette);
    }
    if (Array.isArray(settings.selectedSites)) {
      const valid = settings.selectedSites.filter((s) => SITE_KEYS.includes(s));
      state.selectedSites = new Set(valid.length ? valid : SITE_KEYS);
      saveJson(SITES_KEY, [...state.selectedSites]);
      renderSiteToggles();
    }
    if (typeof settings.sort === 'string' && SORT_OPTIONS.some((o) => o.value === settings.sort)) {
      state.sort = settings.sort;
      renderSortChips();
    }
    const viewMode = settings.viewMode || data.viewMode;
    if (VIEW_MODES.includes(viewMode)) {
      applyViewMode(viewMode);
    }
    updateCounts();
    syncFavButtons();
    reloadCurrent();
    showToast(
      partialRestore
        ? 'بازیابی حساب‌ها ممکن نشد؛ آدرس‌ها و تنظیمات بازیابی شد'
        : 'پشتیبان کامل با موفقیت بازیابی شد',
    );
  } catch (err) {
    showToast(err?.message || 'خطا در بازیابی فایل پشتیبان');
  }
}

function clearCacheAndHistory() {
  try {
    localStorage.removeItem(FEED_CACHE_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(PRICE_HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
  state.searchHistory = [];
  state.priceHistory = {};
  renderSearchHistory();
  setCacheChip('');
  showToast('کش نتایج و تاریخچه پاک شد (حساب‌های شما فعال ماندند)');
}

let clipboardDismissedText = '';

async function checkClipboardForSearch() {
  const chip = $('clipboardChip');
  if (!chip || !navigator.clipboard?.readText) return;
  if ($('searchInput')?.value.trim()) {
    chip.hidden = true;
    return;
  }
  try {
    const raw = (await navigator.clipboard.readText() || '').trim().replace(/\s+/g, ' ');
    if (!raw || raw.length < 2 || raw.length > 48 || raw === clipboardDismissedText) {
      chip.hidden = true;
      return;
    }
    const isBarcode = /^[\d۰-۹٠-٩]{8,14}$/.test(raw);
    chip.hidden = false;
    chip.innerHTML = `
      <button type="button" class="clipboard-chip-btn">
        ${icon(isBarcode ? 'barcode' : 'clipboard', 15)}
        <span>جستجوی کپی‌شده: «${escapeHtml(raw)}»</span>
      </button>
      <button type="button" class="notice-close" aria-label="بستن">${icon('close', 14)}</button>
    `;
    chip.querySelector('.clipboard-chip-btn')?.addEventListener('click', () => {
      chip.hidden = true;
      if (isBarcode) {
        submitBarcode(raw);
      } else {
        $('searchInput').value = raw;
        $('clearSearchBtn').classList.remove('hidden');
        doSearch(raw);
      }
    });
    chip.querySelector('.notice-close')?.addEventListener('click', () => {
      clipboardDismissedText = raw;
      chip.hidden = true;
    });
  } catch {
    // Silently ignore denied/unsupported clipboard reads
  }
}

async function copyDiagnosticsReport() {
  if (!lastDiagnosticsReport) {
    showToast('ابتدا تست اتصال را اجرا کنید');
    return;
  }
  try {
    if (isNativeAndroid() && typeof window.TakhfifNative?.shareText === 'function') {
      window.TakhfifNative.shareText('گزارش اتصال تخفیف‌یاب', lastDiagnosticsReport);
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(lastDiagnosticsReport);
      showToast('گزارش اتصال کپی شد');
      return;
    }
  } catch {
    // ignore
  }
  showToast('کپی گزارش ناموفق بود');
}

function decodeVideoFrameWithFallback(video, canvas) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const scale = Math.min(1, 640 / vw);
  const w = Math.round(vw * scale);
  const h = Math.round(vh * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, w, h);
  return decodeBarcodeFromImageData(ctx.getImageData(0, 0, w, h));
}

async function openBarcodeScanner() {
  openModal('barcodeModal');
  setBarcodeStatus('');
  const manual = $('barcodeManualInput');
  if (manual) manual.value = '';
  const fallback = $('barcodeFallbackNotice');
  const fallbackText = $('barcodeFallbackText');
  const video = $('barcodeVideo');
  const hasNativeDetector = typeof window.BarcodeDetector === 'function';
  const canCamera = !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');

  if (!canCamera) {
    if (fallback) fallback.classList.remove('hidden');
    if (fallbackText) {
      fallbackText.textContent = 'دسترسی به دوربین در این مرورگر فعال نیست. عکس بارکد بگیرید یا عدد را دستی وارد کنید.';
    }
    return;
  }

  if (fallback) fallback.classList.add('hidden');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    if (!openModalsStack.includes('barcodeModal')) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    barcodeStream = stream;
    video.srcObject = stream;
    await video.play();
    const detector = hasNativeDetector
      ? new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'],
        })
      : null;
    const canvas = document.createElement('canvas');
    setBarcodeStatus(
      detector
        ? 'بارکد کالا را درون کادر قرار دهید.'
        : 'حالت اسکنر آفلاین داخلی فعال است — بارکد را صاف درون کادر نگه دارید.',
    );
    const tick = async () => {
      if (!barcodeStream || barcodeBusy) return;
      try {
        if (video.readyState >= 2) {
          if (detector) {
            const hits = await detector.detect(video);
            if (hits && hits.length && hits[0].rawValue) {
              await submitBarcode(hits[0].rawValue);
              return;
            }
          } else {
            const code = decodeVideoFrameWithFallback(video, canvas);
            if (code) {
              await submitBarcode(code);
              return;
            }
          }
        }
      } catch {
        // Ignore single-frame detection errors
      }
      barcodeTimer = setTimeout(tick, detector ? 220 : 300);
    };
    tick();
  } catch {
    if (fallback) fallback.classList.remove('hidden');
    if (fallbackText) {
      fallbackText.textContent = 'اجازه دسترسی به دوربین داده نشد. عکس بگیرید یا بارکد را دستی وارد کنید.';
    }
  }
}

async function handleBarcodePhoto(file) {
  if (!file) return;
  setBarcodeStatus('در حال بررسی تصویر بارکد…');
  try {
    const bitmap = await createImageBitmap(file);
    let foundCode = null;
    if (typeof window.BarcodeDetector === 'function') {
      const detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'],
      });
      const hits = await detector.detect(bitmap);
      if (hits && hits.length && hits[0].rawValue) foundCode = hits[0].rawValue;
    }
    if (!foundCode) {
      const scale = Math.min(1, 960 / bitmap.width);
      const w = Math.max(80, Math.round(bitmap.width * scale));
      const h = Math.max(20, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0, w, h);
      foundCode = decodeBarcodeFromImageData(ctx.getImageData(0, 0, w, h));
    }
    if (typeof bitmap.close === 'function') bitmap.close();
    if (foundCode) {
      await submitBarcode(foundCode);
    } else {
      setBarcodeStatus('بارکدی در تصویر پیدا نشد. تصویر واضح‌تری بگیرید یا عدد را دستی وارد کنید.', true);
    }
  } catch {
    setBarcodeStatus('خواندن تصویر ناموفق بود. لطفاً بارکد را دستی وارد کنید.', true);
  }
}

async function startLoad({ mode, category = null, query = '', fresh = false, provinceLocs = null, provinceLabel = '' }) {
  if (!state.app?.address) {
    openModal('addressModal');
    return;
  }
  if (!state.selectedSites.size) {
    setNotice('حداقل یک فروشگاه را فعال کنید', 'error');
    return;
  }
  const seq = ++state.reqSeq;
  state.loading = true;
  state.loadingMore = false;
  state.hasMore = false;
  state.emptyPagesStreak = 0;
  state.prefetch = null;
  state.mode = mode;
  state.category = category;
  state.query = query;
  state.provinceLocs = mode === 'search' && Array.isArray(provinceLocs) && provinceLocs.length ? provinceLocs : null;
  state.provinceLabel = state.provinceLocs ? String(provinceLabel || '') : '';
  $('storeFilterBar')?.classList.add('hidden');
  renderCategories();
  syncBottomNav();
  setNotice('');

  const cacheKey = feedCacheKey(mode, category, query);
  const cached = !fresh ? readFeedCache(cacheKey) : null;
  if (cached) {
    // Instant stale-while-revalidate render without blocking skeleton flash
    renderResults(cached.data, { fromCache: true });
    setCacheChip('نمایش آخرین نتایج ذخیره‌شده — در حال به‌روزرسانی…');
  } else {
    setCacheChip('');
    $('metaRow').hidden = true;
    showSkeletons();
  }
  updateSentinel();

  try {
    const data = await api(feedUrl(1, fresh || !!cached));
    if (seq !== state.reqSeq) return;
    writeFeedCache(cacheKey, data);
    setCacheChip('');
    renderResults(data);
  } catch (err) {
    if (seq !== state.reqSeq) return;
    if (cached) {
      // Keep cached results visible and warn user instead of wiping the screen
      setCacheChip('آخرین نسخه ذخیره‌شده (آفلاین)');
      setNotice(`به‌روزرسانی قیمت‌ها انجام نشد: ${err.message}`, 'info');
    } else {
      setCacheChip('');
      $('results').innerHTML = `<div class="empty"><b>خطا در دریافت اطلاعات</b>${escapeHtml(err.message)}</div>`;
      state.shownCount = 0;
      setNotice(err.message, 'error');
    }
  } finally {
    if (seq === state.reqSeq) {
      state.loading = false;
      updateSentinel();
      requestAnimationFrame(checkSentinel);
    }
  }
}

function currentSearchBoxQuery() {
  const q = ($('searchInput')?.value || '').trim();
  return q.length >= 2 ? q : '';
}

function loadDeals(term) {
  const q = typeof term === 'string' ? term.trim() : currentSearchBoxQuery();
  return startLoad({ mode: 'deals', query: q.length >= 2 ? q : '' });
}

function loadAmazing(term) {
  const q = typeof term === 'string' ? term.trim() : currentSearchBoxQuery();
  return startLoad({ mode: 'amazing', query: q.length >= 2 ? q : '' });
}

function doSearch(term) {
  const q = (typeof term === 'string' ? term : $('searchInput').value).trim();
  if (q.length < 2) {
    showToast('حداقل ۲ حرف برای جستجو وارد کنید');
    return;
  }
  addSearchHistory(q);
  if (state.mode === 'amazing') return loadAmazing(q);
  if (state.mode === 'category' && state.category) return loadCategory(state.category, q);
  return startLoad({ mode: 'search', query: q });
}

function loadCategory(cat, term) {
  const q = typeof term === 'string' ? term.trim() : currentSearchBoxQuery();
  return startLoad({ mode: 'category', category: cat, query: q.length >= 2 ? q : '' });
}

function reloadCurrent(fresh = false) {
  if (!state.app?.address || !state.selectedSites.size) return;
  if (state.mode === 'stores') return loadStores(fresh);
  if (state.mode === 'category' && state.category) return startLoad({ mode: 'category', category: state.category, query: state.query, fresh });
  if (state.mode === 'amazing') return startLoad({ mode: 'amazing', query: state.query, fresh });
  if (state.mode === 'search' && (state.query || '').length >= 2) {
    return startLoad({
      mode: 'search',
      query: state.query,
      fresh,
      provinceLocs: state.provinceLocs,
      provinceLabel: state.provinceLabel,
    });
  }
  return startLoad({ mode: 'deals', query: state.query, fresh });
}

function appendGroups(groups) {
  const box = $('results');
  let added = 0;
  recordPriceSnapshots(groups);
  for (const g of groups) {
    const key = groupKey(g);
    if (state.seenKeys.has(key)) continue;
    state.seenKeys.add(key);
    box.appendChild(renderCard(g));
    added++;
  }
  state.shownCount += added;
  return added;
}

function renderResults(data, opts = {}) {
  const box = $('results');
  box.innerHTML = '';
  state.seenKeys = new Set();
  state.shownCount = 0;
  state.page = data.page || 1;
  state.hasMore = opts.fromCache ? false : !!data.hasMore;
  state.feedTitle = data.title;
  state.updatedAt = data.updatedAt;
  state.multiAddress = (data.addresses?.length || 0) > 1;

  if (!opts.fromCache) {
    const msgs = [];
    for (const e of data.errors || []) msgs.push(`${e.siteName}: ${e.message}`);
    for (const n of data.notes || []) msgs.push(`${SITE_NAMES[n.site] || n.site}: ${n.message}`);
    if (msgs.length) setNotice(msgs.join(' · '), data.errors?.length ? 'error' : 'info');
    else setNotice('');
  }

  appendGroups(data.groups || []);
  if (!state.shownCount) {
    box.innerHTML = `<div class="empty"><b>چیزی پیدا نشد</b>عبارت دیگری امتحان کنید یا فروشگاه‌های بیشتری را فعال کنید.</div>`;
  }
  applyFilters();
  if (!opts.fromCache) prefetchNext();
}

/* ---------- Stores Section & Store Contents Sheet ---------- */

async function loadStores(fresh = false) {
  if (!state.app?.address) {
    openModal('addressModal');
    return;
  }
  if (!state.selectedSites.size) {
    setNotice('حداقل یک فروشگاه را فعال کنید', 'error');
    return;
  }
  const seq = ++state.reqSeq;
  state.mode = 'stores';
  state.category = null;
  state.query = '';
  state.loading = true;
  state.loadingMore = false;
  state.hasMore = false;
  state.prefetch = null;
  state.shownCount = 0;
  state.visibleCount = 0;
  state.storeData = null;
  renderCategories();
  syncBottomNav();
  setNotice('');
  setCacheChip('');
  $('storeFilterBar')?.classList.remove('hidden');
  syncStoreFilterUI();
  $('metaRow').hidden = true;
  showSkeletons(4);
  updateSentinel();
  try {
    const data = await api(`/api/stores?sites=${sitesParam()}${fresh ? '&fresh=1' : ''}`);
    if (seq !== state.reqSeq) return;
    renderStores(data);
  } catch (err) {
    if (seq !== state.reqSeq) return;
    $('results').innerHTML = `<div class="empty"><b>خطا در دریافت فروشگاه‌ها</b>${escapeHtml(err.message)}</div>`;
    setNotice(err.message, 'error');
  } finally {
    if (seq === state.reqSeq) {
      state.loading = false;
      updateSentinel();
    }
  }
}

function preferredStoreAddress(store) {
  const locs = store.locations || [];
  if (state.storeFilter !== 'all') {
    const exact = locs.find((l) => l.addressId === state.storeFilter);
    if (exact) return exact.addressId;
  }
  const openLoc = locs.find((l) => l.open !== false) || locs[0];
  return openLoc?.addressId || state.app?.address?.id || '';
}

function normalizeStoreQuery(s) {
  return String(s || '')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .toLowerCase();
}

function syncStoreFilterUI() {
  const bar = $('storeFilterBar');
  if (bar) bar.classList.toggle('hidden', state.mode !== 'stores');
  const input = $('storeFilterInput');
  if (input && document.activeElement !== input && input.value !== state.storeFilterText) {
    input.value = state.storeFilterText;
  }
  const openChip = $('storeOpenOnlyChip');
  if (openChip) {
    openChip.classList.toggle('active', !!state.storeOpenOnly);
    openChip.setAttribute('aria-pressed', state.storeOpenOnly ? 'true' : 'false');
  }
}

function storeMatchesFilters(store) {
  const scopedLocs = (store.locations || []).filter((l) => state.storeFilter === 'all' || l.addressId === state.storeFilter);
  if (state.storeFilter !== 'all' && !scopedLocs.length) return false;
  if (state.filters.freeDeliveryOnly && !scopedLocs.some((l) => l.deliveryFee === 0)) return false;
  if (state.storeOpenOnly && !scopedLocs.some((l) => l.open !== false)) return false;
  const q = normalizeStoreQuery(state.storeFilterText);
  if (q) {
    const hay = normalizeStoreQuery(
      [store.title, store.subtitle, store.siteName, SITE_NAMES[store.site] || '', ...(store.labels || [])].join(' '),
    );
    if (!hay.includes(q)) return false;
  }
  return true;
}

function renderStores(data, opts = {}) {
  const box = $('results');
  box.innerHTML = '';
  state.storeData = data;
  syncStoreFilterUI();
  state.feedTitle = data.title || 'فروشگاه‌های منطقه شما';
  state.updatedAt = data.updatedAt;
  state.multiAddress = (data.addresses?.length || 0) > 1;
  state.hasMore = false;
  state.shownCount = 0;
  state.visibleCount = 0;

  if (!opts.fromCache) {
    const msgs = [];
    for (const e of data.errors || []) msgs.push(`${e.siteName}: ${e.message}`);
    for (const n of data.notes || []) msgs.push(`${SITE_NAMES[n.site] || n.site}: ${n.message}`);
    if (msgs.length) setNotice(msgs.join(' · '), data.errors?.length ? 'error' : 'info');
    else setNotice('');
  }

  const addresses = data.addresses || [];
  if (addresses.length <= 1) state.storeFilter = 'all';
  if (state.storeFilter !== 'all' && !addresses.some((a) => a.id === state.storeFilter)) state.storeFilter = 'all';

  if (addresses.length > 1) {
    const chips = document.createElement('div');
    chips.className = 'store-address-filter';
    const mk = (id, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `category-chip${state.storeFilter === id ? ' active' : ''}`;
      b.innerHTML = `${icon('pin', 14)}<span>${escapeHtml(label)}</span>`;
      b.addEventListener('click', () => {
        state.storeFilter = id;
        renderStores(state.storeData);
      });
      return b;
    };
    chips.appendChild(mk('all', 'همه آدرس‌ها'));
    for (const a of addresses) chips.appendChild(mk(a.id, a.label));
    box.appendChild(chips);
  }

  const stores = (data.stores || []).filter(storeMatchesFilters);

  if (!stores.length) {
    const hasFilters =
      state.storeFilter !== 'all' ||
      state.filters.freeDeliveryOnly ||
      state.storeOpenOnly ||
      !!normalizeStoreQuery(state.storeFilterText);
    box.insertAdjacentHTML(
      'beforeend',
      `<div class="empty"><b>فروشگاهی پیدا نشد</b>${
        hasFilters
          ? 'با این فیلترها فروشگاهی پیدا نشد؛ فیلترها را تغییر دهید.'
          : 'در این منطقه فروشگاهی از فروشگاه‌های انتخاب‌شده پیدا نشد.'
      }</div>`,
    );
    updateMeta();
    updateSentinel();
    return;
  }

  for (const store of stores) box.appendChild(renderStoreCard(store, addresses));
  state.shownCount = stores.length;
  state.visibleCount = stores.length;
  updateMeta();
  updateSentinel();
}

function renderStoreCard(store, addresses) {
  const card = document.createElement('article');
  card.className = 'store-card';
  card.dataset.site = store.site;

  const head = document.createElement('div');
  head.className = 'store-card-head';
  const avatar = document.createElement('div');
  avatar.className = 'store-avatar';
  const imgUrl = optimizeImageUrl(store.image);
  if (imgUrl) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.alt = '';
    img.src = imgUrl;
    img.addEventListener('error', () => {
      img.remove();
      avatar.innerHTML = icon('store', 24);
    });
    avatar.appendChild(img);
  } else {
    avatar.innerHTML = icon('store', 24);
  }

  const info = document.createElement('div');
  info.className = 'store-card-info';
  const top = document.createElement('div');
  top.className = 'store-card-top';
  const parts = [`<span class="store-site-badge">${escapeHtml(store.siteName || SITE_NAMES[store.site] || store.site)}</span>`];
  if (store.rating) parts.push(`<span class="store-rating">${icon('star', 12)} ${faNum(store.rating)}</span>`);
  if (store.online) parts.push('<span class="cond-chip note">آنلاین</span>');
  top.innerHTML = parts.join('');
  info.appendChild(top);

  const title = document.createElement('h3');
  title.className = 'store-title';
  title.textContent = store.title;
  info.appendChild(title);

  if (store.subtitle) {
    const sub = document.createElement('div');
    sub.className = 'store-sub';
    sub.textContent = store.subtitle;
    info.appendChild(sub);
  }
  if (store.labels?.length) {
    const labels = document.createElement('div');
    labels.className = 'store-labels';
    labels.innerHTML = store.labels.map((l) => `<span class="store-label-chip">${escapeHtml(l)}</span>`).join('');
    info.appendChild(labels);
  }
  head.append(avatar, info);
  card.appendChild(head);

  const addrRows = document.createElement('div');
  addrRows.className = 'store-addresses';
  const list = addresses.length ? addresses : [{ id: state.app?.address?.id || '', label: state.app?.address?.label || '' }];
  for (const addr of list) {
    const loc = (store.locations || []).find((l) => l.addressId === addr.id);
    const row = document.createElement('div');
    row.className = `store-addr-row${loc ? '' : ' unavailable'}`;
    const label = document.createElement('div');
    label.className = 'store-addr-label';
    label.innerHTML = `${icon('pin', 13)}<span>${escapeHtml(addr.label || 'آدرس فعال')}</span>`;
    row.appendChild(label);
    if (!loc) {
      const na = document.createElement('div');
      na.style.cssText = 'font-size:11.5px';
      na.textContent = 'در این آدرس سرویس نمی‌دهد';
      row.appendChild(na);
    } else {
      const cond = document.createElement('div');
      cond.className = 'store-cond';
      const chips = [];
      const isOpen = loc.open !== false;
      chips.push(`<span class="cond-chip ${isOpen ? 'ok' : 'warn'}">${isOpen ? 'باز است' : 'بسته است'}</span>`);
      if (loc.deliveryFee === 0) chips.push('<span class="cond-chip free">ارسال رایگان</span>');
      else if (loc.deliveryFee != null) chips.push(`<span class="cond-chip">${icon('truck', 12)} ارسال ${fmt(loc.deliveryFee)} تومان</span>`);
      if (loc.deliveryTimeText) chips.push(`<span class="cond-chip">${icon('clock', 12)} ${escapeHtml(loc.deliveryTimeText)}</span>`);
      else if (loc.deliveryTime) chips.push(`<span class="cond-chip">${icon('clock', 12)} حدود ${faNum(loc.deliveryTime)} دقیقه</span>`);
      if (loc.minOrder) chips.push(`<span class="cond-chip">حداقل سفارش ${fmt(loc.minOrder)} تومان</span>`);
      if (loc.distanceKm != null) chips.push(`<span class="cond-chip">فاصله ${faNum(Number(loc.distanceKm).toLocaleString('fa-IR', { maximumFractionDigits: 1 }))} کیلومتر</span>`);
      if (loc.serviceFee) chips.push(`<span class="cond-chip">هزینه سرویس ${fmt(loc.serviceFee)} تومان</span>`);
      if (loc.packagingFee) chips.push(`<span class="cond-chip">بسته‌بندی ${fmt(loc.packagingFee)} تومان</span>`);
      if (loc.note) chips.push(`<span class="cond-chip note">${escapeHtml(loc.note)}</span>`);
      cond.innerHTML = chips.join('');
      row.appendChild(cond);
    }
    addrRows.appendChild(row);
  }
  card.appendChild(addrRows);

  const actions = document.createElement('div');
  actions.className = 'store-card-actions';
  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'btn primary btn-sm';
  viewBtn.innerHTML = `${icon('store', 14)}<span>مشاهده کالاها</span>`;
  viewBtn.addEventListener('click', () => openStoreModal(store, preferredStoreAddress(store)));
  actions.appendChild(viewBtn);
  const siteUrl = safeUrl(store.url);
  if (siteUrl) {
    const a = document.createElement('a');
    a.className = 'btn ghost btn-sm';
    a.href = siteUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = `سایت ${SITE_NAMES[store.site] || 'فروشگاه'}`;
    actions.appendChild(a);
  }
  card.appendChild(actions);
  return card;
}

function openStoreModal(store, addressId) {
  const loc = (store.locations || []).find((l) => l.addressId === addressId) || (store.locations || [])[0];
  state.storeView = {
    store,
    addressId: addressId || loc?.addressId || '',
    addressLabel: loc?.addressLabel || '',
    query: '',
    category: '',
    supportsAll: false,
    page: 1,
    seq: 0,
    categories: [],
    products: [],
    meta: {},
    hasMore: false,
  };
  $('storeModalTitle').textContent = store.title || 'فروشگاه';
  $('storeSearchInput').value = '';
  $('storeModalMeta').innerHTML = '';
  $('storeCategories').innerHTML = '';
  $('storeCategories').classList.add('hidden');
  $('storeMoreBtn').classList.add('hidden');
  $('storeProducts').innerHTML = '<div class="store-empty">در حال دریافت کالاها…</div>';
  openModal('storeModal');
  loadStoreContent(true);
}

async function loadStoreContent(reset = false) {
  const v = state.storeView;
  if (!v) return;
  if (reset) v.page = 1;
  const seq = ++v.seq;
  $('storeMoreBtn').classList.add('hidden');
  if (reset) $('storeProducts').innerHTML = '<div class="store-empty">در حال دریافت کالاها…</div>';
  const params = new URLSearchParams({
    site: v.store.site,
    id: v.store.id,
    addressId: v.addressId,
    page: String(v.page),
  });
  if (v.query) params.set('q', v.query);
  if (v.category) params.set('category', v.category);
  try {
    const data = await api(`/api/store?${params.toString()}`);
    if (seq !== v.seq) return;
    const loc = (v.store.locations || []).find((l) => l.addressId === (data.address?.id || v.addressId)) || {};
    const serverMeta = data.meta || {};
    const merged = { ...loc, ...serverMeta };
    const notes = [...new Set([serverMeta.note, loc.note].filter(Boolean))];
    merged.note = notes.join(' · ');
    v.meta = merged;
    if (data.store?.title) $('storeModalTitle').textContent = data.store.title;
    if (reset) {
      v.categories = data.categories || [];
      v.category = data.category || '';
      v.supportsAll = !!data.supportsAll;
      v.addressLabel = data.address?.label || v.addressLabel;
      v.products = [];
      renderStoreMeta(v);
      renderStoreCategories(v);
    }
    v.products = reset ? data.products || [] : [...v.products, ...(data.products || [])];
    v.hasMore = !!data.hasMore;
    renderStoreProducts(v);
  } catch (err) {
    if (seq !== v.seq) return;
    if (!reset && v.products.length) {
      v.page = Math.max(1, v.page - 1);
      $('storeMoreBtn').classList.toggle('hidden', !v.hasMore);
    } else {
      $('storeProducts').innerHTML = `<div class="store-empty">${escapeHtml(err.message || 'خطا در دریافت کالاها')}</div>`;
    }
    showToast(err.message || 'خطا در دریافت کالاها');
  }
}

function renderStoreMeta(v) {
  const box = $('storeModalMeta');
  const m = v.meta || {};
  const chips = [];
  if (v.addressLabel) chips.push(`<span class="cond-chip note">${icon('pin', 12)} ${escapeHtml(v.addressLabel)}</span>`);
  if (m.rating) chips.push(`<span class="store-rating">${icon('star', 12)} ${faNum(m.rating)}</span>`);
  if (!m.online) {
    chips.push(`<span class="cond-chip ${m.open === false ? 'warn' : 'ok'}">${m.open === false ? 'بسته است' : 'باز است'}</span>`);
  }
  if (m.deliveryFee === 0) chips.push('<span class="cond-chip free">ارسال رایگان</span>');
  else if (m.deliveryFee != null) chips.push(`<span class="cond-chip">${icon('truck', 12)} ارسال ${fmt(m.deliveryFee)} تومان</span>`);
  if (m.deliveryTimeText) chips.push(`<span class="cond-chip">${icon('clock', 12)} ${escapeHtml(m.deliveryTimeText)}</span>`);
  else if (m.deliveryTime) chips.push(`<span class="cond-chip">${icon('clock', 12)} حدود ${faNum(m.deliveryTime)} دقیقه</span>`);
  if (m.minOrder) chips.push(`<span class="cond-chip">حداقل سفارش ${fmt(m.minOrder)} تومان</span>`);
  if (m.distanceKm != null) chips.push(`<span class="cond-chip">فاصله ${faNum(Number(m.distanceKm).toLocaleString('fa-IR', { maximumFractionDigits: 1 }))} کیلومتر</span>`);
  if (m.serviceFee) chips.push(`<span class="cond-chip">هزینه سرویس ${fmt(m.serviceFee)} تومان</span>`);
  if (m.packagingFee) chips.push(`<span class="cond-chip">بسته‌بندی ${fmt(m.packagingFee)} تومان</span>`);
  if (m.address) chips.push(`<span class="cond-chip note">${icon('pin', 12)} ${escapeHtml(m.address)}</span>`);
  if (m.note) chips.push(`<span class="cond-chip note">${escapeHtml(m.note)}</span>`);
  box.innerHTML = chips.join('');
}

function renderStoreCategories(v) {
  const box = $('storeCategories');
  box.innerHTML = '';
  if (!v.categories?.length) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const mk = (id, title) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `category-chip${v.category === id ? ' active' : ''}`;
    b.textContent = title;
    b.addEventListener('click', () => {
      v.category = id;
      v.query = '';
      $('storeSearchInput').value = '';
      loadStoreContent(true);
    });
    return b;
  };
  if (v.supportsAll) box.appendChild(mk('', 'همه'));
  for (const c of v.categories) box.appendChild(mk(String(c.id), c.title));
}

function renderStoreProducts(v) {
  const box = $('storeProducts');
  box.innerHTML = '';
  if (!v.products.length) {
    box.innerHTML = `<div class="store-empty">کالایی برای نمایش پیدا نشد${v.query ? ' — عبارت دیگری را امتحان کنید' : ''}.</div>`;
    $('storeMoreBtn').classList.add('hidden');
    return;
  }
  for (const o of v.products) {
    const row = document.createElement('div');
    row.className = 'store-product';
    const thumb = document.createElement('div');
    thumb.className = 'store-product-thumb';
    const imgUrl = optimizeImageUrl(o.image);
    if (imgUrl) {
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.alt = '';
      img.src = imgUrl;
      img.addEventListener('error', () => {
        img.remove();
        thumb.innerHTML = icon('imageOff', 22);
      });
      thumb.appendChild(img);
    } else {
      thumb.innerHTML = icon('imageOff', 22);
    }
    const info = document.createElement('div');
    info.className = 'store-product-info';
    const url = safeUrl(o.url);
    const title = document.createElement(url ? 'a' : 'div');
    title.className = 'store-product-title';
    title.textContent = o.title || '';
    if (url) {
      title.href = url;
      title.target = '_blank';
      title.rel = 'noopener noreferrer';
    }
    info.appendChild(title);
    const meta = document.createElement('div');
    meta.className = 'store-product-meta';
    const parts = [`<span class="store-product-price">${fmt(o.final)} تومان</span>`];
    if (o.old) parts.push(`<span class="store-product-old">${fmt(o.old)}</span>`);
    if (o.discountPct > 0) parts.push(`<span class="store-product-disc">${faNum(o.discountPct)}٪</span>`);
    if (o.inStock === false) parts.push('<span class="cond-chip warn">ناموجود</span>');
    meta.innerHTML = parts.join('');
    info.appendChild(meta);
    row.append(thumb, info);
    box.appendChild(row);
  }
  $('storeMoreBtn').classList.toggle('hidden', !v.hasMore);
}

function renderCard(group) {
  const best = group.best;
  const card = document.createElement('article');
  card.className = 'card';
  card.dataset.key = groupKey(group);
  card.dataset.discount = String(best.discountPct || 0);
  card.dataset.price = String(best.final || 0);
  card.dataset.distance = best.distanceKm !== null && best.distanceKm !== undefined ? String(best.distanceKm) : '';
  card.dataset.real = group.realDiscount === false ? '0' : '1';
  card.dataset.freeDelivery = best.deliveryFee === 0 ? '1' : '0';
  card.dataset.site = best.site;

  // Thumbnail
  const thumb = document.createElement('div');
  thumb.className = 'thumb';
  const imgSrc = optimizeImageUrl(group.image || best.image);
  if (imgSrc) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.alt = group.title;
    img.src = imgSrc;
    img.addEventListener('load', () => {
      if (img.naturalWidth && img.naturalHeight && img.naturalWidth / img.naturalHeight >= 1.35) {
        img.classList.add('fit-cover');
      }
    });
    img.addEventListener('error', () => {
      img.remove();
      thumb.insertAdjacentHTML('afterbegin', `<div class="thumb-placeholder">${icon('imageOff', 28)}<span>بدون تصویر</span></div>`);
    });
    thumb.appendChild(img);
  } else {
    thumb.insertAdjacentHTML('afterbegin', `<div class="thumb-placeholder">${icon('imageOff', 28)}<span>بدون تصویر</span></div>`);
  }

  // Only show discount badge when there is an actual discount (> 0)
  if ((best.discountPct || 0) > 0) {
    const disc = document.createElement('span');
    disc.className = `thumb-discount${best.discountPct < 30 ? ' mid' : ''}`;
    disc.textContent = `${faNum(best.discountPct)}٪ تخفیف`;
    thumb.appendChild(disc);
  }

  if (group.value || best.value) {
    const valFlag = document.createElement('span');
    valFlag.className = 'thumb-value-flag';
    valFlag.innerHTML = `${icon('star', 12)}<span>ارزش خرید</span>`;
    thumb.appendChild(valFlag);
  }
  card.appendChild(thumb);

  // Body
  const body = document.createElement('div');
  body.className = 'card-body';

  const kicker = document.createElement('div');
  kicker.className = 'card-kicker';
  const parts = [`<span class="store-label">${escapeHtml(SITE_NAMES[best.site] || best.site)}</span>`];
  if (best.shop) parts.push(`<span>${escapeHtml(best.shop)}</span>`);
  if (group.shopCount > 1) parts.push(`<span>${faNum(group.shopCount)} پیشنهاد</span>`);
  kicker.innerHTML = parts.join('<span aria-hidden="true">·</span>');
  body.appendChild(kicker);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = group.title;
  body.appendChild(title);

  if (state.multiAddress && best.addressLabel) {
    const addr = document.createElement('div');
    addr.className = 'card-meta-line';
    addr.innerHTML = `${icon('pin', 13)}<span>${escapeHtml(best.addressLabel)}</span>`;
    body.appendChild(addr);
  }

  if (best.deliveryFee !== null && best.deliveryFee !== undefined || best.deliveryTime) {
    const del = document.createElement('div');
    del.className = 'card-delivery';
    const dParts = [];
    if (best.deliveryFee === 0) dParts.push(`<span class="free">${icon('truck', 14)} ارسال رایگان</span>`);
    else if (best.deliveryFee > 0) dParts.push(`<span>${icon('truck', 14)} ${fmt(best.deliveryFee)} تومان</span>`);
    if (best.deliveryTime) dParts.push(`<span>${icon('clock', 14)} حدود ${faNum(best.deliveryTime)} دقیقه</span>`);
    del.innerHTML = dParts.join(' · ');
    body.appendChild(del);
  }

  // Automatic unit price line
  if (group.unitPrice?.pricePerUnit) {
    const up = document.createElement('div');
    up.className = 'unit-price-line';
    up.innerHTML = `${icon('scale', 13)}<span>${escapeHtml(group.unitPrice.label)}: ${fmt(group.unitPrice.pricePerUnit)} تومان</span>`;
    body.appendChild(up);
  }

  // Local price history drop indicator
  const drop = getPreviousDrop(group.canonicalKey || groupKey(group), best.final);
  if (drop > 0) {
    const dropEl = document.createElement('div');
    dropEl.className = 'price-drop-note';
    dropEl.innerHTML = `${icon('trendDown', 13)}<span>${fmt(drop)} تومان ارزان‌تر از قبل</span>`;
    body.appendChild(dropEl);
  }

  const priceBlock = document.createElement('div');
  priceBlock.className = 'price-block';
  priceBlock.innerHTML = `
    <span class="price-final">${fmt(best.final)} <small>تومان</small></span>
    ${
      best.old || best.saving
        ? `<div class="price-sub">
            ${best.old ? `<span class="price-old">${fmt(best.old)}</span>` : ''}
            ${best.saving ? `<span class="price-saving">${fmt(best.saving)} تومان سود</span>` : ''}
          </div>`
        : ''
    }
  `;
  body.appendChild(priceBlock);

  // Per-product province-wide search to find the cheapest store across the province
  const provInfo = currentProvinceInfo();
  if (provInfo.province) {
    const provBtn = document.createElement('button');
    provBtn.type = 'button';
    provBtn.className = 'province-search-btn';
    provBtn.innerHTML = `${icon('map', 13)}<span>ارزان‌ترین در استان ${escapeHtml(provInfo.province)}</span>`;
    provBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startProvinceSearch(group.title);
    });
    body.appendChild(provBtn);
  }

  const item = itemFromGroup(group);
  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const safeBestUrl = safeUrl(best.url);
  const link = document.createElement(safeBestUrl ? 'a' : 'span');
  link.className = 'card-link';
  link.innerHTML = `<span>مشاهده</span>${icon('external', 14)}`;
  if (safeBestUrl) {
    link.href = safeBestUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.addEventListener('click', (e) => {
      if (isNativeAndroid()) {
        e.preventDefault();
        openExternal(safeBestUrl);
      }
    });
  } else {
    link.classList.add('disabled');
    link.setAttribute('aria-disabled', 'true');
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const favOn = state.favorites.some((f) => f.id === item.id);

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `icon-btn fav-btn${favOn ? ' active' : ''}`;
  favBtn.dataset.favId = item.id;
  favBtn.setAttribute('aria-label', 'ذخیره در علاقه‌مندی‌ها');
  favBtn.setAttribute('aria-pressed', String(favOn));
  favBtn.innerHTML = icon(favOn ? 'heartFilled' : 'heart', 17);
  favBtn.addEventListener('click', () => toggleFavorite(item));

  const cartBtn = document.createElement('button');
  cartBtn.type = 'button';
  cartBtn.className = 'icon-btn';
  cartBtn.setAttribute('aria-label', 'افزودن به سبد خرید');
  cartBtn.innerHTML = icon('cart', 17);
  cartBtn.addEventListener('click', () => addToCart(item));

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'icon-btn';
  shareBtn.setAttribute('aria-label', 'اشتراک‌گذاری');
  shareBtn.innerHTML = icon('share', 17);
  shareBtn.addEventListener('click', () => shareLink(safeBestUrl, group.title));

  actions.append(favBtn, cartBtn, shareBtn);
  footer.append(link, actions);
  body.appendChild(footer);

  // Collapsed comparison disclosure by default for clean, scannable cards
  if (group.offers.length > 1) {
    const details = document.createElement('details');
    details.className = 'others';
    details.open = false;
    const cheapPrice = group.cheapest?.final ? ` · از ${fmt(group.cheapest.final)} تومان` : '';
    const summary = document.createElement('summary');
    summary.innerHTML = `<span>مقایسه ${faNum(group.offers.length)} پیشنهاد از ${faNum(group.sites.length)} سایت${cheapPrice}</span><span class="chev-disclosure">${icon('chevronDown', 15)}</span>`;
    details.appendChild(summary);

    for (const o of group.offers) {
      const row = document.createElement('div');
      row.className = 'other-row';
      const isBest = o === best;
      const oUrl = safeUrl(o.url);
      row.innerHTML = `
        <span class="other-site ${o.site}">${escapeHtml(SITE_NAMES[o.site] || o.site)}</span>
        <span class="other-shop">${escapeHtml(o.shop || '')}${isBest ? ' (بهترین تخفیف)' : ''}${
          state.multiAddress && o.addressLabel ? `<small class="other-address">${escapeHtml(o.addressLabel)}</small>` : ''
        }</span>
        ${o.discountPct > 0 ? `<span class="other-pct">${faNum(o.discountPct)}٪</span>` : ''}
        <span class="other-price">${fmt(o.final)}</span>
      `;
      const a = document.createElement(oUrl ? 'a' : 'span');
      a.className = 'card-link';
      a.textContent = 'لینک';
      if (oUrl) {
        a.href = oUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.addEventListener('click', (e) => {
          if (isNativeAndroid()) {
            e.preventDefault();
            openExternal(oUrl);
          }
        });
      } else {
        a.setAttribute('aria-disabled', 'true');
      }
      row.appendChild(a);
      details.appendChild(row);
    }
    body.appendChild(details);
  }

  card.appendChild(body);
  return card;
}

/* ---------- Filters ---------- */

function countActiveFilters() {
  const f = state.filters;
  let n = 0;
  if (f.minDiscount > 0) n++;
  if (f.minPrice !== null) n++;
  if (f.maxPrice !== null) n++;
  if (f.maxDistance !== null) n++;
  if (f.realOnly) n++;
  if (f.freeDeliveryOnly) n++;
  return n;
}

function applyFilters() {
  const f = state.filters;
  const activeCount = countActiveFilters();
  state.filtersActive = activeCount > 0;
  const badge = $('filterActiveCount');
  if (badge) {
    badge.textContent = faNum(activeCount);
    badge.classList.toggle('hidden', activeCount === 0);
  }
  const freeChip = $('freeDeliveryChip');
  if (freeChip) {
    freeChip.classList.toggle('active', !!f.freeDeliveryOnly);
    freeChip.setAttribute('aria-pressed', f.freeDeliveryOnly ? 'true' : 'false');
  }
  const invalidRange = f.minPrice !== null && f.maxPrice !== null && f.minPrice > f.maxPrice;
  $('priceFilterError')?.classList.toggle('hidden', !invalidRange);

  if (state.mode === 'stores') {
    if (state.storeData) renderStores(state.storeData, { fromCache: true });
    return;
  }

  let visible = 0;
  document.querySelectorAll('#results .card').forEach((card) => {
    const discount = Number(card.dataset.discount || 0);
    const price = Number(card.dataset.price || 0);
    const dist = card.dataset.distance ? Number(card.dataset.distance) : null;
    const isReal = card.dataset.real === '1';
    const isFree = card.dataset.freeDelivery === '1';
    let ok = true;
    if (invalidRange) ok = false;
    if (f.minDiscount > 0 && discount < f.minDiscount) ok = false;
    if (f.minPrice !== null && price < f.minPrice) ok = false;
    if (f.maxPrice !== null && price > f.maxPrice) ok = false;
    if (f.maxDistance !== null && (dist === null || dist > f.maxDistance)) ok = false;
    if (f.realOnly && !isReal) ok = false;
    if (f.freeDeliveryOnly && !isFree) ok = false;
    card.classList.toggle('filtered-out', !ok);
    if (ok) visible++;
  });
  state.visibleCount = visible;
  updateMeta();
  updateSentinel();
}

function syncFiltersFromInputs() {
  const minDiscount = Number($('minDiscount').value) || 0;
  const minPrice = parsePrice($('minPrice').value);
  const maxPrice = parsePrice($('maxPrice').value);
  const distRaw = $('maxDistance')?.value || '';
  const maxDistance = distRaw ? Number(distRaw) : null;
  const realOnly = !!$('realDiscountOnly')?.checked;
  const freeDeliveryOnly = !!$('freeDeliveryOnly')?.checked;
  state.filters = { minDiscount, minPrice, maxPrice, maxDistance, realOnly, freeDeliveryOnly };
  $('minDiscountValue').textContent = `${faNum(minDiscount)}٪`;
  applyFilters();
}

function clearFilters() {
  $('minDiscount').value = '0';
  $('minPrice').value = '';
  $('maxPrice').value = '';
  if ($('maxDistance')) $('maxDistance').value = '';
  if ($('realDiscountOnly')) $('realDiscountOnly').checked = false;
  if ($('freeDeliveryOnly')) $('freeDeliveryOnly').checked = false;
  syncFiltersFromInputs();
}

function updateMeta() {
  const row = $('metaRow');
  const meta = $('meta');
  if (!state.shownCount) {
    row.hidden = true;
    return;
  }
  row.hidden = false;
  const time = new Date(state.updatedAt || Date.now()).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  if (state.mode === 'stores') {
    meta.textContent = `${state.feedTitle} · ${fmt(state.visibleCount)} فروشگاه · بروزرسانی ${time}`;
    return;
  }
  const filterNote = state.filtersActive ? ' · فیلتر فعال' : '';
  meta.textContent = `${state.feedTitle} · ${fmt(state.visibleCount)} کالا${filterNote} · بروزرسانی ${time}`;
}

/* ---------- Suggestions ---------- */

let suggestItems = [];
let suggestIndex = -1;
let suggestTimer = null;
let suggestSeq = 0;

function hideSuggest() {
  suggestIndex = -1;
  $('suggestList').classList.add('hidden');
}

function renderSuggest() {
  const box = $('suggestList');
  box.innerHTML = '';
  if (!suggestItems.length) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  suggestItems.forEach((term, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `suggest-item${i === suggestIndex ? ' active' : ''}`;
    item.innerHTML = `${icon('search', 16)}<span>${escapeHtml(term)}</span>`;
    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      $('searchInput').value = term;
      $('clearSearchBtn').classList.remove('hidden');
      hideSuggest();
      doSearch(term);
    });
    box.appendChild(item);
  });
}

async function fetchSuggest(q) {
  const seq = ++suggestSeq;
  try {
    const data = await api(`/api/suggest?q=${encodeURIComponent(q)}`);
    if (seq !== suggestSeq || $('searchInput').value.trim() !== q) return;
    suggestItems = data.suggestions || [];
    suggestIndex = -1;
    renderSuggest();
  } catch {
    if (seq === suggestSeq) hideSuggest();
  }
}

/* ---------- Infinite Scroll & Safe Auto Refresh ---------- */

function updateSentinel() {
  const el = $('feedEnd');
  if (!el) return;
  el.classList.remove('loading', 'filter-empty');
  if (state.loading || !state.app?.address || state.shownCount === 0) {
    el.hidden = true;
    return;
  }
  if (state.mode === 'stores') {
    el.hidden = false;
    el.classList.remove('loading', 'filter-empty');
    el.textContent = 'همه فروشگاه‌های منطقه نمایش داده شد';
    return;
  }
  el.hidden = false;
  if (state.loadingMore) {
    el.classList.add('loading');
    el.textContent = 'در حال دریافت کالاهای بیشتر…';
  } else if (state.visibleCount === 0 && state.filtersActive) {
    el.classList.add('filter-empty');
    el.textContent = 'کالایی با این فیلترها پیدا نشد';
  } else if (state.hasMore) {
    el.textContent = 'برای دیدن کالاهای بیشتر اسکرول کنید';
  } else {
    el.textContent = 'همه کالاهای تخفیفی نمایش داده شد';
  }
}

function checkSentinel() {
  const el = $('feedEnd');
  if (!el || el.hidden || !state.hasMore || state.loading || state.loadingMore) return;
  if (state.filtersActive && state.visibleCount === 0) return;
  if (el.getBoundingClientRect().top < window.innerHeight + 1200) loadMore();
}

function prefetchNext() {
  if (!state.hasMore || state.loading || state.loadingMore || state.prefetch) return;
  if (!state.app?.address || !state.selectedSites.size) return;
  const page = state.page + 1;
  state.prefetch = {
    page,
    promise: api(feedUrl(page)).catch((err) => ({ __error: true, message: err?.message || 'خطا در دریافت صفحه بعد' })),
  };
}

async function loadMore() {
  if (!state.hasMore || state.loading || state.loadingMore) return;
  const seq = ++state.reqSeq;
  state.loadingMore = true;
  updateSentinel();
  const page = state.page + 1;
  try {
    let data = null;
    if (state.prefetch?.page === page) {
      const p = state.prefetch.promise;
      state.prefetch = null;
      data = await p;
    } else {
      state.prefetch = null;
      data = await api(feedUrl(page));
    }
    if (seq !== state.reqSeq) return;
    state.loadingMore = false;
    if (!data || data.__error) throw new Error(data?.message || 'خطا در دریافت صفحه بعد');
    state.page = page;
    const added = appendGroups(data.groups || []);
    if (added === 0) {
      state.emptyPagesStreak += 1;
      // Allow up to 2 overlapping empty pages before stopping pagination
      state.hasMore = !!data.hasMore && state.emptyPagesStreak < 2;
    } else {
      state.emptyPagesStreak = 0;
      state.hasMore = !!data.hasMore;
      state.updatedAt = data.updatedAt;
    }
    applyFilters();
    prefetchNext();
  } catch (err) {
    if (seq !== state.reqSeq) return;
    state.loadingMore = false;
    showToast(err.message || 'خطا در دریافت صفحه بعد');
    updateSentinel();
  }
}

async function refreshPrices() {
  if (state.mode === 'stores') return;
  if (document.hidden || state.loading || state.loadingMore || !state.shownCount || !state.app?.address) return;
  const seq = state.reqSeq;
  const cards = new Map();
  document.querySelectorAll('#results .card').forEach((c) => cards.set(c.dataset.key, c));
  const pages = Math.min(state.page, 2);
  let updated = false;
  for (let p = 1; p <= pages; p++) {
    let data;
    try {
      data = await api(feedUrl(p, true));
    } catch {
      return;
    }
    if (seq !== state.reqSeq || state.loading || state.loadingMore) return;
    recordPriceSnapshots(data.groups || []);
    for (const g of data.groups || []) {
      const key = groupKey(g);
      const old = cards.get(key);
      if (old) {
        if (old.contains(document.activeElement)) continue;
        const wasOpen = !!old.querySelector('details.others')?.open;
        const fresh = renderCard(g);
        if (wasOpen) {
          const d = fresh.querySelector('details.others');
          if (d) d.open = true;
        }
        old.replaceWith(fresh);
        cards.set(key, fresh);
      }
    }
    state.updatedAt = data.updatedAt || state.updatedAt;
    updated = true;
  }
  if (updated && seq === state.reqSeq) {
    applyFilters();
    updateMeta();
  }
}

function setupInfiniteScroll() {
  const el = $('feedEnd');
  if (!el) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: '1200px 0px' },
    ).observe(el);
  } else {
    window.addEventListener('scroll', checkSentinel, { passive: true });
  }
}

/* ---------- Theme & View Mode ---------- */

function currentPalette() {
  const id = document.documentElement.dataset.palette || 'red';
  return THEME_PALETTES.some((p) => p.id === id) ? id : 'red';
}

function setThemeMode(dark) {
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  } catch {
    /* ignore */
  }
  applyTheme(dark);
}

function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  const iconSlot = $('themeIcon');
  if (iconSlot) iconSlot.innerHTML = icon(dark ? 'sun' : 'moon', 19);
  const palette = THEME_PALETTES.find((p) => p.id === currentPalette()) || THEME_PALETTES[0];
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', dark ? '#141b29' : palette.color);
  if (isNativeAndroid() && typeof window.TakhfifNative?.setThemeColor === 'function') {
    window.TakhfifNative.setThemeColor(dark ? '#141b29' : '#ffffff', dark);
  }
  syncAppearanceControls();
}

function applyPalette(name) {
  const id = THEME_PALETTES.some((p) => p.id === name) ? name : 'red';
  if (id === 'red') delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = id;
  try {
    localStorage.setItem(PALETTE_KEY, id);
  } catch {
    /* ignore */
  }
  applyTheme(document.documentElement.dataset.theme === 'dark');
}

function applyViewMode(mode) {
  state.viewMode = VIEW_MODES.includes(mode) ? mode : 'grid';
  const box = $('results');
  if (box) {
    box.classList.toggle('list-view', state.viewMode === 'list');
    box.classList.toggle('compact-view', state.viewMode === 'compact');
    box.classList.toggle('showcase-view', state.viewMode === 'showcase');
  }
  const idx = VIEW_MODES.indexOf(state.viewMode);
  const next = VIEW_MODES[(idx + 1) % VIEW_MODES.length];
  const iconSlot = $('viewToggleIcon');
  if (iconSlot) iconSlot.innerHTML = icon(next, 18);
  const toggleBtn = $('viewToggleBtn');
  if (toggleBtn) {
    const label = VIEW_MODE_LABELS[state.viewMode];
    toggleBtn.title = `حالت نمایش: ${label} — برای حالت بعدی بزنید`;
    toggleBtn.setAttribute('aria-label', `حالت نمایش کارت‌ها: ${label}. تغییر به حالت بعدی`);
  }
  saveJson(VIEW_KEY, state.viewMode);
  syncAppearanceControls();
}

function syncAppearanceControls() {
  const dark = document.documentElement.dataset.theme === 'dark';
  document.querySelectorAll('[data-theme-mode]').forEach((btn) => {
    const active = (btn.dataset.themeMode === 'dark') === dark;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const paletteId = currentPalette();
  document.querySelectorAll('.palette-btn').forEach((btn) => {
    const active = btn.dataset.palette === paletteId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.view-mode-btn').forEach((btn) => {
    const active = btn.dataset.viewMode === state.viewMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function renderAppearanceControls() {
  const paletteBox = $('paletteSwatches');
  if (paletteBox) {
    paletteBox.innerHTML = '';
    for (const palette of THEME_PALETTES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-btn';
      btn.dataset.palette = palette.id;
      btn.innerHTML = `<span class="palette-dot" style="background:${palette.color}"></span><span>${escapeHtml(palette.name)}</span>`;
      btn.addEventListener('click', () => applyPalette(palette.id));
      paletteBox.appendChild(btn);
    }
  }
  const viewBox = $('viewModeOptions');
  if (viewBox) {
    viewBox.innerHTML = '';
    for (const mode of VIEW_MODES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'view-mode-btn';
      btn.dataset.viewMode = mode;
      btn.innerHTML = `${icon(mode, 16)}<span>${escapeHtml(VIEW_MODE_LABELS[mode])}</span>`;
      btn.addEventListener('click', () => applyViewMode(mode));
      viewBox.appendChild(btn);
    }
  }
  syncAppearanceControls();
}

/* ---------- Pull to Refresh (Mobile) ---------- */

function setupPullToRefresh() {
  let startY = 0;
  let pulling = false;
  window.addEventListener('touchstart', (e) => {
    if (window.scrollY === 0 && !openModalsStack.length) {
      startY = e.touches[0].clientY;
      pulling = true;
    }
  }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (!pulling) return;
    pulling = false;
    const dy = (e.changedTouches[0]?.clientY || 0) - startY;
    if (dy > 110 && !state.loading) {
      showToast('در حال به‌روزرسانی قیمت‌ها…');
      reloadCurrent(true);
    }
  }, { passive: true });
}

/* ---------- Boot ---------- */

async function init() {
  hydrateStaticIcons();
  try {
    const savedPalette = localStorage.getItem(PALETTE_KEY);
    if (savedPalette && THEME_PALETTES.some((p) => p.id === savedPalette) && savedPalette !== 'red') {
      document.documentElement.dataset.palette = savedPalette;
    }
  } catch {
    /* ignore */
  }
  applyTheme(document.documentElement.dataset.theme === 'dark');

  // Restore the user's market selection (disabled markets stay disabled after reopening)
  try {
    const savedSites = loadJson(SITES_KEY, null);
    if (Array.isArray(savedSites)) {
      const valid = savedSites.filter((s) => SITE_KEYS.includes(s));
      state.selectedSites = new Set(valid.length ? valid : SITE_KEYS);
    }
  } catch {
    /* ignore */
  }

  state.favorites = loadJson(FAV_KEY, []);
  state.cart = loadJson(CART_KEY, []);
  state.searchHistory = loadJson(HISTORY_KEY, []);
  state.priceHistory = loadJson(PRICE_HISTORY_KEY, {});
  applyViewMode(loadJson(VIEW_KEY, 'grid'));
  renderAppearanceControls();
  updateCounts();
  renderSearchHistory();

  $('brandHome').addEventListener('click', (e) => {
    e.preventDefault();
    loadDeals();
  });

  $('themeBtn').addEventListener('click', () => {
    setThemeMode(document.documentElement.dataset.theme !== 'dark');
  });
  document.querySelectorAll('[data-theme-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setThemeMode(btn.dataset.themeMode === 'dark'));
  });

  // Side drawer
  $('sidebarBtn')?.addEventListener('click', openSidebar);
  $('sidebarCloseBtn')?.addEventListener('click', closeSidebar);
  $('sidebarBackdrop')?.addEventListener('click', closeSidebar);
  $('sidebarAddressBtn')?.addEventListener('click', () => {
    closeSidebar();
    openModal('addressModal');
  });
  $('sidebarThemeBtn')?.addEventListener('click', () => {
    setThemeMode(document.documentElement.dataset.theme !== 'dark');
    syncSidebar();
  });
  document.querySelectorAll('#sidebar [data-sidebar-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.sidebarAction;
      closeSidebar();
      if (action === 'deals') loadDeals();
      else if (action === 'amazing') loadAmazing();
      else if (action === 'stores') loadStores();
      else if (action === 'search') {
        $('searchInput')?.focus();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'favorites') {
        renderFavorites();
        openModal('favModal');
      } else if (action === 'cart') {
        renderCart();
        openModal('cartModal');
      } else if (action === 'addresses') openModal('addressModal');
      else if (action === 'accounts') openModal('accountsModal');
    });
  });

  $('toastUndoBtn').addEventListener('click', () => {
    if (toastUndoAction) {
      const fn = toastUndoAction;
      toastUndoAction = null;
      $('toast').classList.add('hidden');
      fn();
    }
  });

  // Top & Bottom Nav Actions
  $('addressChipBtn').addEventListener('click', () => openModal('addressModal'));
  $('accountsBtn').addEventListener('click', () => openModal('accountsModal'));
  $('favBtn').addEventListener('click', () => {
    renderFavorites();
    openModal('favModal');
  });
  $('cartBtn').addEventListener('click', () => {
    renderCart();
    openModal('cartModal');
  });
  $('openFavFromProfile').addEventListener('click', () => {
    closeModal('accountsModal');
    renderFavorites();
    openModal('favModal');
  });
  $('openAddrFromProfile').addEventListener('click', () => {
    closeModal('accountsModal');
    openModal('addressModal');
  });

  document.querySelectorAll('.nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.nav;
      if (key === 'deals') loadDeals();
      else if (key === 'amazing') loadAmazing();
      else if (key === 'search') {
        $('searchInput').focus();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (key === 'cart') {
        renderCart();
        openModal('cartModal');
      } else if (key === 'profile') {
        openModal('accountsModal');
      }
    });
  });

  // Toolbar controls
  $('filterOpenBtn').addEventListener('click', () => openModal('filterModal'));
  $('viewToggleBtn').addEventListener('click', () => {
    const idx = VIEW_MODES.indexOf(state.viewMode);
    applyViewMode(VIEW_MODES[(idx + 1) % VIEW_MODES.length]);
  });
  $('storeFilterInput')?.addEventListener('input', (e) => {
    state.storeFilterText = e.target.value;
    if (state.mode === 'stores' && state.storeData) renderStores(state.storeData, { fromCache: true });
  });
  $('storeOpenOnlyChip')?.addEventListener('click', () => {
    state.storeOpenOnly = !state.storeOpenOnly;
    syncStoreFilterUI();
    if (state.mode === 'stores' && state.storeData) renderStores(state.storeData, { fromCache: true });
  });
  $('shareBtn').addEventListener('click', shareCurrent);
  $('refreshBtn').addEventListener('click', () => {
    showToast('در حال به‌روزرسانی…');
    reloadCurrent(true);
  });

  // Filters
  $('minDiscount').addEventListener('input', syncFiltersFromInputs);
  $('minPrice').addEventListener('input', (e) => {
    formatInputWithCommas(e.target);
    syncFiltersFromInputs();
  });
  $('maxPrice').addEventListener('input', (e) => {
    formatInputWithCommas(e.target);
    syncFiltersFromInputs();
  });
  $('maxDistance').addEventListener('change', syncFiltersFromInputs);
  $('realDiscountOnly').addEventListener('change', syncFiltersFromInputs);
  $('freeDeliveryOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('freeDeliveryChip')?.addEventListener('click', () => {
    const cb = $('freeDeliveryOnly');
    if (cb) {
      cb.checked = !cb.checked;
      syncFiltersFromInputs();
    }
  });
  $('clearFilters').addEventListener('click', clearFilters);
  syncFiltersFromInputs();

  // Address & Map
  $('addressBtn').addEventListener('click', submitAddress);
  $('addressInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitAddress();
  });
  $('searchAll').addEventListener('change', toggleSearchAll);
  $('locationBtn').addEventListener('click', useMyLocation);
  $('mapPickBtn').addEventListener('click', openMapPicker);
  $('mapGpsBtn')?.addEventListener('click', goToMapGps);
  $('mapZoomIn').addEventListener('click', () => mapInstance?.zoomIn());
  $('mapZoomOut').addEventListener('click', () => mapInstance?.zoomOut());
  $('mapPickConfirm').addEventListener('click', confirmMapPick);

  // Search box & Voice
  const searchInput = $('searchInput');
  const clearBtn = $('clearSearchBtn');
  searchInput.addEventListener('focus', checkClipboardForSearch);
  searchInput.addEventListener('input', (e) => {
    const q = e.target.value.trim();
    clearBtn.classList.toggle('hidden', !q);
    if (q) $('clipboardChip').hidden = true;
    clearTimeout(suggestTimer);
    if (q.length < 2) {
      hideSuggest();
      return;
    }
    suggestTimer = setTimeout(() => fetchSuggest(q), 180);
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.classList.add('hidden');
    hideSuggest();
    if (state.query) {
      state.query = '';
      if (state.mode === 'search') loadDeals('');
      else reloadCurrent();
    }
    searchInput.focus();
  });
  $('searchBtn').addEventListener('click', () => {
    hideSuggest();
    doSearch();
  });
  $('storeSearchBtn')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v) return;
    v.query = ($('storeSearchInput')?.value || '').trim();
    v.category = '';
    loadStoreContent(true);
  });
  $('storeSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('storeSearchBtn')?.click();
    }
  });
  $('storeMoreBtn')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v || !v.hasMore) return;
    v.page += 1;
    loadStoreContent(false);
  });
  searchInput.addEventListener('blur', () => setTimeout(hideSuggest, 150));
  searchInput.addEventListener('keydown', (e) => {
    const open = !$('suggestList').classList.contains('hidden');
    if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      suggestIndex = (suggestIndex + (e.key === 'ArrowDown' ? 1 : -1) + suggestItems.length) % suggestItems.length;
      renderSuggest();
      return;
    }
    if (e.key === 'Escape') {
      hideSuggest();
      return;
    }
    if (e.key === 'Enter') {
      if (open && suggestIndex >= 0 && suggestItems[suggestIndex]) {
        e.preventDefault();
        searchInput.value = suggestItems[suggestIndex];
        hideSuggest();
        doSearch(suggestItems[suggestIndex]);
      } else {
        hideSuggest();
        doSearch();
      }
    }
  });

  const voiceBtn = $('voiceBtn');
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    voiceBtn.style.display = 'none';
  } else {
    voiceBtn.addEventListener('click', () => {
      const rec = new SpeechRec();
      rec.lang = 'fa-IR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      voiceBtn.classList.add('listening');
      voiceBtn.disabled = true;
      rec.onresult = (e) => {
        const text = (e.results[0][0].transcript || '').trim();
        if (text) {
          searchInput.value = text;
          clearBtn.classList.remove('hidden');
          hideSuggest();
          doSearch(text);
        }
      };
      rec.onerror = () => showToast('جستجوی صوتی ناموفق بود');
      rec.onend = () => {
        voiceBtn.classList.remove('listening');
        voiceBtn.disabled = false;
      };
      try {
        rec.start();
      } catch {
        voiceBtn.classList.remove('listening');
        voiceBtn.disabled = false;
      }
    });
  }

  // Modal close handlers + Escape key support
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.__takhfifHandleBack();
  });

  // OTP Modal Bindings
  for (const site of ['okala', 'jet', 'snapp', 'basalam']) {
    $(`${site}SendCode`).addEventListener('click', () => otpSendCode(site));
    $(`${site}Resend`).addEventListener('click', () => otpSendCode(site));
    $(`${site}Verify`).addEventListener('click', () => otpVerify(site));
  }

  // Diagnostics, Update Checker, Barcode Scanner, Backup & Cart Share Bindings
  $('openDiagnosticsBtn')?.addEventListener('click', openDiagnosticsModal);
  $('runDiagnosticsBtn')?.addEventListener('click', runDiagnostics);
  $('copyDiagnosticsBtn')?.addEventListener('click', copyDiagnosticsReport);
  $('shareCartTextBtn')?.addEventListener('click', shareCartAsText);
  $('exportBackupBtn')?.addEventListener('click', exportBackupJson);
  $('importBackupInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) importBackupJson(file);
    e.target.value = '';
  });
  $('clearCacheHistoryBtn')?.addEventListener('click', clearCacheAndHistory);
  $('checkUpdateBtn')?.addEventListener('click', () => checkForUpdates(true));
  $('updateBannerClose')?.addEventListener('click', () => {
    $('updateBanner').hidden = true;
  });
  document.addEventListener('click', (e) => {
    const link = e.target?.closest?.('a[data-apk-install]');
    if (!link || !canInstallApkInApp()) return;
    e.preventDefault();
    startApkInstall(link.getAttribute('href') || '');
  });
  $('scanBarcodeBtn')?.addEventListener('click', openBarcodeScanner);
  $('barcodeManualBtn')?.addEventListener('click', () => submitBarcode($('barcodeManualInput')?.value));
  $('barcodeManualInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitBarcode($('barcodeManualInput')?.value);
  });
  $('barcodeFileInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleBarcodePhoto(file);
    e.target.value = '';
  });

  renderPresetCities();
  renderSiteToggles();
  renderSortChips();
  setupInfiniteScroll();
  setupPullToRefresh();

  try {
    state.app = await api('/api/state');
  } catch (err) {
    setNotice(`خطا در راه‌اندازی: ${err.message}`, 'error');
    return;
  }

  const aboutVerEl = $('aboutVersion');
  if (aboutVerEl) {
    const rawVer = currentAppVersion();
    const rawCode = isNativeAndroid() && typeof window.TakhfifNative?.getAppVersionCode === 'function'
      ? window.TakhfifNative.getAppVersionCode()
      : null;
    aboutVerEl.textContent = rawCode
      ? `نسخه ${faNum(rawVer)} (کد ${faNum(rawCode)})`
      : `نسخه ${faNum(rawVer)}`;
  }

  renderAddress();
  renderPresetCities();
  renderAccounts();
  renderCategories();
  // Resolve legacy hardcoded GPS label to real neighborhood name in the background
  upgradeLegacyGpsLabel();

  // Restore deep-linked URL parameters
  const params = new URLSearchParams(location.search);
  const sortParam = params.get('sort');
  if (sortParam && SORT_OPTIONS.some((o) => o.value === sortParam)) {
    state.sort = sortParam;
    renderSortChips();
  }
  const sitesParamRaw = params.get('sites');
  if (sitesParamRaw) {
    const valid = sitesParamRaw.split(',').filter((s) => SITE_KEYS.includes(s));
    if (valid.length) {
      state.selectedSites = new Set(valid);
      saveJson(SITES_KEY, valid);
      renderSiteToggles();
    }
  }
  const modeParam = params.get('mode');
  const q = (params.get('q') || '').trim();
  const catId = params.get('cat');
  const provinceParam = (params.get('province') || '').trim();
  const provinceLocs = provinceParam ? parseProvinceLocs(params.get('locs') || '') : null;
  const cats = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
  if (q.length >= 2) {
    searchInput.value = q;
    clearBtn.classList.remove('hidden');
    if (provinceLocs) {
      state.sort = 'price';
      renderSortChips();
      await startLoad({ mode: 'search', query: q, provinceLocs, provinceLabel: provinceParam });
    } else if (modeParam === 'amazing') {
      await loadAmazing(q);
    } else if (modeParam === 'category' && catId) {
      const cat = cats.find((c) => c.id === catId);
      if (cat) await loadCategory(cat, q);
      else await startLoad({ mode: 'search', query: q });
    } else if (modeParam === 'deals') {
      await loadDeals(q);
    } else {
      await startLoad({ mode: 'search', query: q });
    }
  } else if (modeParam === 'amazing') {
    await loadAmazing();
  } else if (modeParam === 'stores') {
    await loadStores();
  } else if (modeParam === 'category' && catId) {
    const cat = cats.find((c) => c.id === catId);
    if (cat) await loadCategory(cat);
    else await loadDeals();
  } else {
    await loadDeals();
  }

  setInterval(refreshPrices, AUTO_REFRESH_MS);
  // Silent background update check against GitHub Releases
  setTimeout(() => checkForUpdates(false), 1800);

  if (!isNativeAndroid() && 'serviceWorker' in navigator) {
    watchServiceWorkerUpdates();
  }
}

init();
