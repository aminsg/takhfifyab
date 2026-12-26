const SITE_NAMES = {
  jet: 'دیجی‌کالا جت',
  okala: 'اکالا',
  snapp: 'اسنپ‌مارکت',
  basalam: 'باسلام',
  digikala: 'هایپرمارکت دیجی‌کالا',
};

const SITE_KEYS = ['jet', 'okala', 'snapp', 'basalam', 'digikala'];

const FALLBACK_CATEGORIES = [
  { id: 'dairy', title: 'لبنیات', emoji: '🥛', query: 'لبنیات' },
  { id: 'protein', title: 'گوشت و پروتئین', emoji: '🍗', query: 'گوشت', business: 'meat_shop' },
  { id: 'fruit', title: 'میوه و سبزیجات', emoji: '🍎', query: 'میوه', business: 'produce' },
  { id: 'drinks', title: 'نوشیدنی‌ها', emoji: '🧃', query: 'نوشیدنی' },
  { id: 'snacks', title: 'تنقلات', emoji: '🍫', query: 'تنقلات' },
  { id: 'breakfast', title: 'صبحانه', emoji: '🥣', query: 'صبحانه' },
  { id: 'groceries', title: 'خواربار', emoji: '🛒', query: 'خواربار' },
  { id: 'cleaning', title: 'شوینده و نظافت', emoji: '🧼', query: 'شوینده' },
  { id: 'hygiene', title: 'بهداشتی', emoji: '🧴', query: 'بهداشتی' },
];

const AUTO_REFRESH_MS = 180000;
const THEME_KEY = 'takhfif:theme';

const SORT_OPTIONS = [
  { value: 'discount', label: 'بیشترین تخفیف (درصد قیمت)' },
  { value: 'saving', label: 'بیشترین تخفیف (مبلغ تومان)' },
  { value: 'price', label: 'قیمت پایین به بالا' },
  { value: 'price_desc', label: 'قیمت بالا به پایین' },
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

const state = {
  app: null,
  selectedSites: new Set(SITE_KEYS),
  sort: 'discount',
  mode: 'deals',
  category: null,
  loading: false,
  loadingMore: false,
  reqSeq: 0,
  page: 1,
  hasMore: false,
  query: '',
  feedTitle: '',
  updatedAt: null,
  shownCount: 0,
  seenKeys: new Set(),
  filters: { minDiscount: 0, minPrice: null, maxPrice: null, maxDistance: null },
  filtersActive: false,
  visibleCount: 0,
  prefetch: null,
  favorites: [],
  cart: [],
  multiAddress: false,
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

async function api(path, options = {}) {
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

/* ---------- local storage: favorites & shopping list ---------- */

const FAV_KEY = 'takhfif:favorites';
const CART_KEY = 'takhfif:cart';

function loadStored(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveStored(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

function parsePrice(raw) {
  const digits = String(raw ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function itemFromGroup(group) {
  const b = group.best;
  return {
    id: group.id,
    title: group.title,
    image: group.image || b.image || '',
    price: b.final,
    old: b.old || null,
    discountPct: b.discountPct || 0,
    site: b.site,
    shop: b.shop || '',
    url: b.url,
    address: state.multiAddress && b.addressLabel ? b.addressLabel : '',
  };
}

function updateToolCounts() {
  const favEl = $('favCount');
  const cartEl = $('cartCount');
  if (favEl) favEl.textContent = faNum(state.favorites.length);
  const pending = state.cart.reduce((n, i) => n + (i.checked ? 0 : i.qty || 1), 0);
  if (cartEl) cartEl.textContent = faNum(pending);
}

function syncFavButtons() {
  document.querySelectorAll('.fav-btn').forEach((btn) => {
    const on = state.favorites.some((f) => f.id === btn.dataset.favId);
    btn.classList.toggle('active', on);
    btn.textContent = on ? '❤️' : '🤍';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function toggleFavorite(item) {
  const i = state.favorites.findIndex((f) => f.id === item.id);
  if (i >= 0) {
    state.favorites.splice(i, 1);
    setStatus('از علاقه‌مندی‌ها حذف شد');
  } else {
    state.favorites.unshift({ ...item, savedAt: Date.now() });
    setStatus('به علاقه‌مندی‌ها اضافه شد');
  }
  saveStored(FAV_KEY, state.favorites);
  updateToolCounts();
  syncFavButtons();
}

function addToCart(item) {
  const found = state.cart.find((c) => c.id === item.id);
  if (found) found.qty = (found.qty || 1) + 1;
  else state.cart.unshift({ ...item, qty: 1, checked: false });
  saveStored(CART_KEY, state.cart);
  updateToolCounts();
  setStatus(`«${item.title}» به لیست خرید اضافه شد`);
}

async function shareLink(url, title) {
  try {
    if (navigator.share) {
      await navigator.share({ title: title || 'تخفیف‌یاب', url });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        /* try the old way below */
      }
    }
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      ta.remove();
    }
    setStatus(copied ? 'لینک کپی شد' : 'کپی کردن لینک ممکن نشد', copied ? 'info' : 'error');
  } catch {
    setStatus('کپی کردن لینک ممکن نشد', 'error');
  }
}

function shareCurrent() {
  if (state.mode === 'search' && state.query) {
    const url = `${location.origin}${location.pathname}?q=${encodeURIComponent(state.query)}&sort=${encodeURIComponent(state.sort)}`;
    return shareLink(url, `جستجوی «${state.query}» در تخفیف‌یاب`);
  }
  return shareLink(location.origin + location.pathname, 'تخفیف‌یاب');
}

function renderFavorites() {
  const box = $('favList');
  box.innerHTML = '';
  if (!state.favorites.length) {
    box.innerHTML = '<div class="list-empty">هنوز محصولی را ذخیره نکرده‌اید. روی قلب کارت‌ها بزنید.</div>';
    return;
  }
  for (const item of state.favorites) {
    const row = document.createElement('div');
    row.className = 'list-row';
    const img = item.image ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy" />` : '';
    const siteName = SITE_NAMES[item.site] || item.site;
    row.innerHTML = `
      ${img}
      <div class="list-info">
        <a class="list-title" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
        <span class="list-meta">${fmt(item.price)} تومان${item.discountPct ? ` — ${faNum(item.discountPct)}٪ تخفیف` : ''} — ${escapeHtml(siteName)}${item.address ? ` — 📍 ${escapeHtml(item.address)}` : ''}</span>
      </div>
    `;
    const actions = document.createElement('div');
    actions.className = 'list-actions';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'btn ghost';
    add.textContent = 'به لیست خرید';
    add.addEventListener('click', () => addToCart(item));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.dataset.tip = 'حذف از علاقه‌مندی‌ها';
    del.setAttribute('aria-label', 'حذف از علاقه‌مندی‌ها');
    del.textContent = '🗑';
    del.addEventListener('click', () => {
      state.favorites = state.favorites.filter((f) => f.id !== item.id);
      saveStored(FAV_KEY, state.favorites);
      updateToolCounts();
      syncFavButtons();
      renderFavorites();
    });
    actions.append(add, del);
    row.appendChild(actions);
    box.appendChild(row);
  }
}

function renderCart() {
  const box = $('cartList');
  box.innerHTML = '';
  if (!state.cart.length) {
    box.innerHTML = '<div class="list-empty">لیست خرید خالی است. روی دکمه 🛒 کارت‌ها بزنید تا کالا اضافه شود.</div>';
    $('cartSummary').textContent = '';
    return;
  }
  const save = () => {
    saveStored(CART_KEY, state.cart);
    updateToolCounts();
    renderCart();
  };
  for (const item of state.cart) {
    const row = document.createElement('div');
    row.className = `list-row${item.checked ? ' checked' : ''}`;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!item.checked;
    cb.title = 'خریده شد';
    cb.addEventListener('change', () => {
      item.checked = cb.checked;
      save();
    });
    row.appendChild(cb);

    if (item.image) {
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = '';
      img.loading = 'lazy';
      row.appendChild(img);
    }
    const info = document.createElement('div');
    info.className = 'list-info';
    const siteName = SITE_NAMES[item.site] || item.site;
    info.innerHTML = `
      <a class="list-title" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
      <span class="list-meta">${fmt(item.price)} تومان — ${escapeHtml(siteName)}${item.address ? ` — 📍 ${escapeHtml(item.address)}` : ''}</span>
    `;
    row.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'list-actions';
    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'qty-btn';
    minus.textContent = '−';
    minus.title = 'یکی کمتر';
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
    plus.title = 'یکی بیشتر';
    plus.addEventListener('click', () => {
      item.qty = (item.qty || 1) + 1;
      save();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.dataset.tip = 'حذف از لیست';
    del.setAttribute('aria-label', 'حذف از لیست');
    del.textContent = '🗑';
    del.addEventListener('click', () => {
      state.cart = state.cart.filter((c) => c.id !== item.id);
      save();
    });
    actions.append(minus, qty, plus, del);
    row.appendChild(actions);
    box.appendChild(row);
  }
  const pending = state.cart.filter((c) => !c.checked);
  const total = pending.reduce((sum, c) => sum + c.price * (c.qty || 1), 0);
  const count = pending.reduce((n, c) => n + (c.qty || 1), 0);
  $('cartSummary').innerHTML = `<span>${faNum(count)} کالا در انتظار خرید</span><span>جمع: ${fmt(total)} تومان</span>`;
}

/* ---------- rendering: state ---------- */

function searchingAddresses() {
  const all = state.app?.addresses || [];
  const a = state.app?.address;
  if (!a) return [];
  return all.length > 1 && state.app?.searchAll !== false ? all : [a];
}

function renderAddress() {
  const a = state.app?.address;
  if (!a) return;
  const list = searchingAddresses();
  const extra = list.length > 1 ? ` — جستجو در ${faNum(list.length)} آدرس` : '';
  $('currentAddress').textContent = `آدرس فعلی: ${a.label}  (${faNum(a.lat.toFixed(4))}، ${faNum(a.lon.toFixed(4))})${extra}`;
  const sum = $('addressSummary');
  if (sum) sum.textContent = list.length > 1 ? `${faNum(list.length)} آدرس` : a.label;
  renderAddressList();
}

function renderAddressList() {
  const box = $('addressList');
  if (!box) return;
  const all = state.app?.addresses || [];
  const activeId = state.app?.address?.id;
  box.innerHTML = '';
  for (const addr of all) {
    const row = document.createElement('div');
    row.className = `address-item${addr.id === activeId ? ' active' : ''}`;
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'address-pick';
    pick.textContent = `${addr.label}${addr.id === activeId ? ' (آدرس فعلی)' : ''}`;
    pick.addEventListener('click', () => selectAddress(addr.id));
    row.appendChild(pick);
    if (all.length > 1) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.dataset.tip = 'حذف این آدرس';
      del.setAttribute('aria-label', 'حذف این آدرس');
      del.textContent = '🗑';
      del.addEventListener('click', () => removeAddress(addr.id));
      row.appendChild(del);
    }
    box.appendChild(row);
  }
  const wrap = $('searchAllWrap');
  if (wrap) wrap.classList.toggle('hidden', all.length < 2);
  const toggle = $('searchAll');
  if (toggle) toggle.checked = state.app?.searchAll !== false;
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
    afterAddressesChanged();
  } catch (err) {
    setStatus(err.message, 'error');
  }
}

async function removeAddress(id) {
  try {
    state.app = await api('/api/addresses/remove', { method: 'POST', body: JSON.stringify({ id }) });
    afterAddressesChanged();
  } catch (err) {
    setStatus(err.message, 'error');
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
    setStatus(err.message, 'error');
  }
}

function cityDistanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function activeCityLabel() {
  const a = state.app?.address;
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
  // Only mark a preset city when the address is close to it.
  return best && bestKm <= 25 ? best.label : null;
}

function renderPresetCities() {
  const box = $('cityChips');
  box.innerHTML = '';
  const active = activeCityLabel();
  for (const city of PRESET_CITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${city.label === active ? ' active' : ''}`;
    btn.textContent = city.label;
    if (city.label === active) btn.title = 'شهر فعلی';
    btn.addEventListener('click', () => setPresetCity(city));
    box.appendChild(btn);
  }
}

function renderAccounts() {
  const box = $('accounts');
  box.innerHTML = '';
  const okala = state.app?.okala || {};
  const jetAcc = state.app?.jet || {};
  const snappAcc = state.app?.snapp || {};
  const basalamAcc = state.app?.basalam || {};
  const sum = $('accountsSummary');
  if (sum) {
    const logged = [okala.loggedIn, jetAcc.loggedIn, snappAcc.loggedIn, basalamAcc.loggedIn].filter(Boolean).length;
    sum.textContent = logged ? `${faNum(logged)} حساب وارد شده` : 'بدون ورود';
  }

  box.appendChild(
    accountCard({
      name: 'اکالا',
      loggedIn: !!okala.loggedIn,
      stateText: okala.loggedIn ? `وارد شده با ${okala.masked}` : 'مهمان (جستجو محدود به دسته‌بندی)',
      loginLabel: 'ورود با پیامک',
      onLogin: openOkalaModal,
      onLogout: async () => {
        state.app = await api('/api/okala/logout', { method: 'POST', body: '{}' });
        renderAccounts();
      },
    }),
  );

  box.appendChild(
    accountCard({
      name: 'دیجی‌کالا جت',
      loggedIn: !!jetAcc.loggedIn,
      stateText: jetAcc.loggedIn ? `وارد شده با ${jetAcc.masked}` : 'بدون ورود (جستجو و پیشنهادها فعال است)',
      loginLabel: 'ورود با پیامک',
      onLogin: openJetModal,
      onLogout: async () => {
        state.app = await api('/api/jet/logout', { method: 'POST', body: '{}' });
        renderAccounts();
      },
    }),
  );

  box.appendChild(
    accountCard({
      name: 'اسنپ‌مارکت',
      loggedIn: !!snappAcc.loggedIn,
      stateText: snappAcc.loggedIn ? `وارد شده با ${snappAcc.masked}` : 'مهمان (جستجو و حراج‌ها فعال است)',
      loginLabel: 'ورود با پیامک',
      onLogin: () => openOtpModal('snapp'),
      onLogout: async () => {
        state.app = await api('/api/snapp/logout', { method: 'POST', body: '{}' });
        renderAccounts();
      },
    }),
  );

  box.appendChild(
    accountCard({
      name: 'باسلام',
      loggedIn: !!basalamAcc.loggedIn,
      stateText: basalamAcc.loggedIn ? `وارد شده با ${basalamAcc.masked}` : 'مهمان (فقط کالاهای دارای تخفیف)',
      loginLabel: 'ورود با پیامک',
      onLogin: () => openOtpModal('basalam'),
      onLogout: async () => {
        state.app = await api('/api/basalam/logout', { method: 'POST', body: '{}' });
        renderAccounts();
      },
    }),
  );

  box.appendChild(
    accountCard({
      name: 'هایپرمارکت دیجی‌کالا',
      loggedIn: false,
      stateText: 'بدون نیاز به ورود؛ جستجو و شگفت‌انگیزهای سوپرمارکت',
      loginLabel: '',
    }),
  );
}

function renderSortChips() {
  const box = $('sortChips');
  box.innerHTML = '';
  for (const opt of SORT_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sort-chip${state.sort === opt.value ? ' active' : ''}`;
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

function renderCategories() {
  const box = $('categoryChips');
  box.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `category-chip${state.category === null ? ' active' : ''}`;
  allBtn.dataset.id = 'all';
  allBtn.innerHTML = `<span class="emoji">🗂️</span><span>همه دسته‌ها</span>`;
  allBtn.addEventListener('click', () => {
    if (state.category === null && state.mode === 'deals') return;
    loadDeals();
  });
  box.appendChild(allBtn);

  for (const cat of state.app?.categories?.length ? state.app.categories : FALLBACK_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-chip${state.category?.id === cat.id ? ' active' : ''}`;
    btn.dataset.id = cat.id;
    btn.innerHTML = `<span class="emoji">${escapeHtml(cat.emoji || '')}</span><span>${escapeHtml(cat.title)}</span>`;
    btn.addEventListener('click', () => loadCategory(cat));
    box.appendChild(btn);
  }
}

function accountCard({ name, loggedIn, stateText, loginLabel, onLogin, onLogout }) {
  const el = document.createElement('div');
  el.className = 'account-card';

  const info = document.createElement('div');
  info.className = 'account-info';
  const n = document.createElement('span');
  n.className = 'account-name';
  n.textContent = name;
  const s = document.createElement('span');
  s.className = `account-state${loggedIn ? ' logged' : ''}`;
  s.textContent = stateText;
  info.append(n, s);
  el.appendChild(info);

  const actions = document.createElement('div');
  actions.className = 'account-actions';
  if (loggedIn && onLogout) {
    const b = document.createElement('button');
    b.className = 'btn ghost';
    b.textContent = 'خروج';
    b.addEventListener('click', () => runBusy(b, onLogout));
    actions.appendChild(b);
  } else if (loginLabel && onLogin) {
    const b = document.createElement('button');
    b.className = 'btn ghost';
    b.textContent = loginLabel;
    b.addEventListener('click', onLogin);
    actions.appendChild(b);
  }
  el.appendChild(actions);
  return el;
}

function renderSiteToggles() {
  const box = $('siteToggles');
  box.innerHTML = '';
  for (const key of SITE_KEYS) {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.selectedSites.has(key);
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedSites.add(key);
      else state.selectedSites.delete(key);
      reloadCurrent();
    });
    label.append(cb, document.createTextNode(SITE_NAMES[key]));
    box.appendChild(label);
  }
}

/* ---------- status helpers ---------- */

function setStatus(text, type = 'info') {
  const el = $('status');
  if (!text) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.className = `status${type === 'error' ? ' error' : ''}`;
  el.textContent = text;
}

async function runBusy(btn, fn) {
  const prev = btn.textContent;
  btn.disabled = true;
  try {
    await fn();
  } catch (err) {
    setStatus(err.message || 'خطا', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
}

/* ---------- address ---------- */

async function setPresetCity(city) {
  setStatus('در حال تنظیم آدرس…');
  try {
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: city.lat, lon: city.lon, label: city.label }),
    });
    $('addressInput').value = '';
    renderAddress();
    renderPresetCities();
    setStatus('');
    await loadDeals();
  } catch (err) {
    setStatus(err.message, 'error');
  }
}

async function useMyLocation() {
  if (!navigator.geolocation) {
    setStatus('مرورگر شما موقعیت مکانی را پشتیبانی نمی‌کند', 'error');
    return;
  }
  const btn = $('locationBtn');
  const prev = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'در حال پیدا کردن موقعیت…';
  setStatus('در حال پیدا کردن موقعیت شما…');
  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      });
    });
    const { latitude, longitude } = pos.coords;
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({
        lat: latitude,
        lon: longitude,
        label: 'موقعیت فعلی من (GPS)',
      }),
    });
    renderAddress();
    renderPresetCities();
    setStatus('');
    await loadDeals();
  } catch (err) {
    let msg = err.message || 'پیدا کردن موقعیت ممکن نشد';
    if (err.code === 1) msg = 'دسترسی به موقعیت داده نشد؛ از تنظیمات مرورگر اجازه دهید';
    else if (err.code === 2) msg = 'موقعیت شما پیدا نشد؛ دوباره تلاش کنید';
    else if (err.code === 3) msg = 'زمان پیدا کردن موقعیت تمام شد؛ دوباره تلاش کنید';
    setStatus(msg, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
}

async function submitAddress() {
  const query = $('addressInput').value.trim();
  if (query.length < 2) {
    setStatus('نام محله یا آدرس را وارد کنید', 'error');
    return;
  }
  const btn = $('addressBtn');
  btn.disabled = true;
  setStatus('در حال پیدا کردن آدرس روی نقشه…');
  try {
    state.app = await api('/api/address', { method: 'POST', body: JSON.stringify({ query }) });
    renderAddress();
    renderPresetCities();
    setStatus('');
    await loadDeals();
  } catch (err) {
    setStatus(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

/* ---------- map picker ---------- */

let mapInstance = null;
let mapMarker = null;
let mapSelected = null;

function openMapPicker() {
  openModal('mapModal');
  const msg = $('mapModalMsg');
  if (msg) msg.textContent = '';
  if (!mapInstance) {
    mapInstance = L.map('mapContainer').setView([35.6892, 51.389], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(mapInstance);
    mapInstance.on('click', (e) => {
      mapSelected = { lat: e.latlng.lat, lon: e.latlng.lng };
      if (mapMarker) mapMarker.setLatLng(e.latlng);
      else mapMarker = L.marker(e.latlng).addTo(mapInstance);
      const coords = $('mapSelectedCoords');
      if (coords) coords.textContent = `${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`;
      const confirmBtn = $('mapPickConfirm');
      if (confirmBtn) confirmBtn.disabled = false;
    });
  }
  setTimeout(() => mapInstance.invalidateSize(), 150);
  mapSelected = null;
  if (mapMarker) { mapInstance.removeLayer(mapMarker); mapMarker = null; }
  const coords = $('mapSelectedCoords');
  if (coords) coords.textContent = 'هیچ نقطه‌ای انتخاب نشده';
  const confirmBtn = $('mapPickConfirm');
  if (confirmBtn) confirmBtn.disabled = true;
}

async function confirmMapPick() {
  if (!mapSelected) return;
  const btn = $('mapPickConfirm');
  const prev = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'در حال ذخیره…';
  const msg = $('mapModalMsg');
  if (msg) msg.textContent = '';
  try {
    state.app = await api('/api/address', {
      method: 'POST',
      body: JSON.stringify({ lat: mapSelected.lat, lon: mapSelected.lon }),
    });
    closeModal('mapModal');
    renderAddress();
    renderPresetCities();
    setStatus('');
    await loadDeals();
  } catch (err) {
    if (msg) msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
}

/* ---------- modals ---------- */

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

// Snapp Market and Basalam use the same two-step phone login as Okala.
const OTP_MODALS = {
  snapp: { title: 'اسنپ‌مارکت', done: 'ورود به اسنپ‌مارکت انجام شد.' },
  basalam: { title: 'باسلام', done: 'ورود به باسلام انجام شد.' },
};

function openOtpModal(site) {
  const p = OTP_MODALS[site];
  $(`${site}StepPhone`).classList.remove('hidden');
  $(`${site}StepCode`).classList.add('hidden');
  $(`${site}ModalMsg`).textContent = '';
  $(`${site}Code`).value = '';
  openModal(`${site}Modal`);
}

async function otpSendCode(site) {
  const p = OTP_MODALS[site];
  const mobile = $(`${site}Mobile`).value.trim();
  const msg = $(`${site}ModalMsg`);
  msg.textContent = 'در حال ارسال کد…';
  msg.classList.remove('ok');
  try {
    const res = await api(`/api/${site}/request-otp`, { method: 'POST', body: JSON.stringify({ mobile }) });
    $(`${site}MaskedMobile`).textContent = faNum(String(res.mobile).replace(/^(\d{4})\d+(\d{4})$/, '$1***$2'));
    $(`${site}StepPhone`).classList.add('hidden');
    $(`${site}StepCode`).classList.remove('hidden');
    msg.textContent = 'کد پیامک شد.';
    msg.classList.add('ok');
  } catch (err) {
    msg.textContent = err.message;
  }
}

async function otpVerify(site) {
  const p = OTP_MODALS[site];
  const mobile = $(`${site}Mobile`).value.trim();
  const code = $(`${site}Code`).value.trim();
  const msg = $(`${site}ModalMsg`);
  msg.textContent = 'در حال بررسی کد…';
  msg.classList.remove('ok');
  try {
    state.app = await api(`/api/${site}/verify`, { method: 'POST', body: JSON.stringify({ mobile, code }) });
    renderAccounts();
    closeModal(`${site}Modal`);
    setStatus(p.done);
    reloadCurrent();
  } catch (err) {
    msg.textContent = err.message;
  }
}

function openOkalaModal() {
  $('okalaStepPhone').classList.remove('hidden');
  $('okalaStepCode').classList.add('hidden');
  $('okalaModalMsg').textContent = '';
  $('okalaCode').value = '';
  openModal('okalaModal');
}

function openJetModal() {
  $('jetStepPhone').classList.remove('hidden');
  $('jetStepCode').classList.add('hidden');
  $('jetModalMsg').textContent = '';
  $('jetCode').value = '';
  openModal('jetModal');
}

async function okalaSendCode() {
  const mobile = $('okalaMobile').value.trim();
  const msg = $('okalaModalMsg');
  msg.textContent = 'در حال ارسال کد…';
  msg.classList.remove('ok');
  try {
    const res = await api('/api/okala/request-otp', { method: 'POST', body: JSON.stringify({ mobile }) });
    $('okalaMaskedMobile').textContent = faNum(String(res.mobile).replace(/^(\d{4})\d+(\d{4})$/, '$1***$2'));
    $('okalaStepPhone').classList.add('hidden');
    $('okalaStepCode').classList.remove('hidden');
    msg.textContent = 'کد پیامک شد.';
    msg.classList.add('ok');
  } catch (err) {
    msg.textContent = err.message;
  }
}

async function okalaVerify() {
  const mobile = $('okalaMobile').value.trim();
  const code = $('okalaCode').value.trim();
  const msg = $('okalaModalMsg');
  msg.textContent = 'در حال بررسی کد…';
  msg.classList.remove('ok');
  try {
    state.app = await api('/api/okala/verify', { method: 'POST', body: JSON.stringify({ mobile, code }) });
    renderAccounts();
    closeModal('okalaModal');
    setStatus('ورود به اکالا انجام شد. حالا جستجوی متنی هم روی اکالا فعال است.');
  } catch (err) {
    msg.textContent = err.message;
  }
}

async function jetSendCode() {
  const mobile = $('jetMobile').value.trim();
  const msg = $('jetModalMsg');
  msg.textContent = 'در حال ارسال کد…';
  msg.classList.remove('ok');
  try {
    const res = await api('/api/jet/request-otp', { method: 'POST', body: JSON.stringify({ mobile }) });
    $('jetMaskedMobile').textContent = faNum(String(res.mobile).replace(/^(\d{4})\d+(\d{4})$/, '$1***$2'));
    $('jetStepPhone').classList.add('hidden');
    $('jetStepCode').classList.remove('hidden');
    msg.textContent = 'کد پیامک شد.';
    msg.classList.add('ok');
  } catch (err) {
    msg.textContent = err.message;
  }
}

async function jetVerify() {
  const mobile = $('jetMobile').value.trim();
  const code = $('jetCode').value.trim();
  const msg = $('jetModalMsg');
  msg.textContent = 'در حال بررسی کد…';
  msg.classList.remove('ok');
  try {
    state.app = await api('/api/jet/verify', { method: 'POST', body: JSON.stringify({ mobile, code }) });
    renderAccounts();
    closeModal('jetModal');
    setStatus('ورود به دیجی‌کالا جت انجام شد.');
  } catch (err) {
    msg.textContent = err.message;
  }
}

/* ---------- results ---------- */

function sitesParam() {
  return [...state.selectedSites].join(',');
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
        <div class="skeleton sk-line w50"></div>
      </div>
    `;
    box.appendChild(card);
  }
}

function feedUrl(page, fresh = false) {
  const sort = encodeURIComponent(state.sort);
  const sites = sitesParam();
  const freshPart = fresh ? '&fresh=1' : '';
  if (state.mode === 'category' && state.category) {
    return `/api/category?id=${encodeURIComponent(state.category.id)}&sort=${sort}&sites=${sites}&page=${page}${freshPart}`;
  }
  if (state.mode === 'amazing') {
    const qPart = state.query ? `&q=${encodeURIComponent(state.query)}` : '';
    return `/api/amazing?sort=${sort}&sites=${sites}&page=${page}${qPart}${freshPart}`;
  }
  if (state.mode === 'search') {
    return `/api/search?q=${encodeURIComponent(state.query || '')}&sort=${sort}&sites=${sites}&page=${page}${freshPart}`;
  }
  return `/api/deals?sort=${sort}&sites=${sites}&page=${page}${freshPart}`;
}

async function startLoad({ mode, category = null, query = '', statusText }) {
  if (!state.app?.address) {
    setStatus('اول آدرس تحویل را تنظیم کنید', 'error');
    return;
  }
  if (!state.selectedSites.size) {
    setStatus('حداقل یک سایت را انتخاب کنید', 'error');
    return;
  }
  const seq = ++state.reqSeq;
  state.loading = true;
  state.loadingMore = false;
  state.hasMore = false;
  state.prefetch = null;
  state.mode = mode;
  state.category = category;
  state.query = query;
  renderCategories();
  setStatus(statusText);
  $('meta').hidden = true;
  showSkeletons();
  updateSentinel();
  try {
    const data = await api(feedUrl(1));
    if (seq !== state.reqSeq) return;
    renderResults(data);
  } catch (err) {
    if (seq !== state.reqSeq) return;
    $('results').innerHTML = '';
    state.shownCount = 0;
    setStatus(err.message, 'error');
  } finally {
    if (seq === state.reqSeq) {
      state.loading = false;
      updateSentinel();
      requestAnimationFrame(checkSentinel);
    }
  }
}

function loadDeals() {
  return startLoad({ mode: 'deals', statusText: 'در حال گرفتن پیشنهادهای ویژه از سایت‌ها…' });
}

function loadAmazing(term) {
  const raw = typeof term === 'string' ? term : $('searchInput').value;
  const q = raw.trim();
  const query = q.length >= 2 ? q : '';
  return startLoad({
    mode: 'amazing',
    query,
    statusText: query
      ? `در حال جستجوی «${query}» در شگفت‌انگیزها…`
      : 'در حال گرفتن شگفت‌انگیزها از سایت‌ها…',
  });
}

function doSearch(term) {
  const q = (term || $('searchInput').value).trim();
  if (q.length < 2) {
    setStatus('نام کالا را وارد کنید (حداقل ۲ حرف)', 'error');
    return;
  }
  // Inside the amazing section, search filters the amazing offers themselves.
  if (state.mode === 'amazing') return loadAmazing(q);
  return startLoad({ mode: 'search', query: q, statusText: `در حال جستجوی «${q}» در سایت‌ها…` });
}

function loadCategory(cat) {
  return startLoad({
    mode: 'category',
    category: cat,
    statusText: `در حال گرفتن تخفیف‌های دسته «${cat.title}» از سایت‌ها…`,
  });
}

function groupKey(group) {
  return String(group.title || '')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[يئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function appendGroups(groups) {
  const box = $('results');
  let added = 0;
  for (const group of groups) {
    const key = groupKey(group);
    if (state.seenKeys.has(key)) continue;
    state.seenKeys.add(key);
    box.appendChild(renderCard(group));
    added++;
  }
  state.shownCount += added;
  return added;
}

function filtersAreActive() {
  const f = state.filters;
  return f.minDiscount > 0 || f.minPrice !== null || f.maxPrice !== null || f.maxDistance !== null;
}

function applyFilters() {
  const f = state.filters;
  state.filtersActive = filtersAreActive();
  let visible = 0;
  document.querySelectorAll('#results .card').forEach((card) => {
    const discount = Number(card.dataset.discount || 0);
    const price = Number(card.dataset.price || 0);
    const dist = card.dataset.distance ? Number(card.dataset.distance) : null;
    let ok = true;
    if (f.minDiscount > 0 && discount < f.minDiscount) ok = false;
    if (f.minPrice !== null && price < f.minPrice) ok = false;
    if (f.maxPrice !== null && price > f.maxPrice) ok = false;
    // Radius only applies to offers that carry a shop distance; others stay visible.
    if (f.maxDistance !== null && dist !== null && dist > f.maxDistance) ok = false;
    card.classList.toggle('filtered-out', !ok);
    if (ok) visible++;
  });
  state.visibleCount = visible;
  updateMeta();
  updateSentinel();
  if (!state.loading && !state.loadingMore && state.hasMore && visible > 0) requestAnimationFrame(checkSentinel);
}

function syncFiltersFromInputs() {
  const minDiscount = Number($('minDiscount').value) || 0;
  const minPrice = parsePrice($('minPrice').value);
  const maxPrice = parsePrice($('maxPrice').value);
  const distRaw = $('maxDistance')?.value || '';
  const maxDistance = distRaw ? Number(distRaw) : null;
  state.filters = { minDiscount, minPrice, maxPrice, maxDistance };
  $('minDiscountValue').textContent = `${faNum(minDiscount)}٪`;
  applyFilters();
}

function clearFilters() {
  $('minDiscount').value = '0';
  $('minPrice').value = '';
  $('maxPrice').value = '';
  if ($('maxDistance')) $('maxDistance').value = '';
  syncFiltersFromInputs();
}

function updateMeta() {
  const meta = $('meta');
  if (!state.shownCount) {
    meta.hidden = true;
    return;
  }
  meta.hidden = false;
  const time = new Date(state.updatedAt || Date.now()).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  const filterNote = state.filtersActive ? ' (با فیلتر)' : '';
  meta.textContent = `${state.feedTitle} — ${fmt(state.visibleCount)} کالا${filterNote} — آخرین بروزرسانی ${time}`;
}

function renderResults(data) {
  const box = $('results');
  box.innerHTML = '';
  state.seenKeys = new Set();
  state.shownCount = 0;
  state.page = data.page || 1;
  state.hasMore = !!data.hasMore;
  state.feedTitle = data.title;
  state.updatedAt = data.updatedAt;
  state.multiAddress = (data.addresses?.length || 0) > 1;

  const messages = [];
  for (const e of data.errors || []) messages.push(`${e.siteName}: ${e.message}`);
  for (const n of data.notes || []) messages.push(`${SITE_NAMES[n.site] || n.site}: ${n.message}`);
  if (messages.length) setStatus(messages.join(' | '), data.errors?.length ? 'error' : 'info');
  else setStatus('');

  appendGroups(data.groups || []);
  if (!state.shownCount) {
    box.innerHTML = `<div class="empty"><b>چیزی پیدا نشد</b>عبارت دیگری امتحان کنید یا سایت‌های بیشتری را تیک بزنید.</div>`;
  }
  applyFilters();
  prefetchNext();
}

function renderCard(group) {
  const best = group.best;
  const card = document.createElement('article');
  card.className = 'card';
  card.dataset.key = groupKey(group);
  card.dataset.discount = String(best.discountPct || 0);
  card.dataset.price = String(best.final || 0);
  card.dataset.distance = best.distanceKm !== null && best.distanceKm !== undefined ? String(best.distanceKm) : '';
  card.dataset.site = best.site;

  const thumb = document.createElement('div');
  thumb.className = 'thumb';
  if (group.image) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = group.title;
    img.src = group.image;
    img.addEventListener('load', () => {
      // Very wide images would look tiny with contain; crop them to fill the frame.
      if (img.naturalWidth && img.naturalHeight && img.naturalWidth / img.naturalHeight >= 1.35) {
        img.classList.add('fit-cover');
      }
    });
    img.addEventListener('error', () => {
      img.remove();
      const ph = document.createElement('span');
      ph.className = 'placeholder';
      ph.textContent = 'بدون تصویر';
      thumb.appendChild(ph);
    });
    thumb.appendChild(img);
  } else {
    const ph = document.createElement('span');
    ph.className = 'placeholder';
    ph.textContent = 'بدون تصویر';
    thumb.appendChild(ph);
  }
  const disc = document.createElement('span');
  disc.className = 'thumb-discount';
  disc.textContent = `${faNum(best.discountPct)}٪ تخفیف`;
  thumb.appendChild(disc);
  card.appendChild(thumb);

  const body = document.createElement('div');
  body.className = 'card-body';

  const top = document.createElement('div');
  top.className = 'card-top';
  top.innerHTML = `
    ${group.value || best.value ? '<span class="badge badge-value" title="تخفیف بالا و کمترین قیمت این کالا">⭐ ارزش خرید</span>' : ''}
    <span class="badge badge-site ${best.site}">${SITE_NAMES[best.site]}</span>
    ${group.shopCount > 1 ? `<span class="badge badge-others">${faNum(group.shopCount)} پیشنهاد</span>` : ''}
  `;

  const item = itemFromGroup(group);
  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const favOn = state.favorites.some((f) => f.id === group.id);
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `icon-btn fav-btn${favOn ? ' active' : ''}`;
  favBtn.dataset.favId = group.id;
  favBtn.dataset.tip = 'ذخیره در علاقه‌مندی‌ها';
  favBtn.setAttribute('aria-label', 'ذخیره در علاقه‌مندی‌ها');
  favBtn.textContent = favOn ? '❤️' : '🤍';
  favBtn.addEventListener('click', () => toggleFavorite(item));
  const cartBtn = document.createElement('button');
  cartBtn.type = 'button';
  cartBtn.className = 'icon-btn';
  cartBtn.dataset.tip = 'افزودن به لیست خرید';
  cartBtn.setAttribute('aria-label', 'افزودن به لیست خرید');
  cartBtn.textContent = '🛒';
  cartBtn.addEventListener('click', () => addToCart(item));
  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'icon-btn';
  shareBtn.dataset.tip = 'اشتراک‌گذاری این کالا';
  shareBtn.setAttribute('aria-label', 'اشتراک‌گذاری این کالا');
  shareBtn.textContent = '🔗';
  shareBtn.addEventListener('click', () => shareLink(best.url, group.title));
  actions.append(favBtn, cartBtn, shareBtn);
  body.appendChild(top);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = group.title;
  body.appendChild(title);

  if (best.shop) {
    const shop = document.createElement('div');
    shop.className = 'card-shop';
    shop.textContent = `فروشگاه: ${best.shop}`;
    body.appendChild(shop);
  }

  if (state.multiAddress && best.addressLabel) {
    const addr = document.createElement('div');
    addr.className = 'card-address';
    addr.textContent = `📍 ${best.addressLabel}`;
    body.appendChild(addr);
  }

  if (best.deliveryFee != null || best.deliveryTime) {
    const del = document.createElement('div');
    del.className = 'card-delivery';
    const parts = [];
    if (best.deliveryFee != null) parts.push(`🚚 ارسال: ${fmt(best.deliveryFee)} تومان`);
    if (best.deliveryTime) parts.push(`⏱ حدود ${faNum(best.deliveryTime)} دقیقه`);
    del.textContent = parts.join(' · ');
    body.appendChild(del);
  }

  const prices = document.createElement('div');
  prices.className = 'price-row';
  prices.innerHTML = `
    <span class="price-final">${fmt(best.final)} <small>تومان</small></span>
    <span class="price-sub">
      ${best.old ? `<span class="price-old">${fmt(best.old)} تومان</span>` : ''}
      ${best.saving ? `<span class="price-saving">${fmt(best.saving)} تومان صرفه‌جویی</span>` : ''}
    </span>
  `;
  body.appendChild(prices);

  const link = document.createElement('a');
  link.className = 'card-link';
  link.href = best.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = `مشاهده در ${SITE_NAMES[best.site]} ←`;
  const footer = document.createElement('div');
  footer.className = 'card-footer';
  footer.append(link, actions);
  body.appendChild(footer);

  if (group.offers.length > 1) {
    const details = document.createElement('details');
    details.className = 'others';
    details.open = true;
    const summary = document.createElement('summary');
    summary.textContent = `مقایسه با ${faNum((group.offerCount || group.offers.length) - 1)} پیشنهاد دیگر از ${faNum(group.sites.length)} سایت`;
    details.appendChild(summary);

    for (const o of group.offers) {
      const row = document.createElement('div');
      row.className = 'other-row';
      const isBest = o === best;
      row.innerHTML = `
        <span class="other-site ${o.site}">${SITE_NAMES[o.site]}</span>
        <span class="other-shop">${escapeHtml(o.shop || '')}${isBest ? ' (بهترین تخفیف)' : ''}${
          state.multiAddress && o.addressLabel ? `<small class="other-address">📍 ${escapeHtml(o.addressLabel)}</small>` : ''
        }</span>
        <span class="other-pct">${faNum(o.discountPct)}٪</span>
        <span class="other-price">${fmt(o.final)} تومان</span>
      `;
      const a = document.createElement('a');
      a.className = 'card-link';
      a.href = o.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'لینک';
      row.appendChild(a);
      details.appendChild(row);
    }
    body.appendChild(details);
  }

  card.appendChild(body);
  return card;
}

/* ---------- search suggestions ---------- */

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
    item.setAttribute('role', 'option');
    item.textContent = term;
    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      pickSuggest(term);
    });
    box.appendChild(item);
  });
}

async function fetchSuggest(q) {
  const seq = ++suggestSeq;
  try {
    const data = await api(`/api/suggest?q=${encodeURIComponent(q)}`);
    if (seq !== suggestSeq) return;
    if ($('searchInput').value.trim() !== q) return;
    suggestItems = data.suggestions || [];
    suggestIndex = -1;
    renderSuggest();
  } catch {
    if (seq === suggestSeq) hideSuggest();
  }
}

function pickSuggest(term) {
  $('searchInput').value = term;
  hideSuggest();
  doSearch();
}

function reloadCurrent() {
  if (!state.app?.address) return;
  if (!state.selectedSites.size) {
    setStatus('حداقل یک سایت را انتخاب کنید', 'error');
    return;
  }
  if (state.mode === 'category' && state.category) loadCategory(state.category);
  else if (state.mode === 'amazing') loadAmazing();
  else if (state.mode === 'search' && (state.query || '').trim().length >= 2) doSearch(state.query);
  else loadDeals();
}

/* ---------- infinite scroll ---------- */

function updateSentinel() {
  const el = $('feedEnd');
  if (!el) return;
  el.classList.remove('loading', 'filter-empty');
  if (state.loading || !state.app?.address || state.shownCount === 0) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  if (state.loadingMore) {
    el.classList.add('loading');
    el.textContent = 'در حال گرفتن محصولات بیشتر…';
  } else if (state.visibleCount === 0 && state.filtersActive) {
    el.classList.add('filter-empty');
    el.textContent = 'کالایی با این فیلترها پیدا نشد؛ فیلتر را کمتر کنید';
  } else if (state.hasMore) {
    el.textContent = 'برای دیدن محصولات بیشتر، به پایین بروید';
  } else {
    el.textContent = 'همه محصولات تخفیفی این بخش نمایش داده شد';
  }
}

function checkSentinel() {
  const el = $('feedEnd');
  if (!el || el.hidden || !state.hasMore || state.loading || state.loadingMore) return;
  if (state.filtersActive && state.visibleCount === 0) return;
  const rect = el.getBoundingClientRect();
  if (rect.top < window.innerHeight + 1200) loadMore();
}

// Start fetching the next page in the background so the next scroll feels instant.
function prefetchNext() {
  if (!state.hasMore || state.loading || state.loadingMore || state.prefetch) return;
  if (!state.app?.address || !state.selectedSites.size) return;
  if (state.filtersActive && state.visibleCount === 0 && state.shownCount > 0) return;
  const page = state.page + 1;
  const promise = api(feedUrl(page)).catch(() => null);
  state.prefetch = { page, promise };
}

async function loadMore() {
  if (!state.hasMore || state.loading || state.loadingMore) return;
  if (!state.app?.address || !state.selectedSites.size) return;
  if (state.filtersActive && state.visibleCount === 0 && state.shownCount > 0) return;
  const seq = ++state.reqSeq;
  state.loadingMore = true;
  updateSentinel();
  const page = state.page + 1;
  try {
    let data = null;
    if (state.prefetch && state.prefetch.page === page) {
      const pending = state.prefetch.promise;
      state.prefetch = null;
      data = await pending;
    } else {
      state.prefetch = null;
      data = await api(feedUrl(page));
    }
    if (seq !== state.reqSeq) return;
    state.loadingMore = false;
    if (!data) throw new Error('خطا در گرفتن محصولات بیشتر');
    const added = appendGroups(data.groups || []);
    if (!added) {
      // No new discounted product on this page: stop loading more.
      state.hasMore = false;
    } else {
      state.page = page;
      state.hasMore = !!data.hasMore;
      state.updatedAt = data.updatedAt;
    }
    applyFilters();
    prefetchNext();
  } catch (err) {
    if (seq !== state.reqSeq) return;
    state.loadingMore = false;
    state.hasMore = false;
    setStatus(err.message || 'خطا در گرفتن محصولات بیشتر', 'error');
    updateSentinel();
  }
}

function setupInfiniteScroll() {
  const el = $('feedEnd');
  if (!el) return;
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: '1200px 0px' },
    );
    observer.observe(el);
  } else {
    window.addEventListener('scroll', checkSentinel, { passive: true });
  }
}

/* ---------- auto refresh prices ---------- */

async function refreshPrices() {
  if (document.hidden || state.loading || state.loadingMore || !state.shownCount || !state.app?.address) return;
  if (!state.selectedSites.size) return;
  const pages = Math.min(state.page, 3);
  const cards = new Map();
  document.querySelectorAll('#results .card').forEach((card) => cards.set(card.dataset.key, card));
  let updated = false;
  for (let p = 1; p <= pages; p++) {
    let data;
    try {
      data = await api(feedUrl(p, true));
    } catch {
      return;
    }
    if (state.loading || state.loadingMore) return;
    for (const group of data.groups || []) {
      const key = groupKey(group);
      const old = cards.get(key);
      if (!old) continue;
      const fresh = renderCard(group);
      old.replaceWith(fresh);
      cards.set(key, fresh);
    }
    state.updatedAt = data.updatedAt || state.updatedAt;
    updated = true;
  }
  if (updated) {
    applyFilters();
    updateMeta();
  }
}

/* ---------- boot ---------- */

function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  const btn = $('themeBtn');
  if (!btn) return;
  btn.textContent = dark ? '☀️' : '🌙';
  btn.title = dark ? 'حالت روشن' : 'حالت تاریک';
  btn.setAttribute('aria-label', btn.title);
}

async function init() {
  applyTheme(document.documentElement.dataset.theme === 'dark');
  $('themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(dark);
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  });
  document.querySelectorAll('.setup-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const col = btn.closest('.setup-col');
      const open = col.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  renderPresetCities();
  renderSiteToggles();
  renderSortChips();
  setupInfiniteScroll();
  state.favorites = loadStored(FAV_KEY);
  state.cart = loadStored(CART_KEY);
  updateToolCounts();

  $('minDiscount').addEventListener('input', syncFiltersFromInputs);
  $('minPrice').addEventListener('input', syncFiltersFromInputs);
  $('maxPrice').addEventListener('input', syncFiltersFromInputs);
  $('maxDistance').addEventListener('change', syncFiltersFromInputs);
  $('clearFilters').addEventListener('click', clearFilters);
  syncFiltersFromInputs();
  $('shareBtn').addEventListener('click', shareCurrent);
  $('favBtn').addEventListener('click', () => {
    renderFavorites();
    openModal('favModal');
  });
  $('cartBtn').addEventListener('click', () => {
    renderCart();
    openModal('cartModal');
  });

  $('addressBtn').addEventListener('click', submitAddress);
  $('searchAll').addEventListener('change', toggleSearchAll);
  $('locationBtn').addEventListener('click', useMyLocation);
  $('mapPickBtn').addEventListener('click', openMapPicker);
  $('mapZoomIn').addEventListener('click', () => mapInstance && mapInstance.zoomIn());
  $('mapZoomOut').addEventListener('click', () => mapInstance && mapInstance.zoomOut());
  $('mapPickConfirm').addEventListener('click', confirmMapPick);
  $('addressInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitAddress();
  });
  $('searchBtn').addEventListener('click', () => {
    hideSuggest();
    doSearch();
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
      voiceBtn.textContent = '🔴';
      voiceBtn.disabled = true;
      rec.onresult = (e) => {
        const text = (e.results[0][0].transcript || '').trim();
        if (text) {
          $('searchInput').value = text;
          hideSuggest();
          doSearch(text);
        }
      };
      rec.onerror = (e) => setStatus(`جستجوی صوتی ناموفق: ${e.error || 'خطا'}`, 'error');
      rec.onend = () => {
        voiceBtn.textContent = '🎤';
        voiceBtn.disabled = false;
      };
      try {
        rec.start();
      } catch (err) {
        setStatus(err.message || 'جستجوی صوتی شروع نشد', 'error');
        voiceBtn.textContent = '🎤';
        voiceBtn.disabled = false;
      }
    });
  }
  $('searchInput').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    clearTimeout(suggestTimer);
    if (q.length < 2) {
      hideSuggest();
      return;
    }
    suggestTimer = setTimeout(() => fetchSuggest(q), 180);
  });
  $('searchInput').addEventListener('focus', (e) => {
    if (suggestItems.length && e.target.value.trim().length >= 2) renderSuggest();
  });
  $('searchInput').addEventListener('blur', () => {
    setTimeout(hideSuggest, 150);
  });
  $('searchInput').addEventListener('keydown', (e) => {
    const open = !$('suggestList').classList.contains('hidden');
    if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      suggestIndex = (suggestIndex + step + suggestItems.length) % suggestItems.length;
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
        pickSuggest(suggestItems[suggestIndex]);
      } else {
        hideSuggest();
        doSearch();
      }
    }
  });
  $('dealsBtn').addEventListener('click', loadDeals);
  $('amazingBtn').addEventListener('click', () => loadAmazing());

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  $('okalaSendCode').addEventListener('click', okalaSendCode);
  $('okalaResend').addEventListener('click', okalaSendCode);
  $('okalaVerify').addEventListener('click', okalaVerify);
  $('jetSendCode').addEventListener('click', jetSendCode);
  $('jetResend').addEventListener('click', jetSendCode);
  $('jetVerify').addEventListener('click', jetVerify);
  for (const site of Object.keys(OTP_MODALS)) {
    $(`${site}SendCode`).addEventListener('click', () => otpSendCode(site));
    $(`${site}Resend`).addEventListener('click', () => otpSendCode(site));
    $(`${site}Verify`).addEventListener('click', () => otpVerify(site));
  }

  try {
    state.app = await api('/api/state');
  } catch (err) {
    setStatus(`خطا در ارتباط با سرور برنامه: ${err.message}`, 'error');
    return;
  }
  renderAddress();
  renderPresetCities();
  renderAccounts();
  renderCategories();

  const params = new URLSearchParams(location.search);
  const q = (params.get('q') || '').trim();
  const sortParam = params.get('sort');
  if (sortParam && SORT_OPTIONS.some((o) => o.value === sortParam)) {
    state.sort = sortParam;
    renderSortChips();
  }
  if (q.length >= 2) {
    $('searchInput').value = q;
    await doSearch(q);
  } else {
    await loadDeals();
  }

  setInterval(refreshPrices, AUTO_REFRESH_MS);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init();
