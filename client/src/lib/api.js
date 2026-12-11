// All requests go to the same origin in development (Vite proxies /api to the
// server). Set VITE_API_URL to point at the deployed backend instead.
export const API_BASE = String(import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  let url = API_BASE + path;
  if (params) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    });
    const qs = query.toString();
    if (qs) url += '?' + qs;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the PayDemo server. Is it running?', 'NETWORK');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || (data && data.ok === false)) {
    throw new ApiError(
      data?.error?.message || 'Something went wrong. Please try again.',
      data?.error?.code,
      response.status,
    );
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  users: () => request('/api/users'),
  login: (upi, pin) => request('/api/login', { method: 'POST', body: { upi, pin } }),
  verify: (upi) => request('/api/users/' + encodeURIComponent(upi)),
  balance: (upi, pin) => request('/api/balance/' + encodeURIComponent(upi), { params: { pin } }),
  pay: (payload) => request('/api/pay', { method: 'POST', body: payload }),
  createRequest: (payload) => request('/api/request', { method: 'POST', body: payload }),
  requests: (params) => request('/api/requests', { params }),
  approve: (id, pin) => request(`/api/request/${id}/approve`, { method: 'POST', body: { pin } }),
  decline: (id) => request(`/api/request/${id}/decline`, { method: 'POST', body: {} }),
  transactions: (params) => request('/api/transactions', { params }),
  notifications: (upi) => request('/api/notifications', { params: { upi } }),
  markRead: (upi) => request('/api/notifications/read', { method: 'POST', body: { upi } }),
  changePin: (upi, oldPin, newPin) =>
    request('/api/pin', { method: 'POST', body: { upi, oldPin, newPin } }),
  reset: () => request('/api/admin/reset', { method: 'POST', body: {} }),
  block: (upi, blocked, reason) =>
    request('/api/admin/block/' + encodeURIComponent(upi), {
      method: 'POST',
      body: { blocked, reason },
    }),
  fraudAlert: (payload) => request('/api/fraud/alert', { method: 'POST', body: payload }),
  demoStatus: () => request('/api/demo/status'),
  runScenario: (scenario) => request('/api/demo/scenario', { method: 'POST', body: { scenario } }),
  traffic: (enabled) => request('/api/demo/traffic', { method: 'POST', body: { enabled } }),
  stats: () => request('/api/stats'),
  webhooks: () => request('/api/webhook'),
  registerWebhook: (url) => request('/api/webhook/register', { method: 'POST', body: { url } }),
  exportUrl: (format = 'json') => API_BASE + '/api/transactions/export?format=' + format,
  streamUrl: () => API_BASE + '/api/stream',
};
