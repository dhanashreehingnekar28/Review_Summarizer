const BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  'https://review-summarizer-backend-3th8.onrender.com/api'
).replace(/\/$/, '');

export function getToken() {
  return localStorage.getItem('guestbook_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('guestbook_token', token);
  else localStorage.removeItem('guestbook_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event('guestbook-unauthorized'));
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || err.message || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),

  // Auth
  getSetupStatus: () => request('/auth/setup-status'),
  setupAdmin: (data) =>
    request('/auth/setup-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  login: (data) =>
    request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getMe: () => request('/auth/me'),
  updateProfile: (name) =>
    request('/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
  changePassword: (data) =>
    request('/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  forgotPassword: (data) =>
    request('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  getSessions: () => request('/auth/sessions'),

  // Businesses
  listBusinesses: () => request('/businesses'),
  createBusiness: (data) =>
    request('/businesses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateBusiness: (id, data) =>
    request(`/businesses/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deleteBusinessData: (id) => request(`/businesses/${id}/data`, { method: 'DELETE' }),

  // Team
  listUsers: () => request('/users'),
  createStaff: (data) =>
    request('/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateStaff: (id, data) =>
    request(`/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  // Settings
  getSettings: () => request('/settings'),
  getAiStatus: () => request('/settings/ai-status'),
  updateSettings: (data) =>
    request('/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  testAiConnection: () => request('/settings/test-connection', { method: 'POST' }),

  // Reviews
  uploadReviews: (file, businessId) => {
    const form = new FormData();
    form.append('file', file);
    form.append('business_id', businessId);
    return request('/reviews/upload', { method: 'POST', body: form });
  },
  createManualReview: (data) =>
    request('/reviews/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  listReviews: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const qStr = qs.toString();
    return request(`/reviews${qStr ? `?${qStr}` : ''}`);
  },
  reanalyzeReview: (reviewId) => request(`/reviews/${reviewId}/reanalyze`, { method: 'POST' }),
  clearAllReviews: () => request('/reviews/all', { method: 'DELETE' }),

  // Analysis
  runFullAnalysis: (businessId = null, reanalyze = false) => {
    const qs = new URLSearchParams();
    if (businessId) qs.append('business_id', businessId);
    if (reanalyze) qs.append('reanalyze', 'true');
    const q = qs.toString();
    return request(`/analysis/run-all${q ? `?${q}` : ''}`, { method: 'POST' });
  },
  getDashboard: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const qStr = qs.toString();
    return request(`/analysis/dashboard${qStr ? `?${qStr}` : ''}`);
  },
  getThemes: (businessId = null) =>
    request(`/analysis/themes${businessId ? `?business_id=${businessId}` : ''}`),
  getSummary: (businessId = null) =>
    request(`/analysis/summary${businessId ? `?business_id=${businessId}` : ''}`),
  runSummary: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const qStr = qs.toString();
    return request(`/analysis/summary${qStr ? `?${qStr}` : ''}`, { method: 'POST' });
  },

  // Responses & Approvals
  generateResponse: (reviewId, tone = 'Professional', regenerate = false) =>
    request(`/responses/generate/${reviewId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tone, regenerate }),
    }),
  generateBatchResponses: (businessId = null) =>
    request(`/responses/generate-batch${businessId ? `?business_id=${businessId}` : ''}`, { method: 'POST' }),
  listResponses: (status = '', businessId = '') => {
    const qs = new URLSearchParams();
    if (status) qs.append('status', status);
    if (businessId) qs.append('business_id', businessId);
    const qStr = qs.toString();
    return request(`/responses${qStr ? `?${qStr}` : ''}`);
  },
  editResponse: (id, edited_response, notes = '') =>
    request(`/responses/${id}/edit`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ edited_response, notes }),
    }),
  submitResponse: (id, notes = '') =>
    request(`/responses/${id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    }),
  approveResponse: (id, notes = '') =>
    request(`/responses/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    }),
  rejectResponse: (id, rejection_reason = '') =>
    request(`/responses/${id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rejection_reason }),
    }),
  requestChangesResponse: (id, rejection_reason = '') =>
    request(`/responses/${id}/request-changes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rejection_reason }),
    }),

  // Evaluation
  runEvaluation: () => request('/evaluation/run', { method: 'POST' }),
  getLatestEvaluation: () => request('/evaluation/latest'),
};
