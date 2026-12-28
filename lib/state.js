import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

const DEFAULT_STATE = {
  address: {
    label: 'تهران، ونک',
    lat: 35.7574525,
    lon: 51.409882,
  },
  // Every saved delivery address; the active one is `address`.
  addresses: [],
  // Search all saved addresses together when there is more than one.
  searchAll: true,
  // Persistent per-device IDs sent to upstream stores (avoid random UUID per request).
  deviceIds: {
    okala: null,
    snapp: null,
  },
  // Accounts (phone + OTP login)
  okala: null, // { mobile, access_token, refresh_token }
  jet: null, // { mobile, token, refresh_token }
  snapp: null, // { mobile, access_token, refresh_token }
  basalam: null, // { mobile, access_token, refresh_token }
};

let cache = null;

function cleanAddress(a) {
  const lat = Number(a?.lat);
  const lon = Number(a?.lon);
  const label = String(a?.label || '').trim();
  const name = String(a?.name || '').trim().slice(0, 40);
  if (!label || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const entry = { id: String(a.id || randomUUID()), label, lat, lon };
  if (name) entry.name = name;
  return entry;
}

/** Old state files only have `address`: add the list, id fields, and persistent deviceIds. */
function ensureState(s) {
  if (!Array.isArray(s.addresses)) s.addresses = [];
  s.addresses = s.addresses.map(cleanAddress).filter(Boolean);
  let active = cleanAddress(s.address) || cleanAddress(DEFAULT_STATE.address);
  let stored = s.addresses.find((a) => a.id === active.id);
  if (!stored) {
    stored = s.addresses.find((a) => a.label === active.label && a.lat === active.lat && a.lon === active.lon);
    if (stored) active = stored;
    else {
      s.addresses.push(active);
      stored = active;
    }
  }
  stored.label = active.label;
  stored.lat = active.lat;
  stored.lon = active.lon;
  if (active.name) stored.name = active.name;
  s.address = { ...stored };
  const seen = new Set();
  s.addresses = s.addresses.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  if (typeof s.searchAll !== 'boolean') s.searchAll = true;
  if (!s.deviceIds || typeof s.deviceIds !== 'object') s.deviceIds = {};
  let changed = false;
  for (const key of ['okala', 'snapp']) {
    if (!s.deviceIds[key] || typeof s.deviceIds[key] !== 'string') {
      s.deviceIds[key] = randomUUID();
      changed = true;
    }
  }
  if (changed) {
    try {
      saveState(s);
    } catch {
      /* best effort on read-only FS */
    }
  }
  return s;
}

export function getState() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    cache = { ...DEFAULT_STATE, ...raw };
  } catch {
    cache = structuredClone(DEFAULT_STATE);
  }
  return ensureState(cache);
}

export function getDeviceId(site) {
  const s = getState();
  if (!s.deviceIds[site]) {
    s.deviceIds[site] = randomUUID();
    try {
      saveState(s);
    } catch {
      /* best effort */
    }
  }
  return s.deviceIds[site];
}

export function saveState(next) {
  cache = next;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${STATE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), { mode: 0o600 });
  try {
    fs.chmodSync(tmpFile, 0o600);
  } catch {
    /* best effort */
  }
  fs.renameSync(tmpFile, STATE_FILE);
  return next;
}

export function updateState(patch) {
  const current = getState();
  return saveState({ ...current, ...patch });
}

export function publicState() {
  const s = getState();
  return {
    address: s.address,
    addresses: s.addresses,
    searchAll: s.searchAll,
    okala: s.okala
      ? { loggedIn: true, mobile: s.okala.mobile, masked: maskMobile(s.okala.mobile) }
      : { loggedIn: false },
    jet: s.jet
      ? { loggedIn: true, mobile: s.jet.mobile || '', masked: maskMobile(s.jet.mobile || '') }
      : { loggedIn: false },
    snapp: s.snapp
      ? { loggedIn: true, mobile: s.snapp.mobile || '', masked: maskMobile(s.snapp.mobile || '') }
      : { loggedIn: false },
    basalam: s.basalam
      ? { loggedIn: true, mobile: s.basalam.mobile || '', masked: maskMobile(s.basalam.mobile || '') }
      : { loggedIn: false },
  };
}

export function maskMobile(mobile) {
  if (!mobile || mobile.length < 8) return '';
  return `${mobile.slice(0, 4)}***${mobile.slice(-4)}`;
}
