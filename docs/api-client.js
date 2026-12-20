const configured = window.SMART_PHARMACY_CONFIG?.apiBaseUrl;
const base = typeof configured === 'string' ? configured.replace(/\/$/, '') : '';
if (base && !/^https:\/\//i.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base)) {
  throw new Error('Backend URL must use HTTPS (HTTP is allowed for localhost).');
}
const sessionKey = 'smartPharmacyApiSession_v1';
let refreshing;
let sameOriginReady;

async function checkBackend() {
  if (typeof configured === 'string') return;
  const host = window.location?.hostname;
  if (!host || host.endsWith('.github.io') || window.location.protocol === 'file:') {
    throw new Error('Chưa kết nối máy chủ. Trang tĩnh chỉ hỗ trợ tìm kiếm. Quản trị viên cần cấu hình địa chỉ API trong runtime-config.js.');
  }
  // A reverse proxy may serve static files and forward /api to Node.
  // Probe without credentials before submitting any sensitive form.
  sameOriginReady ??= fetch('/api/health', {
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5000)
  }).then(async response => {
    const health = response.ok && await response.json();
    if (!health?.success || health.status !== 'ready') throw new Error('API unavailable');
  }).catch(() => {
    sameOriginReady = undefined;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(host);
    throw new Error(local
      ? 'Chưa kết nối máy chủ. Hãy chạy npm start trong thư mục backend rồi mở http://localhost:3000.'
      : 'Máy chủ Smart Pharmacy chưa sẵn sàng. Vui lòng thử lại hoặc liên hệ quản trị viên.');
  });
  await sameOriginReady;
}
export function getSession() {
  try { return JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch { return null; }
}
export function clearSession() { sessionStorage.removeItem(sessionKey); }
export function saveSession(data) {
  const session = { user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken };
  sessionStorage.setItem(sessionKey, JSON.stringify(session));
  return session;
}
async function send(path, { method = 'GET', body, token, signal, headers = {} } = {}) {
  await checkBackend();
  const response = await fetch(`${base}${path}`, {
    method, cache: 'no-store', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
    headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    ...(body !== undefined ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  }).catch(error => {
    if (signal?.aborted) throw error;
    throw new Error('Không kết nối được máy chủ Smart Pharmacy. Vui lòng thử lại.', { cause: error });
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status !== 204 && data === null) {
    const error = new Error('Không nhận được phản hồi từ API Smart Pharmacy. Hãy kiểm tra kết nối máy chủ.');
    error.status = response.status;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(data?.message || data?.error || `Yêu cầu thất bại (${response.status}).`);
    error.status = response.status; error.details = data?.details;
    throw error;
  }
  return data;
}
export async function apiRequest(path, options = {}) {
  const session = getSession();
  const authenticated = options.auth !== false;
  try { return await send(path, { ...options, token: options.token || (authenticated ? session?.accessToken : null) }); }
  catch (error) {
    if (error.status !== 401 || !authenticated || options.token) throw error;
    if (!session?.refreshToken) { clearSession(); throw error; }
    // Parallel dashboard requests share a single rotation; a used refresh token must never be replayed.
    if (getSession()?.accessToken === session.accessToken) {
      refreshing ||= send('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } })
        .then(result => saveSession({ ...result.data, user: session.user }))
        .catch(refreshError => { if (refreshError.status === 401) clearSession(); throw refreshError; })
        .finally(() => { refreshing = null; });
      await refreshing;
    }
    return send(path, { ...options, token: getSession()?.accessToken });
  }
}
export async function signIn(email, password, { name, role, register = false, totp } = {}) {
  const result = await apiRequest(`/api/v1/auth/${register ? 'register' : 'login'}`, {
    method: 'POST', auth: false,
    body: { email, password, ...(register ? { role, ...(name ? { name } : {}) } : {}), ...(totp ? { totp } : {}) },
  });
  if (result.data.accessToken) saveSession(result.data);
  return result.data;
}
export async function signOut() {
  try {
    if (getSession()) await apiRequest('/api/v1/auth/logout', {
      method: 'POST', body: {}, headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  } finally { clearSession(); }
}
export async function allPages(path, options) {
  const rows = [];
  for (let page = 1; ; page++) {
    const result = await apiRequest(`${path}${path.includes('?') ? '&' : '?'}limit=50&page=${page}`, options);
    rows.push(...result.data);
    if (rows.length >= result.pagination.total || !result.data.length) return rows;
  }
}
