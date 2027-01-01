import { icon, sparklineSvg, detailedPriceChartSvg } from './icons.js';
import { isNativeAndroid, nativeApi } from './native-bridge.js';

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

const SORT_OPTIONS = [
  { value: 'discount', label: 'بیشترین تخفیف' },
  { value: 'double_profit', label: 'دبل سود (بهترین معامله)' },
  { value: 'saving', label: 'بیشترین صرفه‌جویی' },
  { value: 'price', label: 'ارزان‌ترین' },
  { value: 'total_cost', label: 'کمترین هزینه کل (با ارسال)' },
  { value: 'unit_price', label: 'به‌صرفه‌ترین (هر کیلو/لیتر)' },
  { value: 'remaining_asc', label: 'رو به اتمام' },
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
  { id: 'rose', name: 'رزگلد', color: '#e11d64' },
  { id: 'teal', name: 'آبی‌نفتی', color: '#0e7490' },
  { id: 'indigo', name: 'نیلی', color: '#4f46e5' },
  { id: 'sage', name: 'زیتونی', color: '#4d7c0f' },
];
const ICON_STYLES = [
  { id: 'outline', name: 'خطی', sampleStroke: 1.9 },
  { id: 'bold', name: 'ضخیم', sampleStroke: 2.6 },
  { id: 'soft', name: 'نرم', sampleStroke: 2 },
  { id: 'minimal', name: 'مینیمال', sampleStroke: 1.3 },
];
const SURFACE_STYLES = [
  { id: 'modern', name: 'مدرن' },
  { id: 'glass', name: 'شیشه‌ای' },
  { id: 'sharp', name: 'هندسی' },
  { id: 'pillowy', name: 'حبابی' },
];
const THEME_PRESETS = [
  {
    id: 'classic',
    name: 'استاندارد قرمز',
    meta: 'روشن · خطی · مدرن',
    dark: false,
    palette: 'red',
    iconStyle: 'outline',
    surfaceStyle: 'modern',
    viewMode: 'grid',
    swatches: ['#e23744', '#ffffff', '#141a26'],
  },
  {
    id: 'neon',
    name: 'شب نئونی',
    meta: 'تاریک · ضخیم · شیشه‌ای',
    dark: true,
    palette: 'indigo',
    iconStyle: 'bold',
    surfaceStyle: 'glass',
    viewMode: 'grid',
    swatches: ['#818cf8', '#0c0d1f', '#22d3ee'],
  },
  {
    id: 'nordic',
    name: 'نُردیک مینیمال',
    meta: 'روشن · مینیمال · هندسی',
    dark: false,
    palette: 'teal',
    iconStyle: 'minimal',
    surfaceStyle: 'sharp',
    viewMode: 'compact',
    swatches: ['#0e7490', '#f0f6f8', '#155e75'],
  },
  {
    id: 'sunset',
    name: 'غروب گرم',
    meta: 'روشن · نرم · حبابی',
    dark: false,
    palette: 'rose',
    iconStyle: 'soft',
    surfaceStyle: 'pillowy',
    viewMode: 'showcase',
    swatches: ['#e11d64', '#ffecf3', '#d97706'],
  },
  {
    id: 'forest',
    name: 'جنگل آرام',
    meta: 'تاریک · خطی · شیشه‌ای',
    dark: true,
    palette: 'sage',
    iconStyle: 'outline',
    surfaceStyle: 'glass',
    viewMode: 'list',
    swatches: ['#a3e635', '#10150b', '#22300e'],
  },
];

const AUTO_REFRESH_MS = 180000;
const THEME_KEY = 'takhfif:theme';
const PALETTE_KEY = 'takhfif:palette';
const ICON_STYLE_KEY = 'takhfif:iconStyle';
const SURFACE_STYLE_KEY = 'takhfif:surfaceStyle';
const SITES_KEY = 'takhfif:selectedSites';
const FAV_KEY = 'takhfif:favorites';
const CART_KEY = 'takhfif:cart';
const HISTORY_KEY = 'takhfif:searchHistory';
const PRICE_HISTORY_KEY = 'takhfif:priceHistory';
const VIEW_KEY = 'takhfif:viewMode';
const FEED_CACHE_KEY = 'takhfif:feedCache:v2';
const FEED_CACHE_MAX = 6;
const UPDATE_CHECK_KEY = 'takhfif:updateCheck';
const UPDATE_CHECK_CACHE_MS = 6 * 60 * 60 * 1000;
const SNAPP_PRO_KEY = 'takhfif:snappPro';
const SNAPP_FOOD_ALL_KEY = 'takhfif:snappFoodAll';
const APP_VERSION_FALLBACK = '3.7.0';

const state = {
  app: null,
  selectedSites: new Set(SITE_KEYS),
  sort: 'discount',
  mode: 'deals',
  category: null,
  viewMode: 'grid',
  groupMode: 'none',
  groupFocus: '',
  loadedGroups: [],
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
  filters: {
    minDiscount: 0,
    minDoubleProfit: 0,
    minPrice: null,
    maxPrice: null,
    maxDistance: null,
    realOnly: false,
    freeDeliveryOnly: false,
    amazingOnly: false,
    hasCouponOrDelDiscountOnly: false,
    lowStockOnly: false,
    hasUnitPriceOnly: false,
  },
  filtersActive: false,
  visibleCount: 0,
  prefetch: null,
  favorites: [],
  cart: [],
  searchHistory: [],
  priceHistory: {},
  lastGroups: [],
  multiAddress: false,
  storeFilter: 'all',
  storeFilterText: '',
  storeOpenOnly: true,
  storeSort: 'default',
  snappPro: false,
  snappFoodAll: false,
  kalabargOnly: false,
  basalamSection: '',
  favFilter: 'all',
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
  if (Array.isArray(groups) && groups.length) {
    state.lastGroups = groups;
  }
  checkPriceAlerts(groups);
}

const alertedTargetsSession = new Set();

function favoriteDropInfo(fav) {
  const saved = Number(fav?.savedPrice || 0);
  const current = Number(fav?.price || 0);
  if (saved > 0 && current > 0 && current < saved) {
    const drop = saved - current;
    const pct = Math.round((drop / saved) * 100);
    return { saved, current, drop, pct };
  }
  return null;
}

function favoriteTargetHit(fav) {
  const target = Number(fav?.targetPrice || 0);
  const current = Number(fav?.price || 0);
  return target > 0 && current > 0 && current <= target;
}

function formatHistoryTimestamp(ts) {
  const n = Number(ts || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  const diffMin = Math.round((Date.now() - n) / 60_000);
  if (diffMin < 1) return 'همین الان';
  if (diffMin < 60) return `${faNum(diffMin)} دقیقه پیش`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${faNum(diffHr)} ساعت پیش`;
  try {
    return new Date(n).toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function buildPriceHistorySummary(historyKey, currentPrice = 0) {
  const raw = state.priceHistory?.[historyKey];
  const points = Array.isArray(raw)
    ? raw.filter((p) => Number.isFinite(Number(p?.price)) && Number(p.price) > 0)
    : [];
  if (points.length < 2) return null;
  const vals = points.map((p) => Number(p.price));
  if (Number(currentPrice) > 0 && vals[vals.length - 1] !== Number(currentPrice)) {
    points.push({ price: Number(currentPrice), at: Date.now() });
    vals.push(Number(currentPrice));
  }
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  const first = vals[0];
  const last = vals[vals.length - 1];
  const diff = last - first;
  const pct = first > 0 ? Math.round((Math.abs(diff) / first) * 100) : 0;
  const trend = diff < 0 ? 'down' : diff > 0 ? 'up' : 'flat';
  const lastAt = points[points.length - 1]?.at || 0;
  return {
    points,
    min,
    max,
    avg,
    first,
    last,
    diff,
    pct,
    trend,
    lastAt,
    lastAtText: formatHistoryTimestamp(lastAt),
    svg: detailedPriceChartSvg(points),
  };
}

function renderPriceHistoryPanelHtml(summary, title = 'روند تاریخچه قیمت') {
  if (!summary) return '';
  const trendLabel =
    summary.trend === 'down'
      ? `کاهش ${faNum(summary.pct)}٪`
      : summary.trend === 'up'
        ? `افزایش ${faNum(summary.pct)}٪`
        : 'بدون تغییر';
  const trendIcon = summary.trend === 'down' ? icon('trendDown', 12) : '';
  return `
    <div class="price-history-head">
      <span class="price-history-title">${escapeHtml(title)}</span>
      <span class="price-history-trend ${summary.trend}">${trendIcon}<span>${trendLabel}</span></span>
    </div>
    <div class="price-history-chart">${summary.svg}</div>
    <div class="price-history-stats">
      <span>کمترین: <strong>${fmt(summary.min)}</strong></span>
      <span>میانگین: <strong>${fmt(summary.avg)}</strong></span>
      <span>بیشترین: <strong>${fmt(summary.max)}</strong></span>
      ${summary.lastAtText ? `<span>آخرین ثبت: <strong>${escapeHtml(summary.lastAtText)}</strong></span>` : ''}
    </div>
  `;
}

function checkPriceAlerts(groups) {
  if (!state.favorites.length || !Array.isArray(groups) || !groups.length) return 0;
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
        shop: g.best?.shop || '',
        url: safeUrl(g.best?.url),
        isAmazing: Boolean(g.best?.isAmazing),
        deliveryFee: g.best?.deliveryFee ?? null,
        deliveryTime: g.best?.deliveryTime ?? null,
        deliveryTimeText: g.best?.deliveryTimeText || '',
      });
    }
  }
  let favChanged = false;
  let newDrops = 0;
  for (const fav of state.favorites) {
    if (!Number(fav.savedPrice || 0) && Number(fav.price || 0) > 0) {
      fav.savedPrice = Number(fav.price);
      favChanged = true;
    }
    const hit = byKey.get(fav.id);
    if (!hit) continue;
    const prevPrice = Number(fav.price || 0);
    if (
      hit.price !== fav.price ||
      hit.old !== (fav.old ?? null) ||
      hit.discountPct !== Number(fav.discountPct || 0) ||
      (hit.site && hit.site !== fav.site)
    ) {
      fav.price = hit.price;
      fav.old = hit.old;
      fav.discountPct = hit.discountPct;
      if (hit.site) fav.site = hit.site;
      if (hit.shop) fav.shop = hit.shop;
      if (hit.url) fav.url = hit.url;
      fav.isAmazing = hit.isAmazing;
      fav.deliveryFee = hit.deliveryFee;
      fav.deliveryTime = hit.deliveryTime;
      fav.deliveryTimeText = hit.deliveryTimeText;
      fav.lastCheckedAt = Date.now();
      favChanged = true;
      if (prevPrice > 0 && hit.price < prevPrice) newDrops++;
    }
    const target = Number(fav.targetPrice || 0);
    if (target > 0 && hit.price <= target && !alertedTargetsSession.has(fav.id)) {
      alertedTargetsSession.add(fav.id);
      showToast(`هشدار قیمت: «${fav.title.slice(0, 28)}» به ${fmt(hit.price)} تومان رسید!`);
    } else if (newDrops > 0 && !alertedTargetsSession.has(`drop:${fav.id}`) && favoriteDropInfo(fav)) {
      alertedTargetsSession.add(`drop:${fav.id}`);
    }
  }
  if (favChanged) {
    saveJson(FAV_KEY, state.favorites);
    updateCounts();
  }
  return newDrops;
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
    deliveryDiscount: Number(b.deliveryDiscount) || 0,
    serviceFee: b.serviceFee ?? null,
    packagingFee: b.packagingFee ?? null,
    minOrder: b.minOrder ?? null,
    deliveryTime: b.deliveryTime ?? null,
    deliveryTimeText: b.deliveryTimeText || '',
    isAmazing: Boolean(b.isAmazing),
    isPro: Boolean(b.isPro),
    isPersonalized: Boolean(b.isPersonalized),
    isKalabarg: Boolean(b.isKalabarg),
    remainingStock: b.remainingStock ?? null,
    orderLimit: b.orderLimit ?? null,
    coupons: Array.isArray(b.coupons) ? b.coupons.slice(0, 6) : [],
    bestCoupon: b.bestCoupon || '',
    amazingSection: b.amazingSection || '',
    vendorCity: b.vendorCity || '',
    vendorRating: b.vendorRating ?? null,
    doubleProfitScore: group.doubleProfitScore ?? b.doubleProfitScore ?? null,
    doubleProfitTier: group.doubleProfitTier || b.doubleProfitTier || '',
    doubleProfitBreakdown: group.doubleProfitBreakdown || b.doubleProfitBreakdown || null,
    url: safeUrl(b.url),
    address: state.multiAddress && b.addressLabel ? b.addressLabel : '',
    offers: (group.offers || [b]).slice(0, 8).map((o) => ({
      site: o.site,
      shop: o.shop || '',
      final: o.final,
      old: o.old ?? null,
      discountPct: o.discountPct || 0,
      deliveryFee: o.deliveryFee ?? null,
      deliveryDiscount: Number(o.deliveryDiscount) || 0,
      serviceFee: o.serviceFee ?? null,
      packagingFee: o.packagingFee ?? null,
      minOrder: o.minOrder ?? null,
      deliveryTime: o.deliveryTime ?? null,
      deliveryTimeText: o.deliveryTimeText || '',
      isAmazing: Boolean(o.isAmazing),
      isPro: Boolean(o.isPro),
      isPersonalized: Boolean(o.isPersonalized),
      isKalabarg: Boolean(o.isKalabarg),
      remainingStock: o.remainingStock ?? null,
      orderLimit: o.orderLimit ?? null,
      coupons: Array.isArray(o.coupons) ? o.coupons.slice(0, 6) : [],
      bestCoupon: o.bestCoupon || '',
      url: safeUrl(o.url),
    })),
  };
}

function updateCounts() {
  const favLen = state.favorites.length;
  const favDropCount = state.favorites.filter((f) => Boolean(favoriteDropInfo(f))).length;
  const favTargetCount = state.favorites.filter((f) => favoriteTargetHit(f)).length;
  const alertCount = favDropCount + favTargetCount;
  const favBadge = $('favCount');
  if (favBadge) {
    favBadge.textContent = faNum(favLen);
    favBadge.classList.toggle('has-drop', alertCount > 0);
    const tipParts = [];
    if (favTargetCount > 0) tipParts.push(`${faNum(favTargetCount)} کالا به قیمت هدف رسیده`);
    if (favDropCount > 0) tipParts.push(`${faNum(favDropCount)} کالا ارزان‌تر شده است`);
    favBadge.title = tipParts.join(' · ');
  }
  if ($('profileFavCount')) $('profileFavCount').textContent = faNum(favLen);
  const pendingQty = state.cart.reduce((n, i) => n + (i.checked ? 0 : i.qty || 1), 0);
  if ($('cartCount')) $('cartCount').textContent = faNum(pendingQty);
  if ($('sidebarFavCount')) {
    $('sidebarFavCount').textContent = favTargetCount > 0 ? `${faNum(favLen)} ★` : favDropCount > 0 ? `${faNum(favLen)} ↓` : faNum(favLen);
    $('sidebarFavCount').classList.toggle('hidden', favLen <= 0);
    $('sidebarFavCount').classList.toggle('has-drop', alertCount > 0);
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
  syncCardStatusBadges();
}

function cardStatusBadgesMarkup(itemId) {
  if (!itemId) return '';
  const isFav = state.favorites.some((f) => f.id === itemId);
  const cartQty = state.cart.reduce((sum, entry) => (entry.id === itemId ? sum + (entry.qty || 1) : sum), 0);
  const parts = [];
  if (isFav) {
    parts.push(`<span class="thumb-status-badge fav" title="در علاقه‌مندی‌ها" aria-label="در علاقه‌مندی‌ها">${icon('heartFilled', 12)}</span>`);
  }
  if (cartQty > 0) {
    parts.push(`<span class="thumb-status-badge cart" title="موجود در سبد خرید" aria-label="در سبد خرید">${icon('cart', 12)}<span>${faNum(cartQty)}</span></span>`);
  }
  return parts.join('');
}

function syncCardStatusBadges() {
  document.querySelectorAll('.thumb-status-badges[data-status-id]').forEach((el) => {
    const html = cardStatusBadgesMarkup(el.dataset.statusId);
    el.innerHTML = html;
    el.classList.toggle('hidden', !html);
  });
}

function syncFavButtons() {
  document.querySelectorAll('.fav-btn').forEach((btn) => {
    const on = state.favorites.some((f) => f.id === btn.dataset.favId);
    btn.classList.toggle('active', on);
    btn.innerHTML = icon(on ? 'heartFilled' : 'heart', 17);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function getVisibleElement(selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return el;
  }
  return null;
}

function replayAnimClass(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  const onEnd = () => {
    el.classList.remove(className);
    el.removeEventListener('animationend', onEnd);
  };
  el.addEventListener('animationend', onEnd);
}

function flyToHeaderIcon(sourceEl, kind, imageUrl = '') {
  if (!sourceEl || typeof sourceEl.getBoundingClientRect !== 'function') return;
  replayAnimClass(sourceEl, 'is-popping');

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const targetBtn =
    kind === 'fav'
      ? getVisibleElement(['#favBtn', '#sidebarBtn'])
      : getVisibleElement(['#cartBtn', '.bottom-nav .nav-tab[data-nav="cart"]']);
  if (!targetBtn) return;

  const badgeEl =
    kind === 'fav'
      ? targetBtn.querySelector('#favCount')
      : targetBtn.querySelector('#cartCount, #navCartBadge');

  if (prefersReduced || typeof Element.prototype.animate !== 'function') {
    replayAnimClass(targetBtn, 'target-bump');
    if (badgeEl && !badgeEl.classList.contains('hidden')) replayAnimClass(badgeEl, 'badge-pop');
    return;
  }

  // Prefer starting from the card/row thumbnail when visible inside viewport; fall back to button.
  const container = sourceEl.closest('.card, .list-row');
  const thumbImg = container?.querySelector('.thumb img, img');
  let startRect = null;
  if (thumbImg && thumbImg.naturalWidth > 0) {
    const r = thumbImg.getBoundingClientRect();
    const inView = r.width > 0 && r.height > 0 && r.bottom > 10 && r.top < window.innerHeight - 10;
    if (inView) startRect = r;
  }
  if (!startRect) startRect = sourceEl.getBoundingClientRect();
  if (!startRect.width && !startRect.height) return;

  const targetRect = targetBtn.getBoundingClientRect();
  const sx = startRect.left + startRect.width / 2;
  const sy = startRect.top + startRect.height / 2;
  const ex = targetRect.left + targetRect.width / 2;
  const ey = targetRect.top + targetRect.height / 2;

  // Quadratic curve control point lifted smoothly above the straight path.
  const cx = (sx + ex) / 2;
  const arcLift = Math.max(54, Math.min(130, Math.hypot(ex - sx, ey - sy) * 0.28));
  const cy = Math.min(sy, ey) - arcLift;

  const resolvedImg = (thumbImg && thumbImg.naturalWidth > 0 && thumbImg.currentSrc) || optimizeImageUrl(imageUrl);
  const token = document.createElement('div');
  token.className = `fly-token${kind === 'fav' ? ' is-fav' : ''}${resolvedImg ? '' : ' is-icon'}`;
  token.setAttribute('aria-hidden', 'true');

  if (resolvedImg) {
    const img = document.createElement('img');
    img.className = 'fly-token-img';
    img.src = resolvedImg;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      token.classList.add('is-icon');
      token.innerHTML = icon(kind === 'fav' ? 'heartFilled' : 'cart', 20);
    }, { once: true });
    token.appendChild(img);

    const badge = document.createElement('span');
    badge.className = 'fly-token-badge';
    badge.innerHTML = icon(kind === 'fav' ? 'heartFilled' : 'cart', 11);
    token.appendChild(badge);
  } else {
    token.innerHTML = icon(kind === 'fav' ? 'heartFilled' : 'cart', 20);
  }

  document.body.appendChild(token);

  const steps = 12;
  const keyframes = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * sx + 2 * inv * t * cx + t * t * ex;
    const y = inv * inv * sy + 2 * inv * t * cy + t * t * ey;
    const scale = t < 0.25 ? 0.92 + (t / 0.25) * 0.16 : 1.08 - ((t - 0.25) / 0.75) * 0.84;
    const rotate = (ex >= sx ? 1 : -1) * Math.sin(t * Math.PI) * 14;
    const opacity = t < 0.78 ? 1 : 1 - ((t - 0.78) / 0.22) * 0.75;
    keyframes.push({
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(1)}deg)`,
      opacity: Number(opacity.toFixed(3)),
    });
  }

  let cleaned = false;
  let bumped = false;
  const triggerBump = () => {
    if (bumped) return;
    bumped = true;
    replayAnimClass(targetBtn, 'target-bump');
    if (badgeEl && !badgeEl.classList.contains('hidden')) replayAnimClass(badgeEl, 'badge-pop');
  };
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    token.remove();
  };

  const anim = token.animate(keyframes, {
    duration: 620,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: 'forwards',
  });

  const impactTimer = setTimeout(triggerBump, 540);

  anim.onfinish = () => {
    clearTimeout(impactTimer);
    cleanup();
    triggerBump();
  };
  anim.oncancel = () => {
    clearTimeout(impactTimer);
    cleanup();
  };
  setTimeout(cleanup, 900);
}

function toggleFavorite(item, sourceEl = null) {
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
    state.favorites.unshift({
      ...item,
      savedPrice: Number(item.price || 0),
      savedAt: Date.now(),
    });
    saveJson(FAV_KEY, state.favorites);
    updateCounts();
    syncFavButtons();
    flyToHeaderIcon(sourceEl, 'fav', item.image);
    showToast('به علاقه‌مندی‌ها اضافه شد');
  }
}

function addToCart(item, sourceEl = null) {
  const found = state.cart.find((c) => c.id === item.id);
  if (found) found.qty = (found.qty || 1) + 1;
  else state.cart.unshift({ ...item, qty: 1, checked: false });
  saveJson(CART_KEY, state.cart);
  updateCounts();
  flyToHeaderIcon(sourceEl, 'cart', item.image);
  showToast(`«${item.title.slice(0, 28)}» به سبد اضافه شد`);
}

function isAndroidBrowser() {
  return !isNativeAndroid() && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

function androidAppIntentUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname || '/';
  const pathAndQuery = `${path}${parsed.search || ''}${parsed.hash || ''}`;
  const fallback = encodeURIComponent(url);

  if (host.includes('digikalajet') || host.includes('jet.digikala')) {
    const targetHost = parsed.host.toLowerCase().startsWith('www.') ? parsed.host : `www.${parsed.host}`;
    return `intent://${targetHost}${pathAndQuery}#Intent;scheme=https;package=com.digikala.firebolt;S.browser_fallback_url=${fallback};end`;
  }
  if (host.includes('digikala')) {
    const dkpMatch = path.match(/dkp-(\d+)/i);
    if (dkpMatch) {
      return `intent://product/dkp-${dkpMatch[1]}/#Intent;scheme=digikala;package=com.digikala;S.browser_fallback_url=${fallback};end`;
    }
    if (path.startsWith('/fresh')) {
      return `intent://fresh#Intent;scheme=digikala;package=com.digikala;S.browser_fallback_url=${fallback};end`;
    }
    const targetHost = host === 'digikala.com' ? 'www.digikala.com' : parsed.host;
    return `intent://${targetHost}${pathAndQuery}#Intent;scheme=https;package=com.digikala;S.browser_fallback_url=${fallback};end`;
  }
  if (host.includes('okala')) {
    return `intent://${parsed.host}${pathAndQuery}#Intent;scheme=https;package=com.okala;S.browser_fallback_url=${fallback};end`;
  }
  if (host.includes('snapp.market') || host.includes('snappmarket') || host.includes('snapp.express')) {
    return `intent://${parsed.host}${pathAndQuery}#Intent;scheme=https;package=express.snapp.app;S.browser_fallback_url=${fallback};end`;
  }
  return '';
}

function openExternal(url) {
  const safe = safeUrl(url);
  if (!safe) return;
  if (isNativeAndroid() && typeof window.TakhfifNative?.openExternalUrl === 'function') {
    window.TakhfifNative.openExternalUrl(safe);
    return;
  }
  if (isAndroidBrowser()) {
    const intentUrl = androidAppIntentUrl(safe);
    if (intentUrl) {
      window.location.href = intentUrl;
      return;
    }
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

/* ---------- Visual Discount Share Card Generator ---------- */

let activeShareCard = { item: null, blob: null, url: '' };
let shareCardSeq = 0;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  const usedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  if (usedWords < words.length && lines.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[،,.\s]+$/, '')}…`;
  }
  return lines;
}

function loadShareCardImage(imageUrl) {
  const safe = safeUrl(imageUrl);
  if (!safe) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 5500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = `/api/image-proxy?url=${encodeURIComponent(safe)}`;
  });
}

async function renderDiscountShareCanvas(item) {
  const canvas = $('shareCardCanvas');
  if (!canvas || !item) return null;
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
  }

  const ctx = canvas.getContext('2d');
  const W = 900;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;

  const palette = THEME_PALETTES.find((p) => p.id === currentPalette()) || THEME_PALETTES[0];
  const accent = palette.color || '#e23744';
  const dark = document.documentElement.dataset.theme === 'dark';
  const bgPage = dark ? '#0c111b' : '#f3f5f8';
  const cardBg = dark ? '#141b29' : '#ffffff';
  const subtleBg = dark ? '#1a2335' : '#f7f8fb';
  const ink = dark ? '#ecf1f9' : '#141a26';
  const muted = dark ? '#98a4bc' : '#5a6478';
  const lineColor = dark ? '#273247' : '#e2e6ef';
  const green = dark ? '#34d399' : '#0d8a5b';
  const greenSoft = dark ? '#103226' : '#e6f7f0';

  // Background
  ctx.fillStyle = bgPage;
  ctx.fillRect(0, 0, W, H);
  const bgGrad = ctx.createRadialGradient(W * 0.85, H * 0.12, 40, W * 0.85, H * 0.12, 520);
  bgGrad.addColorStop(0, `${accent}24`);
  bgGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Main Card Container
  ctx.save();
  ctx.shadowColor = dark ? 'rgba(0,0,0,0.48)' : 'rgba(15,23,42,0.12)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 42);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 42);
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header Strip
  ctx.save();
  drawRoundedRect(ctx, 44, 44, W - 88, 138, 42);
  ctx.clip();
  const hdrGrad = ctx.createLinearGradient(44, 44, W - 44, 182);
  hdrGrad.addColorStop(0, accent);
  hdrGrad.addColorStop(1, dark ? '#1e293b' : '#1f2937');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(44, 44, W - 88, 138);
  ctx.restore();

  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  // Brand name on right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px Vazirmatn, sans-serif';
  ctx.fillText('تخفیف‌یاب', W - 88, 98);
  ctx.font = '500 22px Vazirmatn, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.fillText('مقایسه هوشمند قیمت سوپرمارکت‌ها', W - 88, 140);

  // Discount badge on left
  const pct = Number(item.discountPct || 0);
  if (pct > 0) {
    drawRoundedRect(ctx, 84, 78, 182, 68, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '800 30px Vazirmatn, sans-serif';
    ctx.fillText(`${faNum(pct)}٪ تخفیف`, 175, 113);
  } else if (item.isAmazing) {
    drawRoundedRect(ctx, 84, 78, 182, 68, 34);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Vazirmatn, sans-serif';
    ctx.fillText('⚡ شگفت‌انگیز', 175, 113);
  }

  // Product Image Frame
  const imgX = 96;
  const imgY = 216;
  const imgW = W - 192;
  const imgH = 380;
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 30);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  const img = await loadShareCardImage(item.image);
  if (img) {
    ctx.save();
    drawRoundedRect(ctx, imgX + 12, imgY + 12, imgW - 24, imgH - 24, 22);
    ctx.clip();
    const scale = Math.min((imgW - 44) / img.naturalWidth, (imgH - 44) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '800 54px Vazirmatn, sans-serif';
    ctx.fillText('تخفیف‌یاب', W / 2, imgY + imgH / 2 - 14);
    ctx.fillStyle = muted;
    ctx.font = '500 24px Vazirmatn, sans-serif';
    ctx.fillText('پیشنهاد ویژه خرید', W / 2, imgY + imgH / 2 + 34);
  }

  // Amazing tag floating inside image corner when discount badge already used
  if (item.isAmazing && pct > 0) {
    drawRoundedRect(ctx, imgX + imgW - 186, imgY + 20, 166, 48, 24);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px Vazirmatn, sans-serif';
    ctx.fillText('⚡ شگفت‌انگیز', imgX + imgW - 103, imgY + 45);
  }

  // Store & Delivery line
  const storeName = SITE_NAMES[item.site] || item.site || '';
  const shopText = item.shop ? ` · ${item.shop}` : '';
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '700 25px Vazirmatn, sans-serif';
  ctx.fillText(`${storeName}${shopText}`, W - 96, 636);

  // Title wrapped RTL
  ctx.fillStyle = ink;
  ctx.font = '800 34px Vazirmatn, sans-serif';
  const titleLines = wrapCanvasText(ctx, item.title || '', W - 192, 2);
  let y = 690;
  for (const ln of titleLines) {
    ctx.fillText(ln, W - 96, y);
    y += 50;
  }

  // Price Box
  const pBoxY = 786;
  const pBoxH = 160;
  drawRoundedRect(ctx, 96, pBoxY, W - 192, pBoxH, 28);
  ctx.fillStyle = subtleBg;
  ctx.fill();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const finalPrice = Number(item.price || 0);
  const oldPrice = Number(item.old || 0);
  const saving = oldPrice > finalPrice ? oldPrice - finalPrice : 0;

  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '800 54px Vazirmatn, sans-serif';
  ctx.fillText(`${fmt(finalPrice)} تومان`, W - 130, pBoxY + 66);

  if (oldPrice > finalPrice) {
    ctx.fillStyle = muted;
    ctx.font = '600 28px Vazirmatn, sans-serif';
    const oldStr = `${fmt(oldPrice)} تومان`;
    ctx.fillText(oldStr, W - 130, pBoxY + 120);
    const oldW = ctx.measureText(oldStr).width;
    ctx.strokeStyle = muted;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W - 130, pBoxY + 121);
    ctx.lineTo(W - 130 - oldW, pBoxY + 121);
    ctx.stroke();
  }

  if (saving > 0) {
    const saveText = `${fmt(saving)} تومان سود`;
    ctx.font = '800 24px Vazirmatn, sans-serif';
    const sw = ctx.measureText(saveText).width + 44;
    drawRoundedRect(ctx, 128, pBoxY + 52, sw, 56, 28);
    ctx.fillStyle = greenSoft;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = green;
    ctx.fillText(saveText, 128 + sw / 2, pBoxY + 81);
  }

  // Footer meta: delivery + date
  const storeFallback = lookupKnownStoreDelivery(item.site, item.shop);
  const fee = item.deliveryFee !== null && item.deliveryFee !== undefined ? Number(item.deliveryFee) : storeFallback?.deliveryFee ?? null;
  const timeText = item.deliveryTimeText || storeFallback?.deliveryTimeText || (item.deliveryTime || storeFallback?.deliveryTime ? `حدود ${faNum(item.deliveryTime || storeFallback?.deliveryTime)} دقیقه` : '');
  const delLabel = fee === 0 ? 'ارسال رایگان' : fee > 0 ? `ارسال ${fmt(fee)} تومان` : '';
  const footRight = [delLabel, timeText].filter(Boolean).join(' · ') || 'پیشنهاد پیداشده با تخفیف‌یاب';
  const dateLabel = new Date().toLocaleDateString('fa-IR');

  ctx.textAlign = 'right';
  ctx.fillStyle = muted;
  ctx.font = '600 22px Vazirmatn, sans-serif';
  ctx.fillText(footRight, W - 96, 986);

  ctx.textAlign = 'left';
  ctx.fillText(dateLabel, 96, 986);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}

async function openShareCardModal(item) {
  if (!item) return;
  const seq = ++shareCardSeq;
  if (activeShareCard.url) {
    URL.revokeObjectURL(activeShareCard.url);
    activeShareCard.url = '';
  }
  activeShareCard = { item, blob: null, url: '' };

  const preview = $('shareCardPreview');
  const loading = $('shareCardLoading');
  const status = $('shareCardStatus');
  if (preview) {
    preview.hidden = true;
    preview.removeAttribute('src');
  }
  if (loading) {
    loading.hidden = false;
    loading.textContent = 'در حال ساخت کارت تصویری…';
  }
  if (status) status.textContent = '';

  openModal('shareCardModal');

  const blob = await renderDiscountShareCanvas(item);
  if (seq !== shareCardSeq) return;
  if (!blob) {
    if (loading) loading.textContent = 'ساخت تصویر ممکن نشد. می‌توانید لینک متنی را ارسال کنید.';
    return;
  }
  const url = URL.createObjectURL(blob);
  activeShareCard.blob = blob;
  activeShareCard.url = url;
  if (preview) {
    preview.src = url;
    preview.hidden = false;
  }
  if (loading) loading.hidden = true;
  if (status) status.textContent = 'تصویر آماده اشتراک‌گذاری یا ذخیره است.';
}

function downloadShareCardBlob() {
  if (!activeShareCard.url) {
    showToast('تصویر هنوز آماده نیست');
    return;
  }
  const a = document.createElement('a');
  a.href = activeShareCard.url;
  a.download = `takhfifyab-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('کارت تصویری ذخیره شد');
}

async function shareCardImage() {
  const { blob, item } = activeShareCard;
  if (!blob || !item) {
    showToast('تصویر هنوز آماده نیست');
    return;
  }
  const fileName = `takhfifyab-${Date.now()}.png`;
  const caption = `${item.title}\nقیمت: ${fmt(item.price)} تومان${item.discountPct ? ` (${faNum(item.discountPct)}٪ تخفیف)` : ''}\n${SITE_NAMES[item.site] || item.site}${item.url ? `\n${item.url}` : ''}`;
  try {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      await navigator.share({ title: item.title || 'تخفیف‌یاب', text: caption, files: [file] });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  downloadShareCardBlob();
}

function setupShareCardModal() {
  $('shareCardImageBtn')?.addEventListener('click', shareCardImage);
  $('shareCardDownloadBtn')?.addEventListener('click', downloadShareCardBlob);
  $('shareCardLinkBtn')?.addEventListener('click', () => {
    const item = activeShareCard.item;
    if (!item) return;
    shareLink(safeUrl(item.url) || `${location.origin}${location.pathname}`, item.title || 'تخفیف‌یاب');
  });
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

let favCheckBusy = false;

async function checkAllFavoritesPrices() {
  if (favCheckBusy || !state.favorites.length) return;
  favCheckBusy = true;
  const btn = $('checkFavPricesBtn');
  const statusEl = $('favCheckStatus');
  if (btn) btn.disabled = true;
  const targets = state.favorites.slice(0, 6);
  let checked = 0;
  let drops = 0;
  try {
    for (const fav of targets) {
      checked++;
      if (statusEl) statusEl.textContent = `در حال بررسی ${faNum(checked)} از ${faNum(targets.length)}…`;
      const q = String(fav.title || '').trim();
      if (!q) continue;
      try {
        const res = await api(`/api/search?q=${encodeURIComponent(q)}&sites=${encodeURIComponent(sitesParam())}`);
        const groups = Array.isArray(res?.groups) ? res.groups : [];
        if (groups.length) {
          const prevPriceBefore = Number(fav.price || 0);
          drops += checkPriceAlerts(groups);
          // Fallback match by exact normalized title if canonical key shifted
          if (Number(fav.price || 0) === prevPriceBefore) {
            const favNorm = groupKey({ title: fav.title });
            const exact = groups.find((g) => groupKey({ title: g.title }) === favNorm);
            if (exact?.best?.final > 0) {
              if (!Number(fav.savedPrice || 0)) fav.savedPrice = Number(fav.price || exact.best.final);
              const prev = Number(fav.price || 0);
              if (exact.best.final !== prev) {
                fav.price = exact.best.final;
                fav.old = exact.best.old ?? null;
                fav.discountPct = Number(exact.best.discountPct || 0);
                fav.site = exact.best.site || fav.site;
                fav.shop = exact.best.shop || fav.shop;
                fav.url = safeUrl(exact.best.url) || fav.url;
                fav.isAmazing = Boolean(exact.best.isAmazing);
                fav.lastCheckedAt = Date.now();
                if (prev > 0 && exact.best.final < prev) drops++;
              }
            }
          }
        }
      } catch {
        /* continue checking other favorites */
      }
    }
    saveJson(FAV_KEY, state.favorites);
    updateCounts();
    renderFavorites();
    const totalDropped = state.favorites.filter((f) => Boolean(favoriteDropInfo(f))).length;
    const totalTargetHit = state.favorites.filter((f) => favoriteTargetHit(f)).length;
    if (statusEl) {
      const sParts = [];
      if (totalTargetHit > 0) sParts.push(`${faNum(totalTargetHit)} کالا به قیمت هدف رسید!`);
      if (totalDropped > 0) sParts.push(`${faNum(totalDropped)} کالا ارزان‌تر شده است`);
      statusEl.textContent = sParts.length ? sParts.join(' · ') : 'قیمت‌ها به‌روز هستند.';
    }
    showToast(
      totalTargetHit > 0
        ? `مژده! ${faNum(totalTargetHit)} کالا به قیمت هدف شما رسید.`
        : drops > 0
          ? `مژده! قیمت ${faNum(drops)} کالا کاهش یافته است.`
          : totalDropped > 0
            ? `${faNum(totalDropped)} کالا پایین‌تر از قیمت زمان ذخیره است.`
            : 'افت قیمت جدیدی پیدا نشد.',
    );
  } finally {
    favCheckBusy = false;
    if (btn) btn.disabled = false;
  }
}

function renderFavorites() {
  const box = $('favList');
  box.innerHTML = '';
  const dropCount = state.favorites.filter((f) => Boolean(favoriteDropInfo(f))).length;
  const targetHitCount = state.favorites.filter((f) => favoriteTargetHit(f)).length;
  const statusEl = $('favCheckStatus');
  if (statusEl && !favCheckBusy) {
    const sParts = [];
    if (targetHitCount > 0) sParts.push(`${faNum(targetHitCount)} به هدف رسیده`);
    if (dropCount > 0) sParts.push(`${faNum(dropCount)} افت قیمت`);
    statusEl.textContent = sParts.join(' · ');
  }
  const filterBar = $('favFilterBar');
  if (filterBar) {
    filterBar.classList.toggle('hidden', !state.favorites.length);
    filterBar.querySelectorAll('[data-fav-filter]').forEach((btn) => {
      const mode = btn.dataset.favFilter;
      btn.classList.toggle('active', (state.favFilter || 'all') === mode);
      if (mode === 'all') btn.textContent = `همه (${faNum(state.favorites.length)})`;
      else if (mode === 'dropped') btn.textContent = `افت قیمت (${faNum(dropCount)})`;
      else if (mode === 'target') btn.textContent = `به هدف رسیده (${faNum(targetHitCount)})`;
    });
  }
  if (!state.favorites.length) {
    box.innerHTML = `<div class="list-empty">هنوز کالایی ذخیره نکرده‌اید. روی آیکون قلب کارت‌ها بزنید.</div>`;
    return;
  }
  const filteredFavs = state.favorites.filter((item) => {
    if (state.favFilter === 'dropped') return Boolean(favoriteDropInfo(item));
    if (state.favFilter === 'target') return favoriteTargetHit(item);
    return true;
  });
  if (!filteredFavs.length) {
    box.innerHTML = `<div class="list-empty">کالایی در این فیلتر وجود ندارد.</div>`;
    return;
  }
  for (const item of filteredFavs) {
    const row = document.createElement('div');
    const imgUrl = optimizeImageUrl(item.image);
    const spark = sparklineSvg(state.priceHistory[item.id] || []);
    const historySummary = buildPriceHistorySummary(item.id, item.price);
    const siteName = SITE_NAMES[item.site] || item.site;
    const linkHref = safeUrl(item.url);
    const dropInfo = favoriteDropInfo(item);
    const target = Number(item.targetPrice || 0);
    const hitTarget = favoriteTargetHit(item);
    row.className = `list-row fav-row${hitTarget ? ' fav-row-target-hit' : ''}`;
    row.innerHTML = `
      ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}
      <div class="list-info">
        ${linkHref ? `<a class="list-title" href="${escapeHtml(linkHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>` : `<span class="list-title">${escapeHtml(item.title)}</span>`}
        <span class="list-meta">
          <span>${fmt(item.price)} تومان</span>
          ${dropInfo ? `<span class="fav-old-saved">${fmt(dropInfo.saved)}</span>` : ''}
          ${item.discountPct ? `<span>· ${faNum(item.discountPct)}٪</span>` : ''}
          <span>· ${escapeHtml(siteName)}</span>
          ${spark}
        </span>
        ${dropInfo ? `<div class="fav-drop-badge">${icon('trendDown', 12)}<span>ارزان‌تر شده! −${fmt(dropInfo.drop)} تومان (${faNum(dropInfo.pct)}٪)</span></div>` : ''}
        <div class="fav-alert-row">
          <span class="icon-slot">${icon('bell', 13)}</span>
          <input type="text" inputmode="numeric" class="fav-alert-input" placeholder="قیمت هدف (تومان)" value="${target > 0 ? target.toLocaleString('en-US') : ''}" />
          ${target > 0 ? `<button type="button" class="fav-alert-clear" title="حذف قیمت هدف" aria-label="حذف قیمت هدف">×</button>` : ''}
          ${
            target > 0
              ? hitTarget
                ? `<span class="fav-alert-badge">به هدف رسید!</span>`
                : `<span class="fav-alert-badge waiting">هدف: ${fmt(target)}</span>`
              : ''
          }
        </div>
        ${
          historySummary
            ? `<details class="fav-history-details"><summary>نمودار و آمار قیمت (${faNum(historySummary.points.length)} ثبت)</summary><div class="price-history-panel fav-history-panel">${renderPriceHistoryPanelHtml(historySummary, 'تغییرات قیمت ثبت‌شده')}</div></details>`
            : ''
        }
      </div>
    `;
    const alertInput = row.querySelector('.fav-alert-input');
    if (alertInput) {
      alertInput.addEventListener('input', () => formatInputWithCommas(alertInput));
      alertInput.addEventListener('change', () => {
        const nextTarget = parsePrice(alertInput.value);
        item.targetPrice = nextTarget || null;
        alertedTargetsSession.delete(item.id);
        saveJson(FAV_KEY, state.favorites);
        syncAlertConfigToNative();
        updateCounts();
        renderFavorites();
        if (nextTarget) showToast(`هشدار قیمت روی ${fmt(nextTarget)} تومان تنظیم شد`);
      });
    }
    row.querySelector('.fav-alert-clear')?.addEventListener('click', () => {
      item.targetPrice = null;
      alertedTargetsSession.delete(item.id);
      saveJson(FAV_KEY, state.favorites);
      syncAlertConfigToNative();
      updateCounts();
      renderFavorites();
      showToast('قیمت هدف حذف شد');
    });
    const actions = document.createElement('div');
    actions.className = 'list-actions';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'icon-btn';
    addBtn.title = 'افزودن به سبد خرید';
    addBtn.innerHTML = icon('cart', 16);
    addBtn.addEventListener('click', () => addToCart(item, addBtn));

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

let cartStoreHydratePromise = null;
let cartStoreHydrateAt = 0;

function lookupKnownStoreDelivery(site, shopName) {
  const name = String(shopName || '').trim();
  const stores = state.storeData?.stores;
  if (!site || !name || !Array.isArray(stores) || !stores.length) return null;
  const activeAddrId = state.app?.address?.id || '';
  for (const s of stores) {
    if (s?.site !== site || String(s?.title || '').trim() !== name) continue;
    const locs = (s.locations || []).filter(Boolean);
    const preferred =
      (activeAddrId && locs.find((l) => l.addressId === activeAddrId && l.deliveryFee !== null && l.deliveryFee !== undefined)) ||
      locs.find((l) => l.deliveryFee !== null && l.deliveryFee !== undefined) ||
      (activeAddrId && locs.find((l) => l.addressId === activeAddrId)) ||
      locs[0];
    if (preferred) {
      const storeCoupons = [];
      for (const src of [preferred.coupons, s.coupons]) {
        if (Array.isArray(src)) {
          for (const c of src) {
            const label = typeof c === 'string' ? c.trim() : String(c?.title || c?.label || c?.code || '').trim();
            if (label && !storeCoupons.includes(label)) storeCoupons.push(label);
          }
        }
      }
      const bestCoupon = String(preferred.bestCoupon || s.bestCoupon || storeCoupons[0] || '').trim();
      return {
        deliveryFee: preferred.deliveryFee !== null && preferred.deliveryFee !== undefined ? Number(preferred.deliveryFee) : null,
        deliveryDiscount: Number(preferred.deliveryDiscount) || 0,
        serviceFee: preferred.serviceFee !== null && preferred.serviceFee !== undefined && Number(preferred.serviceFee) > 0 ? Number(preferred.serviceFee) : 0,
        packagingFee: preferred.packagingFee !== null && preferred.packagingFee !== undefined && Number(preferred.packagingFee) > 0 ? Number(preferred.packagingFee) : 0,
        deliveryTime: preferred.deliveryTime ?? null,
        deliveryTimeText: preferred.deliveryTimeText || '',
        minOrder: preferred.minOrder !== null && preferred.minOrder !== undefined && Number(preferred.minOrder) > 0 ? Number(preferred.minOrder) : null,
        coupons: storeCoupons.slice(0, 4),
        bestCoupon,
        isPro: Boolean(preferred.isPro || s.isPro),
      };
    }
  }
  return null;
}

function lookupKnownStoreDeliveryFee(site, shopName) {
  const info = lookupKnownStoreDelivery(site, shopName);
  return info && info.deliveryFee !== null && Number.isFinite(info.deliveryFee) ? info.deliveryFee : null;
}

function hydrateCartStoreDeliveryFees() {
  if (cartStoreHydratePromise || Date.now() - cartStoreHydrateAt < 120_000) return;
  const localSites = new Set(['okala', 'jet', 'snapp']);
  const missingSites = new Set();
  for (const item of state.cart) {
    const candidates = Array.isArray(item.offers) && item.offers.length ? item.offers : [item];
    for (const c of candidates) {
      if (!localSites.has(c?.site) || !c?.shop) continue;
      const feeMissing = c.deliveryFee === null || c.deliveryFee === undefined;
      if (feeMissing && lookupKnownStoreDeliveryFee(c.site, c.shop) === null) {
        missingSites.add(c.site);
      }
    }
  }
  if (!missingSites.size) return;
  cartStoreHydrateAt = Date.now();
  const sites = [...missingSites].join(',');
  cartStoreHydratePromise = api(`/api/stores?sites=${encodeURIComponent(sites)}`)
    .then((data) => {
      if (!data?.stores?.length) return;
      if (!state.storeData?.stores?.length) {
        state.storeData = data;
      } else {
        const byKey = new Map(state.storeData.stores.map((s) => [`${s.site}:${s.id}`, s]));
        for (const s of data.stores) byKey.set(`${s.site}:${s.id}`, s);
        state.storeData = { ...state.storeData, stores: [...byKey.values()] };
      }
      if (!$('cartModal')?.classList.contains('hidden')) {
        renderCart();
      }
    })
    .catch(() => {
      /* ignore optional hydration error */
    })
    .finally(() => {
      cartStoreHydratePromise = null;
    });
}

function gatherCartItemCandidates(item) {
  const raw = [];
  if (Array.isArray(item.offers)) raw.push(...item.offers);
  const liveGroup = (state.lastGroups || []).find((g) => (g.canonicalKey || groupKey(g)) === item.id);
  if (liveGroup?.offers?.length) raw.push(...liveGroup.offers);
  raw.push({
    site: item.site,
    shop: item.shop || '',
    final: item.price,
    old: item.old ?? null,
    discountPct: item.discountPct || 0,
    deliveryFee: item.deliveryFee ?? null,
    deliveryDiscount: Number(item.deliveryDiscount) || 0,
    serviceFee: item.serviceFee ?? null,
    packagingFee: item.packagingFee ?? null,
    minOrder: item.minOrder ?? null,
    deliveryTime: item.deliveryTime ?? null,
    deliveryTimeText: item.deliveryTimeText || '',
    isAmazing: Boolean(item.isAmazing),
    isPro: Boolean(item.isPro),
    orderLimit: item.orderLimit ?? null,
    coupons: Array.isArray(item.coupons) ? item.coupons : [],
    bestCoupon: item.bestCoupon || '',
    url: item.url || '',
  });
  const bestByShop = new Map();
  for (const o of raw) {
    if (!o || !o.site || !(Number(o.final) > 0)) continue;
    const shopName = String(o.shop || '').trim();
    const shopKey = `${o.site}||${shopName}`;
    const prev = bestByShop.get(shopKey);
    const known = lookupKnownStoreDelivery(o.site, shopName);
    const fee = o.deliveryFee !== null && o.deliveryFee !== undefined && Number.isFinite(Number(o.deliveryFee))
      ? Number(o.deliveryFee)
      : known?.deliveryFee ?? null;
    const serviceFee = o.serviceFee !== null && o.serviceFee !== undefined && Number.isFinite(Number(o.serviceFee))
      ? Math.max(0, Number(o.serviceFee))
      : known?.serviceFee ?? 0;
    const packagingFee = o.packagingFee !== null && o.packagingFee !== undefined && Number.isFinite(Number(o.packagingFee))
      ? Math.max(0, Number(o.packagingFee))
      : known?.packagingFee ?? 0;
    if (!prev || Number(o.final) < Number(prev.final)) {
      bestByShop.set(shopKey, {
        ...o,
        shop: shopName,
        final: Number(o.final),
        deliveryFee: fee ?? null,
        serviceFee,
        packagingFee,
      });
    }
  }
  return bestByShop;
}

function renderBasketComparison() {
  const box = $('basketCompareBox');
  const pending = state.cart.filter((c) => !c.checked);
  if (!pending.length) {
    box.classList.add('hidden');
    return;
  }

  const shopExtraSum = (sh) => (sh.deliveryFee ?? 0) + (sh.serviceFee || 0) + (sh.packagingFee || 0);

  // Compute current cart cost (subtotal + unique shop delivery, service & packaging fees) and check amazing-deal cap per shop.
  const currentShops = new Map();
  const amazingPerShop = new Map();
  let currentSubtotal = 0;
  let currentFeeKnown = true;
  for (const item of pending) {
    const qty = item.qty || 1;
    const shopName = String(item.shop || '').trim();
    const shopKey = `${item.site}||${shopName}`;
    currentSubtotal += item.price * qty;
    const known = lookupKnownStoreDelivery(item.site, shopName);
    const resolvedFee =
      item.deliveryFee !== null && item.deliveryFee !== undefined && Number.isFinite(Number(item.deliveryFee))
        ? Number(item.deliveryFee)
        : known?.deliveryFee ?? null;
    const resolvedService =
      item.serviceFee !== null && item.serviceFee !== undefined && Number.isFinite(Number(item.serviceFee))
        ? Math.max(0, Number(item.serviceFee))
        : known?.serviceFee ?? 0;
    const resolvedPack =
      item.packagingFee !== null && item.packagingFee !== undefined && Number.isFinite(Number(item.packagingFee))
        ? Math.max(0, Number(item.packagingFee))
        : known?.packagingFee ?? 0;
    if (resolvedFee === null) currentFeeKnown = false;
    else {
      const prev = currentShops.get(shopKey) || { deliveryFee: 0, serviceFee: 0, packagingFee: 0 };
      currentShops.set(shopKey, {
        deliveryFee: Math.max(prev.deliveryFee, resolvedFee),
        serviceFee: Math.max(prev.serviceFee, resolvedService),
        packagingFee: Math.max(prev.packagingFee, resolvedPack),
      });
    }
    if (item.isAmazing) {
      amazingPerShop.set(shopKey, (amazingPerShop.get(shopKey) || 0) + qty);
    }
  }
  const currentFeesSum = [...currentShops.values()].reduce((s, f) => s + shopExtraSum(f), 0);
  const currentGrand = currentSubtotal + currentFeesSum;

  const amazingWarnings = [];
  for (const [sk, count] of amazingPerShop.entries()) {
    if (count > 2) {
      const [sSite, sShop] = sk.split('||');
      const sLabel = `${SITE_NAMES[sSite] || sSite}${sShop ? ` (${sShop})` : ''}`;
      amazingWarnings.push(`${sLabel}: ${faNum(count)} عدد شگفت‌انگیز (معمولاً سقف هر سفارش ۲ عدد است)`);
    }
  }

  // Group candidate offers by (site, shop)
  const perShop = new Map();
  const itemMaps = pending.map((item) => {
    const qty = item.qty || 1;
    const map = gatherCartItemCandidates(item);
    for (const [shopKey, offer] of map.entries()) {
      const known = lookupKnownStoreDelivery(offer.site, offer.shop);
      const entry = perShop.get(shopKey) || {
        key: shopKey,
        site: offer.site,
        shop: offer.shop,
        total: 0,
        items: 0,
        deliveryFee: null,
        serviceFee: 0,
        packagingFee: 0,
        minOrder: known?.minOrder ?? null,
        coupons: [...(known?.coupons || [])],
        bestCoupon: known?.bestCoupon || '',
        isPro: Boolean(known?.isPro || offer.isPro),
      };
      entry.total += offer.final * qty;
      entry.items += 1;
      if (offer.deliveryFee !== null && Number.isFinite(Number(offer.deliveryFee))) {
        entry.deliveryFee = entry.deliveryFee === null ? Number(offer.deliveryFee) : Math.max(entry.deliveryFee, Number(offer.deliveryFee));
      }
      if (Number(offer.serviceFee) > 0) entry.serviceFee = Math.max(entry.serviceFee, Number(offer.serviceFee));
      if (Number(offer.packagingFee) > 0) entry.packagingFee = Math.max(entry.packagingFee, Number(offer.packagingFee));
      if (entry.minOrder === null && (offer.minOrder || known?.minOrder)) entry.minOrder = Number(offer.minOrder || known?.minOrder);
      if (Array.isArray(offer.coupons)) {
        for (const c of offer.coupons) {
          const label = typeof c === 'string' ? c.trim() : String(c?.title || c?.label || c?.code || '').trim();
          if (label && !entry.coupons.includes(label)) entry.coupons.push(label);
        }
      }
      if (!entry.bestCoupon && offer.bestCoupon) entry.bestCoupon = String(offer.bestCoupon).trim();
      if (entry.bestCoupon && !entry.coupons.includes(entry.bestCoupon)) entry.coupons.unshift(entry.bestCoupon);
      perShop.set(shopKey, entry);
    }
    return { item, qty, map };
  });

  // Keep best (coverage then grand total) shop per site for summary rows
  const perSite = new Map();
  for (const entry of perShop.values()) {
    const prev = perSite.get(entry.site);
    const entryGrand = entry.total + shopExtraSum(entry);
    const prevGrand = prev ? prev.total + shopExtraSum(prev) : Infinity;
    if (!prev || entry.items > prev.items || (entry.items === prev.items && entryGrand < prevGrand)) {
      perSite.set(entry.site, entry);
    }
  }

  const rows = [...perSite.values()].sort((a, b) => b.items - a.items || (a.total + shopExtraSum(a)) - (b.total + shopExtraSum(b)));
  if (!rows.length) {
    box.classList.add('hidden');
    return;
  }

  // Evaluate optimal full-coverage plan: best single shop vs best 2-shop split
  const shopList = [...perShop.keys()];
  const fullSingle = [...perShop.values()].filter((r) => r.items === pending.length);
  let bestSingle = null;
  let bestPlan = null;
  for (const shop of fullSingle) {
    const feeUnknown = shop.deliveryFee === null;
    const grand = shop.total + shopExtraSum(shop);
    const plan = {
      type: 'single',
      shops: [shop],
      counts: [pending.length],
      grand,
      feeUnknown,
      assignments: itemMaps.map(({ item, map }) => ({ id: item.id, offer: map.get(shop.key) })),
    };
    if (!bestSingle || (!plan.feeUnknown && bestSingle.feeUnknown) || (plan.feeUnknown === bestSingle.feeUnknown && plan.grand < bestSingle.grand)) {
      bestSingle = plan;
    }
    if (!bestPlan || (!plan.feeUnknown && bestPlan.feeUnknown) || (plan.feeUnknown === bestPlan.feeUnknown && plan.grand < bestPlan.grand)) {
      bestPlan = plan;
    }
  }

  if (pending.length >= 2 && shopList.length >= 2) {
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
        const assignments = [];
        for (const { item, qty, map } of itemMaps) {
          const oA = map.get(kA);
          const oB = map.get(kB);
          if (!oA && !oB) continue;
          covered++;
          if (oA && (!oB || oA.final <= oB.final)) {
            total += oA.final * qty;
            countA++;
            assignments.push({ id: item.id, offer: oA });
          } else {
            total += oB.final * qty;
            countB++;
            assignments.push({ id: item.id, offer: oB });
          }
        }
        if (covered !== pending.length || !countA || !countB) continue;
        const feeUnknown = shopA.deliveryFee === null || shopB.deliveryFee === null;
        const grand = total + shopExtraSum(shopA) + shopExtraSum(shopB);
        const plan = {
          type: 'split',
          shops: [shopA, shopB],
          counts: [countA, countB],
          grand,
          feeUnknown,
          assignments,
        };
        if (!bestPlan || plan.grand < bestPlan.grand) {
          bestPlan = plan;
        }
      }
    }
  }

  const labelFor = (sh) => `${SITE_NAMES[sh.site] || sh.site}${sh.shop ? ` (${sh.shop})` : ''}`;
  const applyAssignments = (assignments, toastMsg) => {
    let changed = 0;
    for (const { id, offer } of assignments) {
      if (!offer) continue;
      const target = state.cart.find((c) => c.id === id && !c.checked);
      if (!target) continue;
      target.site = offer.site;
      target.shop = offer.shop || '';
      target.price = offer.final;
      if (offer.old) target.old = offer.old;
      if (offer.discountPct) target.discountPct = offer.discountPct;
      if (offer.deliveryFee !== null && offer.deliveryFee !== undefined) target.deliveryFee = offer.deliveryFee;
      if (offer.serviceFee !== null && offer.serviceFee !== undefined) target.serviceFee = offer.serviceFee;
      if (offer.packagingFee !== null && offer.packagingFee !== undefined) target.packagingFee = offer.packagingFee;
      if (offer.deliveryTime !== null && offer.deliveryTime !== undefined) target.deliveryTime = offer.deliveryTime;
      if (offer.deliveryTimeText) target.deliveryTimeText = offer.deliveryTimeText;
      if (offer.url) target.url = safeUrl(offer.url);
      target.isAmazing = Boolean(offer.isAmazing);
      changed++;
    }
    if (changed) {
      saveJson(CART_KEY, state.cart);
      updateCounts();
      renderCart();
      showToast(toastMsg);
    }
  };

  const planDiff = bestPlan && !bestPlan.feeUnknown && currentFeeKnown ? currentGrand - bestPlan.grand : 0;
  const planDiffersFromCurrent = Boolean(
    bestPlan &&
      bestPlan.assignments.some((a) => {
        const cur = pending.find((p) => p.id === a.id);
        return cur && a.offer && (cur.site !== a.offer.site || String(cur.shop || '') !== String(a.offer.shop || '') || Number(cur.price) !== Number(a.offer.final));
      }),
  );

  let optHtml = '';
  if (bestPlan && (planDiff > 0 || (planDiffersFromCurrent && bestPlan.grand < currentGrand))) {
    const desc =
      bestPlan.type === 'single'
        ? `خرید یکجای کل سبد از <b>${escapeHtml(labelFor(bestPlan.shops[0]))}</b>`
        : `ترکیب <b>${escapeHtml(labelFor(bestPlan.shops[0]))}</b> (${faNum(bestPlan.counts[0])} کالا) + <b>${escapeHtml(labelFor(bestPlan.shops[1]))}</b> (${faNum(bestPlan.counts[1])} کالا)`;
    optHtml = `
      <div class="cart-opt-box">
        <div class="cart-opt-head">
          <span>${icon('split', 14)} پیشنهاد اقتصادی‌ترین سبد</span>
          ${planDiff > 0 ? `<span>${fmt(planDiff)} تومان ارزان‌تر</span>` : ''}
        </div>
        <div class="cart-opt-summary">${desc}</div>
        <div class="cart-opt-compare">
          <span>سبد فعلی: <strong>${fmt(currentGrand)}</strong>${!currentFeeKnown ? ' (ارسال ناقص)' : ''}</span>
          <span>پیشنهاد بهینه: <strong>${fmt(bestPlan.grand)} تومان</strong>${bestPlan.feeUnknown ? ' (ارسال ناقص)' : ''}</span>
        </div>
        <button id="applyOptimalCartBtn" class="btn primary btn-sm" type="button">اعمال ترکیب بهینه</button>
      </div>
    `;
  } else if (bestPlan && !planDiffersFromCurrent) {
    optHtml = `
      <div class="cart-opt-box optimal">
        <div class="cart-opt-head">
          <span>${icon('checkCircle', 14)} سبد فعلی شما اقتصادی‌ترین ترکیب است</span>
          <span>${fmt(currentGrand)} تومان</span>
        </div>
      </div>
    `;
  }

  const warnHtml = amazingWarnings.length
    ? `<div class="cart-amazing-warn">${icon('bolt', 14)}<div>${amazingWarnings.map((w) => escapeHtml(w)).join('<br>')}</div></div>`
    : '';

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="basket-compare-title">${icon('scale', 16)}<span>مقایسه هوشمند سبد بر اساس فروشگاه</span></div>
    ${rows
      .map((r) => {
        const feeParts = [];
        if (r.deliveryFee === 0) feeParts.push('ارسال رایگان');
        else if (r.deliveryFee > 0) feeParts.push(`${fmt(r.deliveryFee)} ارسال`);
        else feeParts.push('ارسال نامشخص');
        if (r.serviceFee > 0) feeParts.push(`${fmt(r.serviceFee)} سرویس`);
        if (r.packagingFee > 0) feeParts.push(`${fmt(r.packagingFee)} بسته‌بندی`);
        const feeText = feeParts.join(' + ');
        const grand = r.total + shopExtraSum(r);
        const shopSuffix = r.shop ? ` · ${escapeHtml(r.shop)}` : '';
        const isFull = r.items === pending.length;
        const isBestSingle = Boolean(bestSingle && bestSingle.shops[0].key === r.key);
        const minGap = r.minOrder && r.total < r.minOrder ? r.minOrder - r.total : 0;
        const pct = Math.round((r.items / pending.length) * 100);
        const couponChips = (r.coupons || []).slice(0, 3);
        return `
          <div class="basket-row-wrap${isBestSingle ? ' is-best-single' : ''}">
            <div class="basket-row">
              <span class="basket-row-name">
                <span class="other-site ${r.site}">${escapeHtml(SITE_NAMES[r.site] || r.site)}${shopSuffix}</span>
                <span class="basket-coverage">${faNum(r.items)} از ${faNum(pending.length)} کالا (${faNum(pct)}٪)</span>
                ${isBestSingle ? '<span class="basket-best-badge">بهترین یکجا</span>' : ''}
                ${r.isPro ? '<span class="cond-chip pro">پرو</span>' : ''}
              </span>
              <span class="basket-row-total"><small class="basket-fee-breakdown">${feeText}</small> <strong>${fmt(grand)} تومان</strong></span>
            </div>
            ${
              couponChips.length
                ? `<div class="basket-coupons-line">${couponChips.map((c) => `<span class="basket-coupon-chip">${icon('tag', 11)} ${escapeHtml(c)}</span>`).join('')}</div>`
                : ''
            }
            ${
              minGap > 0 || isFull
                ? `<div class="basket-row-foot">
                    ${minGap > 0 ? `<span class="basket-minorder-warn">حداقل سفارش ${fmt(r.minOrder)} تومان (${fmt(minGap)} کم است)</span>` : '<span></span>'}
                    ${isFull ? `<button type="button" class="btn ghost btn-xs basket-pick-btn" data-pick-shop="${escapeHtml(r.key)}">انتخاب کل سبد از اینجا</button>` : ''}
                  </div>`
                : ''
            }
          </div>
        `;
      })
      .join('')}
    ${optHtml}
    ${warnHtml}
  `;

  $('applyOptimalCartBtn')?.addEventListener('click', () => {
    if (!bestPlan) return;
    applyAssignments(
      bestPlan.assignments,
      planDiff > 0 ? `ترکیب بهینه اعمال شد (${fmt(planDiff)} تومان صرفه‌جویی!)` : 'ترکیب بهینه سبد اعمال شد',
    );
  });

  box.querySelectorAll('[data-pick-shop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.pickShop;
      const shop = perShop.get(key);
      if (!shop) return;
      const assignments = itemMaps.map(({ item, map }) => ({ id: item.id, offer: map.get(key) })).filter((a) => Boolean(a.offer));
      applyAssignments(assignments, `کل سبد به ${labelFor(shop)} منتقل شد`);
    });
  });
}

function renderCart() {
  const box = $('cartList');
  box.innerHTML = '';
  const multiBtn = $('compareCartAddressesBtn');
  if (multiBtn) {
    const canCompare = (state.app?.addresses || []).length >= 2 && state.cart.some((i) => !i.checked);
    multiBtn.classList.toggle('hidden', !canCompare);
  }
  renderBasketComparison();
  renderUnitPriceSubstitutions();
  if (!state.cart.length) {
    box.innerHTML = `<div class="list-empty">لیست خرید خالی است. روی آیکون سبد کارت‌ها بزنید تا کالاها مقایسه شوند.</div>`;
    $('cartSummary').textContent = '';
    return;
  }
  hydrateCartStoreDeliveryFees();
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
    const storeFallback = lookupKnownStoreDelivery(item.site, item.shop);
    const itemFee = item.deliveryFee !== null && item.deliveryFee !== undefined ? Number(item.deliveryFee) : storeFallback?.deliveryFee ?? null;
    const itemTime = item.deliveryTime ?? storeFallback?.deliveryTime ?? null;
    const itemTimeText = item.deliveryTimeText || storeFallback?.deliveryTimeText || '';
    const delParts = [];
    if (itemFee === 0) delParts.push(`<span class="free">${icon('truck', 12)} ارسال رایگان</span>`);
    else if (itemFee > 0) delParts.push(`<span>${icon('truck', 12)} ارسال ${fmt(itemFee)} تومان</span>`);
    if (itemTimeText) delParts.push(`<span>${icon('clock', 12)} ${escapeHtml(itemTimeText)}</span>`);
    else if (itemTime) delParts.push(`<span>${icon('clock', 12)} حدود ${faNum(itemTime)} دقیقه</span>`);
    info.innerHTML = `
      ${linkHref ? `<a class="list-title" href="${escapeHtml(linkHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>` : `<span class="list-title">${escapeHtml(item.title)}</span>`}
      <span class="list-meta"><span>${fmt(item.price)} تومان · ${escapeHtml(SITE_NAMES[item.site] || item.site)}${item.shop ? ` (${escapeHtml(item.shop)})` : ''}</span>${spark}</span>
      ${delParts.length ? `<span class="list-delivery">${delParts.join(' · ')}</span>` : ''}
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

function addressStreetLabel(a) {
  if (!a) return 'آدرس ثبت نشده';
  return a.label === 'موقعیت فعلی من (GPS)' ? `موقعیت GPS (${formatCoords(a)})` : (a.label || 'آدرس');
}

function addressShortLabel(a) {
  if (!a) return 'آدرس ثبت نشده';
  const name = String(a.name || '').trim();
  return name || addressStreetLabel(a);
}

function addressNameInputValue() {
  return String($('addressNameInput')?.value || '').trim().slice(0, 40);
}

function clearAddressNameInput() {
  const el = $('addressNameInput');
  if (el) el.value = '';
}

function renderAddress() {
  const a = state.app?.address;
  if (!a) return;
  const list = searchingAddresses();
  const displayLabel = addressStreetLabel(a);
  const shortLabel = addressShortLabel(a);
  const label = list.length > 1 ? `${shortLabel} (+${faNum(list.length - 1)})` : shortLabel;
  if ($('addressTriggerLabel')) $('addressTriggerLabel').textContent = label;
  const extra = list.length > 1 ? ` — جستجو در ${faNum(list.length)} آدرس` : '';
  const coordsText = formatCoords(a);
  const currentEl = $('currentAddress');
  if (currentEl) {
    const activeHeading = a.name
      ? `<span class="address-name-badge">${escapeHtml(a.name)}</span> ${escapeHtml(displayLabel + extra)}`
      : escapeHtml(displayLabel + extra);
    currentEl.innerHTML = `<span>آدرس فعال: ${activeHeading}</span>${
      coordsText ? `<small class="current-address-coords">${escapeHtml(coordsText)}</small>` : ''
    }`;
  }
  const multiBtn = $('compareCartAddressesBtn');
  if (multiBtn) {
    const canCompare = (state.app?.addresses || []).length >= 2 && state.cart.some((i) => !i.checked);
    multiBtn.classList.toggle('hidden', !canCompare);
  }
  renderAddressList();
  syncSidebar();
  syncAlertConfigToNative();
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
      const fields = document.createElement('div');
      fields.className = 'address-edit-fields';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.maxLength = 40;
      nameInput.value = addr.name || '';
      nameInput.placeholder = 'نام دلخواه (اختیاری؛ مثلاً خانه، محل کار)';

      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.value = addr.label || '';
      labelInput.placeholder = 'نشانی کامل آدرس';

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'address-edit-actions';
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn primary btn-sm';
      saveBtn.textContent = 'ذخیره';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn ghost btn-sm';
      cancelBtn.textContent = 'لغو';
      const doRename = () => renameAddress(addr.id, nameInput.value, labelInput.value);
      saveBtn.addEventListener('click', doRename);
      const onKey = (e) => {
        if (e.key === 'Enter') doRename();
        if (e.key === 'Escape') {
          editingAddressId = null;
          renderAddressList();
        }
      };
      nameInput.addEventListener('keydown', onKey);
      labelInput.addEventListener('keydown', onKey);
      cancelBtn.addEventListener('click', () => {
        editingAddressId = null;
        renderAddressList();
      });
      fields.append(nameInput, labelInput);
      actionsWrap.append(cancelBtn, saveBtn);
      wrap.append(fields, actionsWrap);
      row.appendChild(wrap);
      box.appendChild(row);
      setTimeout(() => nameInput.focus(), 20);
      continue;
    }

    if (confirmDeleteAddressId === addr.id) {
      const wrap = document.createElement('div');
      wrap.className = 'address-confirm-row';
      const msg = document.createElement('span');
      msg.textContent = `حذف «${addressShortLabel(addr)}»؟`;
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
    const labelText = addressStreetLabel(addr);
    const coords = formatCoords(addr);
    const cityHint = activeCityLabelFor(addr);
    const subParts = [];
    if (isGenericGpsLabel(addr.label) && cityHint) subParts.push(`نزدیک ${cityHint}`);
    if (coords && !labelText.includes(coords)) subParts.push(coords);
    const activeSuffix = addr.id === activeId ? ' (فعال)' : '';
    const headHtml = addr.name
      ? `<span class="address-pick-head"><span class="address-name-badge">${escapeHtml(addr.name)}</span>${activeSuffix ? `<small>${escapeHtml(activeSuffix.trim())}</small>` : ''}</span><span class="address-pick-street">${escapeHtml(labelText)}</span>`
      : `<span>${escapeHtml(labelText + activeSuffix)}</span>`;
    pick.innerHTML = `${headHtml}${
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
    editBtn.setAttribute('aria-label', 'ویرایش نام و نشانی آدرس');
    editBtn.title = 'ویرایش نام و نشانی';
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

async function renameAddress(id, rawName, rawLabel) {
  const name = String(rawName || '').trim().slice(0, 40);
  const label = String(rawLabel || '').trim();
  if (!label) {
    showToast('نشانی آدرس نمی‌تواند خالی باشد');
    return;
  }
  try {
    state.app = await api('/api/addresses/rename', { method: 'POST', body: JSON.stringify({ id, name, label }) });
    editingAddressId = null;
    renderAddress();
    showToast('آدرس ویرایش شد');
  } catch (err) {
    showToast(err.message || 'ویرایش آدرس ناموفق بود');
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
    else if (o.deliveryFee > 0) metaParts.push(`<span class="cond-chip">${icon('truck', 11)} ارسال ${fmt(o.deliveryFee)} تومان</span>`);
    if (o.deliveryTimeText) metaParts.push(`<span class="cond-chip">${icon('clock', 11)} ${escapeHtml(o.deliveryTimeText)}</span>`);
    else if (o.deliveryTime) metaParts.push(`<span class="cond-chip">${icon('clock', 11)} حدود ${faNum(o.deliveryTime)} دقیقه</span>`);
    const amzMark = o.isAmazing
      ? `<span class="amazing-mark" title="شگفت‌انگیز" aria-label="شگفت‌انگیز">${icon('bolt', 12)}</span>`
      : '';
    row.innerHTML = `
      <div class="province-offer-thumb">${
        imgUrl
          ? `<img src="${escapeHtml(imgUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
          : icon('imageOff', 20)
      }</div>
      <div class="province-offer-info">
        ${
          url
            ? `<a class="province-offer-title" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${amzMark}${escapeHtml(o.title || q)}</a>`
            : `<span class="province-offer-title">${amzMark}${escapeHtml(o.title || q)}</span>`
        }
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
  const name = addressNameInputValue();
  try {
    const payload = { lat: city.lat, lon: city.lon, label: city.label };
    if (name) payload.name = name;
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    $('addressInput').value = '';
    clearAddressNameInput();
    closeModal('addressModal');
    afterAddressesChanged();
    showToast(`آدرس به «${name || city.label}» تغییر کرد`);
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
    const name = addressNameInputValue();
    const payload = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    if (name) payload.name = name;
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    clearAddressNameInput();
    closeModal('addressModal');
    afterAddressesChanged();
    const resolved = state.app?.address?.name || state.app?.address?.label;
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
  const name = addressNameInputValue();
  if (query.length < 2) {
    showToast('نام محله یا شهر را وارد کنید');
    return;
  }
  const btn = $('addressBtn');
  btn.disabled = true;
  try {
    const payload = { query };
    if (name) payload.name = name;
    state.app = await api('/api/address', { method: 'POST', body: JSON.stringify(payload) });
    $('addressInput').value = '';
    clearAddressNameInput();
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
  const name = addressNameInputValue();
  btn.disabled = true;
  btn.textContent = 'در حال ذخیره…';
  try {
    const payload = { lat: mapSelected.lat, lon: mapSelected.lon };
    if (name) payload.name = name;
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    clearAddressNameInput();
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

/* ---------- Quick Multi-Address Price & Delivery Comparison ---------- */

function parseDeliveryMinutesFromOffer(offer) {
  if (!offer) return null;
  if (offer.deliveryTime !== null && offer.deliveryTime !== undefined && Number.isFinite(Number(offer.deliveryTime)) && Number(offer.deliveryTime) > 0) {
    return Number(offer.deliveryTime);
  }
  const text = String(offer.deliveryTimeText || '').trim();
  if (!text) return null;
  const en = text.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const nums = en.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n) && n > 0) || [];
  if (!nums.length) return null;
  const minVal = Math.min(...nums);
  if (/ساعت/.test(text)) return minVal * 60;
  return minVal;
}

function encodeSingleLocParam(addr) {
  const lat = Number(addr.lat);
  const lon = Number(addr.lon);
  const lbl = String(addr.name || addr.label || '').replace(/,/g, ' ').trim();
  return `${lat},${lon},${lbl}`;
}

function renderMultiAddrResults(rows, { mode = 'product', totalItems = 1 } = {}) {
  const box = $('multiAddrResults');
  if (!box) return;
  box.innerHTML = '';
  const available = rows.filter((r) => r.found && r.grandTotal !== null);
  if (!available.length) {
    box.innerHTML = `<div class="multi-addr-empty">در هیچ‌کدام از آدرس‌های ذخیره‌شده نتیجه مشابهی پیدا نشد.</div>`;
    return;
  }
  const fullMatches = mode === 'cart' ? available.filter((r) => r.covered === totalItems) : available;
  const pricePool = fullMatches.length ? fullMatches : available;
  const minTotal = Math.min(...pricePool.map((r) => r.grandTotal));
  const timedPool = pricePool.filter((r) => r.deliveryMin !== null && Number.isFinite(r.deliveryMin));
  const minTime = timedPool.length ? Math.min(...timedPool.map((r) => r.deliveryMin)) : null;

  const activeId = state.app?.address?.id;
  const sorted = [...rows].sort((a, b) => {
    if (a.found !== b.found) return a.found ? -1 : 1;
    if (mode === 'cart' && a.covered !== b.covered) return b.covered - a.covered;
    return (a.grandTotal ?? Infinity) - (b.grandTotal ?? Infinity);
  });

  for (const r of sorted) {
    const isCheapest = r.found && pricePool.includes(r) && r.grandTotal === minTotal;
    const isFastest = r.found && minTime !== null && r.deliveryMin === minTime && pricePool.includes(r);
    const isActive = r.addr.id === activeId;

    const card = document.createElement('div');
    card.className = `multi-addr-card${isCheapest ? ' is-best' : ''}${isActive ? ' is-active' : ''}`;

    const head = document.createElement('div');
    head.className = 'multi-addr-head';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'multi-addr-title-wrap';
    const displayName = addressShortLabel(r.addr);
    const street = addressStreetLabel(r.addr);
    titleWrap.innerHTML = `
      <div class="multi-addr-title">
        <span>${escapeHtml(displayName)}</span>
        ${isActive ? '<span class="address-name-badge">فعال</span>' : ''}
      </div>
      ${r.addr.name && street !== r.addr.name ? `<span class="multi-addr-street">${escapeHtml(street)}</span>` : ''}
    `;

    const badges = document.createElement('div');
    badges.className = 'multi-addr-badges';
    if (isCheapest) {
      badges.innerHTML += `<span class="multi-addr-badge cheapest">${icon('trendDown', 12)} ارزان‌ترین</span>`;
    }
    if (isFastest) {
      badges.innerHTML += `<span class="multi-addr-badge fastest">${icon('bolt', 12)} سریع‌ترین</span>`;
    }
    head.append(titleWrap, badges);
    card.appendChild(head);

    if (!r.found) {
      const empty = document.createElement('div');
      empty.className = 'multi-addr-sub';
      empty.textContent = r.error ? `خطا در استعلام: ${r.error}` : 'موجود نیست';
      card.appendChild(empty);
    } else {
      const meta = document.createElement('div');
      meta.className = 'multi-addr-meta';
      const parts = [];
      parts.push(`<span class="multi-addr-price">${fmt(r.grandTotal)} تومان</span>`);
      if (mode === 'cart') {
        parts.push(`<span class="multi-addr-sub">پوشش ${faNum(r.covered)} از ${faNum(totalItems)} کالا</span>`);
      }
      if (r.deliveryFee === 0) {
        parts.push(`<span class="multi-addr-sub">${icon('truck', 12)} ارسال رایگان</span>`);
      } else if (r.deliveryFee !== null && r.deliveryFee > 0) {
        parts.push(`<span class="multi-addr-sub">${icon('truck', 12)} ارسال ${fmt(r.deliveryFee)} تومان</span>`);
      } else {
        parts.push(`<span class="multi-addr-sub">${icon('truck', 12)} هزینه ارسال نامشخص</span>`);
      }
      if (r.deliveryTimeText) {
        parts.push(`<span class="multi-addr-sub">${icon('clock', 12)} ${escapeHtml(r.deliveryTimeText)}</span>`);
      } else if (r.deliveryMin !== null) {
        parts.push(`<span class="multi-addr-sub">${icon('clock', 12)} حدود ${faNum(r.deliveryMin)} دقیقه</span>`);
      }
      meta.innerHTML = parts.join('');
      card.appendChild(meta);

      const foot = document.createElement('div');
      foot.className = 'multi-addr-actions';
      const storeLine = document.createElement('span');
      storeLine.className = 'multi-addr-sub';
      if (mode === 'product') {
        const siteLabel = SITE_NAMES[r.site] || r.site || '';
        storeLine.textContent = `${siteLabel}${r.shop ? ` · ${r.shop}` : ''}${r.isAmazing ? ' · شگفت‌انگیز' : ''}`;
      } else {
        storeLine.textContent = `جمع کالاها: ${fmt(r.subtotal)} تومان${r.shopsLabel ? ` · ${r.shopsLabel}` : ''}`;
      }
      foot.appendChild(storeLine);

      if (!isActive) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'btn primary btn-sm';
        useBtn.textContent = 'انتخاب این آدرس';
        useBtn.addEventListener('click', () => {
          closeModal('multiAddrModal');
          closeModal('cartModal');
          selectAddress(r.addr.id);
        });
        foot.appendChild(useBtn);
      }
      card.appendChild(foot);
    }

    box.appendChild(card);
  }
}

async function compareProductAcrossAddresses(item) {
  const addresses = (state.app?.addresses || []).slice(0, 5);
  if (addresses.length < 2) {
    showToast('برای مقایسه، حداقل ۲ آدرس ذخیره کنید');
    openModal('addressModal');
    return;
  }
  const q = String(item?.title || '').trim();
  if (q.length < 2) return;

  $('multiAddrTitle').textContent = 'مقایسه سریع بین آدرس‌ها';
  $('multiAddrSubtitle').textContent = q;
  const statusEl = $('multiAddrStatus');
  statusEl.textContent = `در حال مقایسه قیمت و زمان ارسال در ${faNum(addresses.length)} آدرس…`;
  statusEl.classList.remove('hidden');
  $('multiAddrResults').innerHTML = '';
  openModal('multiAddrModal');

  const sites = sitesParam();
  const rows = await Promise.all(
    addresses.map(async (addr) => {
      try {
        const loc = encodeSingleLocParam(addr);
        const data = await api(`/api/search?q=${encodeURIComponent(q)}&locs=${encodeURIComponent(loc)}&sites=${encodeURIComponent(sites)}&sort=price&flat=1&page=1`);
        const offers = Array.isArray(data?.offers) ? data.offers : [];
        if (!offers.length) return { addr, found: false };
        const scored = offers
          .filter((o) => Number(o.final) > 0)
          .map((o) => {
            const fee = o.deliveryFee !== null && o.deliveryFee !== undefined && Number.isFinite(Number(o.deliveryFee)) ? Number(o.deliveryFee) : null;
            const dMin = parseDeliveryMinutesFromOffer(o);
            const grand = Number(o.final) + (fee ?? 0);
            return { offer: o, fee, dMin, grand };
          })
          .sort((a, b) => a.grand - b.grand);
        if (!scored.length) return { addr, found: false };
        const best = scored[0];
        return {
          addr,
          found: true,
          covered: 1,
          subtotal: Number(best.offer.final),
          deliveryFee: best.fee,
          grandTotal: best.grand,
          deliveryMin: best.dMin,
          deliveryTimeText: best.offer.deliveryTimeText || '',
          site: best.offer.site,
          shop: best.offer.shop || '',
          isAmazing: Boolean(best.offer.isAmazing),
        };
      } catch (err) {
        return { addr, found: false, error: err.message || 'خطا' };
      }
    }),
  );

  statusEl.textContent = `مقایسه در ${faNum(addresses.length)} آدرس تکمیل شد (جمع قیمت کالا + هزینه ارسال).`;
  renderMultiAddrResults(rows, { mode: 'product', totalItems: 1 });
}

async function compareCartAcrossAddresses() {
  const addresses = (state.app?.addresses || []).slice(0, 5);
  if (addresses.length < 2) {
    showToast('برای مقایسه، حداقل ۲ آدرس ذخیره کنید');
    return;
  }
  const pending = state.cart.filter((i) => !i.checked).slice(0, 5);
  if (!pending.length) {
    showToast('کالای خریداری‌نشده‌ای در سبد نیست');
    return;
  }

  $('multiAddrTitle').textContent = 'مقایسه سبد خرید بین آدرس‌ها';
  $('multiAddrSubtitle').textContent = `${faNum(pending.length)} کالا در ${faNum(addresses.length)} آدرس ذخیره‌شده`;
  const statusEl = $('multiAddrStatus');
  statusEl.textContent = 'در حال بررسی قیمت کالاها و هزینه ارسال در همه آدرس‌ها…';
  statusEl.classList.remove('hidden');
  $('multiAddrResults').innerHTML = '';
  openModal('multiAddrModal');

  const sites = sitesParam();
  const rows = await Promise.all(
    addresses.map(async (addr) => {
      try {
        const loc = encodeSingleLocParam(addr);
        const itemResults = await Promise.all(
          pending.map(async (item) => {
            const q = String(item.title || '').trim();
            if (q.length < 2) return null;
            const data = await api(`/api/search?q=${encodeURIComponent(q)}&locs=${encodeURIComponent(loc)}&sites=${encodeURIComponent(sites)}&sort=price&flat=1&page=1`);
            const offers = (data?.offers || []).filter((o) => Number(o.final) > 0);
            if (!offers.length) return null;
            offers.sort((a, b) => {
              const af = Number(a.final) + (a.deliveryFee !== null && a.deliveryFee !== undefined ? Number(a.deliveryFee) : 0);
              const bf = Number(b.final) + (b.deliveryFee !== null && b.deliveryFee !== undefined ? Number(b.deliveryFee) : 0);
              return af - bf;
            });
            return { qty: item.qty || 1, offer: offers[0] };
          }),
        );
        const matched = itemResults.filter(Boolean);
        if (!matched.length) return { addr, found: false, covered: 0 };

        let subtotal = 0;
        const shopFees = new Map();
        const shopNames = new Set();
        let maxTime = null;
        let maxTimeText = '';
        for (const m of matched) {
          subtotal += Number(m.offer.final) * m.qty;
          const shopKey = `${m.offer.site}|${m.offer.shop || ''}`;
          const fee = m.offer.deliveryFee !== null && m.offer.deliveryFee !== undefined && Number.isFinite(Number(m.offer.deliveryFee))
            ? Number(m.offer.deliveryFee)
            : null;
          if (fee !== null) {
            const prevFee = shopFees.get(shopKey);
            shopFees.set(shopKey, prevFee === undefined ? fee : Math.max(prevFee, fee));
          }
          shopNames.add(SITE_NAMES[m.offer.site] || m.offer.site);
          const dMin = parseDeliveryMinutesFromOffer(m.offer);
          if (dMin !== null && (maxTime === null || dMin > maxTime)) {
            maxTime = dMin;
            maxTimeText = m.offer.deliveryTimeText || '';
          }
        }
        const totalFee = shopFees.size ? [...shopFees.values()].reduce((s, v) => s + v, 0) : null;
        return {
          addr,
          found: true,
          covered: matched.length,
          subtotal,
          deliveryFee: totalFee,
          grandTotal: subtotal + (totalFee ?? 0),
          deliveryMin: maxTime,
          deliveryTimeText: maxTimeText,
          shopsLabel: [...shopNames].slice(0, 3).join('، '),
        };
      } catch (err) {
        return { addr, found: false, covered: 0, error: err.message || 'خطا' };
      }
    }),
  );

  statusEl.textContent = `بررسی سبد در ${faNum(addresses.length)} آدرس تکمیل شد (ارزان‌ترین ترکیب + هزینه ارسال فروشگاه‌ها).`;
  renderMultiAddrResults(rows, { mode: 'cart', totalItems: pending.length });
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
  const label = !addr ? 'آدرس ثبت نشده' : addressShortLabel(addr);
  if ($('sidebarAddressLabel')) $('sidebarAddressLabel').textContent = label;
  const favLen = state.favorites.length;
  const favDropCount = state.favorites.filter((f) => Boolean(favoriteDropInfo(f))).length;
  const pendingQty = state.cart.reduce((n, i) => n + (i.checked ? 0 : i.qty || 1), 0);
  if ($('sidebarFavCount')) {
    $('sidebarFavCount').textContent = favDropCount > 0 ? `${faNum(favLen)} ↓` : faNum(favLen);
    $('sidebarFavCount').classList.toggle('hidden', favLen <= 0);
    $('sidebarFavCount').classList.toggle('has-drop', favDropCount > 0);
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
      syncSearchPrefsUI();
      reloadCurrent();
    });
    label.innerHTML = `<span class="swatch"></span><span>${SITE_NAMES[key]}</span>`;
    label.prepend(cb);
    box.appendChild(label);
  }
}

function syncSearchPrefsUI() {
  const kb = $('kalabargChip');
  if (kb) {
    kb.classList.toggle('active', !!state.kalabargOnly);
    kb.setAttribute('aria-pressed', state.kalabargOnly ? 'true' : 'false');
    kb.classList.toggle('hidden', state.mode === 'stores');
  }
  const secBar = $('basalamSectionBar');
  if (secBar) {
    const showSec = state.mode === 'amazing' && state.selectedSites.has('basalam') && !state.kalabargOnly;
    secBar.classList.toggle('hidden', !showSec);
    secBar.querySelectorAll('[data-basalam-section]').forEach((btn) => {
      btn.classList.toggle('active', (btn.dataset.basalamSection || '') === (state.basalamSection || ''));
    });
  }
  const proCb = $('snappProToggle');
  if (proCb) proCb.checked = !!state.snappPro;
  const sfAllCb = $('snappFoodAllToggle');
  if (sfAllCb) sfAllCb.checked = !!state.snappFoodAll;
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
  const extraParts = [];
  if (state.snappPro) extraParts.push('isPro=1');
  if (state.snappFoodAll) extraParts.push('includeNoDiscount=1');
  if (state.kalabargOnly) extraParts.push('kalabarg=1');
  if (state.mode === 'amazing' && state.basalamSection) extraParts.push(`section=${encodeURIComponent(state.basalamSection)}`);
  const extraQuery = extraParts.length ? `&${extraParts.join('&')}` : '';
  if (state.mode === 'category' && state.category) {
    return `/api/category?id=${encodeURIComponent(state.category.id)}&sort=${sort}&sites=${sites}&page=${page}${qPart}${extraQuery}${freshPart}`;
  }
  if (state.mode === 'amazing') {
    return `/api/amazing?sort=${sort}&sites=${sites}&page=${page}${qPart}${extraQuery}${freshPart}`;
  }
  if (state.mode === 'search') {
    return `/api/search?q=${encodeURIComponent(state.query || '')}&sort=${sort}&sites=${sites}&page=${page}${provinceLocsParam()}${extraQuery}${freshPart}`;
  }
  return `/api/deals?sort=${sort}&sites=${sites}&page=${page}${qPart}${extraQuery}${freshPart}`;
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
    state.snappPro ? 'pro' : '',
    state.snappFoodAll ? 'sfall' : '',
    state.kalabargOnly ? 'kb' : '',
    mode === 'amazing' ? state.basalamSection || '' : '',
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

let latestUpdateInfo = null;

function setUpdateIndicators(hasUpdate, label = 'بررسی نسخه جدید') {
  const sidebarBtn = $('sidebarUpdateBtn');
  const sidebarLabel = $('sidebarUpdateLabel');
  const sidebarDot = $('sidebarUpdateDot');
  const menuDot = $('sidebarUpdateMenuDot');
  const headerDot = $('headerUpdateDot');
  const headerBtn = $('headerUpdateBtn');
  if (sidebarBtn) sidebarBtn.classList.toggle('has-update', !!hasUpdate);
  if (sidebarLabel) sidebarLabel.textContent = label;
  if (sidebarDot) sidebarDot.hidden = !hasUpdate;
  if (menuDot) menuDot.hidden = !hasUpdate;
  if (headerDot) headerDot.hidden = !hasUpdate;
  if (headerBtn) {
    headerBtn.title = hasUpdate ? label : 'بررسی نسخه جدید';
    headerBtn.setAttribute('aria-label', hasUpdate ? label : 'بررسی نسخه جدید');
  }
}

function setUpdateStatus(text, type = 'info', html = null) {
  for (const id of ['updateCheckStatus', 'sidebarUpdateStatus']) {
    const statusBox = $(id);
    if (!statusBox) continue;
    statusBox.hidden = false;
    statusBox.className = `update-check-status ${type}${id === 'sidebarUpdateStatus' ? ' sidebar-update-status' : ''}`;
    if (html !== null) statusBox.innerHTML = html;
    else statusBox.textContent = text;
  }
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
  const btn = $('checkUpdateBtn');
  const sidebarBtn = $('sidebarUpdateBtn');
  const headerBtn = $('headerUpdateBtn');
  if (manual) {
    setUpdateStatus('در حال بررسی آخرین نسخه در گیت‌هاب…', 'info');
    if (btn) btn.disabled = true;
    if (sidebarBtn) sidebarBtn.disabled = true;
    if (headerBtn) headerBtn.disabled = true;
  }
  try {
    const res = await fetchUpdateInfo(manual);
    if (!res?.ok) {
      const msg = res?.message || 'بررسی نسخه جدید ناموفق بود.';
      if (manual) {
        setUpdateStatus(msg, 'error');
        showToast(msg);
      }
      return;
    }
    const localVer = currentAppVersion();
    const remoteVer = String(res.version || res.latestTag || '').replace(/^v/i, '');
    const isNewer = remoteVer && compareVersions(remoteVer, localVer) > 0;
    const downloadUrl = safeUrl(res.apkUrl || res.htmlUrl);
    if (isNewer) {
      const apkDirect = !!(canInstallApkInApp() && safeUrl(res.apkUrl));
      latestUpdateInfo = { version: remoteVer, url: downloadUrl, apkDirect };
      setUpdateIndicators(true, `دریافت نسخه ${faNum(remoteVer)}`);
      const actionLabel = apkDirect ? 'دریافت و نصب نسخه جدید' : `دانلود ${escapeHtml(res.apkName || 'نسخه جدید')}`;
      const html = `نسخه جدید <b>${escapeHtml(res.latestTag || remoteVer)}</b> در دسترس است (نسخه فعلی: ${escapeHtml(localVer)}).` +
        (downloadUrl
          ? `<br><a href="${escapeHtml(downloadUrl)}"${apkDirect ? ' data-apk-install="1"' : ' target="_blank" rel="noopener noreferrer"'}>${icon('download', 15)} ${actionLabel}</a>`
          : '');
      setUpdateStatus('', 'ok', html);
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
      if (manual) showToast(`نسخه جدید (${faNum(remoteVer)}) آماده دریافت است`);
    } else {
      latestUpdateInfo = null;
      setUpdateIndicators(false);
      if (manual) {
        const msg = `شما از آخرین نسخه برنامه (${faNum(localVer)}) استفاده می‌کنید.`;
        setUpdateStatus(msg, 'ok');
        showToast(msg);
      }
    }
  } catch (err) {
    const msg = err?.message || 'خطا در بررسی نسخه جدید.';
    if (manual) {
      setUpdateStatus(msg, 'error');
      showToast(msg);
    }
  } finally {
    if (manual) {
      if (btn) btn.disabled = false;
      if (sidebarBtn) sidebarBtn.disabled = false;
      if (headerBtn) headerBtn.disabled = false;
    }
  }
}

/* ---------- Web/PWA update prompt ---------- */

function showWebUpdateBanner() {
  const banner = $('updateBanner');
  const bannerText = $('updateBannerText');
  const reloadBtn = $('webUpdateReloadBtn');
  const downloadLink = $('updateBannerLink');
  if (!banner || !bannerText) return;
  setUpdateIndicators(true, 'به‌روزرسانی وب');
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
      iconStyle: currentIconStyle(),
      surfaceStyle: currentSurfaceStyle(),
      viewMode: state.viewMode,
      sort: state.sort,
      selectedSites: [...state.selectedSites],
      snappPro: Boolean(state.snappPro),
      snappFoodAll: Boolean(state.snappFoodAll),
      discountAlerts: loadAlertConfig(),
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
    if (settings.iconStyle) {
      applyIconStyle(settings.iconStyle);
    }
    if (settings.surfaceStyle) {
      applySurfaceStyle(settings.surfaceStyle);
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
    if (typeof settings.snappPro === 'boolean') {
      state.snappPro = settings.snappPro;
      saveJson(SNAPP_PRO_KEY, state.snappPro);
    }
    if (typeof settings.snappFoodAll === 'boolean') {
      state.snappFoodAll = settings.snappFoodAll;
      saveJson(SNAPP_FOOD_ALL_KEY, state.snappFoodAll);
    }
    if (settings.discountAlerts && typeof settings.discountAlerts === 'object') {
      saveAlertConfig(settings.discountAlerts);
      renderAlertSettings();
    }
    syncSearchPrefsUI();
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
    chip.hidden = false;
    chip.innerHTML = `
      <button type="button" class="clipboard-chip-btn">
        ${icon('clipboard', 15)}
        <span>جستجوی کپی‌شده: «${escapeHtml(raw)}»</span>
      </button>
      <button type="button" class="notice-close" aria-label="بستن">${icon('close', 14)}</button>
    `;
    chip.querySelector('.clipboard-chip-btn')?.addEventListener('click', () => {
      chip.hidden = true;
      $('searchInput').value = raw;
      $('clearSearchBtn').classList.remove('hidden');
      doSearch(raw);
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
  syncSearchPrefsUI();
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
    state.offlineMode = false;
    updateOfflineBanner();
  } catch (err) {
    if (seq !== state.reqSeq) return;
    if (cached) {
      // Keep cached results visible and warn user instead of wiping the screen
      state.offlineMode = true;
      setCacheChip('آخرین نسخه ذخیره‌شده (آفلاین)');
      setNotice(`به‌روزرسانی قیمت‌ها انجام نشد: ${err.message}`, 'info');
      updateOfflineBanner();
    } else if (loadOfflineDealsMode(query, { auto: true })) {
      setNotice(`اتصال برقرار نشد (${err.message}) — نمایش تخفیف‌های کش آفلاین`, 'info');
    } else {
      setCacheChip('');
      $('results').innerHTML = `<div class="empty"><b>خطا در دریافت اطلاعات</b>${escapeHtml(err.message)}</div>`;
      state.shownCount = 0;
      setNotice(err.message, 'error');
      updateOfflineBanner();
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
  if (!navigator.onLine && readOfflineDealsSnapshot()?.groups?.length) {
    loadOfflineDealsMode(q);
    return;
  }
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

const SMART_CATEGORY_RULES = [
  { id: 'drinks', title: 'نوشیدنی و نوشابه', keys: ['نوشابه', 'دلستر', 'ماءالشعیر', 'ماء الشعیر', 'آبمیوه', 'آب میوه', 'آب معدنی', 'آب آشامیدنی', 'انرژی زا', 'شربت', 'نکتار', 'آیس تی', 'چای', 'قهوه', 'نسکافه', 'کاپوچینو', 'اسپرسو', 'هات چاکلت', 'دمنوش', 'لیموناد'] },
  { id: 'icecream', title: 'بستنی و دسر', keys: ['بستنی', 'دسر', 'ژله', 'پودینگ', 'تیرامیسو', 'کرم کارامل', 'فالوده'] },
  { id: 'dairy', title: 'لبنیات و خامه', keys: ['شیر ', 'شیرکم', 'شیرپر', 'شیرکاکائو', 'ماست', 'خامه', 'دوغ', 'کشک', 'پنیر', 'کره', 'سرشیر', 'مارگارین', 'لورپاک'] },
  { id: 'snacks', title: 'تنقلات و آجیل', keys: ['چیپس', 'پفک', 'اسنک', 'پاپ کورن', 'پاپکرن', 'تخمه', 'آجیل', 'پسته', 'بادام', 'گردو', 'فندق', 'کرانچی', 'کراکر', 'چوب شور', 'پف فیل', 'مغز'] },
  { id: 'sweets', title: 'شیرینی، کیک و شکلات', keys: ['کیک', 'بیسکویت', 'بیسکوئیت', 'ویفر', 'شکلات', 'کلوچه', 'شیرینی', 'کاکائو', 'تافی', 'آدامس', 'آبنبات', 'دراژه', 'پاستیل', 'کوکی', 'تی تاب', 'دونات', 'مافین'] },
  { id: 'protein', title: 'پروتئین، گوشت و مرغ', keys: ['گوشت', 'استیک', 'چرخ کرده', 'مرغ', 'جوجه', 'فیله', 'ماهی', 'میگو', 'تن ماهی', 'کنسرو ماهی', 'سوسیس', 'کالباس', 'کوکتل', 'ناگت', 'همبرگر', 'تخم مرغ', 'ژامبون', 'کباب'] },
  { id: 'breakfast', title: 'صبحانه', keys: ['عسل', 'مربا', 'حلواشکری', 'حلوا شکری', 'ارده', 'کرم کاکائو', 'نوتلا', 'شکلات صبحانه', 'کره بادام زمینی', 'کورن فلکس', 'غلات صبحانه'] },
  { id: 'bread_fast', title: 'نان و فست‌فود', keys: ['نان', 'تست', 'پیتزا', 'ساندویچ', 'پیراشکی', 'برگر', 'خمیر', 'باقالی', 'فلافل', 'پاستا آماده', 'سمبوسه'] },
  { id: 'staples', title: 'برنج، ماکارونی و حبوبات', keys: ['برنج', 'ماکارونی', 'اسپاگتی', 'پاستا', 'رشته', 'لازانیا', 'نودل', 'عدس', 'لوبیا', 'نخود', 'لپه', 'حبوبات', 'آرد', 'شکر', 'قند', 'بلغور', 'جو دوسر'] },
  { id: 'condiments', title: 'روغن، سس و چاشنی', keys: ['روغن', 'سس', 'مایونز', 'کچاپ', 'رب ', 'سرکه', 'آبلیمو', 'آبغوره', 'ادویه', 'زردچوبه', 'فلفل', 'نمک', 'زعفران', 'خیارشور', 'زیتون', 'ترشی', 'کنسرو', 'کمپوت'] },
  { id: 'produce', title: 'میوه و سبزیجات', keys: ['سیب ', 'سیب زمینی', 'موز', 'پرتقال', 'گوجه', 'خیار', 'پیاز', 'هویج', 'کاهو', 'سبزی', 'قارچ', 'لیمو', 'توت فرنگی', 'انار', 'هندوانه', 'کیوی', 'انگور', 'نارنگی', 'آلو', 'کدو', 'بادمجان'] },
  { id: 'cleaning', title: 'شوینده و نظافت', keys: ['مایع ظرف', 'مایع لباس', 'پودر لباس', 'پودر ماشین', 'نرم کننده', 'سفیدکننده', 'وایتکس', 'جرم گیر', 'شیشه پاک', 'اسکاج', 'کیسه زباله', 'کیسه فریزر', 'قرص ظرف', 'لکه بر', 'دستمال کاغذی', 'دستمال حوله', 'دستمال سفره', 'دستمال توالت'] },
  { id: 'hygiene', title: 'بهداشتی و مراقبتی', keys: ['شامپو', 'صابون', 'خمیردندان', 'خمیر دندان', 'مسواک', 'دئودورانت', 'مام', 'لوسیون', 'کرم مرطوب', 'ژل شستشو', 'دستمال مرطوب', 'نوار بهداشتی', 'پوشک', 'ضدآفتاب', 'مایع دست'] },
];

function classifyProductSmart(title) {
  const norm = ` ${String(title || '')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()} `;
  for (const rule of SMART_CATEGORY_RULES) {
    if (rule.keys.some((k) => norm.includes(k))) {
      return { id: rule.id, title: rule.title };
    }
  }
  return { id: 'other', title: 'سایر کالاها' };
}

function groupInfoForGroup(g, mode) {
  if (mode === 'shop') {
    const site = g.best?.site || '';
    const sName = SITE_NAMES[site] || site || 'فروشگاه';
    const shop = String(g.best?.shop || '').trim();
    const id = `shop:${site}:${shop || sName}`;
    const title = shop && shop !== sName ? `${sName} · ${shop}` : sName;
    return { id, title };
  }
  const cat = classifyProductSmart(g.title || g.best?.title || '');
  return { id: `smart:${cat.id}`, title: cat.title };
}

function syncGroupModeUI() {
  const bar = $('groupModeBar');
  const chips = $('groupQuickChips');
  if (!bar) return;
  const show = state.mode !== 'stores' && state.loadedGroups.length > 0;
  bar.classList.toggle('hidden', !show);
  bar.querySelectorAll('[data-group-mode]').forEach((btn) => {
    const active = btn.dataset.groupMode === state.groupMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  if (chips) {
    chips.classList.toggle('hidden', !show || state.groupMode === 'none');
  }
}

function renderGroupedDOM() {
  const box = $('results');
  if (!box) return;
  box.innerHTML = '';
  const groups = state.loadedGroups || [];
  if (!groups.length) {
    box.classList.remove('is-grouped');
    box.innerHTML = `<div class="empty"><b>چیزی پیدا نشد</b>عبارت دیگری امتحان کنید یا فروشگاه‌های بیشتری را فعال کنید.</div>`;
    syncGroupModeUI();
    return;
  }

  if (state.groupMode === 'none') {
    box.classList.remove('is-grouped');
    for (const g of groups) {
      box.appendChild(renderCard(g));
    }
    syncGroupModeUI();
    return;
  }

  box.classList.add('is-grouped');
  const buckets = new Map();
  for (const g of groups) {
    const info = groupInfoForGroup(g, state.groupMode);
    let b = buckets.get(info.id);
    if (!b) {
      b = { id: info.id, title: info.title, items: [], maxDiscount: 0 };
      buckets.set(info.id, b);
    }
    b.items.push(g);
    const disc = Number(g.best?.discountPct || 0);
    if (disc > b.maxDiscount) b.maxDiscount = disc;
  }

  const ordered = [...buckets.values()].sort((a, b) => b.items.length - a.items.length || b.maxDiscount - a.maxDiscount);
  if (state.groupFocus && !buckets.has(state.groupFocus)) state.groupFocus = '';

  // Render quick jump chips
  const chipsEl = $('groupQuickChips');
  if (chipsEl) {
    chipsEl.innerHTML = '';
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = `group-jump-chip${!state.groupFocus ? ' active' : ''}`;
    allChip.innerHTML = `<span>همه</span><span class="gj-count">${faNum(ordered.length)}</span>`;
    allChip.addEventListener('click', () => {
      state.groupFocus = '';
      renderGroupedDOM();
      applyFilters();
    });
    chipsEl.appendChild(allChip);

    for (const b of ordered) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `group-jump-chip${state.groupFocus === b.id ? ' active' : ''}`;
      chip.innerHTML = `<span>${escapeHtml(b.title)}</span><span class="gj-count">${faNum(b.items.length)}</span>`;
      chip.addEventListener('click', () => {
        state.groupFocus = state.groupFocus === b.id ? '' : b.id;
        renderGroupedDOM();
        applyFilters();
      });
      chipsEl.appendChild(chip);
    }
  }

  for (const b of ordered) {
    if (state.groupFocus && state.groupFocus !== b.id) continue;
    const sec = document.createElement('section');
    sec.className = 'group-section';
    sec.dataset.groupId = b.id;

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'group-section-head';
    head.innerHTML = `
      <span class="group-section-head-main">
        <span class="group-section-title">${escapeHtml(b.title)}</span>
        <span class="group-section-count">${faNum(b.items.length)} کالا</span>
        ${b.maxDiscount > 0 ? `<span class="group-section-best">تا ${faNum(b.maxDiscount)}٪ تخفیف</span>` : ''}
      </span>
      <span class="group-section-chev">${icon('chevronDown', 16)}</span>
    `;
    head.addEventListener('click', () => {
      sec.classList.toggle('collapsed');
    });

    const grid = document.createElement('div');
    grid.className = 'group-section-grid';
    for (const g of b.items) {
      grid.appendChild(renderCard(g));
    }

    sec.append(head, grid);
    box.appendChild(sec);
  }
  syncGroupModeUI();
}

function appendGroups(groups) {
  const box = $('results');
  let added = 0;
  recordPriceSnapshots(groups);
  const newOnes = [];
  for (const g of groups) {
    const key = groupKey(g);
    if (state.seenKeys.has(key)) continue;
    state.seenKeys.add(key);
    state.loadedGroups.push(g);
    newOnes.push(g);
    added++;
  }
  state.shownCount += added;
  if (added > 0) {
    if (state.groupMode === 'none') {
      box.classList.remove('is-grouped');
      for (const g of newOnes) box.appendChild(renderCard(g));
      syncGroupModeUI();
    } else {
      renderGroupedDOM();
    }
  }
  return added;
}

function renderResults(data, opts = {}) {
  const box = $('results');
  box.innerHTML = '';
  state.seenKeys = new Set();
  state.loadedGroups = [];
  state.groupFocus = '';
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
    box.classList.remove('is-grouped');
    box.innerHTML = `<div class="empty"><b>چیزی پیدا نشد</b>عبارت دیگری امتحان کنید یا فروشگاه‌های بیشتری را فعال کنید.</div>`;
    syncGroupModeUI();
  }
  applyFilters();
  if (!opts.fromCache) {
    if (Array.isArray(data.groups) && data.groups.length && state.mode !== 'stores') {
      saveOfflineDealsSnapshot(data);
    }
    if (state.mode === 'deals' && Array.isArray(data.groups) && data.groups.length) {
      const widgetOffers = [];
      for (const g of data.groups) {
        if (Array.isArray(g?.offers)) widgetOffers.push(...g.offers);
      }
      if (widgetOffers.length) pushDealsToNativeWidget(widgetOffers);
    }
    prefetchNext();
  }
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
  state.loadedGroups = [];
  syncGroupModeUI();
  $('results')?.classList.remove('is-grouped');
  renderCategories();
  syncSearchPrefsUI();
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
  $('results')?.classList.toggle('stores-view', state.mode === 'stores');
  const input = $('storeFilterInput');
  if (input && document.activeElement !== input && input.value !== state.storeFilterText) {
    input.value = state.storeFilterText;
  }
  const openChip = $('storeOpenOnlyChip');
  if (openChip) {
    openChip.classList.toggle('active', !!state.storeOpenOnly);
    openChip.setAttribute('aria-pressed', state.storeOpenOnly ? 'true' : 'false');
  }
  const sortSel = $('storeSortSelect');
  if (sortSel && sortSel.value !== (state.storeSort || 'default')) {
    sortSel.value = state.storeSort || 'default';
  }
}

function storeScopedLocations(store) {
  return (store.locations || []).filter((l) => state.storeFilter === 'all' || l.addressId === state.storeFilter);
}

function storeSortMetric(store, mode) {
  const locs = storeScopedLocations(store);
  if (mode === 'rating') {
    const r = Number(store.rating);
    return Number.isFinite(r) && r > 0 ? r : -Infinity;
  }
  if (mode === 'discount_desc') {
    let best = Number(store.maxDiscountPct || store.discountPct || 0);
    for (const l of locs) {
      const v = Number(l.maxDiscountPct || 0);
      if (v > best) best = v;
    }
    return best > 0 ? best : -Infinity;
  }
  if (mode === 'coupons') {
    let best = Number(store.couponCount || (Array.isArray(store.coupons) ? store.coupons.length : 0) || 0);
    for (const l of locs) {
      const v = Number(l.couponCount || (Array.isArray(l.coupons) ? l.coupons.length : 0) || 0);
      if (v > best) best = v;
    }
    return best;
  }
  const field = mode === 'distance' ? 'distanceKm' : mode === 'delivery' ? 'deliveryFee' : mode === 'time' ? 'deliveryTime' : '';
  if (!field) return Infinity;
  let best = Infinity;
  for (const l of locs) {
    if (l[field] === null || l[field] === undefined || l[field] === '') continue;
    const v = Number(l[field]);
    if (Number.isFinite(v) && v >= 0 && v < best) best = v;
  }
  return best;
}

function sortStores(stores) {
  const mode = state.storeSort || 'default';
  if (mode === 'default' || stores.length < 2) return stores;
  return [...stores].sort((a, b) => {
    const aOpen = storeScopedLocations(a).some((l) => l.open !== false);
    const bOpen = storeScopedLocations(b).some((l) => l.open !== false);
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    const av = storeSortMetric(a, mode);
    const bv = storeSortMetric(b, mode);
    if (mode === 'rating' || mode === 'discount_desc' || mode === 'coupons') return bv - av;
    return av - bv;
  });
}

function storeMatchesFilters(store) {
  const scopedLocs = storeScopedLocations(store);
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

function cleanStoreSubtitle(raw) {
  if (!raw) return '';
  const junk = /^(fixme|todo|tbd|n\/a|none|null|undefined|-+|\.+)$/i;
  const seen = new Set();
  const parts = [];
  for (const part of String(raw).split(/[·|•]+/)) {
    const clean = part.trim();
    if (!clean || junk.test(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(clean);
  }
  return parts.join(' · ');
}

function renderStores(data, opts = {}) {
  const box = $('results');
  box.innerHTML = '';
  box.classList.add('stores-view');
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

  const stores = sortStores((data.stores || []).filter(storeMatchesFilters));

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
  if (store.isPro) parts.push('<span class="cond-chip pro">فروشگاه پرو</span>');
  if (store.online) parts.push('<span class="cond-chip note">آنلاین</span>');
  top.innerHTML = parts.join('');
  info.appendChild(top);

  const title = document.createElement('h3');
  title.className = 'store-title';
  title.textContent = store.title;
  info.appendChild(title);

  const cleanSub = cleanStoreSubtitle(store.subtitle);
  if (cleanSub) {
    const sub = document.createElement('div');
    sub.className = 'store-sub';
    sub.textContent = cleanSub;
    info.appendChild(sub);
  }
  if (store.labels?.length) {
    const cleanLabels = [...new Set(store.labels.map((l) => String(l || '').trim()).filter(Boolean))];
    if (cleanLabels.length) {
      const labels = document.createElement('div');
      labels.className = 'store-labels';
      labels.innerHTML = cleanLabels.map((l) => `<span class="store-label-chip">${escapeHtml(l)}</span>`).join('');
      info.appendChild(labels);
    }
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
      na.className = 'store-addr-na';
      na.textContent = 'در این آدرس سرویس نمی‌دهد';
      row.appendChild(na);
    } else {
      const cond = document.createElement('div');
      cond.className = 'store-cond';
      const chips = [];
      const isOpen = loc.open !== false;
      chips.push(`<span class="cond-chip ${isOpen ? 'ok' : 'warn'}">${isOpen ? 'باز است' : loc.preorder ? 'پیش‌سفارش' : 'بسته است'}</span>`);
      if (!isOpen && loc.reopeningTime) chips.push(`<span class="cond-chip note">بازگشایی ${escapeHtml(loc.reopeningTime)}</span>`);
      const maxDisc = Math.max(Number(loc.maxDiscountPct) || 0, Number(store.maxDiscountPct) || 0);
      if (maxDisc > 0) chips.push(`<span class="cond-chip disc">تا ${faNum(maxDisc)}٪ تخفیف</span>`);
      const couponCount = Math.max(Number(loc.couponCount) || 0, Array.isArray(loc.coupons) ? loc.coupons.length : 0);
      if (couponCount > 0) chips.push(`<span class="cond-chip coupon">${icon('tag', 11)} ${faNum(couponCount)} کوپن فعال</span>`);
      else if (loc.bestCoupon) chips.push(`<span class="cond-chip coupon">${icon('tag', 11)} ${escapeHtml(loc.bestCoupon)}</span>`);
      if (loc.deliveryFee === 0) chips.push('<span class="cond-chip free">ارسال رایگان</span>');
      else if (loc.deliveryFee != null) chips.push(`<span class="cond-chip">${icon('truck', 12)} ارسال ${fmt(loc.deliveryFee)} تومان</span>`);
      if (Number(loc.deliveryDiscount) > 0) chips.push(`<span class="cond-chip free">تخفیف پیک ${fmt(loc.deliveryDiscount)}</span>`);
      if (loc.deliveryTimeText) chips.push(`<span class="cond-chip">${icon('clock', 12)} ${escapeHtml(loc.deliveryTimeText)}</span>`);
      else if (loc.deliveryTime) chips.push(`<span class="cond-chip">${icon('clock', 12)} حدود ${faNum(loc.deliveryTime)} دقیقه</span>`);
      if (loc.minOrder) chips.push(`<span class="cond-chip">حداقل ${fmt(loc.minOrder)} تومان</span>`);
      if (loc.distanceKm != null) chips.push(`<span class="cond-chip">فاصله ${faNum(Number(loc.distanceKm).toLocaleString('fa-IR', { maximumFractionDigits: 1 }))} کیلومتر</span>`);
      if (loc.serviceFee) chips.push(`<span class="cond-chip">سرویس ${fmt(loc.serviceFee)} تومان</span>`);
      if (loc.packagingFee) chips.push(`<span class="cond-chip">بسته‌بندی ${fmt(loc.packagingFee)} تومان</span>`);
      if (loc.statusMessage) chips.push(`<span class="cond-chip note">${escapeHtml(loc.statusMessage)}</span>`);
      if (loc.note && loc.note !== loc.bestCoupon) chips.push(`<span class="cond-chip note">${escapeHtml(loc.note)}</span>`);
      cond.innerHTML = chips.join('');
      row.appendChild(cond);
    }
    addrRows.appendChild(row);
  }
  card.appendChild(addrRows);

  const actions = document.createElement('div');
  const siteUrl = safeUrl(store.url);
  actions.className = `store-card-actions${siteUrl ? '' : ' single'}`;
  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className = 'btn primary btn-sm';
  viewBtn.innerHTML = `${icon('store', 14)}<span>مشاهده کالاها</span>`;
  viewBtn.addEventListener('click', () => openStoreModal(store, preferredStoreAddress(store)));
  actions.appendChild(viewBtn);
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

function syncStoreModalToolbar(v) {
  const dChip = $('storeModalDiscountChip');
  if (dChip) {
    dChip.classList.toggle('active', !!v?.filterDiscounted);
    dChip.setAttribute('aria-pressed', v?.filterDiscounted ? 'true' : 'false');
  }
  const aChip = $('storeModalAmazingChip');
  if (aChip) {
    aChip.classList.toggle('active', !!v?.filterAmazing);
    aChip.setAttribute('aria-pressed', v?.filterAmazing ? 'true' : 'false');
  }
  const sChip = $('storeModalInStockChip');
  if (sChip) {
    sChip.classList.toggle('active', !!v?.filterInStock);
    sChip.setAttribute('aria-pressed', v?.filterInStock ? 'true' : 'false');
  }
  const sortSel = $('storeModalSort');
  if (sortSel) sortSel.value = v?.sort || 'default';
}

function openStoreModal(store, addressId) {
  const loc = (store.locations || []).find((l) => l.addressId === addressId) || (store.locations || [])[0];
  state.storeView = {
    store,
    addressId: addressId || loc?.addressId || '',
    addressLabel: loc?.addressLabel || '',
    query: '',
    localFilter: '',
    filterDiscounted: false,
    filterAmazing: false,
    filterInStock: false,
    sort: 'default',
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
  if ($('storeModalCount')) $('storeModalCount').textContent = '';
  syncStoreModalToolbar(state.storeView);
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
      v.localFilter = '';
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
  const countEl = $('storeModalCount');
  box.innerHTML = '';
  syncStoreModalToolbar(v);
  if (!v.products.length) {
    if (countEl) countEl.textContent = '';
    box.innerHTML = `<div class="store-empty">کالایی برای نمایش پیدا نشد${v.query ? ' — عبارت دیگری را امتحان کنید' : ''}.</div>`;
    $('storeMoreBtn').classList.add('hidden');
    return;
  }
  const lf = normalizeStoreQuery(v.localFilter || '');
  let items = v.products.filter((o) => {
    if (v.filterDiscounted && !(Number(o.discountPct || 0) > 0)) return false;
    if (v.filterAmazing && !o.isAmazing) return false;
    if (v.filterInStock && o.inStock === false) return false;
    if (lf && !normalizeStoreQuery(o.title || '').includes(lf)) return false;
    return true;
  });
  if (v.sort === 'price_asc') items = [...items].sort((a, b) => Number(a.final || 0) - Number(b.final || 0));
  else if (v.sort === 'price_desc') items = [...items].sort((a, b) => Number(b.final || 0) - Number(a.final || 0));
  else if (v.sort === 'discount') items = [...items].sort((a, b) => Number(b.discountPct || 0) - Number(a.discountPct || 0));

  if (countEl) {
    countEl.textContent = items.length === v.products.length
      ? `${faNum(v.products.length)} کالا`
      : `${faNum(items.length)} از ${faNum(v.products.length)} کالا`;
  }
  if (!items.length) {
    box.innerHTML = `<div class="store-empty">با فیلترهای فعلی کالایی نمایش داده نمی‌شود — فیلترها را تغییر دهید.</div>`;
    $('storeMoreBtn').classList.toggle('hidden', !v.hasMore);
    return;
  }
  for (const o of items) {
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
    if (o.isAmazing) {
      title.innerHTML = `<span class="amazing-mark" title="شگفت‌انگیز" aria-label="شگفت‌انگیز">${icon('bolt', 11)}</span>${escapeHtml(o.title || '')}`;
    } else {
      title.textContent = o.title || '';
    }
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

function openCompareOffersModal(group) {
  const titleEl = $('compareOffersTitle');
  const headEl = $('compareOffersHead');
  const listEl = $('compareOffersList');
  if (!headEl || !listEl || !group) return;

  const offers = [...(group.offers || [])].sort((a, b) => Number(a.final || 0) - Number(b.final || 0));
  const bestOffer = group.best || offers[0];
  const minFinal = offers.length ? Number(offers[0].final || 0) : 0;
  const siteCount = new Set(offers.map((o) => o.site).filter(Boolean)).size;

  if (titleEl) titleEl.textContent = `مقایسه ${faNum(offers.length)} پیشنهاد`;

  const thumbUrl = optimizeImageUrl(group.image || bestOffer?.image);
  headEl.innerHTML = '';
  const thumbWrap = document.createElement('div');
  thumbWrap.className = 'compare-offers-thumb';
  if (thumbUrl) {
    const img = document.createElement('img');
    img.src = thumbUrl;
    img.alt = group.title || '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.remove();
      thumbWrap.innerHTML = icon('imageOff', 22);
    });
    thumbWrap.appendChild(img);
  } else {
    thumbWrap.innerHTML = icon('imageOff', 22);
  }
  const headInfo = document.createElement('div');
  headInfo.className = 'compare-offers-head-info';
  const dpScore = Number(group.doubleProfitScore ?? bestOffer?.doubleProfitScore);
  const dpTier = group.doubleProfitTier || bestOffer?.doubleProfitTier || 'normal';
  const dpChip = Number.isFinite(dpScore) && dpScore > 0
    ? ` <span class="double-profit-badge ${escapeHtml(dpTier)}">${icon('sparkles', 11)} دبل سود ${faNum(Math.round(dpScore))}</span>`
    : '';
  headInfo.innerHTML = `
    <div class="compare-offers-product">${escapeHtml(group.title || '')}</div>
    <div class="compare-offers-summary">${faNum(offers.length)} پیشنهاد${siteCount > 1 ? ` از ${faNum(siteCount)} سایت` : ''}${minFinal > 0 ? ` · از ${fmt(minFinal)} تومان` : ''}${dpChip}</div>
  `;
  headEl.append(thumbWrap, headInfo);

  const histEl = $('compareOffersHistory');
  if (histEl) {
    const histKey = group.canonicalKey || groupKey(group);
    const summary = buildPriceHistorySummary(histKey, bestOffer?.final || 0);
    if (summary) {
      histEl.innerHTML = renderPriceHistoryPanelHtml(summary, 'نمودار و آمار تاریخچه قیمت');
      histEl.classList.remove('hidden');
    } else {
      histEl.innerHTML = '';
      histEl.classList.add('hidden');
    }
  }

  listEl.innerHTML = '';
  for (const o of offers) {
    const row = document.createElement('div');
    const isBest = o === bestOffer;
    const isCheap = Number(o.final || 0) === minFinal && offers.length > 1;
    row.className = `compare-offer-row${isBest ? ' is-best' : ''}`;

    const top = document.createElement('div');
    top.className = 'compare-offer-top';
    const badges = [];
    if (isBest) badges.push('<span class="compare-offer-badge best">بهترین تخفیف</span>');
    if (isCheap && !isBest) badges.push('<span class="compare-offer-badge cheap">ارزان‌ترین</span>');
    else if (isCheap && isBest) badges.push('<span class="compare-offer-badge cheap">ارزان‌ترین</span>');
    top.innerHTML = `
      <span class="other-site ${escapeHtml(o.site || '')}">${escapeHtml(SITE_NAMES[o.site] || o.site || '')}</span>
      <span class="compare-offer-shop">${escapeHtml(o.shop || '')}</span>
      <div class="compare-offer-badges">${badges.join('')}</div>
    `;

    const meta = document.createElement('div');
    meta.className = 'compare-offer-meta';
    const mParts = [];
    if (state.multiAddress && o.addressLabel) {
      mParts.push(`<span>${icon('pin', 12)} ${escapeHtml(o.addressLabel)}</span>`);
    }
    if (o.deliveryFee === 0) {
      mParts.push(`<span class="free">${icon('truck', 12)} ارسال رایگان</span>`);
    } else if (o.deliveryFee > 0) {
      mParts.push(`<span>${icon('truck', 12)} ارسال ${fmt(o.deliveryFee)} تومان</span>`);
    }
    if (o.deliveryTimeText) {
      mParts.push(`<span>${icon('clock', 12)} ${escapeHtml(o.deliveryTimeText)}</span>`);
    } else if (o.deliveryTime) {
      mParts.push(`<span>${icon('clock', 12)} حدود ${faNum(o.deliveryTime)} دقیقه</span>`);
    }
    if (mParts.length) meta.innerHTML = mParts.join('');

    const bottom = document.createElement('div');
    bottom.className = 'compare-offer-bottom';
    const priceWrap = document.createElement('div');
    priceWrap.className = 'compare-offer-price-wrap';
    priceWrap.innerHTML = `
      <span class="compare-offer-price">${fmt(o.final)} <small>تومان</small></span>
      ${o.old ? `<span class="compare-offer-old">${fmt(o.old)}</span>` : ''}
      ${o.discountPct > 0 ? `<span class="compare-offer-pct">${faNum(o.discountPct)}٪</span>` : ''}
      ${Number(o.discountPct) >= 65 ? `<span class="expiry-hint-note">تاریخ انقضا را چک کنید</span>` : ''}
    `;

    const oUrl = safeUrl(o.url);
    const link = document.createElement(oUrl ? 'a' : 'span');
    link.className = `btn ${oUrl ? 'primary' : 'ghost'} btn-sm compare-offer-link`;
    link.innerHTML = `<span>مشاهده</span>${icon('external', 13)}`;
    if (oUrl) {
      link.href = oUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.addEventListener('click', (e) => {
        if (isNativeAndroid()) {
          e.preventDefault();
          openExternal(oUrl);
        }
      });
    } else {
      link.setAttribute('aria-disabled', 'true');
    }

    bottom.append(priceWrap, link);
    row.append(top);
    if (mParts.length) row.append(meta);
    row.append(bottom);
    listEl.appendChild(row);
  }

  openModal('compareOffersModal');
}

function renderCard(group) {
  const best = group.best;
  const item = itemFromGroup(group);
  const card = document.createElement('article');
  card.className = 'card';
  card.dataset.key = groupKey(group);
  card.dataset.itemId = item.id || '';
  card.dataset.discount = String(best.discountPct || 0);
  card.dataset.price = String(best.final || 0);
  card.dataset.distance = best.distanceKm !== null && best.distanceKm !== undefined ? String(best.distanceKm) : '';
  card.dataset.real = group.realDiscount === false ? '0' : '1';
  card.dataset.freeDelivery = best.deliveryFee === 0 ? '1' : '0';
  card.dataset.amazing = best.isAmazing ? '1' : '0';
  card.dataset.doubleProfit = String(group.doubleProfitScore ?? best.doubleProfitScore ?? 0);
  card.dataset.hasCoupon = (Array.isArray(best.coupons) && best.coupons.length > 0) || Boolean(best.bestCoupon) || Number(best.deliveryDiscount) > 0 ? '1' : '0';
  card.dataset.remaining = best.remainingStock !== null && best.remainingStock !== undefined && Number.isFinite(Number(best.remainingStock)) ? String(best.remainingStock) : '';
  card.dataset.hasUnitPrice = group.unitPrice?.pricePerUnit ? '1' : '0';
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

  const statusBadges = document.createElement('div');
  statusBadges.className = 'thumb-status-badges';
  statusBadges.dataset.statusId = item.id || '';
  const statusHtml = cardStatusBadgesMarkup(item.id);
  statusBadges.innerHTML = statusHtml;
  statusBadges.classList.toggle('hidden', !statusHtml);
  thumb.appendChild(statusBadges);
  card.appendChild(thumb);

  // Body
  const body = document.createElement('div');
  body.className = 'card-body';

  const kicker = document.createElement('div');
  kicker.className = 'card-kicker';
  const kParts = [`<span class="store-label">${escapeHtml(SITE_NAMES[best.site] || best.site)}</span>`];
  if (best.shop) kParts.push(`<span class="kicker-sep" aria-hidden="true">·</span><span class="kicker-shop" title="${escapeHtml(best.shop)}">${escapeHtml(best.shop)}</span>`);
  if (group.shopCount > 1) kParts.push(`<span class="kicker-sep" aria-hidden="true">·</span><span class="kicker-count has-multi">${faNum(group.shopCount)} پیشنهاد</span>`);
  kicker.innerHTML = kParts.join('');
  body.appendChild(kicker);

  const title = document.createElement('h3');
  title.className = 'card-title';
  if (best.isAmazing) {
    title.innerHTML = `<span class="amazing-mark" title="شگفت‌انگیز" aria-label="شگفت‌انگیز">${icon('bolt', 12)}</span>${escapeHtml(group.title)}`;
  } else {
    title.textContent = group.title;
  }
  body.appendChild(title);

  const metaStack = document.createElement('div');
  metaStack.className = 'card-meta-stack';

  if (state.multiAddress && best.addressLabel) {
    const addr = document.createElement('div');
    addr.className = 'card-meta-line';
    addr.innerHTML = `${icon('pin', 13)}<span>${escapeHtml(best.addressLabel)}</span>`;
    metaStack.appendChild(addr);
  }

  if ((best.deliveryFee !== null && best.deliveryFee !== undefined) || best.deliveryTime || best.deliveryTimeText) {
    const del = document.createElement('div');
    del.className = 'card-delivery';
    const dParts = [];
    if (best.deliveryFee === 0) dParts.push(`<span class="free">${icon('truck', 13)} ارسال رایگان</span>`);
    else if (best.deliveryFee > 0) dParts.push(`<span>${icon('truck', 13)} ارسال ${fmt(best.deliveryFee)} تومان</span>`);
    if (best.deliveryTimeText) dParts.push(`<span>${icon('clock', 13)} ${escapeHtml(best.deliveryTimeText)}</span>`);
    else if (best.deliveryTime) dParts.push(`<span>${icon('clock', 13)} حدود ${faNum(best.deliveryTime)} دقیقه</span>`);
    del.innerHTML = dParts.join('<span class="del-sep" aria-hidden="true">·</span>');
    metaStack.appendChild(del);
  }

  // Automatic unit price line
  if (group.unitPrice?.pricePerUnit) {
    const up = document.createElement('div');
    up.className = 'unit-price-line';
    up.innerHTML = `${icon('scale', 13)}<span>${escapeHtml(group.unitPrice.label)}: ${fmt(group.unitPrice.pricePerUnit)} تومان</span>`;
    metaStack.appendChild(up);
  }

  // v3.3.0 smart insight badges (double-profit, low stock, purchase cap, personalized, kalabarg, delivery discount, vendor city/rating)
  const smartBadges = [];
  const dpScore = Number(group.doubleProfitScore ?? best.doubleProfitScore);
  const dpTier = group.doubleProfitTier || best.doubleProfitTier || 'normal';
  const dpBd = group.doubleProfitBreakdown || best.doubleProfitBreakdown;
  if (Number.isFinite(dpScore) && dpScore > 0 && (dpScore >= 62 || state.sort === 'double_profit')) {
    const dpTitle = dpBd
      ? `امتیاز دبل سود: ${faNum(Math.round(dpScore))} از ۱۰۰ (تخفیف ${faNum(dpBd.discount)} · ارسال/هزینه مخفی ${faNum(dpBd.delivery)} · ارزش قیمت ${faNum(dpBd.value)} · فوریت ${faNum(dpBd.urgency)})`
      : `امتیاز دبل سود: ${faNum(Math.round(dpScore))} از ۱۰۰`;
    smartBadges.push(`<span class="double-profit-badge ${escapeHtml(dpTier)}" title="${escapeHtml(dpTitle)}">${icon('sparkles', 11)}دبل سود ${faNum(Math.round(dpScore))}</span>`);
  }
  if (best.isKalabarg) smartBadges.push('<span class="kalabarg-badge">کالابرگی</span>');
  if (best.isPersonalized) smartBadges.push('<span class="personalized-badge">پیشنهاد برای شما</span>');
  const rem = Number(best.remainingStock);
  if (Number.isFinite(rem) && rem > 0 && rem <= 10) {
    smartBadges.push(`<span class="stock-urgency-badge">فقط ${faNum(Math.floor(rem))} عدد مانده</span>`);
  }
  const lim = Number(best.orderLimit);
  if (Number.isFinite(lim) && lim > 0) {
    smartBadges.push(`<span class="order-limit-chip">حداکثر ${faNum(Math.floor(lim))} عدد</span>`);
  }
  if (Number(best.deliveryDiscount) > 0) {
    smartBadges.push(`<span class="delivery-discount-chip">تخفیف پیک ${fmt(best.deliveryDiscount)}</span>`);
  }
  if (best.vendorCity || best.vendorRating) {
    const vBits = [];
    if (best.vendorCity) vBits.push(escapeHtml(best.vendorCity));
    if (best.vendorRating) vBits.push(`★ ${faNum(best.vendorRating)}`);
    smartBadges.push(`<span class="vendor-meta-chip">${vBits.join(' · ')}</span>`);
  }
  if (smartBadges.length) {
    const bRow = document.createElement('div');
    bRow.className = 'card-badges-row';
    bRow.innerHTML = smartBadges.join('');
    metaStack.appendChild(bRow);
  }

  // Local price history drop indicator
  const drop = getPreviousDrop(group.canonicalKey || groupKey(group), best.final);
  if (drop > 0) {
    const dropEl = document.createElement('div');
    dropEl.className = 'price-drop-note';
    dropEl.innerHTML = `${icon('trendDown', 13)}<span>${fmt(drop)} تومان ارزان‌تر از قبل</span>`;
    metaStack.appendChild(dropEl);
  }
  if (Number(best.discountPct) >= 65) {
    const expEl = document.createElement('div');
    expEl.className = 'expiry-hint-note';
    expEl.innerHTML = `${icon('clock', 12)}<span>تخفیف بسیار بالا — تاریخ انقضا را هنگام تحویل بررسی کنید</span>`;
    metaStack.appendChild(expEl);
  }

  body.appendChild(metaStack);

  const bottom = document.createElement('div');
  bottom.className = 'card-bottom';

  const priceBlock = document.createElement('div');
  priceBlock.className = 'price-block';
  priceBlock.innerHTML = `
    <span class="price-final">${fmt(best.final)} <small>تومان</small></span>
    <div class="price-sub">
      ${best.old ? `<span class="price-old">${fmt(best.old)}</span>` : ''}
      ${best.saving ? `<span class="price-saving">${fmt(best.saving)} تومان سود</span>` : ''}
    </div>
  `;
  bottom.appendChild(priceBlock);

  if (state.sort === 'total_cost' && best.deliveryFee !== null && best.deliveryFee !== undefined && Number.isFinite(Number(best.deliveryFee))) {
    const tc = document.createElement('div');
    tc.className = 'card-total-cost';
    const svc = Math.max(0, Number(best.serviceFee) || 0);
    const pkg = Math.max(0, Number(best.packagingFee) || 0);
    const sum = Number(best.final || 0) + Number(best.deliveryFee || 0) + svc + pkg;
    const hasExtras = svc > 0 || pkg > 0;
    tc.textContent =
      best.deliveryFee === 0 && !hasExtras
        ? `هزینه کل (ارسال رایگان): ${fmt(sum)} تومان`
        : hasExtras
          ? `هزینه کل (با ارسال، سرویس و بسته‌بندی): ${fmt(sum)} تومان`
          : `هزینه کل با ارسال: ${fmt(sum)} تومان`;
    bottom.appendChild(tc);
  }
  if (state.sort === 'double_profit' && dpBd && Number.isFinite(dpScore) && dpScore > 0) {
    const dpLine = document.createElement('div');
    dpLine.className = 'card-dp-breakdown';
    dpLine.textContent = `امتیاز دبل سود ${faNum(Math.round(dpScore))}/۱۰۰ · تخفیف ${faNum(dpBd.discount)} · ارسال ${faNum(dpBd.delivery)} · ارزش قیمت ${faNum(dpBd.value)} · فوریت ${faNum(dpBd.urgency)}`;
    bottom.appendChild(dpLine);
  }

  // Per-product secondary action buttons
  const provInfo = currentProvinceInfo();
  const hasCompareAddr = (state.app?.addresses || []).length >= 2;
  if (provInfo.province || hasCompareAddr) {
    const auxActions = document.createElement('div');
    auxActions.className = 'card-aux-actions';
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
      auxActions.appendChild(provBtn);
    }
    if (hasCompareAddr) {
      const cmpBtn = document.createElement('button');
      cmpBtn.type = 'button';
      cmpBtn.className = 'compare-addr-btn';
      cmpBtn.innerHTML = `${icon('pin', 13)}<span>مقایسه در ${faNum(state.app.addresses.length)} آدرس</span>`;
      cmpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        compareProductAcrossAddresses(item);
      });
      auxActions.appendChild(cmpBtn);
    }
    bottom.appendChild(auxActions);
  }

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
  favBtn.addEventListener('click', () => toggleFavorite(item, favBtn));

  const cartBtn = document.createElement('button');
  cartBtn.type = 'button';
  cartBtn.className = 'icon-btn';
  cartBtn.setAttribute('aria-label', 'افزودن به سبد خرید');
  cartBtn.innerHTML = icon('cart', 17);
  cartBtn.addEventListener('click', () => addToCart(item, cartBtn));

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'icon-btn';
  shareBtn.setAttribute('aria-label', 'اشتراک‌گذاری');
  shareBtn.innerHTML = icon('share', 17);
  shareBtn.addEventListener('click', () => openShareCardModal(item));

  actions.append(favBtn, cartBtn, shareBtn);
  footer.append(link, actions);
  bottom.appendChild(footer);

  // Uniform comparison slot so sibling cards align horizontally
  if (group.offers.length > 1) {
    const cmpTrigger = document.createElement('button');
    cmpTrigger.type = 'button';
    cmpTrigger.className = 'others compare-offers-trigger';
    const cheapPrice = group.cheapest?.final ? ` · از ${fmt(group.cheapest.final)} تومان` : '';
    cmpTrigger.innerHTML = `<span class="others-summary-text">مقایسه ${faNum(group.offers.length)} پیشنهاد${group.sites.length > 1 ? ` (${faNum(group.sites.length)} سایت)` : ''}${cheapPrice}</span><span class="chev-disclosure">${icon('chevronDown', 15)}</span>`;
    cmpTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openCompareOffersModal(group);
    });
    bottom.appendChild(cmpTrigger);
  } else {
    const single = document.createElement('div');
    single.className = 'others others-single';
    single.innerHTML = '<span class="others-summary-text">تک‌فروشگاه</span>';
    bottom.appendChild(single);
  }

  body.appendChild(bottom);
  card.appendChild(body);
  setupCardLongPress(card, item, safeBestUrl);
  return card;
}

/* ---------- Filters ---------- */

function countActiveFilters() {
  const f = state.filters;
  let n = 0;
  if (f.minDiscount > 0) n++;
  if (f.minDoubleProfit > 0) n++;
  if (f.minPrice !== null) n++;
  if (f.maxPrice !== null) n++;
  if (f.maxDistance !== null) n++;
  if (f.realOnly) n++;
  if (f.freeDeliveryOnly) n++;
  if (f.amazingOnly) n++;
  if (f.hasCouponOrDelDiscountOnly) n++;
  if (f.lowStockOnly) n++;
  if (f.hasUnitPriceOnly) n++;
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
  const amazingChip = $('amazingOnlyChip');
  if (amazingChip) {
    amazingChip.classList.toggle('active', !!f.amazingOnly);
    amazingChip.setAttribute('aria-pressed', f.amazingOnly ? 'true' : 'false');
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
    const dpScore = Number(card.dataset.doubleProfit || 0);
    const price = Number(card.dataset.price || 0);
    const dist = card.dataset.distance ? Number(card.dataset.distance) : null;
    const rem = card.dataset.remaining !== '' && card.dataset.remaining !== undefined ? Number(card.dataset.remaining) : null;
    const isReal = card.dataset.real === '1';
    const isFree = card.dataset.freeDelivery === '1';
    const isAmazing = card.dataset.amazing === '1';
    const hasCoupon = card.dataset.hasCoupon === '1';
    const hasUnit = card.dataset.hasUnitPrice === '1';
    let ok = true;
    if (invalidRange) ok = false;
    if (f.minDiscount > 0 && discount < f.minDiscount) ok = false;
    if (f.minDoubleProfit > 0 && dpScore < f.minDoubleProfit) ok = false;
    if (f.minPrice !== null && price < f.minPrice) ok = false;
    if (f.maxPrice !== null && price > f.maxPrice) ok = false;
    if (f.maxDistance !== null && (dist === null || dist > f.maxDistance)) ok = false;
    if (f.realOnly && !isReal) ok = false;
    if (f.freeDeliveryOnly && !isFree) ok = false;
    if (f.amazingOnly && !isAmazing) ok = false;
    if (f.hasCouponOrDelDiscountOnly && !hasCoupon) ok = false;
    if (f.lowStockOnly && (rem === null || rem <= 0 || rem > 10)) ok = false;
    if (f.hasUnitPriceOnly && !hasUnit) ok = false;
    card.classList.toggle('filtered-out', !ok);
    if (ok) visible++;
  });

  // Hide empty sections when grouped and keep visible counts accurate
  document.querySelectorAll('#results .group-section').forEach((sec) => {
    const vis = sec.querySelectorAll('.card:not(.filtered-out)').length;
    sec.classList.toggle('filtered-out', vis === 0);
    const cEl = sec.querySelector('.group-section-count');
    if (cEl) cEl.textContent = `${faNum(vis)} کالا`;
  });

  state.visibleCount = visible;
  updateMeta();
  updateSentinel();
}

function syncFiltersFromInputs() {
  const minDiscount = Number($('minDiscount').value) || 0;
  const minDoubleProfit = Number($('minDoubleProfit')?.value) || 0;
  const minPrice = parsePrice($('minPrice').value);
  const maxPrice = parsePrice($('maxPrice').value);
  const distRaw = $('maxDistance')?.value || '';
  const maxDistance = distRaw ? Number(distRaw) : null;
  const realOnly = !!$('realDiscountOnly')?.checked;
  const freeDeliveryOnly = !!$('freeDeliveryOnly')?.checked;
  const amazingOnly = !!$('amazingOnly')?.checked;
  const hasCouponOrDelDiscountOnly = !!$('hasCouponOrDelDiscountOnly')?.checked;
  const lowStockOnly = !!$('lowStockOnly')?.checked;
  const hasUnitPriceOnly = !!$('hasUnitPriceOnly')?.checked;
  state.filters = {
    minDiscount,
    minDoubleProfit,
    minPrice,
    maxPrice,
    maxDistance,
    realOnly,
    freeDeliveryOnly,
    amazingOnly,
    hasCouponOrDelDiscountOnly,
    lowStockOnly,
    hasUnitPriceOnly,
  };
  $('minDiscountValue').textContent = `${faNum(minDiscount)}٪`;
  if ($('minDoubleProfitValue')) {
    $('minDoubleProfitValue').textContent = minDoubleProfit > 0 ? `${faNum(minDoubleProfit)}+` : 'همه';
  }
  applyFilters();
}

function clearFilters() {
  $('minDiscount').value = '0';
  if ($('minDoubleProfit')) $('minDoubleProfit').value = '0';
  $('minPrice').value = '';
  $('maxPrice').value = '';
  if ($('maxDistance')) $('maxDistance').value = '';
  if ($('realDiscountOnly')) $('realDiscountOnly').checked = false;
  if ($('freeDeliveryOnly')) $('freeDeliveryOnly').checked = false;
  if ($('amazingOnly')) $('amazingOnly').checked = false;
  if ($('hasCouponOrDelDiscountOnly')) $('hasCouponOrDelDiscountOnly').checked = false;
  if ($('lowStockOnly')) $('lowStockOnly').checked = false;
  if ($('hasUnitPriceOnly')) $('hasUnitPriceOnly').checked = false;
  state.activePresetId = '';
  renderQuickPresets();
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

function currentIconStyle() {
  const id = document.documentElement.dataset.iconStyle || 'outline';
  return ICON_STYLES.some((s) => s.id === id) ? id : 'outline';
}

function currentSurfaceStyle() {
  const id = document.documentElement.dataset.surfaceStyle || 'modern';
  return SURFACE_STYLES.some((s) => s.id === id) ? id : 'modern';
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

function applyIconStyle(style) {
  const id = ICON_STYLES.some((s) => s.id === style) ? style : 'outline';
  if (id === 'outline') delete document.documentElement.dataset.iconStyle;
  else document.documentElement.dataset.iconStyle = id;
  try {
    localStorage.setItem(ICON_STYLE_KEY, id);
  } catch {
    /* ignore */
  }
  syncAppearanceControls();
}

function applySurfaceStyle(style) {
  const id = SURFACE_STYLES.some((s) => s.id === style) ? style : 'modern';
  if (id === 'modern') delete document.documentElement.dataset.surfaceStyle;
  else document.documentElement.dataset.surfaceStyle = id;
  try {
    localStorage.setItem(SURFACE_STYLE_KEY, id);
  } catch {
    /* ignore */
  }
  syncAppearanceControls();
}

function applyThemePreset(preset) {
  if (!preset) return;
  applyPalette(preset.palette);
  applyIconStyle(preset.iconStyle);
  applySurfaceStyle(preset.surfaceStyle);
  applyViewMode(preset.viewMode);
  setThemeMode(Boolean(preset.dark));
  showToast(`تم «${preset.name}» فعال شد`);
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
  const paletteId = currentPalette();
  const iconStyleId = currentIconStyle();
  const surfaceStyleId = currentSurfaceStyle();

  document.querySelectorAll('[data-theme-mode]').forEach((btn) => {
    const active = (btn.dataset.themeMode === 'dark') === dark;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.palette-btn').forEach((btn) => {
    const active = btn.dataset.palette === paletteId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.icon-style-btn').forEach((btn) => {
    const active = btn.dataset.iconStyle === iconStyleId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.surface-style-btn').forEach((btn) => {
    const active = btn.dataset.surfaceStyle === surfaceStyleId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.view-mode-btn').forEach((btn) => {
    const active = btn.dataset.viewMode === state.viewMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('.preset-theme-btn').forEach((btn) => {
    const preset = THEME_PRESETS.find((p) => p.id === btn.dataset.presetId);
    const active = Boolean(
      preset &&
        preset.dark === dark &&
        preset.palette === paletteId &&
        preset.iconStyle === iconStyleId &&
        preset.surfaceStyle === surfaceStyleId &&
        preset.viewMode === state.viewMode,
    );
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function renderAppearanceControls() {
  const presetBox = $('themePresetOptions');
  if (presetBox) {
    presetBox.innerHTML = '';
    for (const preset of THEME_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-theme-btn';
      btn.dataset.presetId = preset.id;
      const dots = preset.swatches
        .map((c) => `<span class="preset-swatch-dot" style="background:${c}"></span>`)
        .join('');
      btn.innerHTML = `
        <div class="preset-theme-top">
          <span class="preset-theme-name">${escapeHtml(preset.name)}</span>
          <span class="preset-swatch-row">${dots}</span>
        </div>
        <span class="preset-theme-meta">${escapeHtml(preset.meta)}</span>
      `;
      btn.addEventListener('click', () => applyThemePreset(preset));
      presetBox.appendChild(btn);
    }
  }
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
  const iconBox = $('iconStyleOptions');
  if (iconBox) {
    iconBox.innerHTML = '';
    for (const st of ICON_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-style-btn';
      btn.dataset.iconStyle = st.id;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="${st.id === 'soft' ? 'currentColor' : 'none'}" fill-opacity="${st.id === 'soft' ? '0.18' : '0'}" stroke="currentColor" stroke-width="${st.sampleStroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg><span>${escapeHtml(st.name)}</span>`;
      btn.addEventListener('click', () => applyIconStyle(st.id));
      iconBox.appendChild(btn);
    }
  }
  const surfaceBox = $('surfaceStyleOptions');
  if (surfaceBox) {
    surfaceBox.innerHTML = '';
    for (const sf of SURFACE_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'surface-style-btn';
      btn.dataset.surfaceStyle = sf.id;
      btn.innerHTML = `<span class="surface-mini-preview ${sf.id}" aria-hidden="true"></span><span>${escapeHtml(sf.name)}</span>`;
      btn.addEventListener('click', () => applySurfaceStyle(sf.id));
      surfaceBox.appendChild(btn);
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

/* ---------- Mobile Long-Press Quick-Action Popup ---------- */

let activeQuickCard = null;
let quickMenuCloseTimer = null;

function isMobileQuickMenuViewport() {
  return window.matchMedia('(max-width: 768px)').matches;
}

function closeCardQuickMenu() {
  const backdrop = $('cardQuickBackdrop');
  if (!backdrop || backdrop.classList.contains('hidden')) return;
  if (quickMenuCloseTimer) clearTimeout(quickMenuCloseTimer);
  backdrop.classList.add('is-closing');
  quickMenuCloseTimer = setTimeout(() => {
    backdrop.classList.add('hidden');
    backdrop.classList.remove('is-closing');
    backdrop.setAttribute('aria-hidden', 'true');
    activeQuickCard = null;
    quickMenuCloseTimer = null;
  }, 160);
}

function openCardQuickMenu(card, item, safeBestUrl) {
  const backdrop = $('cardQuickBackdrop');
  if (!backdrop || !item) return;
  if (quickMenuCloseTimer) {
    clearTimeout(quickMenuCloseTimer);
    quickMenuCloseTimer = null;
  }
  backdrop.classList.remove('is-closing');
  activeQuickCard = { card, item, safeBestUrl };

  const thumb = $('cardQuickThumb');
  const imgSrc = optimizeImageUrl(item.image);
  if (thumb) {
    if (imgSrc) {
      thumb.innerHTML = '';
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = item.title || '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        thumb.innerHTML = icon('imageOff', 20);
      });
      thumb.appendChild(img);
    } else {
      thumb.innerHTML = icon('imageOff', 20);
    }
  }

  const titleEl = $('cardQuickTitle');
  if (titleEl) {
    if (item.isAmazing) {
      titleEl.innerHTML = `<span class="amazing-mark" title="شگفت‌انگیز" aria-label="شگفت‌انگیز">${icon('bolt', 11)}</span>${escapeHtml(item.title || '')}`;
    } else {
      titleEl.textContent = item.title || '';
    }
  }

  const metaEl = $('cardQuickMeta');
  if (metaEl) {
    const storeName = SITE_NAMES[item.site] || item.site || '';
    metaEl.textContent = `${fmt(item.final || item.price || 0)} تومان${storeName ? ` · ${storeName}` : ''}`;
  }

  const dpBox = $('cardQuickDoubleProfit');
  if (dpBox) {
    const dpScore = Number(item.doubleProfitScore ?? card?.dataset?.doubleProfit ?? 0);
    const dpTier = item.doubleProfitTier || (dpScore >= 78 ? 'elite' : dpScore >= 62 ? 'great' : dpScore >= 45 ? 'good' : 'normal');
    const dpBd = item.doubleProfitBreakdown || null;
    if (Number.isFinite(dpScore) && dpScore > 0) {
      const tierLabel = dpTier === 'elite' ? 'عالی' : dpTier === 'great' ? 'خیلی خوب' : dpTier === 'good' ? 'خوب' : 'معمولی';
      dpBox.className = `card-quick-dp ${dpTier}`;
      dpBox.innerHTML = `
        <div class="card-quick-dp-head">
          <span class="dp-score-label">${icon('sparkles', 14)}<span>امتیاز دبل سود (${tierLabel})</span></span>
          <span class="dp-score-num">${faNum(Math.round(dpScore))} از ۱۰۰</span>
        </div>
        ${dpBd ? `
          <div class="card-quick-dp-grid">
            <div class="card-quick-dp-cell"><small>تخفیف</small><b>${faNum(dpBd.discount)}/۴۰</b></div>
            <div class="card-quick-dp-cell"><small>ارسال/مخفی</small><b>${faNum(dpBd.delivery)}/۲۵</b></div>
            <div class="card-quick-dp-cell"><small>ارزش قیمت</small><b>${faNum(dpBd.value)}/۲۵</b></div>
            <div class="card-quick-dp-cell"><small>فوریت</small><b>${faNum(dpBd.urgency)}/۱۰</b></div>
          </div>
        ` : ''}
      `;
    } else {
      dpBox.className = 'card-quick-dp hidden';
      dpBox.innerHTML = '';
    }
  }

  const favOn = state.favorites.some((f) => f.id === item.id);
  const favBtn = backdrop.querySelector('[data-quick-action="fav"]');
  const favIcon = $('cardQuickFavIcon');
  const favLabel = $('cardQuickFavLabel');
  if (favBtn) favBtn.classList.toggle('active', favOn);
  if (favIcon) favIcon.innerHTML = icon(favOn ? 'heartFilled' : 'heart', 19);
  if (favLabel) favLabel.textContent = favOn ? 'ذخیره‌شده' : 'علاقه‌مندی';

  const cartIcon = $('cardQuickCartIcon');
  if (cartIcon) cartIcon.innerHTML = icon('cart', 19);
  const shareIcon = $('cardQuickShareIcon');
  if (shareIcon) shareIcon.innerHTML = icon('share', 19);
  const viewIcon = $('cardQuickViewIcon');
  if (viewIcon) viewIcon.innerHTML = icon('external', 19);
  const viewBtn = backdrop.querySelector('[data-quick-action="view"]');
  if (viewBtn) viewBtn.disabled = !safeBestUrl;

  backdrop.classList.remove('hidden');
  backdrop.setAttribute('aria-hidden', 'false');
}

function setupCardQuickMenu() {
  const backdrop = $('cardQuickBackdrop');
  if (!backdrop) return;
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeCardQuickMenu();
  });
  $('cardQuickCloseBtn')?.addEventListener('click', closeCardQuickMenu);
  backdrop.querySelectorAll('[data-quick-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ctx = activeQuickCard;
      if (!ctx) return;
      const action = btn.dataset.quickAction;
      if (action === 'fav') {
        toggleFavorite(ctx.item, btn);
        closeCardQuickMenu();
      } else if (action === 'cart') {
        addToCart(ctx.item, btn);
        closeCardQuickMenu();
      } else if (action === 'share') {
        const shareItem = ctx.item;
        closeCardQuickMenu();
        openShareCardModal(shareItem);
      } else if (action === 'view' && ctx.safeBestUrl) {
        closeCardQuickMenu();
        openExternal(ctx.safeBestUrl);
      }
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      closeCardQuickMenu();
    }
  });
}

function setupCardLongPress(card, item, safeBestUrl) {
  let pressTimer = null;
  let startX = 0;
  let startY = 0;
  let triggered = false;
  let suppressNextClick = false;

  const cancelPress = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
    card.classList.remove('is-pressing');
  };

  card.addEventListener(
    'touchstart',
    (e) => {
      if (!isMobileQuickMenuViewport()) return;
      if (e.touches.length !== 1) return;
      if (e.target.closest('a, button, summary, details, input, select, textarea, label')) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      triggered = false;
      suppressNextClick = false;
      card.classList.add('is-pressing');
      pressTimer = setTimeout(() => {
        pressTimer = null;
        triggered = true;
        suppressNextClick = true;
        card.classList.remove('is-pressing');
        try {
          navigator.vibrate?.(18);
        } catch {
          /* ignore */
        }
        openCardQuickMenu(card, item, safeBestUrl);
      }, 420);
    },
    { passive: true },
  );

  card.addEventListener(
    'touchmove',
    (e) => {
      if (!pressTimer) return;
      const t = e.touches[0];
      if (!t) return;
      if (Math.hypot(t.clientX - startX, t.clientY - startY) > 10) {
        cancelPress();
      }
    },
    { passive: true },
  );

  card.addEventListener('touchend', cancelPress, { passive: true });
  card.addEventListener('touchcancel', cancelPress, { passive: true });
  card.addEventListener('scroll', cancelPress, { passive: true });

  card.addEventListener('contextmenu', (e) => {
    if (!isMobileQuickMenuViewport()) return;
    if (e.target.closest('a, button, summary, details, input, select, textarea, label')) return;
    if (triggered || pressTimer) {
      e.preventDefault();
    }
  });

  card.addEventListener(
    'click',
    (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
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
    const savedIconStyle = localStorage.getItem(ICON_STYLE_KEY);
    if (savedIconStyle && ICON_STYLES.some((s) => s.id === savedIconStyle) && savedIconStyle !== 'outline') {
      document.documentElement.dataset.iconStyle = savedIconStyle;
    }
    const savedSurfaceStyle = localStorage.getItem(SURFACE_STYLE_KEY);
    if (savedSurfaceStyle && SURFACE_STYLES.some((s) => s.id === savedSurfaceStyle) && savedSurfaceStyle !== 'modern') {
      document.documentElement.dataset.surfaceStyle = savedSurfaceStyle;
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
  state.snappPro = Boolean(loadJson(SNAPP_PRO_KEY, false));
  state.snappFoodAll = Boolean(loadJson(SNAPP_FOOD_ALL_KEY, false));
  applyViewMode(loadJson(VIEW_KEY, 'grid'));
  renderAppearanceControls();
  syncSearchPrefsUI();
  setupCardQuickMenu();
  setupShareCardModal();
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
  const handleQuickUpdateClick = () => {
    if (!$('webUpdateReloadBtn')?.hidden && !$('updateBanner')?.hidden) {
      location.reload();
      return;
    }
    if (latestUpdateInfo?.url) {
      if (latestUpdateInfo.apkDirect) startApkInstall(latestUpdateInfo.url);
      else openExternal(latestUpdateInfo.url);
      return;
    }
    checkForUpdates(true);
  };
  $('sidebarUpdateBtn')?.addEventListener('click', handleQuickUpdateClick);
  $('headerUpdateBtn')?.addEventListener('click', handleQuickUpdateClick);
  document.querySelectorAll('#sidebar [data-sidebar-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.sidebarAction;
      closeSidebar();
      if (action === 'deals') loadDeals();
      else if (action === 'amazing') loadAmazing();
      else if (action === 'stores') loadStores();
      else if (action === 'party') openPartyModal();
      else if (action === 'campaigns') openCampaignsModal();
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
  $('partyCalcBtn')?.addEventListener('click', openPartyModal);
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
  $('storeSortSelect')?.addEventListener('change', (e) => {
    state.storeSort = e.target.value || 'default';
    if (state.mode === 'stores' && state.storeData) renderStores(state.storeData, { fromCache: true });
  });
  $('kalabargChip')?.addEventListener('click', () => {
    state.kalabargOnly = !state.kalabargOnly;
    if (state.kalabargOnly && state.mode === 'stores') state.mode = 'deals';
    syncSearchPrefsUI();
    reloadCurrent();
  });
  document.querySelectorAll('[data-basalam-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.basalamSection = btn.dataset.basalamSection || '';
      syncSearchPrefsUI();
      if (state.mode === 'amazing') reloadCurrent();
    });
  });
  $('snappProToggle')?.addEventListener('change', (e) => {
    state.snappPro = Boolean(e.target.checked);
    saveJson(SNAPP_PRO_KEY, state.snappPro);
    syncSearchPrefsUI();
    reloadCurrent(true);
    showToast(state.snappPro ? 'حالت پرو اسنپ‌مارکت فعال شد' : 'حالت پرو اسنپ‌مارکت غیرفعال شد');
  });
  $('snappFoodAllToggle')?.addEventListener('change', (e) => {
    state.snappFoodAll = Boolean(e.target.checked);
    saveJson(SNAPP_FOOD_ALL_KEY, state.snappFoodAll);
    syncSearchPrefsUI();
    if (state.mode === 'search' || state.query.length >= 2) reloadCurrent(true);
    showToast(
      state.snappFoodAll
        ? 'نمایش کالاهای بدون تخفیف در اسنپ فود فعال شد'
        : 'فقط کالاهای تخفیف‌دار در اسنپ فود نمایش داده می‌شود',
    );
  });
  document.querySelectorAll('[data-settings-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.settingsTab;
      if (!target) return;
      document.querySelectorAll('[data-settings-tab]').forEach((btn) => {
        const active = btn.dataset.settingsTab === target;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('[data-settings-panel]').forEach((panel) => {
        panel.classList.toggle('hidden', panel.dataset.settingsPanel !== target);
      });
      const body = document.querySelector('#accountsModal .settings-sheet-body');
      if (body) body.scrollTop = 0;
    });
  });
  $('shareBtn').addEventListener('click', shareCurrent);
  $('refreshBtn').addEventListener('click', () => {
    showToast('در حال به‌روزرسانی…');
    reloadCurrent(true);
  });

  // Filters & Grouping
  $('minDiscount').addEventListener('input', syncFiltersFromInputs);
  $('minDoubleProfit')?.addEventListener('input', syncFiltersFromInputs);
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
  $('hasCouponOrDelDiscountOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('lowStockOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('hasUnitPriceOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('amazingOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('amazingOnlyChip')?.addEventListener('click', () => {
    const cb = $('amazingOnly');
    if (cb) {
      cb.checked = !cb.checked;
      syncFiltersFromInputs();
    }
  });
  $('freeDeliveryOnly')?.addEventListener('change', syncFiltersFromInputs);
  $('freeDeliveryChip')?.addEventListener('click', () => {
    const cb = $('freeDeliveryOnly');
    if (cb) {
      cb.checked = !cb.checked;
      syncFiltersFromInputs();
    }
  });
  document.querySelectorAll('[data-group-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.groupMode || 'none';
      if (state.groupMode === mode) return;
      state.groupMode = mode;
      state.groupFocus = '';
      renderGroupedDOM();
      applyFilters();
    });
  });
  $('checkFavPricesBtn')?.addEventListener('click', checkAllFavoritesPrices);
  $('clearFilters').addEventListener('click', clearFilters);
  syncFiltersFromInputs();

  // Address & Map
  $('addressBtn').addEventListener('click', submitAddress);
  $('addressInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitAddress();
  });
  $('addressNameInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('addressInput')?.focus();
  });
  document.querySelectorAll('[data-addr-name-preset]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const inp = $('addressNameInput');
      if (inp) {
        inp.value = chip.dataset.addrNamePreset || '';
        inp.focus();
      }
    });
  });
  $('compareCartAddressesBtn')?.addEventListener('click', compareCartAcrossAddresses);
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
  document.querySelectorAll('[data-fav-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.favFilter = btn.dataset.favFilter || 'all';
      renderFavorites();
    });
  });
  $('storeSearchBtn')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v) return;
    v.query = ($('storeSearchInput')?.value || '').trim();
    v.localFilter = '';
    v.category = '';
    loadStoreContent(true);
  });
  $('storeSearchInput')?.addEventListener('input', (e) => {
    const v = state.storeView;
    if (!v) return;
    v.localFilter = e.target.value || '';
    renderStoreProducts(v);
  });
  $('storeSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('storeSearchBtn')?.click();
    }
  });
  $('storeModalDiscountChip')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v) return;
    v.filterDiscounted = !v.filterDiscounted;
    renderStoreProducts(v);
  });
  $('storeModalAmazingChip')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v) return;
    v.filterAmazing = !v.filterAmazing;
    renderStoreProducts(v);
  });
  $('storeModalInStockChip')?.addEventListener('click', () => {
    const v = state.storeView;
    if (!v) return;
    v.filterInStock = !v.filterInStock;
    renderStoreProducts(v);
  });
  $('storeModalSort')?.addEventListener('change', (e) => {
    const v = state.storeView;
    if (!v) return;
    v.sort = e.target.value || 'default';
    renderStoreProducts(v);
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

  // Diagnostics, Update Checker, Backup & Cart Share Bindings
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
    if (link && canInstallApkInApp()) {
      e.preventDefault();
      startApkInstall(link.getAttribute('href') || '');
      return;
    }
    // Route external product/store links through native app launcher (Android APK & Android Chrome Digikala/Jet links)
    const ext = e.target?.closest?.('a[target="_blank"]');
    const href = ext?.getAttribute('href') || '';
    if (ext && !ext.hasAttribute('data-apk-install') && /^https?:\/\//i.test(href)) {
      if (isNativeAndroid() || (isAndroidBrowser() && androidAppIntentUrl(href))) {
        e.preventDefault();
        openExternal(href);
      }
    }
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

  initDiscountAlerts(params);
  initV37Features();
}

/* ---------- Party & Gathering Calculator ---------- */

const PARTY_PRESETS = [
  {
    id: 'movie_night',
    title: 'شب فیلم و دورهمی',
    desc: 'نوشیدنی و تنقلات سریع',
    items: [
      { id: 'soda', label: 'نوشابه خانواده', query: 'نوشابه 1.5 لیتر', perGuests: 3, minQty: 1 },
      { id: 'chips', label: 'چیپس', query: 'چیپس سیب زمینی', perGuests: 2, minQty: 1 },
      { id: 'puff', label: 'پفک / اسنک', query: 'پفک اسنک', perGuests: 3, minQty: 1 },
      { id: 'seeds', label: 'تخمه / آجیل', query: 'تخمه آفتابگردان', perGuests: 4, minQty: 1 },
      { id: 'icecream', label: 'بستنی', query: 'بستنی', perGuests: 1, minQty: 2 },
    ],
  },
  {
    id: 'dinner_party',
    title: 'مهمانی شام و فینگر‌فود',
    desc: 'ساندویچ، نوشیدنی و دسر',
    items: [
      { id: 'soda', label: 'نوشابه خانواده', query: 'نوشابه 1.5 لیتر', perGuests: 3, minQty: 1 },
      { id: 'delester', label: 'دلستر / آبمیوه', query: 'دلستر', perGuests: 4, minQty: 1 },
      { id: 'toast', label: 'نان تست', query: 'نان تست', perGuests: 4, minQty: 1 },
      { id: 'pizza_cheese', label: 'پنیر پیتزا', query: 'پنیر پیتزا', perGuests: 3, minQty: 1 },
      { id: 'sausage', label: 'سوسیس / کوکتل', query: 'کوکتل مرغ', perGuests: 3, minQty: 1 },
      { id: 'yogurt', label: 'ماست / دیپ', query: 'ماست موسیر', perGuests: 4, minQty: 1 },
      { id: 'chips', label: 'چیپس', query: 'چیپس', perGuests: 3, minQty: 1 },
      { id: 'icecream', label: 'بستنی', query: 'بستنی', perGuests: 1, minQty: 2 },
    ],
  },
  {
    id: 'tea_sweets',
    title: 'عصرانه و چای',
    desc: 'کیک، شکلات و آجیل',
    items: [
      { id: 'tea', label: 'چای کیسه‌ای / دمی', query: 'چای کیسه ای', perGuests: 10, minQty: 1 },
      { id: 'cake', label: 'کیک و شیرینی', query: 'کیک صبحانه', perGuests: 3, minQty: 1 },
      { id: 'biscuit', label: 'بیسکویت', query: 'بیسکویت', perGuests: 4, minQty: 1 },
      { id: 'chocolate', label: 'شکلات', query: 'شکلات تلخ', perGuests: 4, minQty: 1 },
      { id: 'juice', label: 'آبمیوه', query: 'آبمیوه 1 لیتر', perGuests: 3, minQty: 1 },
    ],
  },
  {
    id: 'bbq_picnic',
    title: 'پیک‌نیک و کباب',
    desc: 'نوشیدنی، چاشنی و مخلفات',
    items: [
      { id: 'doogh', label: 'دوغ خانواده', query: 'دوغ 1.5 لیتر', perGuests: 3, minQty: 1 },
      { id: 'water', label: 'آب معدنی', query: 'آب معدنی 1.5 لیتر', perGuests: 2, minQty: 1 },
      { id: 'yogurt', label: 'ماست / موسیر', query: 'ماست موسیر', perGuests: 4, minQty: 1 },
      { id: 'pickles', label: 'خیارشور / زیتون', query: 'زیتون پرورده', perGuests: 5, minQty: 1 },
      { id: 'soda', label: 'نوشابه خانواده', query: 'نوشابه 1.5 لیتر', perGuests: 4, minQty: 1 },
      { id: 'chips', label: 'چیپس', query: 'چیپس', perGuests: 3, minQty: 1 },
      { id: 'icecream', label: 'بستنی', query: 'بستنی', perGuests: 2, minQty: 2 },
    ],
  },
];

const partyState = {
  guests: 6,
  presetId: 'movie_night',
  pref: 'price',
  scope: 'all', // 'all' | 'single_shop' | siteKey
  lockedShopKey: '',
  disabledIds: new Set(),
  customItems: [],
  running: false,
  runToken: 0,
  results: [], // { item, qty, candidates, selectedIdx, error }
  bound: false,
};

function partyEstimatedQty(item, guests = partyState.guests) {
  if (item.fixedQty) return Math.max(1, Number(item.fixedQty) || 1);
  return Math.max(item.minQty || 1, Math.ceil(guests / Math.max(1, item.perGuests || 3)));
}

function partyActivePreset() {
  return PARTY_PRESETS.find((p) => p.id === partyState.presetId) || PARTY_PRESETS[0];
}

function partyAllItems() {
  return [...partyActivePreset().items, ...partyState.customItems];
}

function renderPartyControls() {
  const countEl = $('partyGuestCount');
  if (countEl) countEl.textContent = faNum(partyState.guests);
  document.querySelectorAll('[data-party-count]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.partyCount) === partyState.guests);
  });
  document.querySelectorAll('[data-party-pref]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.partyPref === partyState.pref);
  });
  document.querySelectorAll('[data-party-scope]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.partyScope === partyState.scope);
  });
  const siteSel = $('partySiteSelect');
  if (siteSel) {
    const isSite = SITE_KEYS.includes(partyState.scope);
    siteSel.value = isSite ? partyState.scope : '';
    siteSel.classList.toggle('active', isSite);
  }
  const scopeHint = $('partyScopeHint');
  if (scopeHint) {
    if (partyState.scope === 'single_shop') {
      scopeHint.textContent = 'بعد از جستجو، فروشگاهی که بیشترین اقلام را یکجا با کمترین هزینه کل پوشش می‌دهد خودکار انتخاب می‌شود.';
    } else if (SITE_KEYS.includes(partyState.scope)) {
      scopeHint.textContent = `جستجو فقط از مارکت «${SITE_NAMES[partyState.scope] || partyState.scope}» انجام می‌شود تا یکجا سفارش دهید.`;
    } else {
      scopeHint.textContent = 'بهترین قیمت و تخفیف بین همه فروشگاه‌های فعال انتخاب می‌شود.';
    }
  }

  const presetsEl = $('partyPresets');
  if (presetsEl) {
    presetsEl.innerHTML = '';
    for (const p of PARTY_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `party-preset-card${p.id === partyState.presetId ? ' active' : ''}`;
      btn.innerHTML = `<strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.desc)}</small>`;
      btn.addEventListener('click', () => {
        if (partyState.presetId === p.id) return;
        partyState.presetId = p.id;
        partyState.disabledIds.clear();
        partyState.results = [];
        renderPartyControls();
        renderPartyResults();
      });
      presetsEl.appendChild(btn);
    }
  }

  const listEl = $('partyItemsChecklist');
  const all = partyAllItems();
  const activeCount = all.filter((i) => !partyState.disabledIds.has(i.id)).length;
  const metaEl = $('partySelectedMeta');
  if (metaEl) metaEl.textContent = `${faNum(activeCount)} از ${faNum(all.length)} قلم فعال`;

  if (listEl) {
    listEl.innerHTML = '';
    for (const it of all) {
      const on = !partyState.disabledIds.has(it.id);
      const qty = partyEstimatedQty(it);
      const wrap = document.createElement('div');
      wrap.className = `party-item-chip${on ? ' active' : ''}`;
      wrap.setAttribute('role', 'button');
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('aria-pressed', String(on));
      wrap.innerHTML = `
        <span>${escapeHtml(it.label)}</span>
        <span class="party-chip-qty">×${faNum(qty)}</span>
        ${it.custom ? '<button type="button" class="party-chip-remove" aria-label="حذف">×</button>' : ''}
      `;
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('.party-chip-remove')) {
          partyState.customItems = partyState.customItems.filter((c) => c.id !== it.id);
          partyState.disabledIds.delete(it.id);
          partyState.results = partyState.results.filter((r) => r.item.id !== it.id);
          renderPartyControls();
          renderPartyResults();
          return;
        }
        if (partyState.disabledIds.has(it.id)) partyState.disabledIds.delete(it.id);
        else partyState.disabledIds.add(it.id);
        renderPartyControls();
      });
      wrap.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          wrap.click();
        }
      });
      listEl.appendChild(wrap);
    }
  }
}

function partyPickCandidateOffer(group) {
  return group ? { group, best: group.best, item: itemFromGroup(group) } : null;
}

function partyShopKeyForBest(best) {
  return `${best.site}:${best.shop || best.site}`;
}

function partyFindBestSingleShop(results = partyState.results) {
  const shopStats = new Map();
  for (const row of results) {
    const qty = Math.max(1, Number(row.qty) || 1);
    const seenInRow = new Map();
    row.candidates.forEach((cand, idx) => {
      const sk = partyShopKeyForBest(cand.best);
      const cost = Number(cand.best.final || 0) * qty;
      const prev = seenInRow.get(sk);
      if (!prev || cost < prev.cost) {
        seenInRow.set(sk, { idx, cost, best: cand.best });
      }
    });
    for (const [sk, pick] of seenInRow.entries()) {
      let st = shopStats.get(sk);
      if (!st) {
        const delRaw = pick.best.deliveryFee;
        const del = delRaw !== null && delRaw !== undefined && delRaw !== '' && Number.isFinite(Number(delRaw))
          ? Math.max(0, Number(delRaw))
          : 0;
        const extra = Math.max(0, Number(pick.best.serviceFee) || 0) + Math.max(0, Number(pick.best.packagingFee) || 0);
        st = {
          key: sk,
          label: `${SITE_NAMES[pick.best.site] || pick.best.site}${pick.best.shop ? ` · ${pick.best.shop}` : ''}`,
          coverage: 0,
          itemsCost: 0,
          fee: del + extra,
        };
        shopStats.set(sk, st);
      }
      st.coverage++;
      st.itemsCost += pick.cost;
    }
  }
  const ranked = [...shopStats.values()].sort(
    (a, b) => b.coverage - a.coverage || (a.itemsCost + a.fee) - (b.itemsCost + b.fee),
  );
  return ranked[0] || null;
}

function partyApplyShopLock(shopKey) {
  if (!shopKey) return 0;
  let matched = 0;
  for (const row of partyState.results) {
    const idx = row.candidates.findIndex((c) => partyShopKeyForBest(c.best) === shopKey);
    if (idx >= 0) {
      row.selectedIdx = idx;
      matched++;
    }
  }
  partyState.lockedShopKey = shopKey;
  return matched;
}

function partyComputeSummary() {
  let itemsTotal = 0;
  let totalSaving = 0;
  let foundCount = 0;
  const shopFees = new Map();

  for (const row of partyState.results) {
    const cand = row.candidates[row.selectedIdx];
    if (!cand) continue;
    foundCount++;
    const qty = Math.max(1, Number(row.qty) || 1);
    const price = Number(cand.best?.final || 0);
    const old = Number(cand.best?.old || 0);
    itemsTotal += price * qty;
    if (old > price) totalSaving += (old - price) * qty;
    const shopKey = partyShopKeyForBest(cand.best);
    if (!shopFees.has(shopKey)) {
      const delRaw = cand.best.deliveryFee;
      const hasDel = delRaw !== null && delRaw !== undefined && delRaw !== '' && Number.isFinite(Number(delRaw));
      shopFees.set(shopKey, {
        key: shopKey,
        label: `${SITE_NAMES[cand.best.site] || cand.best.site}${cand.best.shop ? ` · ${cand.best.shop}` : ''}`,
        delivery: hasDel ? Math.max(0, Number(delRaw)) : null,
        extra: Math.max(0, Number(cand.best.serviceFee) || 0) + Math.max(0, Number(cand.best.packagingFee) || 0),
        subtotal: price * qty,
        count: 1,
      });
    } else {
      const entry = shopFees.get(shopKey);
      entry.subtotal += price * qty;
      entry.count++;
    }
  }

  let deliveryTotal = 0;
  let hasUnknownDelivery = false;
  let extraTotal = 0;
  for (const sf of shopFees.values()) {
    if (sf.delivery === null) hasUnknownDelivery = true;
    else deliveryTotal += sf.delivery;
    extraTotal += sf.extra;
  }

  const grandTotal = itemsTotal + deliveryTotal + extraTotal;
  const perPerson = partyState.guests > 0 ? Math.round(grandTotal / partyState.guests) : grandTotal;
  return {
    itemsTotal,
    deliveryTotal,
    extraTotal,
    hasUnknownDelivery,
    grandTotal,
    perPerson,
    totalSaving,
    foundCount,
    shops: [...shopFees.values()],
  };
}

function renderPartyResults() {
  const sec = $('partyResultsSection');
  const sumEl = $('partySummaryCard');
  const listEl = $('partyResultsList');
  const footer = $('partyFooter');
  if (!sec || !sumEl || !listEl || !footer) return;

  if (!partyState.results.length) {
    sec.classList.add('hidden');
    footer.classList.add('hidden');
    return;
  }

  sec.classList.remove('hidden');
  const summary = partyComputeSummary();
  footer.classList.toggle('hidden', summary.foundCount === 0);

  const feeNote = summary.deliveryTotal > 0 || summary.extraTotal > 0
    ? `شامل ${fmt(summary.deliveryTotal)} تومان ارسال${summary.extraTotal > 0 ? ` و ${fmt(summary.extraTotal)} تومان سرویس/بسته‌بندی` : ''}`
    : summary.hasUnknownDelivery
      ? 'هزینه ارسال بعضی فروشگاه‌ها نامشخص است'
      : 'ارسال رایگان';

  const bestSingle = partyFindBestSingleShop();
  const singleNote = bestSingle && summary.shops.length > 1
    ? ` · بهترین فروشگاه تکی: ${bestSingle.label} (${faNum(bestSingle.coverage)} از ${faNum(summary.foundCount)} قلم)`
    : summary.shops.length === 1
      ? ' · همه اقلام انتخابی در یک فروشگاه واحد!'
      : '';

  sumEl.innerHTML = `
    <div class="party-summary-grid">
      <div class="party-metric">
        <small>هزینه کل تخمینی</small>
        <strong>${fmt(summary.grandTotal)} تومان</strong>
      </div>
      <div class="party-metric">
        <small>سهم هر نفر (${faNum(partyState.guests)} نفر)</small>
        <strong>${fmt(summary.perPerson)} تومان</strong>
      </div>
      <div class="party-metric">
        <small>کل تخفیف / صرفه‌جویی</small>
        <strong class="is-green">${summary.totalSaving > 0 ? `${fmt(summary.totalSaving)} تومان` : '۰ تومان'}</strong>
      </div>
    </div>
    <div class="party-summary-note">${escapeHtml(feeNote)}${escapeHtml(singleNote)}</div>
    <div class="party-store-split" id="partyStoreSplit"></div>
  `;

  const splitBox = sumEl.querySelector('#partyStoreSplit');
  if (splitBox) {
    for (const sh of summary.shops) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `party-store-tag${partyState.lockedShopKey === sh.key ? ' active' : ''}`;
      btn.title = 'کلیک کنید تا همه اقلام ممکن از این فروشگاه انتخاب شوند';
      btn.textContent = `${sh.label} (${faNum(sh.count)} قلم${sh.delivery === 0 ? ' · ارسال رایگان' : sh.delivery > 0 ? ` · پیک ${fmt(sh.delivery)}` : ''})`;
      btn.addEventListener('click', () => {
        const matched = partyApplyShopLock(sh.key);
        renderPartyResults();
        showToast(`${faNum(matched)} قلم از «${sh.label}» انتخاب شد`);
      });
      splitBox.appendChild(btn);
    }
    if (bestSingle && !summary.shops.some((s) => s.key === bestSingle.key)) {
      const bBtn = document.createElement('button');
      bBtn.type = 'button';
      bBtn.className = 'party-store-tag';
      bBtn.textContent = `تجمیع در ${bestSingle.label} (${faNum(bestSingle.coverage)} قلم)`;
      bBtn.addEventListener('click', () => {
        const matched = partyApplyShopLock(bestSingle.key);
        renderPartyResults();
        showToast(`${faNum(matched)} قلم از «${bestSingle.label}» انتخاب شد`);
      });
      splitBox.appendChild(bBtn);
    }
  }

  listEl.innerHTML = '';
  for (const row of partyState.results) {
    const cand = row.candidates[row.selectedIdx];
    const card = document.createElement('div');
    card.className = `party-result-row${cand ? '' : ' missing'}`;
    if (!cand) {
      card.innerHTML = `
        <div class="party-result-main">
          <div class="party-result-thumb">${icon('imageOff', 20)}</div>
          <div class="party-result-info">
            <div class="party-result-kicker">${escapeHtml(row.item.label)} · ${faNum(row.qty)} عدد</div>
            <div class="party-result-title">${escapeHtml(row.error || 'پیشنهاد موجودی برای این قلم پیدا نشد.')}</div>
          </div>
        </div>
      `;
      listEl.appendChild(card);
      continue;
    }

    const best = cand.best;
    const unitFinal = Number(best.final || 0);
    const lineTotal = unitFinal * row.qty;
    const lineSave = Number(best.old || 0) > unitFinal ? (Number(best.old) - unitFinal) * row.qty : 0;
    const dpScore = Number(cand.group?.doubleProfitScore ?? best.doubleProfitScore);
    const thumbUrl = optimizeImageUrl(cand.group?.image || best.image);

    const main = document.createElement('div');
    main.className = 'party-result-main';
    const thumb = document.createElement('div');
    thumb.className = 'party-result-thumb';
    if (thumbUrl) {
      const img = document.createElement('img');
      img.src = thumbUrl;
      img.alt = cand.group.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.remove();
        thumb.innerHTML = icon('imageOff', 18);
      });
      thumb.appendChild(img);
    } else {
      thumb.innerHTML = icon('imageOff', 18);
    }

    const info = document.createElement('div');
    info.className = 'party-result-info';
    info.innerHTML = `
      <div class="party-result-kicker">
        <strong>${escapeHtml(row.item.label)}</strong>
        <span>· ${escapeHtml(SITE_NAMES[best.site] || best.site)}${best.shop ? ` (${escapeHtml(best.shop)})` : ''}</span>
        ${Number.isFinite(dpScore) && dpScore >= 60 ? `<span class="double-profit-badge ${escapeHtml(cand.group?.doubleProfitTier || 'great')}">دبل سود ${faNum(Math.round(dpScore))}</span>` : ''}
      </div>
      <div class="party-result-title">${escapeHtml(cand.group.title)}</div>
      <div class="party-result-price-line">
        <span>${faNum(row.qty)} × ${fmt(unitFinal)} = <strong>${fmt(lineTotal)} تومان</strong></span>
        ${lineSave > 0 ? `<span class="save">(${fmt(lineSave)} سود)</span>` : ''}
      </div>
    `;
    main.append(thumb, info);

    const controls = document.createElement('div');
    controls.className = 'party-row-controls';
    const qtyWrap = document.createElement('div');
    qtyWrap.className = 'party-qty-mini';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.textContent = '−';
    minus.setAttribute('aria-label', 'کاهش تعداد');
    minus.addEventListener('click', () => {
      if (row.qty > 1) {
        row.qty--;
        renderPartyResults();
      }
    });
    const qtyText = document.createElement('span');
    qtyText.textContent = faNum(row.qty);
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.textContent = '+';
    plus.setAttribute('aria-label', 'افزایش تعداد');
    plus.addEventListener('click', () => {
      row.qty++;
      renderPartyResults();
    });
    qtyWrap.append(minus, qtyText, plus);
    controls.appendChild(qtyWrap);

    if (row.candidates.length > 1) {
      const sel = document.createElement('select');
      sel.className = 'party-alt-select';
      sel.setAttribute('aria-label', `انتخاب پیشنهاد برای ${row.item.label}`);
      row.candidates.forEach((c, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        const sName = SITE_NAMES[c.best.site] || c.best.site;
        const delText = c.best.deliveryFee === 0 ? 'رایگان' : c.best.deliveryFee > 0 ? `پیک ${fmt(c.best.deliveryFee)}` : '';
        opt.textContent = `${fmt(c.best.final)} ت · ${sName}${c.best.shop ? ` (${c.best.shop})` : ''}${delText ? ` · ${delText}` : ''}`;
        if (idx === row.selectedIdx) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        row.selectedIdx = Number(sel.value) || 0;
        renderPartyResults();
      });
      controls.appendChild(sel);
    }

    card.append(main, controls);
    listEl.appendChild(card);
  }
}

async function runPartyCalculation() {
  if (!state.app?.address) {
    closeModal('partyModal');
    openModal('addressModal');
    showToast('ابتدا آدرس تحویل را ثبت کنید');
    return;
  }
  if (!state.selectedSites.size) {
    showToast('حداقل یک فروشگاه فعال انتخاب کنید');
    return;
  }
  const activeItems = partyAllItems().filter((i) => !partyState.disabledIds.has(i.id));
  if (!activeItems.length) {
    showToast('حداقل یک قلم برای محاسبه انتخاب کنید');
    return;
  }

  const token = ++partyState.runToken;
  partyState.running = true;
  partyState.results = [];
  renderPartyResults();

  const prog = $('partyProgress');
  const fill = $('partyProgressFill');
  const text = $('partyProgressText');
  const cancelBtn = $('partyCancelBtn');
  const searchBtn = $('partySearchBtn');
  if (prog) prog.classList.remove('hidden');
  if (cancelBtn) cancelBtn.classList.remove('hidden');
  if (searchBtn) searchBtn.disabled = true;
  if (fill) fill.style.width = '8%';
  if (text) text.textContent = `در حال جستجو ۰ از ${faNum(activeItems.length)} قلم…`;

  const sites = SITE_KEYS.includes(partyState.scope)
    ? partyState.scope
    : [...state.selectedSites].join(',');
  partyState.lockedShopKey = '';
  const results = new Array(activeItems.length);
  let done = 0;
  let nextIdx = 0;

  const worker = async () => {
    while (nextIdx < activeItems.length && token === partyState.runToken) {
      const idx = nextIdx++;
      const item = activeItems[idx];
      const qty = partyEstimatedQty(item);
      try {
        const res = await api(
          `/api/search?q=${encodeURIComponent(item.query)}&sort=${encodeURIComponent(partyState.pref)}&sites=${encodeURIComponent(sites)}&page=1&includeNoDiscount=1`,
        );
        const groups = (res?.groups || []).filter((g) => g?.best && Number(g.best.final) > 0);
        const candidates = groups.slice(0, 8).map(partyPickCandidateOffer).filter(Boolean);
        results[idx] = { item, qty, candidates, selectedIdx: 0, error: candidates.length ? '' : 'موردی در این آدرس پیدا نشد' };
      } catch (err) {
        results[idx] = { item, qty, candidates: [], selectedIdx: 0, error: err?.message || 'خطا در جستجو' };
      }
      if (token !== partyState.runToken) return;
      done++;
      const pct = Math.round((done / activeItems.length) * 100);
      if (fill) fill.style.width = `${pct}%`;
      if (text) text.textContent = `در حال جستجو ${faNum(done)} از ${faNum(activeItems.length)} قلم…`;
    }
  };

  await Promise.all([worker(), worker()]);
  if (token !== partyState.runToken) return;

  partyState.running = false;
  partyState.results = results.filter(Boolean);
  if (partyState.scope === 'single_shop') {
    const bestSingle = partyFindBestSingleShop(partyState.results);
    if (bestSingle) {
      const matched = partyApplyShopLock(bestSingle.key);
      showToast(`بهترین فروشگاه تکی: ${bestSingle.label} (${faNum(matched)} قلم)`);
    }
  }
  if (prog) prog.classList.add('hidden');
  if (cancelBtn) cancelBtn.classList.add('hidden');
  if (searchBtn) searchBtn.disabled = false;
  renderPartyResults();
}

function addPartyItemsToCart() {
  const chosen = partyState.results.filter((r) => r.candidates[r.selectedIdx]);
  if (!chosen.length) {
    showToast('موردی برای افزودن به سبد وجود ندارد');
    return;
  }
  for (const row of chosen) {
    const item = row.candidates[row.selectedIdx].item;
    const qty = Math.max(1, Number(row.qty) || 1);
    const found = state.cart.find((c) => c.id === item.id);
    if (found) found.qty = (found.qty || 1) + qty;
    else state.cart.unshift({ ...item, qty, checked: false });
  }
  saveJson(CART_KEY, state.cart);
  updateCounts();
  closeModal('partyModal');
  renderCart();
  openModal('cartModal');
  showToast(`${faNum(chosen.length)} قلم مهمانی به سبد خرید اضافه شد`);
}

async function copyPartySummaryText() {
  const summary = partyComputeSummary();
  if (!summary.foundCount) return;
  const preset = partyActivePreset();
  const lines = [
    `🎉 لیست ${preset.title} برای ${faNum(partyState.guests)} نفر (تخفیف‌یاب)`,
    '────────────────',
  ];
  for (const row of partyState.results) {
    const cand = row.candidates[row.selectedIdx];
    if (!cand) continue;
    const unit = Number(cand.best.final || 0);
    const sName = SITE_NAMES[cand.best.site] || cand.best.site;
    lines.push(`• ${row.item.label}: ${faNum(row.qty)}× ${cand.group.title} — ${fmt(unit * row.qty)} ت (${sName})`);
  }
  lines.push('────────────────');
  lines.push(`جمع کل تخمینی: ${fmt(summary.grandTotal)} تومان`);
  lines.push(`سهم هر نفر: ${fmt(summary.perPerson)} تومان`);
  if (summary.totalSaving > 0) lines.push(`صرفه‌جویی کل: ${fmt(summary.totalSaving)} تومان`);
  const txt = lines.join('\n');
  try {
    if (isNativeAndroid() && typeof window.TakhfifNative?.shareText === 'function') {
      window.TakhfifNative.shareText('لیست مهمانی تخفیف‌یاب', txt);
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(txt);
      showToast('لیست مهمانی کپی شد');
      return;
    }
  } catch {
    /* fallback below */
  }
  const ta = document.createElement('textarea');
  ta.value = txt;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  showToast(ok ? 'لیست مهمانی کپی شد' : 'کپی لیست ممکن نشد');
}

function bindPartyModal() {
  if (partyState.bound) return;
  partyState.bound = true;

  const setGuests = (n) => {
    const clamped = Math.max(2, Math.min(30, n));
    partyState.guests = clamped;
    // Also update estimated quantities on existing results
    for (const row of partyState.results) {
      if (!row.item.fixedQty) row.qty = partyEstimatedQty(row.item, clamped);
    }
    renderPartyControls();
    renderPartyResults();
  };

  $('partyGuestMinus')?.addEventListener('click', () => setGuests(partyState.guests - 1));
  $('partyGuestPlus')?.addEventListener('click', () => setGuests(partyState.guests + 1));
  document.querySelectorAll('[data-party-count]').forEach((btn) => {
    btn.addEventListener('click', () => setGuests(Number(btn.dataset.partyCount) || 6));
  });
  document.querySelectorAll('[data-party-pref]').forEach((btn) => {
    btn.addEventListener('click', () => {
      partyState.pref = btn.dataset.partyPref === 'double_profit' ? 'double_profit' : 'price';
      renderPartyControls();
    });
  });
  document.querySelectorAll('[data-party-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      partyState.scope = btn.dataset.partyScope === 'single_shop' ? 'single_shop' : 'all';
      partyState.lockedShopKey = '';
      renderPartyControls();
      if (partyState.scope === 'single_shop' && partyState.results.length) {
        const bestSingle = partyFindBestSingleShop();
        if (bestSingle) {
          const matched = partyApplyShopLock(bestSingle.key);
          renderPartyResults();
          showToast(`بهترین فروشگاه تکی: ${bestSingle.label} (${faNum(matched)} قلم)`);
        }
      }
    });
  });
  $('partySiteSelect')?.addEventListener('change', (e) => {
    const val = e.target.value || '';
    partyState.scope = SITE_KEYS.includes(val) ? val : 'all';
    partyState.lockedShopKey = '';
    renderPartyControls();
  });

  const addCustom = () => {
    const nameEl = $('partyCustomInput');
    const qtyEl = $('partyCustomQty');
    const label = (nameEl?.value || '').trim();
    if (label.length < 2) {
      showToast('نام کالا را وارد کنید');
      return;
    }
    const fixedQty = Math.max(1, Math.min(50, Number(qtyEl?.value) || 1));
    partyState.customItems.push({
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      query: label,
      fixedQty,
      custom: true,
    });
    if (nameEl) nameEl.value = '';
    if (qtyEl) qtyEl.value = '1';
    renderPartyControls();
  };

  $('partyCustomAddBtn')?.addEventListener('click', addCustom);
  $('partyCustomInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addCustom();
  });
  $('partySearchBtn')?.addEventListener('click', runPartyCalculation);
  $('partyCancelBtn')?.addEventListener('click', () => {
    partyState.runToken++;
    partyState.running = false;
    $('partyProgress')?.classList.add('hidden');
    $('partyCancelBtn')?.classList.add('hidden');
    const sBtn = $('partySearchBtn');
    if (sBtn) sBtn.disabled = false;
  });
  $('partyAddAllBtn')?.addEventListener('click', addPartyItemsToCart);
  $('partyCopyBtn')?.addEventListener('click', copyPartySummaryText);
}

function openPartyModal() {
  bindPartyModal();
  renderPartyControls();
  renderPartyResults();
  openModal('partyModal');
}

/* ---------- Background Discount Alerts & Digest Notification ---------- */

const ALERT_CONFIG_KEY = 'takhfif:discountAlerts:v1';
const ALERT_META_KEY = 'takhfif:discountAlertsMeta:v1';
const ALERT_SUPPORTED_SITES = ['okala', 'digikala', 'jet', 'snapp', 'basalam'];
const ALERT_DEDUPE_TTL_MS = 6 * 60 * 60 * 1000;

const ALERT_CATEGORY_KEYWORDS = [
  ['dairy', ['شیر', 'ماست', 'پنیر', 'کره', 'خامه', 'دوغ', 'کشک', 'پروبیوتیک', 'لبنی']],
  ['poultry_fish', ['مرغ', 'ماهی', 'میگو', 'بوقلمون', 'جوجه', 'فیله مرغ', 'تن ماهی']],
  ['protein', ['گوشت', 'سوسیس', 'کالباس', 'همبرگر', 'ناگت', 'استیک', 'چرخ کرده', 'گوشتی']],
  ['fruit', ['میوه', 'سیب', 'موز', 'پرتقال', 'گوجه', 'خیار', 'سیب زمینی', 'پیاز', 'سبزی', 'لیمو', 'توت']],
  ['drinks', ['نوشابه', 'آبمیوه', 'آب معدنی', 'دلستر', 'چای', 'قهوه', 'نسکافه', 'دمنوش', 'شربت', 'نوشیدنی', 'انرژی زا']],
  ['snacks', ['چیپس', 'پفک', 'شکلات', 'بیسکویت', 'کیک', 'ویفر', 'آجیل', 'پاستیل', 'آدامس', 'تخمه', 'کرانچی', 'کلوچه', 'تنقلات']],
  ['breakfast', ['عسل', 'مربا', 'حلوا', 'ارده', 'تخم مرغ', 'کورن فلکس', 'کره بادام', 'شکلات صبحانه', 'صبحانه', 'نان']],
  ['groceries', ['برنج', 'روغن', 'ماکارونی', 'رب', 'قند', 'شکر', 'آرد', 'حبوبات', 'عدس', 'لوبیا', 'سس', 'ادویه', 'کنسرو', 'خواربار', 'پاستا', 'سرکه', 'خیارشور']],
  ['cleaning', ['مایع ظرف', 'مایع لباس', 'پودر لباس', 'نرم کننده', 'سفیدکننده', 'شیشه پاک', 'دستمال کاغذی', 'کیسه زباله', 'شوینده', 'اسکاچ', 'جرم گیر', 'تاید']],
  ['hygiene', ['شامپو', 'صابون', 'خمیر دندان', 'مسواک', 'پوشک', 'نوار بهداشتی', 'مام', 'دئودورانت', 'کرم', 'لوسیون', 'مایع دست', 'ژل', 'بهداشتی']],
];

let alertTimerId = null;
let alertChecking = false;
let pendingAlertConfirm = null;
let alertSettingsBound = false;

function normalizeAlertText(raw) {
  return String(raw || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .toLowerCase()
    .trim();
}

function parseAlertKeywords(raw) {
  const parts = Array.isArray(raw) ? raw : String(raw || '').split(/[,،;\n]+/);
  return [...new Set(parts.map((s) => normalizeAlertText(s)).filter((s) => s.length >= 2))].slice(0, 20);
}

function isQuietHoursNow(cfg) {
  if (!cfg?.quietEnabled) return false;
  const start = Math.max(0, Math.min(23, Number(cfg.quietStartHour) || 23));
  const end = Math.max(0, Math.min(23, Number(cfg.quietEndHour) || 8));
  if (start === end) return false;
  const hour = new Date().getHours();
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

function detectAlertCategoryId(title) {
  const norm = normalizeAlertText(title);
  if (!norm) return '';
  for (const [catId, keywords] of ALERT_CATEGORY_KEYWORDS) {
    if (keywords.some((kw) => norm.includes(kw))) return catId;
  }
  return '';
}

function defaultAlertConfig() {
  return {
    enabled: false,
    minDiscount: 55,
    intervalMinutes: 30,
    sites: ['okala', 'digikala', 'jet'],
    categories: [],
    keywords: [],
    quietEnabled: false,
    quietStartHour: 23,
    quietEndHour: 8,
  };
}

function normalizeAlertConfig(raw) {
  const base = defaultAlertConfig();
  if (!raw || typeof raw !== 'object') return base;
  const minDiscount = Math.max(15, Math.min(90, Number(raw.minDiscount) || 55));
  const intervalRaw = Number(raw.intervalMinutes) || 30;
  const intervalMinutes = [15, 30, 60, 120].includes(intervalRaw) ? intervalRaw : Math.max(15, Math.min(240, intervalRaw));
  const sites = Array.isArray(raw.sites)
    ? [...new Set(raw.sites.map((s) => String(s || '').trim()).filter((s) => ALERT_SUPPORTED_SITES.includes(s)))]
    : base.sites;
  const validCatIds = new Set((state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES).map((c) => c.id));
  const categories = Array.isArray(raw.categories)
    ? [...new Set(raw.categories.map((c) => String(c || '').trim()).filter((c) => validCatIds.has(c)))]
    : [];
  const quietStartHour = Number.isFinite(Number(raw.quietStartHour)) ? Math.max(0, Math.min(23, Number(raw.quietStartHour))) : 23;
  const quietEndHour = Number.isFinite(Number(raw.quietEndHour)) ? Math.max(0, Math.min(23, Number(raw.quietEndHour))) : 8;
  return {
    enabled: Boolean(raw.enabled),
    minDiscount,
    intervalMinutes,
    sites: sites.length ? sites : ['okala', 'digikala', 'jet'],
    categories,
    keywords: parseAlertKeywords(raw.keywords),
    quietEnabled: Boolean(raw.quietEnabled),
    quietStartHour,
    quietEndHour,
  };
}

function loadAlertConfig() {
  return normalizeAlertConfig(loadJson(ALERT_CONFIG_KEY, defaultAlertConfig()));
}

function saveAlertConfig(cfg) {
  const clean = normalizeAlertConfig(cfg);
  saveJson(ALERT_CONFIG_KEY, clean);
  syncAlertConfigToNative(clean);
  scheduleWebAlertLoop(clean);
  return clean;
}

function loadAlertMeta() {
  const raw = loadJson(ALERT_META_KEY, {});
  const now = Date.now();
  const seen = {};
  if (raw?.seen && typeof raw.seen === 'object') {
    for (const [k, v] of Object.entries(raw.seen)) {
      const at = Number(v) || 0;
      if (at > 0 && now - at < ALERT_DEDUPE_TTL_MS) seen[k] = at;
    }
  }
  return {
    lastCheckAt: Number(raw?.lastCheckAt) || 0,
    lastNotifyAt: Number(raw?.lastNotifyAt) || 0,
    seen,
  };
}

function saveAlertMeta(meta) {
  saveJson(ALERT_META_KEY, meta);
}

function hasAlertNotificationPermission() {
  if (isNativeAndroid() && typeof window.TakhfifNative?.hasNotificationPermission === 'function') {
    return !!window.TakhfifNative.hasNotificationPermission();
  }
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}

function formatAlertTime(ts) {
  const n = Number(ts) || 0;
  if (!n) return 'هنوز انجام نشده';
  try {
    return new Date(n).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function renderNativeAlertDiag(rawOverride) {
  const diagEl = $('alertDiagText');
  const batteryBtn = $('alertBatteryBtn');
  if (!diagEl && !batteryBtn) return;
  if (!isNativeAndroid() || typeof window.TakhfifNative?.getDiscountAlertStatus !== 'function') {
    if (diagEl) diagEl.hidden = true;
    if (batteryBtn) batteryBtn.classList.add('hidden');
    return;
  }
  let status = null;
  try {
    const raw = typeof rawOverride === 'string' ? rawOverride : window.TakhfifNative.getDiscountAlertStatus();
    status = raw ? JSON.parse(raw) : null;
  } catch {
    status = null;
  }
  if (!status) {
    if (diagEl) diagEl.hidden = true;
    return;
  }

  if (batteryBtn) {
    const exempt = Boolean(status.ignoringBattery);
    batteryBtn.classList.toggle('hidden', exempt);
  }

  if (!diagEl) return;
  const reasonMap = {
    ok: 'اعلان ارسال شد',
    cooldown: 'منتظر پایان فاصله زمانی',
    quiet_hours: 'در حال حاضر ساعات سکوت است',
    no_matches: 'تخفیفی بالای درصد انتخابی پیدا نشد',
    all_seen: 'تخفیف جدیدی نسبت به اعلان قبلی نبود',
    no_permission: 'مجوز اعلان داده نشده',
    notify_failed: 'ارسال اعلان ناموفق بود',
    disabled: 'بررسی خودکار خاموش است',
  };
  const parts = [];
  if (status.lastCheckAt) {
    parts.push(`آخرین بررسی پس‌زمینه: ${formatAlertTime(status.lastCheckAt)}`);
  } else {
    parts.push('آخرین بررسی پس‌زمینه: هنوز اجرا نشده');
  }
  if (status.enabled && status.nextRunAt) {
    parts.push(`بررسی بعدی: ${formatAlertTime(status.nextRunAt)}`);
  }
  if (status.watchlistCount > 0) {
    parts.push(`علاقه‌مندی تحت‌نظر: ${faNum(status.watchlistCount)} مورد`);
  }
  if (status.reason && reasonMap[status.reason]) {
    parts.push(`نتیجه: ${reasonMap[status.reason]}`);
  }
  if (status.sites && typeof status.sites === 'object') {
    const siteSummaries = [];
    for (const key of ['okala', 'digikala', 'jet', 'snapp', 'basalam']) {
      const s = status.sites[key];
      if (!s) continue;
      const label = SITE_NAMES[key] || key;
      siteSummaries.push(s.ok ? `${label}: ${faNum(s.found || 0)} مورد` : `${label}: خطا (${s.error || s.status || 'شبکه'})`);
    }
    if (siteSummaries.length) parts.push(siteSummaries.join(' · '));
  }
  if (!status.ignoringBattery && status.enabled) {
    parts.push('توصیه: برای جلوگیری از توقف در گوشی، «اجرای دائم (باتری)» را بزنید.');
  }
  diagEl.textContent = parts.join(' | ');
  diagEl.hidden = false;
}

function updateAlertPermStatusText() {
  const el = $('alertPermStatus');
  const btn = $('alertRequestPermBtn');
  if (!el) return;
  if (isNativeAndroid()) {
    const ok = hasAlertNotificationPermission();
    el.textContent = ok
      ? 'مجوز اعلان فعال است (بررسی پس‌زمینه با AlarmManager + JobScheduler)'
      : 'برای دریافت اعلان در پس‌زمینه، مجوز اعلان را تأیید کنید';
    if (btn) btn.classList.toggle('hidden', ok);
    renderNativeAlertDiag();
    return;
  }
  if (typeof Notification === 'undefined') {
    el.textContent = 'این مرورگر از اعلان دسکتاپ پشتیبانی نمی‌کند';
    if (btn) btn.classList.add('hidden');
    return;
  }
  if (Notification.permission === 'granted') {
    el.textContent = 'مجوز اعلان فعال است';
    if (btn) btn.classList.add('hidden');
  } else if (Notification.permission === 'denied') {
    el.textContent = 'مجوز اعلان در مرورگر مسدود شده است';
    if (btn) btn.classList.add('hidden');
  } else {
    el.textContent = 'برای دریافت اعلان، دسترسی نوتیفیکیشن را فعال کنید';
    if (btn) btn.classList.remove('hidden');
  }
  renderNativeAlertDiag();
}

async function requestAlertPermission() {
  if (isNativeAndroid() && typeof window.TakhfifNative?.requestNotificationPermission === 'function') {
    window.TakhfifNative.requestNotificationPermission();
    return false;
  }
  if (typeof Notification === 'undefined') {
    showToast('این مرورگر از اعلان پشتیبانی نمی‌کند');
    return false;
  }
  try {
    const res = await Notification.requestPermission();
    updateAlertPermStatusText();
    if (res === 'granted') {
      showToast('مجوز اعلان فعال شد');
      return true;
    }
    showToast('مجوز اعلان تأیید نشد');
    return false;
  } catch {
    return false;
  }
}

function renderInstalledStoreApps() {
  const card = $('installedAppsCard');
  const list = $('installedAppsList');
  if (!card || !list) return;
  if (!isNativeAndroid() || typeof window.TakhfifNative?.getInstalledStoreApps !== 'function') {
    card.hidden = true;
    return;
  }
  try {
    const raw = window.TakhfifNative.getInstalledStoreApps();
    const map = raw ? JSON.parse(raw) : null;
    if (!map || typeof map !== 'object') {
      card.hidden = true;
      return;
    }
    const order = ['digikala', 'jet', 'okala', 'snapp', 'snappfood', 'basalam'];
    list.innerHTML = order
      .map((key) => {
        const info = map[key] || {};
        const name = SITE_NAMES[key] || key;
        const ok = Boolean(info.installed);
        return `
          <div class="installed-app-row">
            <strong>${escapeHtml(name)}</strong>
            <span class="installed-app-state ${ok ? 'ok' : 'browser'}">${ok ? 'مستقیم در اپ' : 'در مرورگر'}</span>
          </div>
        `;
      })
      .join('');
    card.hidden = false;
  } catch {
    card.hidden = true;
  }
}

function populateQuietHourSelects() {
  for (const id of ['alertQuietStart', 'alertQuietEnd']) {
    const sel = $(id);
    if (!sel || sel.options.length > 0) continue;
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement('option');
      opt.value = String(h);
      opt.textContent = `${faNum(String(h).padStart(2, '0'))}:۰۰`;
      sel.appendChild(opt);
    }
  }
}

function syncAlertConfigToNative(cfgOverride) {
  if (!isNativeAndroid() || typeof window.TakhfifNative?.configureDiscountAlerts !== 'function') return;
  const cfg = normalizeAlertConfig(cfgOverride || loadAlertConfig());
  const addr = state.app?.address || {};
  const watchlist = (state.favorites || [])
    .filter((f) => Number(f?.targetPrice) > 0)
    .slice(0, 40)
    .map((f) => ({
      id: String(f.id || ''),
      site: String(f.site || ''),
      title: String(f.title || ''),
      targetPrice: Math.round(Number(f.targetPrice)),
    }));
  const payload = {
    enabled: cfg.enabled,
    minDiscount: cfg.minDiscount,
    intervalMinutes: cfg.intervalMinutes,
    sites: cfg.sites,
    categories: cfg.categories,
    keywords: cfg.keywords,
    quietEnabled: cfg.quietEnabled,
    quietStartHour: cfg.quietStartHour,
    quietEndHour: cfg.quietEndHour,
    watchlist,
    lat: Number.isFinite(Number(addr.lat)) ? Number(addr.lat) : 35.7574525,
    lon: Number.isFinite(Number(addr.lon)) ? Number(addr.lon) : 51.409882,
  };
  try {
    window.TakhfifNative.configureDiscountAlerts(JSON.stringify(payload));
  } catch {
    // ignore native sync errors
  }
}

function pushDealsToNativeWidget(offers) {
  if (!isNativeAndroid() || typeof window.TakhfifNative?.updateWidgetDeals !== 'function') return;
  if (!Array.isArray(offers) || !offers.length) return;
  const top = [...offers]
    .filter((o) => o && o.title && Number(o.discountPct) > 0)
    .sort((a, b) => Number(b.discountPct) - Number(a.discountPct))
    .slice(0, 4)
    .map((o) => ({ title: o.title, site: o.site, discountPct: Math.round(Number(o.discountPct)) }));
  if (!top.length) return;
  try {
    window.TakhfifNative.updateWidgetDeals(JSON.stringify(top));
  } catch {
    // ignore
  }
}

function scheduleWebAlertLoop(cfgOverride) {
  if (alertTimerId) {
    clearInterval(alertTimerId);
    alertTimerId = null;
  }
  if (isNativeAndroid()) return;
  const cfg = normalizeAlertConfig(cfgOverride || loadAlertConfig());
  if (!cfg.enabled) return;
  const intervalMs = Math.max(15, cfg.intervalMinutes) * 60 * 1000;
  alertTimerId = setInterval(() => {
    runDiscountAlertCheck({ manual: false });
  }, intervalMs);
}

function renderAlertSettings() {
  populateQuietHourSelects();
  const cfg = loadAlertConfig();
  const enabledEl = $('alertEnabledToggle');
  const rangeEl = $('alertMinDiscount');
  const valEl = $('alertMinDiscountValue');
  const intervalEl = $('alertIntervalSelect');
  const kwEl = $('alertKeywordsInput');
  const quietToggle = $('alertQuietToggle');
  const quietRow = $('alertQuietHoursRow');
  const quietStart = $('alertQuietStart');
  const quietEnd = $('alertQuietEnd');

  if (enabledEl) enabledEl.checked = !!cfg.enabled;
  if (rangeEl) rangeEl.value = String(cfg.minDiscount);
  if (valEl) valEl.textContent = `${faNum(cfg.minDiscount)}٪`;
  if (intervalEl) intervalEl.value = String(cfg.intervalMinutes);
  if (kwEl) kwEl.value = (cfg.keywords || []).join('، ');
  if (quietToggle) quietToggle.checked = !!cfg.quietEnabled;
  if (quietRow) quietRow.classList.toggle('hidden', !cfg.quietEnabled);
  if (quietStart) quietStart.value = String(cfg.quietStartHour);
  if (quietEnd) quietEnd.value = String(cfg.quietEndHour);

  document.querySelectorAll('#alertSiteChecks input[type="checkbox"]').forEach((cb) => {
    cb.checked = cfg.sites.includes(cb.value);
  });

  const catsBox = $('alertCategoryChips');
  if (catsBox) {
    const cats = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
    catsBox.innerHTML = '';
    for (const cat of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = cfg.categories.includes(cat.id);
      btn.className = `alert-cat-chip${active ? ' active' : ''}`;
      btn.dataset.alertCat = cat.id;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = cat.title;
      btn.addEventListener('click', () => {
        const current = loadAlertConfig();
        const nextCats = new Set(current.categories);
        if (nextCats.has(cat.id)) nextCats.delete(cat.id);
        else nextCats.add(cat.id);
        current.categories = [...nextCats];
        saveAlertConfig(current);
        renderAlertSettings();
      });
      catsBox.appendChild(btn);
    }
  }
  updateAlertPermStatusText();
  renderInstalledStoreApps();
}

function setAlertStatus(msg) {
  const el = $('alertStatusText');
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.textContent = msg;
}

async function emitDigestNotification(payload) {
  const count = Number(payload.count) || 0;
  const minDiscount = Number(payload.minDiscount) || 55;
  const maxDiscount = Number(payload.maxDiscount) || minDiscount;
  const catsList = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
  const catNames = (payload.categories || [])
    .map((id) => catsList.find((c) => c.id === id)?.title || '')
    .filter(Boolean)
    .slice(0, 3);
  const siteParts = (payload.sites || []).map((key) => {
    const name = SITE_NAMES[key] || key;
    const c = Number(payload.storeCounts?.[key] || 0);
    return c > 0 ? `${name} (${faNum(c)})` : name;
  });

  if (isNativeAndroid() && typeof window.TakhfifNative?.showDigestNotification === 'function') {
    if (hasAlertNotificationPermission()) {
      window.TakhfifNative.showDigestNotification(JSON.stringify(payload));
      return true;
    }
    return false;
  }
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  const title = `${faNum(count)} تخفیف ویژه بالای ${faNum(minDiscount)}٪ پیدا شد`;
  const parts = [];
  if (siteParts.length) parts.push(siteParts.join('، '));
  if (catNames.length) parts.push(`دسته‌ها: ${catNames.join('، ')}`);
  if (maxDiscount > 0) parts.push(`تا ${faNum(maxDiscount)}٪ تخفیف`);
  parts.push('برای تأیید فیلتر و مشاهده کلیک کنید');
  const body = parts.join(' · ');

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: 'takhfif-digest',
          renotify: false,
          dir: 'rtl',
          lang: 'fa',
          data: payload,
        });
        return true;
      }
    }
    const n = new Notification(title, {
      body,
      icon: './icon-192.png',
      tag: 'takhfif-digest',
      dir: 'rtl',
      lang: 'fa',
    });
    n.onclick = () => {
      window.focus();
      showDiscountAlertConfirm(payload);
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

async function runDiscountAlertCheck({ manual = false } = {}) {
  if (alertChecking) return;
  const cfg = loadAlertConfig();
  const meta = loadAlertMeta();
  const now = Date.now();
  const cooldownMs = Math.max(10, Math.min(25, cfg.intervalMinutes - 3)) * 60 * 1000;
  if (!manual && (!cfg.enabled || isQuietHoursNow(cfg) || now - meta.lastNotifyAt < cooldownMs)) return;

  alertChecking = true;
  const btn = $('alertCheckNowBtn');
  if (manual && btn) btn.disabled = true;
  if (manual) setAlertStatus(`در حال بررسی تخفیف‌های بالای ${faNum(cfg.minDiscount)}٪…`);

  try {
    const sitesQuery = cfg.sites.join(',');
    const data = await api(`/api/deals?sites=${encodeURIComponent(sitesQuery)}&sort=discount&page=1&fresh=1`);
    const flatOffers = [];
    for (const g of data?.groups || []) {
      for (const o of g.offers || []) {
        if (o && o.inStock !== false && cfg.sites.includes(o.site) && Number(o.discountPct) >= cfg.minDiscount) {
          flatOffers.push(o);
        }
      }
    }
    pushDealsToNativeWidget(flatOffers);

    const withCat = flatOffers.map((o) => ({ ...o, categoryId: detectAlertCategoryId(o.title) }));
    const catMatched = cfg.categories.length
      ? withCat.filter((o) => cfg.categories.includes(o.categoryId))
      : withCat;
    const matched = cfg.keywords.length
      ? catMatched.filter((o) => {
          const normTitle = normalizeAlertText(o.title);
          return cfg.keywords.some((kw) => normTitle.includes(kw));
        })
      : catMatched;

    const fresh = manual
      ? matched
      : matched.filter((o) => !meta.seen[`${o.site}:${o.id}`]);

    meta.lastCheckAt = now;
    if (!fresh.length) {
      saveAlertMeta(meta);
      if (manual) {
        const msg = `تخفیف فعالی بالای ${faNum(cfg.minDiscount)}٪ با این فیلتر پیدا نشد.`;
        setAlertStatus(msg);
        showToast(msg);
      }
      return;
    }

    const storeCounts = {};
    const matchedSites = [];
    const matchedCats = [];
    let maxDiscount = 0;
    let sampleTitle = '';
    for (const o of fresh) {
      const k = `${o.site}:${o.id}`;
      meta.seen[k] = now;
      storeCounts[o.site] = (storeCounts[o.site] || 0) + 1;
      if (!matchedSites.includes(o.site)) matchedSites.push(o.site);
      if (o.categoryId && !matchedCats.includes(o.categoryId)) matchedCats.push(o.categoryId);
      const pct = Number(o.discountPct) || 0;
      if (pct > maxDiscount) {
        maxDiscount = pct;
        sampleTitle = o.title || '';
      }
    }
    meta.lastNotifyAt = now;
    saveAlertMeta(meta);

    const payload = {
      minDiscount: cfg.minDiscount,
      maxDiscount,
      count: fresh.length,
      sites: matchedSites,
      categories: matchedCats.slice(0, 4),
      category: cfg.categories.length === 1 ? cfg.categories[0] : '',
      storeCounts,
      sampleTitle,
      checkedAt: now,
    };

    const notified = await emitDigestNotification(payload);
    if (manual) {
      const summary = `${faNum(fresh.length)} تخفیف بالای ${faNum(cfg.minDiscount)}٪ پیدا شد (تا ${faNum(maxDiscount)}٪)${notified ? ' — اعلان یکجا ارسال شد.' : ''}`;
      setAlertStatus(summary);
      showDiscountAlertConfirm(payload);
    }
  } catch (err) {
    if (manual) {
      const msg = `خطا در بررسی تخفیف‌ها: ${err?.message || 'اتصال برقرار نشد'}`;
      setAlertStatus(msg);
      showToast(msg);
    }
  } finally {
    alertChecking = false;
    if (manual && btn) btn.disabled = false;
  }
}

function parseAlertPayloadFromRaw(raw) {
  if (!raw) return null;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return null;
    const minDiscount = Math.max(10, Math.min(90, Number(obj.minDiscount) || 55));
    const maxDiscount = Math.max(minDiscount, Math.min(99, Number(obj.maxDiscount) || minDiscount));
    const sites = Array.isArray(obj.sites)
      ? obj.sites.map((s) => String(s || '').trim()).filter((s) => SITE_KEYS.includes(s))
      : ['okala', 'digikala', 'jet'];
    const categories = Array.isArray(obj.categories)
      ? obj.categories.map((c) => String(c || '').trim()).filter(Boolean)
      : [];
    return {
      minDiscount,
      maxDiscount,
      count: Math.max(0, Number(obj.count) || 0),
      sites: sites.length ? sites : ['okala', 'digikala', 'jet'],
      categories,
      category: String(obj.category || '').trim(),
      storeCounts: obj.storeCounts && typeof obj.storeCounts === 'object' ? obj.storeCounts : {},
      targetHitsCount: Math.max(0, Number(obj.targetHitsCount) || 0),
      sampleTitle: String(obj.sampleTitle || '').trim(),
    };
  } catch {
    return null;
  }
}

function showDiscountAlertConfirm(rawPayload) {
  const payload = parseAlertPayloadFromRaw(rawPayload);
  if (!payload) return;
  pendingAlertConfirm = payload;

  const catsList = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
  const catTitle = (id) => catsList.find((c) => c.id === id)?.title || '';
  const summaryEl = $('discountAlertSummary');
  const filterEl = $('discountAlertFilterBox');

  if (summaryEl) {
    const heading = payload.count > 0
      ? `${faNum(payload.count)} تخفیف ویژه بالای ${faNum(payload.minDiscount)}٪`
      : payload.targetHitsCount > 0
        ? `${faNum(payload.targetHitsCount)} کالای علاقه‌مندی به قیمت هدف رسید`
        : `تخفیف‌های بالای ${faNum(payload.minDiscount)}٪`;
    const subParts = [];
    if (payload.count > 0 && payload.targetHitsCount > 0) {
      subParts.push(`${faNum(payload.targetHitsCount)} کالای علاقه‌مندی به قیمت هدف رسید`);
    }
    if (payload.maxDiscount > 0) subParts.push(`بیشترین تخفیف: ${faNum(payload.maxDiscount)}٪`);
    if (payload.sampleTitle) subParts.push(`نمونه: ${payload.sampleTitle.slice(0, 52)}`);
    summaryEl.innerHTML = `<strong>${escapeHtml(heading)}</strong>${
      subParts.length ? `<small>${escapeHtml(subParts.join(' · '))}</small>` : ''
    }`;
  }

  if (filterEl) {
    const siteLabel = payload.sites
      .map((s) => {
        const c = Number(payload.storeCounts?.[s] || 0);
        return c > 0 ? `${SITE_NAMES[s] || s} (${faNum(c)})` : SITE_NAMES[s] || s;
      })
      .join('، ');
    const catLabels = payload.category
      ? catTitle(payload.category)
      : payload.categories.map(catTitle).filter(Boolean).join('، ');
    filterEl.innerHTML = `
      <div class="alert-filter-row"><span>حداقل درصد تخفیف</span><strong>${faNum(payload.minDiscount)}٪</strong></div>
      <div class="alert-filter-row"><span>فروشگاه‌ها</span><strong>${escapeHtml(siteLabel || 'اکالا، دیجی‌کالا')}</strong></div>
      <div class="alert-filter-row"><span>دسته‌بندی</span><strong>${escapeHtml(catLabels || 'همه دسته‌بندی‌ها')}</strong></div>
      ${payload.targetHitsCount > 0 ? `<div class="alert-filter-row"><span>رسیده به قیمت هدف</span><strong>${faNum(payload.targetHitsCount)} کالا</strong></div>` : ''}
    `;
  }

  closeModal('accountsModal');
  openModal('discountAlertModal');
}

async function applyDiscountAlertFilter() {
  const payload = pendingAlertConfirm;
  pendingAlertConfirm = null;
  closeModal('discountAlertModal');
  if (!payload) return;

  // Apply matched stores
  const validSites = payload.sites.filter((s) => SITE_KEYS.includes(s));
  if (validSites.length) {
    state.selectedSites = new Set(validSites);
    saveJson(SITES_KEY, validSites);
    renderSiteToggles();
  }

  // Apply minimum discount filter
  const minD = Math.max(0, Math.min(90, Number(payload.minDiscount) || 55));
  state.filters.minDiscount = minD;
  if ($('minDiscount')) $('minDiscount').value = String(minD);
  if ($('minDiscountValue')) $('minDiscountValue').textContent = `${faNum(minD)}٪`;
  state.sort = 'discount';
  renderSortChips();

  // Navigate to matched category or Deals feed
  const catsList = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
  const targetCat = payload.category ? catsList.find((c) => c.id === payload.category) : null;
  if (targetCat) {
    await startLoad({ mode: 'category', category: targetCat, fresh: true });
  } else {
    await startLoad({ mode: 'deals', fresh: true });
  }
  applyFilters();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast(`فیلتر تخفیف بالای ${faNum(minD)}٪ اعمال شد`);
}

function bindDiscountAlertEvents() {
  if (alertSettingsBound) return;
  alertSettingsBound = true;

  $('alertEnabledToggle')?.addEventListener('change', async (e) => {
    const want = !!e.target.checked;
    if (want && !hasAlertNotificationPermission()) {
      await requestAlertPermission();
    }
    const cfg = loadAlertConfig();
    cfg.enabled = want;
    saveAlertConfig(cfg);
    updateAlertPermStatusText();
    setAlertStatus(want ? `بررسی خودکار هر ${faNum(cfg.intervalMinutes)} دقیقه فعال شد.` : 'بررسی خودکار غیرفعال شد.');
  });

  $('alertMinDiscount')?.addEventListener('input', (e) => {
    const val = Number(e.target.value) || 55;
    if ($('alertMinDiscountValue')) $('alertMinDiscountValue').textContent = `${faNum(val)}٪`;
  });

  $('alertMinDiscount')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.minDiscount = Math.max(15, Math.min(90, Number(e.target.value) || 55));
    saveAlertConfig(cfg);
  });

  $('alertIntervalSelect')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.intervalMinutes = Number(e.target.value) || 30;
    saveAlertConfig(cfg);
    if (cfg.enabled) {
      setAlertStatus(`فاصله بررسی روی هر ${faNum(cfg.intervalMinutes)} دقیقه تنظیم شد.`);
    }
  });

  document.querySelectorAll('#alertSiteChecks input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const selected = [...document.querySelectorAll('#alertSiteChecks input[type="checkbox"]:checked')].map((el) => el.value);
      if (!selected.length) {
        cb.checked = true;
        showToast('حداقل یک فروشگاه باید انتخاب شود');
        return;
      }
      const cfg = loadAlertConfig();
      cfg.sites = selected;
      saveAlertConfig(cfg);
    });
  });

  $('alertKeywordsInput')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.keywords = parseAlertKeywords(e.target.value);
    saveAlertConfig(cfg);
  });

  $('alertQuietToggle')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.quietEnabled = !!e.target.checked;
    saveAlertConfig(cfg);
    const quietRow = $('alertQuietHoursRow');
    if (quietRow) quietRow.classList.toggle('hidden', !cfg.quietEnabled);
  });

  $('alertQuietStart')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.quietStartHour = Number(e.target.value) || 0;
    saveAlertConfig(cfg);
  });

  $('alertQuietEnd')?.addEventListener('change', (e) => {
    const cfg = loadAlertConfig();
    cfg.quietEndHour = Number(e.target.value) || 0;
    saveAlertConfig(cfg);
  });

  $('alertRequestPermBtn')?.addEventListener('click', () => {
    requestAlertPermission();
  });

  $('alertBatteryBtn')?.addEventListener('click', () => {
    if (isNativeAndroid() && typeof window.TakhfifNative?.openBatteryOptimizationSettings === 'function') {
      window.TakhfifNative.openBatteryOptimizationSettings();
    }
  });

  $('alertCheckNowBtn')?.addEventListener('click', () => {
    if (
      isNativeAndroid() &&
      typeof window.TakhfifNative?.runDiscountAlertCheckNow === 'function' &&
      typeof window.TakhfifNative?.getDiscountAlertStatus === 'function'
    ) {
      const btn = $('alertCheckNowBtn');
      if (btn) btn.disabled = true;
      setAlertStatus('در حال تست سرویس پس‌زمینه اندروید…');
      try {
        window.TakhfifNative.runDiscountAlertCheckNow();
      } catch {
        if (btn) btn.disabled = false;
        runDiscountAlertCheck({ manual: true });
      }
      return;
    }
    runDiscountAlertCheck({ manual: true });
  });

  $('discountAlertApplyBtn')?.addEventListener('click', () => {
    applyDiscountAlertFilter();
  });

  $('discountAlertDismissBtn')?.addEventListener('click', () => {
    pendingAlertConfirm = null;
  });

  window.__takhfifOnNotifPermission = (granted) => {
    updateAlertPermStatusText();
    showToast(granted ? 'مجوز اعلان فعال شد' : 'مجوز اعلان تأیید نشد');
    if (granted) syncAlertConfigToNative();
    renderNativeAlertDiag();
  };

  window.__takhfifOnAlertStatus = (rawStatus) => {
    const btn = $('alertCheckNowBtn');
    if (btn) btn.disabled = false;
    renderNativeAlertDiag(rawStatus);
    try {
      const st = typeof rawStatus === 'string' ? JSON.parse(rawStatus) : rawStatus;
      if (st?.reason === 'ok') {
        const targetNote = st.targetHitsCount > 0 ? ` (${faNum(st.targetHitsCount)} مورد قیمت هدف)` : '';
        setAlertStatus(`تست موفق بود: ${faNum(st.freshCount || 0)} تخفیف پیدا شد${targetNote} و اعلان ارسال شد.`);
      } else if (st?.reason === 'quiet_hours') {
        setAlertStatus('در حال حاضر ساعات سکوت فعال است؛ اعلان در این بازه ارسال نمی‌شود.');
      } else if (st?.reason === 'no_permission') {
        setAlertStatus('مجوز اعلان برای برنامه فعال نیست؛ روی «مجوز اعلان» بزنید.');
      } else if (st?.reason === 'no_matches') {
        setAlertStatus('در تست پس‌زمینه، تخفیفی بالای درصد انتخابی پیدا نشد.');
      } else if (st?.reason === 'notify_failed') {
        setAlertStatus('اعلان توسط سیستم اندروید نمایش داده نشد (تنظیمات اعلان گوشی را بررسی کنید).');
      }
    } catch {
      // ignore
    }
  };

  window.__takhfifOnDiscountAlert = (rawPayload) => {
    showDiscountAlertConfirm(rawPayload);
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event?.data?.type === 'DISCOUNT_ALERT_CLICK' && event.data.payload) {
        showDiscountAlertConfirm(event.data.payload);
      }
    });
  }
}

function initDiscountAlerts(urlParams) {
  bindDiscountAlertEvents();
  renderAlertSettings();
  const cfg = loadAlertConfig();
  syncAlertConfigToNative(cfg);
  scheduleWebAlertLoop(cfg);

  // Check if launched from Android notification
  if (isNativeAndroid() && typeof window.TakhfifNative?.consumePendingAlert === 'function') {
    const raw = window.TakhfifNative.consumePendingAlert();
    if (raw) {
      setTimeout(() => showDiscountAlertConfirm(raw), 150);
      return;
    }
  }

  // Check if launched from Web/PWA notification URL parameters
  if (urlParams && urlParams.get('alert') === '1') {
    const sitesRaw = (urlParams.get('sites') || '').split(',').filter(Boolean);
    const catsRaw = (urlParams.get('cats') || '').split(',').filter(Boolean);
    const alertPayload = {
      minDiscount: Number(urlParams.get('minDiscount')) || 55,
      maxDiscount: Number(urlParams.get('maxDiscount')) || Number(urlParams.get('minDiscount')) || 55,
      count: Number(urlParams.get('count')) || 0,
      sites: sitesRaw.length ? sitesRaw : ['okala', 'digikala', 'jet'],
      categories: catsRaw,
      category: urlParams.get('cat') || '',
      sampleTitle: urlParams.get('sample') || '',
    };
    setTimeout(() => showDiscountAlertConfirm(alertPayload), 150);
    // Clean URL so refresh doesn't re-open the confirmation dialog
    try {
      const clean = new URL(location.href);
      ['alert', 'minDiscount', 'maxDiscount', 'count', 'cats', 'sample'].forEach((k) => clean.searchParams.delete(k));
      history.replaceState(null, '', clean.pathname + clean.search + clean.hash);
    } catch {
      // ignore
    }
    return;
  }

  // On web, if enabled and interval has elapsed since last check, run quietly after initial render
  if (!isNativeAndroid() && cfg.enabled) {
    const meta = loadAlertMeta();
    const intervalMs = cfg.intervalMinutes * 60 * 1000;
    if (Date.now() - meta.lastCheckAt >= intervalMs) {
      setTimeout(() => runDiscountAlertCheck({ manual: false }), 4000);
    }
  }
}

/* ==========================================================================
 * v3.7.0 Features:
 *  5) Smart Unit-Price Substitution Suggestions (in Cart)
 *  6) Quick-Filter Presets Rail
 *  7) Offline Cached Deals Mode (for weak signal inside supermarkets)
 *  8) Seasonal Campaigns & Deals Calendar (Persian calendar + history)
 * ========================================================================== */

const OFFLINE_DEALS_KEY = 'takhfif:offlineDeals:v1';
const OFFLINE_MAX_GROUPS = 90;
const CAMPAIGN_REMINDERS_KEY = 'takhfif:campaignReminders:v1';

/* ---------- 5. Unit-Price Substitutions ---------- */

const CLIENT_UNIT_STOPWORDS = new Set([
  'و', 'با', 'در', 'از', 'به', 'برای', 'مدل', 'بسته', 'نوع', 'یک', 'تک', 'پک',
  'عدد', 'عددی', 'تایی', 'گرم', 'گرمی', 'کیلو', 'کیلوگرم', 'کیلوگرمی', 'کیلویی',
  'لیتر', 'لیتری', 'میلی', 'میلیلیتر', 'میلیلیتری', 'سیسی', 'برگ', 'برگی', 'مقدار',
  'kg', 'gr', 'g', 'ml', 'cc', 'l', 'x',
]);

function clientAsciiDigits(text) {
  return String(text || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function computeClientUnitPrice(title, finalPrice) {
  const price = Number(finalPrice);
  if (!Number.isFinite(price) || price <= 0) return null;
  const norm = clientAsciiDigits(title)
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/(?<![\d/])([1-9])\s*\/\s*([1-9])(?![\d/])/g, (_, a, b) => {
      const val = Number(a) / Number(b);
      return Number.isFinite(val) ? String(val) : `${a}/${b}`;
    })
    .replace(/نیم\s*(کیلو|لیتر)/g, '0.5 $1');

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
    const effMult = base === 'عدد' ? 1 : packMult;
    const totalBase = rawNum * mult * effMult;
    if ((base === 'کیلو' || base === 'لیتر') && (totalBase < 0.01 || totalBase > 100)) continue;
    if (base === 'عدد' && (totalBase < 2 || totalBase > 500)) continue;
    const pricePerUnit = Math.round(price / totalBase);
    if (!Number.isFinite(pricePerUnit) || pricePerUnit <= 0) continue;
    const unitText = base === 'عدد' ? 'عدد' : m[2].replace(/\s+/g, ' ').trim();
    return {
      totalBase,
      baseUnit: base,
      pricePerUnit,
      label,
      measureText: effMult > 1 ? `${effMult}×${rawNum} ${unitText}` : `${rawNum} ${unitText}`,
    };
  }
  return null;
}

function extractCoreProductTokens(title) {
  const norm = clientAsciiDigits(title)
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/(\d+(?:\.\d+)?)\s*([\p{L}]+)/gu, '$1 $2')
    .replace(/([\p{L}]+)\s*(\d+(?:\.\d+)?)/gu, '$1 $2')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
  const tokens = [];
  for (const t of norm.split(' ')) {
    if (!t || t.length < 2) continue;
    if (/^\d+(?:\.\d+)?$/.test(t)) continue;
    if (CLIENT_UNIT_STOPWORDS.has(t)) continue;
    tokens.push(t);
  }
  return new Set(tokens);
}

function findUnitPriceSubstitutions(pendingItems) {
  if (!Array.isArray(pendingItems) || !pendingItems.length) return [];

  // Pool offers from live loaded groups + offline snapshot
  const pool = [];
  const seenKeys = new Set();
  const pushOffer = (offer) => {
    if (!offer || !offer.title || !(Number(offer.final) > 0)) return;
    const key = `${offer.site}||${offer.shop || ''}||${offer.title}||${offer.final}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const up = computeClientUnitPrice(offer.title, offer.final);
    if (!up) return;
    pool.push({
      ...offer,
      final: Number(offer.final),
      unitPrice: up,
      coreTokens: extractCoreProductTokens(offer.title),
    });
  };

  for (const g of state.loadedGroups || []) {
    if (Array.isArray(g?.offers)) g.offers.forEach(pushOffer);
  }
  const snap = readOfflineDealsSnapshot();
  if (Array.isArray(snap?.groups)) {
    for (const g of snap.groups) {
      if (Array.isArray(g?.offers)) g.offers.forEach(pushOffer);
    }
  }
  if (!pool.length) return [];

  const suggestions = [];
  for (const item of pendingItems) {
    const curUnit = computeClientUnitPrice(item.title, item.price);
    if (!curUnit) continue;
    const curTokens = extractCoreProductTokens(item.title);
    if (curTokens.size < 2) continue;

    let best = null;
    for (const cand of pool) {
      if (cand.unitPrice.baseUnit !== curUnit.baseUnit) continue;
      if (cand.title === item.title && cand.site === item.site && String(cand.shop || '') === String(item.shop || '')) continue;
      // Must be at least 8% cheaper per unit
      const savingPct = Math.round(((curUnit.pricePerUnit - cand.unitPrice.pricePerUnit) / curUnit.pricePerUnit) * 100);
      if (savingPct < 8) continue;

      let shared = 0;
      for (const tok of curTokens) {
        if (cand.coreTokens.has(tok)) shared++;
      }
      if (shared < 2) continue;
      const minSize = Math.min(curTokens.size, cand.coreTokens.size);
      const overlap = shared / Math.max(1, minSize);
      if (overlap < 0.6) continue;

      if (!best || savingPct > best.savingPct || (savingPct === best.savingPct && overlap > best.overlap)) {
        best = { item, curUnit, cand, savingPct, overlap };
      }
    }
    if (best) suggestions.push(best);
  }
  return suggestions.sort((a, b) => b.savingPct - a.savingPct).slice(0, 4);
}

function renderUnitPriceSubstitutions() {
  const box = $('unitSubBox');
  if (!box) return;
  const pending = state.cart.filter((c) => !c.checked);
  const subs = findUnitPriceSubstitutions(pending);
  if (!subs.length) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="unit-sub-head">
      <span>${icon('scale', 15)} پیشنهاد جایگزین به‌صرفه‌تر (بر اساس قیمت واحد)</span>
      <span>${faNum(subs.length)} پیشنهاد</span>
    </div>
    <div class="unit-sub-list">
      ${subs
        .map((s, idx) => {
          const packHint =
            Math.abs(s.cand.unitPrice.totalBase - s.curUnit.totalBase) > 0.01
              ? `${s.curUnit.measureText} ← ${s.cand.unitPrice.measureText}`
              : `${SITE_NAMES[s.cand.site] || s.cand.site}`;
          return `
            <div class="unit-sub-row">
              <div class="unit-sub-info">
                <span class="unit-sub-current">به‌جای: ${escapeHtml(s.item.title)} (${escapeHtml(s.curUnit.label)}: ${fmt(s.curUnit.pricePerUnit)} تومان)</span>
                <span class="unit-sub-target">${escapeHtml(s.cand.title)}</span>
                <div class="unit-sub-meta">
                  <span class="unit-sub-saving">${faNum(s.savingPct)}٪ به‌صرفه‌تر</span>
                  <span>${escapeHtml(s.cand.unitPrice.label)}: ${fmt(s.cand.unitPrice.pricePerUnit)} تومان</span>
                  <span>· ${fmt(s.cand.final)} تومان</span>
                  <span>· ${escapeHtml(packHint)}</span>
                </div>
              </div>
              <button type="button" class="btn primary btn-sm" data-sub-idx="${idx}">جایگزین در سبد</button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  box.querySelectorAll('[data-sub-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = subs[Number(btn.dataset.subIdx)];
      if (!s) return;
      const idx = state.cart.findIndex((c) => c.id === s.item.id);
      if (idx === -1) return;
      const existing = state.cart[idx];
      const nextId = s.cand.id || `${s.cand.site}:${s.cand.shop || ''}:${s.cand.title}`;
      state.cart[idx] = {
        ...existing,
        id: nextId,
        title: s.cand.title,
        site: s.cand.site,
        shop: s.cand.shop || '',
        price: s.cand.final,
        oldPrice: s.cand.price || s.cand.oldPrice || s.cand.final,
        discountPct: s.cand.discountPct || 0,
        url: s.cand.url || existing.url,
        image: s.cand.image || existing.image,
        deliveryFee: s.cand.deliveryFee ?? null,
        deliveryTime: s.cand.deliveryTime ?? null,
        deliveryTimeText: s.cand.deliveryTimeText || '',
        isAmazing: !!s.cand.isAmazing,
      };
      saveJson(CART_KEY, state.cart);
      updateCounts();
      renderCart();
      showToast(`با گزینه ${faNum(s.savingPct)}٪ به‌صرفه‌تر جایگزین شد`);
    });
  });
}

/* ---------- 6. Quick-Filter Presets Rail ---------- */

const QUICK_PRESETS = [
  { id: 'breakfast_eco', label: 'صبحانه اقتصادی', icon: 'breakfast', categoryId: 'breakfast', minDiscount: 15, realOnly: true, sort: 'unit_price' },
  { id: 'protein_hot', label: 'پروتئین پرتخفیف', icon: 'protein', categoryId: 'protein', minDiscount: 20, realOnly: true, sort: 'discount' },
  { id: 'cleaning_real', label: 'شوینده‌های واقعی', icon: 'cleaning', categoryId: 'cleaning', minDiscount: 20, realOnly: true, sort: 'unit_price' },
  { id: 'dairy_value', label: 'لبنیات به‌صرفه', icon: 'dairy', categoryId: 'dairy', minDiscount: 15, realOnly: false, sort: 'unit_price' },
  { id: 'coffee_tea', label: 'قهوه و چای', icon: 'drinks', query: 'قهوه چای', minDiscount: 15, realOnly: true, sort: 'discount' },
  { id: 'hot_50', label: 'تخفیف ۵۰٪+', icon: 'flame', mode: 'deals', minDiscount: 50, realOnly: true, sort: 'discount' },
];

function renderQuickPresets() {
  const rail = $('presetRail');
  if (!rail) return;
  const activeId = state.activePresetId || '';
  const chipsHtml = QUICK_PRESETS.map(
    (p) => `
      <button type="button" class="preset-chip${activeId === p.id ? ' active' : ''}" data-preset-id="${p.id}" aria-pressed="${activeId === p.id ? 'true' : 'false'}">
        ${icon(p.icon, 13)}
        <span>${escapeHtml(p.label)}</span>
      </button>
    `,
  ).join('');
  const campBtn = `
    <button type="button" class="preset-chip preset-campaign-chip" id="openCampaignsChip">
      ${icon('sparkles', 13)}
      <span>تقویم کمپین‌ها</span>
    </button>
  `;
  rail.innerHTML = chipsHtml + campBtn;

  rail.querySelectorAll('[data-preset-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = QUICK_PRESETS.find((x) => x.id === btn.dataset.presetId);
      if (preset) applyQuickPreset(preset);
    });
  });
  $('openCampaignsChip')?.addEventListener('click', openCampaignsModal);
}

async function applyQuickPreset(preset) {
  if (state.activePresetId === preset.id) {
    state.activePresetId = '';
    clearFilters();
    renderQuickPresets();
    showToast('پریست فیلتر غیرفعال شد');
    return;
  }
  state.activePresetId = preset.id;
  if ($('minDiscount')) $('minDiscount').value = String(preset.minDiscount || 0);
  if ($('realDiscountOnly')) $('realDiscountOnly').checked = !!preset.realOnly;
  if ($('freeDeliveryOnly')) $('freeDeliveryOnly').checked = false;
  if ($('amazingOnly')) $('amazingOnly').checked = false;
  if ($('hasCouponOrDelDiscountOnly')) $('hasCouponOrDelDiscountOnly').checked = false;
  if ($('lowStockOnly')) $('lowStockOnly').checked = false;
  if ($('hasUnitPriceOnly')) $('hasUnitPriceOnly').checked = preset.sort === 'unit_price';
  if (preset.sort) {
    state.sort = preset.sort;
    renderSortChips();
  }
  renderQuickPresets();
  syncFiltersFromInputs();
  showToast(`پریست «${preset.label}» اعمال شد`);

  if (preset.categoryId) {
    const cats = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
    const cat = cats.find((c) => c.id === preset.categoryId);
    if (cat) {
      await loadCategory(cat);
      return;
    }
  }
  if (preset.query) {
    if ($('searchInput')) $('searchInput').value = preset.query;
    await doSearch(preset.query);
    return;
  }
  await loadDeals();
}

/* ---------- 7. Offline Cached Deals Mode ---------- */

function readOfflineDealsSnapshot() {
  const snap = loadJson(OFFLINE_DEALS_KEY, null);
  if (!snap || !Array.isArray(snap.groups) || !snap.groups.length) return null;
  return snap;
}

function saveOfflineDealsSnapshot(data) {
  if (!data || !Array.isArray(data.groups) || !data.groups.length) return;
  try {
    const compactGroups = data.groups.slice(0, OFFLINE_MAX_GROUPS).map((g) => ({
      key: g.key,
      title: g.title,
      image: g.image || '',
      unitPrice: g.unitPrice || null,
      doubleProfitScore: g.doubleProfitScore ?? null,
      hasFakeDiscount: !!g.hasFakeDiscount,
      best: g.best || null,
      offers: Array.isArray(g.offers)
        ? g.offers.slice(0, 4).map((o) => ({
            id: o.id,
            site: o.site,
            shop: o.shop || '',
            title: o.title,
            price: o.price,
            final: o.final,
            discountPct: o.discountPct || 0,
            url: o.url || '',
            image: o.image || '',
            deliveryFee: o.deliveryFee ?? null,
            deliveryTime: o.deliveryTime ?? null,
            deliveryTimeText: o.deliveryTimeText || '',
            isAmazing: !!o.isAmazing,
            isRealDiscount: o.isRealDiscount !== false,
            remaining: o.remaining ?? null,
            distanceKm: o.distanceKm ?? null,
            coupons: Array.isArray(o.coupons) ? o.coupons.slice(0, 2) : [],
            deliveryDiscount: o.deliveryDiscount || null,
          }))
        : [],
    }));
    const totalOffers = compactGroups.reduce((sum, g) => sum + (g.offers?.length || 0), 0);
    const snap = {
      at: Date.now(),
      addressLabel: state.app?.address?.label || state.app?.address?.displayName || '',
      title: data.title || 'پیشنهادهای ویژه',
      groups: compactGroups,
      totalOffers,
    };
    localStorage.setItem(OFFLINE_DEALS_KEY, JSON.stringify(snap));
    renderOfflineCacheCard();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function formatOfflineTime(ts) {
  if (!ts) return 'نامشخص';
  try {
    return new Date(ts).toLocaleString('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function renderOfflineCacheCard() {
  const el = $('offlineCacheSummary');
  const openBtn = $('openOfflineCacheBtn');
  const clearBtn = $('clearOfflineCacheBtn');
  if (!el) return;
  const snap = readOfflineDealsSnapshot();
  if (!snap) {
    el.textContent = 'هنوز تخفیفی برای حالت آفلاین ذخیره نشده است. با باز کردن پیشنهادهای ویژه، آخرین لیست به‌صورت خودکار ذخیره می‌شود.';
    if (openBtn) openBtn.disabled = true;
    if (clearBtn) clearBtn.disabled = true;
    return;
  }
  el.textContent = `${faNum(snap.totalOffers || snap.groups.length)} پیشنهاد از آخرین بازدید ذخیره شده (${formatOfflineTime(snap.at)})${
    snap.addressLabel ? ` · ${snap.addressLabel}` : ''
  }.`;
  if (openBtn) openBtn.disabled = false;
  if (clearBtn) clearBtn.disabled = false;
}

function updateOfflineBanner() {
  const banner = $('offlineBanner');
  const textEl = $('offlineBannerText');
  if (!banner || !textEl) return;
  const snap = readOfflineDealsSnapshot();
  const show = !navigator.onLine || !!state.offlineMode;
  banner.hidden = !show;
  if (!show) return;
  if (state.offlineMode && snap) {
    textEl.textContent = `نمایش کش آفلاین (${faNum(snap.groups.length)} کالا · ذخیره‌شده ${formatOfflineTime(snap.at)}) — مناسب اینترنت ضعیف داخل فروشگاه.`;
  } else if (!navigator.onLine && snap) {
    textEl.textContent = `اتصال اینترنت قطع است. ${faNum(snap.totalOffers || snap.groups.length)} پیشنهاد آفلاین (${formatOfflineTime(snap.at)}) آماده مشاهده است.`;
  } else {
    textEl.textContent = 'اتصال اینترنت قطع است. پس از برقراری ارتباط، روی «تلاش مجدد» بزنید.';
  }
  const browseBtn = $('offlineBrowseBtn');
  if (browseBtn) browseBtn.hidden = !snap || !!state.offlineMode;
}

function loadOfflineDealsMode(query = '', opts = {}) {
  const snap = readOfflineDealsSnapshot();
  if (!snap || !Array.isArray(snap.groups) || !snap.groups.length) {
    if (!opts.auto) showToast('کش آفلاینی ذخیره نشده است');
    return false;
  }
  const qNorm = String(query || '').trim().toLowerCase();
  const filteredGroups = qNorm
    ? snap.groups.filter((g) => String(g.title || '').toLowerCase().includes(qNorm))
    : snap.groups;

  state.offlineMode = true;
  state.hasMore = false;
  state.mode = qNorm ? 'search' : 'deals';
  renderResults(
    {
      title: qNorm ? `کش آفلاین: «${qNorm}»` : `${snap.title || 'پیشنهادهای ویژه'} (کش آفلاین)`,
      groups: filteredGroups,
      page: 1,
      hasMore: false,
      updatedAt: snap.at,
      errors: [],
      notes: [],
    },
    { fromCache: true },
  );
  setCacheChip(`کش آفلاین · ${formatOfflineTime(snap.at)}`);
  updateOfflineBanner();
  if (!opts.auto) showToast(`${faNum(filteredGroups.length)} کالا از کش آفلاین نمایش داده شد`);
  return true;
}

function bindOfflineControls() {
  $('offlineBrowseBtn')?.addEventListener('click', () => {
    loadOfflineDealsMode(currentSearchBoxQuery());
  });
  $('offlineRetryBtn')?.addEventListener('click', () => {
    state.offlineMode = false;
    updateOfflineBanner();
    reloadCurrent(true);
  });
  $('openOfflineCacheBtn')?.addEventListener('click', () => {
    closeModal('accountsModal');
    loadOfflineDealsMode('');
  });
  $('clearOfflineCacheBtn')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(OFFLINE_DEALS_KEY);
    } catch {
      // ignore
    }
    renderOfflineCacheCard();
    updateOfflineBanner();
    showToast('کش آفلاین پاک شد');
  });
  window.addEventListener('online', () => {
    updateOfflineBanner();
    if (state.offlineMode) showToast('اینترنت وصل شد — برای قیمت‌های زنده روی «تلاش مجدد» بزنید');
  });
  window.addEventListener('offline', () => {
    updateOfflineBanner();
    showToast('اینترنت قطع شد؛ می‌توانید از کش آفلاین استفاده کنید');
  });
  renderOfflineCacheCard();
  updateOfflineBanner();
}

/* ---------- 8. Seasonal Campaigns & Deals Calendar ---------- */

const PERSIAN_MONTH_DAYS = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
const PERSIAN_MONTH_NAMES = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

const SEASONAL_CAMPAIGNS = [
  {
    id: 'weekend_supermarket',
    title: 'تخفیف آخر هفته سوپرمارکتی',
    windowLabel: 'هر پنج‌شنبه و جمعه',
    recurring: 'weekend',
    tip: 'پنج‌شنبه‌ها و جمعه‌ها معمولاً بیشترین تخفیف ارسال و کالاهای مصرفی هفتگی روی اکالا، جت و اسنپ‌مارکت فعال می‌شود.',
    keywords: ['لبنیات', 'شیر', 'ماست', 'پنیر', 'مرغ', 'تخم مرغ'],
    categoryId: 'dairy',
    query: '',
  },
  {
    id: 'black_friday',
    title: 'جمعه سیاه (بلک فرایدی)',
    windowLabel: '۱ تا ۱۰ آذر',
    startMonth: 9, startDay: 1, endMonth: 9, endDay: 10,
    tip: 'بیشترین رقابت قیمتی سال بین دیجی‌کالا، باسلام و سوپرمارکت‌های آنلاین برای خرید عمده خواربار، شوینده و نوشیدنی.',
    keywords: ['روغن', 'برنج', 'شوینده', 'پودر', 'قهوه', 'شکلات'],
    categoryId: 'groceries',
    query: '',
  },
  {
    id: 'yalda',
    title: 'شب یلدا و تنقلات',
    windowLabel: '۲۲ تا ۳۰ آذر',
    startMonth: 9, startDay: 22, endMonth: 9, endDay: 30,
    tip: 'بهترین زمان برای پیگیری آجیل، تخمه، میوه، شکلات و نوشیدنی؛ قیمت‌ها را حداقل یک هفته قبل با تاریخچه مقایسه کنید.',
    keywords: ['آجیل', 'پسته', 'تخمه', 'انار', 'شکلات', 'شیرینی'],
    categoryId: 'snacks',
    query: '',
  },
  {
    id: 'nowruz',
    title: 'نوروز و خانه‌تکانی',
    windowLabel: '۱۵ اسفند تا ۵ فروردین',
    startMonth: 12, startDay: 15, endMonth: 1, endDay: 5,
    tip: 'کمپین‌های شوینده، دستمال کاغذی، شیرینی و پذیرایی نوروز در نیمه دوم اسفند به اوج می‌رسند.',
    keywords: ['شوینده', 'دستمال', 'مایع', 'شیرینی', 'آجیل', 'چای'],
    categoryId: 'cleaning',
    query: '',
  },
  {
    id: 'back_to_school',
    title: 'بازگشت به مدرسه (مهر)',
    windowLabel: '۲۰ شهریور تا ۵ مهر',
    startMonth: 6, startDay: 20, endMonth: 7, endDay: 5,
    tip: 'پیشنهادهای ویژه صبحانه، آبمیوه، کیک و تنقلات مدرسه‌ای در اکالا و دیجی‌کالا جت فعال می‌شود.',
    keywords: ['صبحانه', 'آبمیوه', 'کیک', 'بیسکویت', 'کره', 'عسل'],
    categoryId: 'breakfast',
    query: '',
  },
  {
    id: 'summer_drinks',
    title: 'خنکای تابستان (نوشیدنی و بستنی)',
    windowLabel: '۱ تیر تا ۳۱ مرداد',
    startMonth: 4, startDay: 1, endMonth: 5, endDay: 31,
    tip: 'پک‌های خانوادگی نوشابه، دلستر، آب معدنی و بستنی با خرید چندتایی قیمت واحد کمتری دارند.',
    keywords: ['بستنی', 'نوشابه', 'دلستر', 'آبمیوه', 'ماءالشعیر', 'دوغ'],
    categoryId: 'drinks',
    query: '',
  },
  {
    id: 'mid_month',
    title: 'خرید سر ماه و شارژ خواربار',
    windowLabel: '۱ تا ۵ هر ماه شمسی',
    recurring: 'month_start',
    tip: 'در ابتدای ماه معمولاً کوپن‌های ارسال رایگان و تخفیف سبد بالای فروشگاه‌ها تازه می‌شوند.',
    keywords: ['برنج', 'روغن', 'ماکارونی', 'رب', 'چای', 'قند'],
    categoryId: 'groceries',
    query: '',
  },
];

function getCurrentPersianDateParts() {
  try {
    const fmtDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    const parts = fmtDate.formatToParts(new Date());
    const year = Number(parts.find((p) => p.type === 'year')?.value) || 1405;
    const month = Number(parts.find((p) => p.type === 'month')?.value) || 1;
    const day = Number(parts.find((p) => p.type === 'day')?.value) || 1;
    return { year, month, day, weekday: new Date().getDay() };
  } catch {
    return { year: 1405, month: 10, day: 11, weekday: new Date().getDay() };
  }
}

function persianDayOfYear(month, day) {
  let sum = 0;
  for (let m = 0; m < Math.max(0, Math.min(11, month - 1)); m++) {
    sum += PERSIAN_MONTH_DAYS[m];
  }
  return sum + day;
}

function getCampaignTiming(campaign, nowP) {
  if (campaign.recurring === 'weekend') {
    const wd = nowP.weekday; // 4 = Thu, 5 = Fri
    if (wd === 4 || wd === 5) return { active: true, daysLeft: 0, label: 'هم‌اکنون فعال' };
    const days = (4 - wd + 7) % 7;
    return { active: false, daysLeft: days, label: `${faNum(days)} روز دیگر` };
  }
  if (campaign.recurring === 'month_start') {
    if (nowP.day >= 1 && nowP.day <= 5) return { active: true, daysLeft: 0, label: 'هم‌اکنون فعال' };
    const daysInCur = PERSIAN_MONTH_DAYS[Math.max(0, nowP.month - 1)] || 30;
    const days = Math.max(1, daysInCur - nowP.day + 1);
    return { active: false, daysLeft: days, label: `${faNum(days)} روز دیگر` };
  }
  const curDoy = persianDayOfYear(nowP.month, nowP.day);
  const startDoy = persianDayOfYear(campaign.startMonth, campaign.startDay);
  const endDoy = persianDayOfYear(campaign.endMonth, campaign.endDay);
  let active = false;
  if (startDoy <= endDoy) active = curDoy >= startDoy && curDoy <= endDoy;
  else active = curDoy >= startDoy || curDoy <= endDoy;
  if (active) return { active: true, daysLeft: 0, label: 'هم‌اکنون فعال' };
  const days = startDoy >= curDoy ? startDoy - curDoy : 365 - curDoy + startDoy;
  return { active: false, daysLeft: days, label: `${faNum(days)} روز دیگر` };
}

function findCampaignLowestHistory(campaign) {
  const hist = state.priceHistory || {};
  const keys = Array.isArray(campaign.keywords) ? campaign.keywords : [];
  let best = null;
  // Cross-reference favorite titles and cart items since priceHistory keys are product IDs
  const knownItems = [...(state.favorites || []), ...(state.cart || [])];
  for (const item of knownItems) {
    const title = String(item?.title || '');
    if (!keys.some((k) => title.includes(k))) continue;
    const entries = hist[item.id];
    if (!Array.isArray(entries) || !entries.length) continue;
    const minEntry = entries.reduce((acc, e) => (e && e.p > 0 && (!acc || e.p < acc.p) ? e : acc), null);
    if (!minEntry) continue;
    if (!best || minEntry.p < best.price) {
      best = { title, price: minEntry.p, at: minEntry.t };
    }
  }
  return best;
}

function loadCampaignReminders() {
  const arr = loadJson(CAMPAIGN_REMINDERS_KEY, []);
  return new Set(Array.isArray(arr) ? arr.map(String) : []);
}

function saveCampaignReminders(set) {
  saveJson(CAMPAIGN_REMINDERS_KEY, [...set]);
}

function renderCampaignsModal() {
  const hero = $('campaignsHero');
  const list = $('campaignsList');
  if (!hero || !list) return;
  const nowP = getCurrentPersianDateParts();
  const monthName = PERSIAN_MONTH_NAMES[Math.max(0, Math.min(11, nowP.month - 1))];
  hero.innerHTML = `
    <div class="campaigns-hero-date">امروز: ${faNum(nowP.day)} ${monthName} ${faNum(nowP.year)}</div>
    <div class="campaigns-hero-note">زمان‌بندی کمپین‌های پرطرفدار + مقایسه با کمترین قیمت ثبت‌شده در تاریخچه شما</div>
  `;

  const reminders = loadCampaignReminders();
  const ranked = SEASONAL_CAMPAIGNS.map((c) => ({ c, timing: getCampaignTiming(c, nowP) })).sort((a, b) => {
    if (a.timing.active !== b.timing.active) return a.timing.active ? -1 : 1;
    return a.timing.daysLeft - b.timing.daysLeft;
  });

  list.innerHTML = ranked
    .map(({ c, timing }) => {
      const remOn = reminders.has(c.id);
      const lowest = findCampaignLowestHistory(c);
      return `
        <article class="campaign-card${timing.active ? ' active' : ''}">
          <div class="campaign-head">
            <div>
              <div class="campaign-title">${escapeHtml(c.title)}</div>
              <div class="campaign-window">${escapeHtml(c.windowLabel)}</div>
            </div>
            <span class="campaign-countdown">${escapeHtml(timing.label)}</span>
          </div>
          <p class="campaign-tip">${escapeHtml(c.tip)}</p>
          ${
            lowest
              ? `<div class="campaign-history"><span>کمترین قیمت تاریخچه: <strong>${fmt(lowest.price)} تومان</strong></span><small>${escapeHtml(lowest.title.slice(0, 22))}</small></div>`
              : `<div class="campaign-history"><small>با افزودن کالا به علاقه‌مندی‌ها، کمترین قیمت ثبت‌شده اینجا نمایش داده می‌شود.</small></div>`
          }
          <div class="campaign-actions">
            <button type="button" class="btn primary btn-sm" data-campaign-open="${c.id}">مشاهده تخفیف‌ها</button>
            <button type="button" class="btn ghost btn-sm" data-campaign-remind="${c.id}">${remOn ? 'یادآور فعال ✓' : 'یادآور'}</button>
          </div>
        </article>
      `;
    })
    .join('');

  list.querySelectorAll('[data-campaign-open]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const camp = SEASONAL_CAMPAIGNS.find((x) => x.id === btn.dataset.campaignOpen);
      if (!camp) return;
      closeModal('campaignsModal');
      if (camp.categoryId) {
        const cats = state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES;
        const cat = cats.find((c) => c.id === camp.categoryId);
        if (cat) {
          await loadCategory(cat);
          return;
        }
      }
      if (camp.query) {
        if ($('searchInput')) $('searchInput').value = camp.query;
        await doSearch(camp.query);
        return;
      }
      await loadDeals();
    });
  });

  list.querySelectorAll('[data-campaign-remind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.campaignRemind;
      const next = loadCampaignReminders();
      if (next.has(id)) {
        next.delete(id);
        showToast('یادآور کمپین خاموش شد');
      } else {
        next.add(id);
        showToast('یادآور کمپین فعال شد');
      }
      saveCampaignReminders(next);
      renderCampaignsModal();
    });
  });
}

function openCampaignsModal() {
  renderCampaignsModal();
  openModal('campaignsModal');
}

function initV37Features() {
  state.activePresetId = '';
  state.offlineMode = false;
  renderQuickPresets();
  bindOfflineControls();
  // Notify user gently once per session if a reminded campaign is currently active
  const nowP = getCurrentPersianDateParts();
  const reminders = loadCampaignReminders();
  const activeReminded = SEASONAL_CAMPAIGNS.find((c) => reminders.has(c.id) && getCampaignTiming(c, nowP).active);
  if (activeReminded) {
    setTimeout(() => showToast(`کمپین فعال است: ${activeReminded.title}`), 2500);
  }
}

init();

