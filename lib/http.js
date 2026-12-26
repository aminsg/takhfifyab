const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * Unified fetch wrapper: uses Android OkHttp native bridge (`globalThis.__takhfifFetch`)
 * when running inside the server-less Android app, otherwise standard `fetch`.
 */
export async function rawFetch(url, options = {}) {
  if (typeof globalThis.__takhfifFetch === 'function') {
    return globalThis.__takhfifFetch(url, options);
  }
  return fetch(url, options);
}

/**
 * Fetch a URL and return parsed JSON. Throws HttpError on non-2xx or non-JSON.
 */
export async function fetchJson(url, options = {}) {
  const { method = 'GET', headers = {}, body, timeout = 20000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await rawFetch(url, {
      method,
      headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
      body,
      signal: controller.signal,
      redirect: 'follow',
    });
    const text = await res.text();
    if (!res.ok) {
      throw new HttpError(`HTTP ${res.status}: ${text.slice(0, 160)}`, res.status);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new HttpError(`پاسخ نامعتبر از سرور (HTTP ${res.status})`, res.status);
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new HttpError('مهلت اتصال به سایت تمام شد', 504);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
