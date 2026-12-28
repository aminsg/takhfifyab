/**
 * Cohesive Material-3-inspired inline SVG icon set (24×24, rounded stroke, zero emojis).
 * Designed to look crisp and identical across Web, PWA, and Android WebView.
 */
const SVG_BASE = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const PATHS = {
  // Navigation & actions
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  flame: '<path d="M12 22c4.4 0 7-2.9 7-7 0-4.2-3.2-6.8-4.6-9.4-.4-.7-1.4-.6-1.7.1-.6 1.5-1.4 2.5-2.7 3.3-.2-2-1-3.8-2.4-5.2-.5-.5-1.4-.1-1.3.6C6.4 7.7 5 10.8 5 15c0 4.1 2.6 7 7 7Z"/><path d="M12 22c-1.8 0-3-1.2-3-3 0-1.6 1.2-2.7 2.2-3.7.4-.4 1.1-.4 1.5 0C13.8 16.3 15 17.4 15 19c0 1.8-1.2 3-3 3Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M9 21h6"/>',
  filter: '<path d="M4 6h16"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4"/><path d="m15.4 6.5-6.8 4"/>',
  heart: '<path d="M12 20.5s-7.5-4.7-9.2-9C1.5 8.1 3.7 4.5 7.4 4.5c2 0 3.6 1 4.6 2.5 1-1.5 2.6-2.5 4.6-2.5 3.7 0 5.9 3.6 4.6 7-1.7 4.3-9.2 9-9.2 9Z"/>',
  heartFilled: '<path fill="currentColor" stroke="currentColor" d="M12 20.5s-7.5-4.7-9.2-9C1.5 8.1 3.7 4.5 7.4 4.5c2 0 3.6 1 4.6 2.5 1-1.5 2.6-2.5 4.6-2.5 3.7 0 5.9 3.6 4.6 7-1.7 4.3-9.2 9-9.2 9Z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 4h2.8l2.2 10.6a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 1.9-1.5L21 8H6.5"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/><path d="m6.5 7 .8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2"/><path d="M12 19.5v2"/><path d="M4.9 4.9l1.4 1.4"/><path d="M17.7 17.7l1.4 1.4"/><path d="M2.5 12h2"/><path d="M19.5 12h2"/><path d="M4.9 19.1l1.4-1.4"/><path d="M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z"/>',
  pin: '<path d="M12 21.5s7-5.8 7-11.2a7 7 0 0 0-14 0c0 5.4 7 11.2 7 11.2Z"/><circle cx="12" cy="10.2" r="2.5"/>',
  gps: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/>',
  map: '<path d="M9 18 3 21V6l6-3 6 3 6-3v15l-6 3-6-3Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  truck: '<path d="M2 7h11v9H2z"/><path d="M13 10h4l3 3v3h-7z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path fill="currentColor" stroke="currentColor" d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3Z"/>',
  close: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  shield: '<path d="M12 2.5 4.5 6v6c0 4.8 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.7 7.5-9.5V6L12 2.5Z"/><path d="m9 12 2 2 4-4"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  list: '<path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4a1 1 0 0 1 1-1h9l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/>',
  trendDown: '<path d="m3 7 6 6 4-4 8 8"/><path d="M16 17h5v-5"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  store: '<path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9"/><path d="M3 10l1.5-5.2A1 1 0 0 1 5.5 4h13a1 1 0 0 1 1 .8L21 10"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/>',
  imageOff: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-6 6"/><path d="m3 17 3.5-3.5L9 16"/>',
  external: '<path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
  scale: '<path d="M12 4v16"/><path d="M5 8h14"/><path d="m6 8-3 6a3 3 0 0 0 6 0L6 8Z"/><path d="m18 8-3 6a3 3 0 0 0 6 0l-3-6Z"/><path d="M9 20h6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16.5" r="0.8" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8.2" r="0.8" fill="currentColor" stroke="none"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  barcode: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8"/><path d="M10.5 8v8"/><path d="M13.5 8v8"/><path d="M17 8v8"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 19h14"/>',
  activity: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.8-5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  upload: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  split: '<path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.2-2.8L3 3"/><path d="m15 9 6-6"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.3H19a2 2 0 0 0 2-2.1A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="11" r="1" fill="currentColor" stroke="none"/>',
  compact: '<rect x="3.5" y="3.5" width="7" height="10" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="10" rx="1.5"/><rect x="3.5" y="16" width="7" height="4.5" rx="1.5"/><rect x="13.5" y="16" width="7" height="4.5" rx="1.5"/>',
  showcase: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 15h18"/><circle cx="8" cy="9" r="1.6"/><path d="m12 11 3-3 4 4"/>',

  // Product Categories
  all: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  dairy: '<path d="M8 3h8l1 4v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7l1-4Z"/><path d="M7 10h10"/><path d="M9 3v4"/><path d="M15 3v4"/>',
  protein: '<path d="M5 11.5C5 7.4 8.7 4 13.5 4c3.6 0 6.5 2.1 6.5 5 0 1.9-1.2 3.2-2.7 3.8-1.4.6-2.3 1.4-2.8 2.8-.8 2.4-2.6 4.4-5.2 4.4C6.8 20 5 17.8 5 14.8Z"/><circle cx="13.5" cy="9" r="1.8"/><path d="M8.5 14.5c1.2-.8 2.8-.8 4 0"/>',
  fish: '<path d="M3.5 12c2.8-4 7.1-6 11.5-5 1.8.4 3.5 1.4 5.5 5-2 3.6-3.7 4.6-5.5 5-4.4 1-8.7-1-11.5-5Z"/><path d="M3.5 12 1.8 9v6l1.7-3Z"/><circle cx="16" cy="11.2" r="0.9" fill="currentColor" stroke="none"/><path d="M11 8.4c-.7 2.2-.7 5 0 7.2"/>',
  fruit: '<path d="M12 6c0-2 1.2-3.5 3.5-3.5"/><path d="M12 7c-3-1.5-7 0-7 5 0 5 3.5 9.5 7 9.5s7-4.5 7-9.5c0-5-4-6.5-7-5Z"/>',
  drinks: '<path d="M7 8h10l-1.2 11.2a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 8Z"/><path d="M6 8h12"/><path d="m14 3-1.5 5"/><path d="M8 13h8"/>',
  snacks: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 4v16"/><path d="M15 4v16"/><path d="M5 10h14"/><path d="M5 14h14"/>',
  breakfast: '<path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8c0-1.5 1-2 1-3"/><path d="M12 8c0-1.5 1-2 1-3"/><path d="M16 8c0-1.5 1-2 1-3"/><path d="M7 20h10"/>',
  groceries: '<path d="M5 9h14l-1.3 10a2 2 0 0 1-2 1.7H8.3a2 2 0 0 1-2-1.7L5 9Z"/><path d="M8.5 9a3.5 3.5 0 0 1 7 0"/>',
  cleaning: '<path d="M9 4h6l1 3H8l1-3Z"/><path d="M8 7h8l1.5 4.5V19a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7.5L8 7Z"/><path d="M12 12v4"/><path d="M10 14h4"/>',
  hygiene: '<path d="M10 3h4v3h-4z"/><path d="M12 6v2"/><path d="M8 10a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-9Z"/><path d="M8 14h8"/>',
};

export function icon(name, size = 18, cls = '') {
  const path = PATHS[name] || PATHS.tag;
  const classAttr = cls ? ` class="ico ${cls}"` : ' class="ico"';
  return `<svg${classAttr} width="${size}" height="${size}" ${SVG_BASE}>${path}</svg>`;
}

export function sparklineSvg(points, width = 76, height = 22) {
  if (!Array.isArray(points) || points.length < 2) return '';
  const vals = points.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  if (vals.length < 2) return '';
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pad = 2;
  const coords = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = vals[vals.length - 1];
  const first = vals[0];
  const stroke = last < first ? 'var(--green)' : last > first ? 'var(--accent)' : 'var(--muted)';
  return `<svg class="sparkline" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" /></svg>`;
}

export function detailedPriceChartSvg(points, width = 280, height = 68) {
  if (!Array.isArray(points) || points.length < 2) return '';
  const vals = points.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  if (vals.length < 2) return '';
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const padX = 8;
  const padY = 9;
  const pts = vals.map((v, i) => {
    const x = padX + (i / (vals.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return { x, y, v };
  });
  const linePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPts = `${pts[0].x.toFixed(1)},${(height - padY).toFixed(1)} ${linePts} ${pts[pts.length - 1].x.toFixed(1)},${(height - padY).toFixed(1)}`;
  const first = vals[0];
  const last = vals[vals.length - 1];
  const stroke = last < first ? 'var(--green)' : last > first ? 'var(--accent)' : 'var(--muted)';
  const dots = pts
    .map((p, i) => {
      const isEnd = i === pts.length - 1;
      const isEdge = p.v === min || p.v === max;
      if (!isEnd && !isEdge) return '';
      const r = isEnd ? 3.5 : 2.3;
      const fill = isEnd ? stroke : 'var(--surface)';
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`;
    })
    .join('');
  return `<svg class="price-chart-svg" width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <line x1="${padX}" y1="${padY}" x2="${width - padX}" y2="${padY}" stroke="var(--line)" stroke-dasharray="3 3" stroke-width="1" />
    <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="var(--line)" stroke-dasharray="3 3" stroke-width="1" />
    <polygon fill="${stroke}" fill-opacity="0.12" points="${areaPts}" />
    <polyline fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${linePts}" />
    ${dots}
  </svg>`;
}
