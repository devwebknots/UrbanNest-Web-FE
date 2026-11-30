// accountApi.js — Phase 3 Stage 3.5: the customer billing and website
// screens' API client. Every call goes to the EXISTING Stage 3.2–3.4
// endpoints (plus the Stage 3.5 read routes), with the same request identity
// those endpoints use: `persona` (+ `country` for a Landlord). The account is
// always resolved on the server; no screen sends an account number.
//
// Errors are thrown as ApiError with the backend's own {detail, code} body
// (UN Messages), so screens show exactly the backend text.

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';

export class ApiError extends Error {
  constructor(status, body) {
    super(extractDetail(body) || `Request failed (${status})`);
    this.status = status;
    this.body = body || {};
    this.code = this.body.code || null;
  }
}

export function extractDetail(body) {
  if (!body) return null;
  if (typeof body === 'string') return body;
  if (body.detail) return Array.isArray(body.detail) ? body.detail.join(' ') : String(body.detail);
  const parts = [];
  Object.entries(body).forEach(([key, val]) => {
    if (key === 'code') return;
    const text = Array.isArray(val) ? val.join(' ') : (typeof val === 'string' ? val : null);
    if (text) parts.push(key === 'non_field_errors' ? text : `${key}: ${text}`);
  });
  return parts.join(' ') || null;
}

export async function request(path, { method = 'GET', query, body, headers, auth = true } = {}) {
  const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''))}` : '';
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${API_BASE}${path}${qs}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = { detail: text }; }
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return { status: res.status, data };
}

// ── Request identity ────────────────────────────────────────────────────────
// The persona the account endpoints are called with. The Landlord portal is
// always the LANDLORD persona with the user's country; the PM portal uses the
// active PM persona. Org staff (PM_STAFF) act on their organisation's account,
// which the server resolves from their membership (Stage 3.4 D3).
const PM_PERSONAS = ['ORGANIZATIONAL_PM', 'INDEPENDENT_PM'];
export const STAFF_PERSONA = 'PM_STAFF';

export function identityFor(user, portal) {
  if (!user) return null;
  if (portal === 'landlord') {
    return { persona: 'LANDLORD', country: user.country || null, isStaff: false };
  }
  const active = user.active_persona;
  if (PM_PERSONAS.includes(active)) return { persona: active, country: null, isStaff: false };
  const held = user.active_personas || user.personas || [];
  if (active === STAFF_PERSONA || (held.includes(STAFF_PERSONA) && !held.some(p => PM_PERSONAS.includes(p)))) {
    return { persona: 'ORGANIZATIONAL_PM', country: null, isStaff: true };
  }
  const pm = held.find(p => PM_PERSONAS.includes(p));
  return pm ? { persona: pm, country: null, isStaff: false } : null;
}

const idq = (id) => ({ persona: id.persona, country: id.country || undefined });
const idb = (id) => (id.country ? { persona: id.persona, country: id.country } : { persona: id.persona });

export function newIdempotencyKey() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  return `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// ── Billing (/api/account/) ─────────────────────────────────────────────────
export const billingApi = {
  options: () => request('/account/billing/options/').then(r => r.data),
  overview: (id) => request('/account/billing/', { query: idq(id) }).then(r => r.data),
  invoices: (id) => request('/account/invoices/', { query: idq(id) }).then(r => r.data.invoices),
  paymentMethods: (id) => request('/account/payment-methods/', { query: idq(id) }).then(r => r.data),
  addPaymentMethod: (id, card) => request('/account/payment-methods/', { method: 'POST', body: { ...idb(id), ...card } }),
  addonQuote: (id, serviceId, quantity) => request('/account/addons/quote/', {
    method: 'POST', body: { ...idb(id), service_id: serviceId, quantity } }).then(r => r.data),
  addonPurchase: (id, { serviceId, quantity, fingerprint, paymentMethodId, key }) => request('/account/addons/', {
    method: 'POST', headers: { 'Idempotency-Key': key },
    body: { ...idb(id), service_id: serviceId, quantity, quote_fingerprint: fingerprint,
      ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}) } }),
  addonPay: (id, lineId, paymentMethodId) => request(`/account/addons/${lineId}/pay/`, {
    method: 'POST', body: { ...idb(id), ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}) } }),
  addonStatus: (id, lineId) => request(`/account/addons/${lineId}/`, { query: idq(id) }).then(r => r.data),
  enrolQuote: (id) => request('/account/subscription/enrol/quote/', { method: 'POST', body: idb(id) }).then(r => r.data),
  enrol: (id, { fingerprint, accepted, declined, paymentMethodId }) => request('/account/subscription/enrol/', {
    method: 'POST', body: { ...idb(id), quote_fingerprint: fingerprint, accepted_line_ids: accepted,
      declined_line_ids: declined, ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}) } }),
  startQuote: (id, plan, cycle) => request('/account/subscription/start/quote/', {
    method: 'POST', body: { ...idb(id), plan, billing_cycle: cycle } }).then(r => r.data),
  start: (id, { plan, cycle, fingerprint, paymentMethodId }) => request('/account/subscription/start/', {
    method: 'POST', body: { ...idb(id), plan, billing_cycle: cycle, quote_fingerprint: fingerprint,
      ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}) } }),
  pay: (id, paymentMethodId) => request('/account/subscription/pay/', {
    method: 'POST', body: { ...idb(id), ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}) } }),
  planChange: (id, plan) => request('/account/subscription/plan-change/', { method: 'POST', body: { ...idb(id), plan } }),
};

// ── Websites (/api/websites/) ───────────────────────────────────────────────
export const websiteApi = {
  allocation: (id) => request('/websites/allocation/', { query: idq(id) }).then(r => r.data),
  list: (id) => request('/websites/sites/', { query: idq(id) }).then(r => r.data.websites),
  get: (id, siteId) => request(`/websites/sites/${siteId}/`, { query: idq(id) }).then(r => r.data.website),
  create: (id, templateId, anchorPropertyId) => request('/websites/sites/', {
    method: 'POST', body: { ...idb(id), template_id: templateId,
      ...(anchorPropertyId ? { anchor_property_id: anchorPropertyId } : {}) } }),
  update: (id, siteId, content) => request(`/websites/sites/${siteId}/`, { method: 'PATCH', body: { ...idb(id), content } }),
  publish: (id, siteId) => request(`/websites/sites/${siteId}/publish/`, { method: 'POST', body: idb(id) }),
  archive: (id, siteId) => request(`/websites/sites/${siteId}/archive/`, { method: 'POST', body: idb(id) }),
  restore: (id, siteId) => request(`/websites/sites/${siteId}/restore/`, { method: 'POST', body: idb(id) }),
  templates: (id) => request('/websites/templates/', { query: idq(id) }).then(r => r.data.templates || []),
  properties: () => request('/properties/').then(r => (Array.isArray(r.data) ? r.data : (r.data && r.data.results) || [])),
};

// ── Public website (/api/websites/public/<slug>/), no login ────────────────
export const publicSiteApi = {
  site: (slug) => request(`/websites/public/${encodeURIComponent(slug)}/`, { auth: false }).then(r => r.data),
  listings: (slug) => request(`/websites/public/${encodeURIComponent(slug)}/listings/`, { auth: false }).then(r => r.data.results || []),
  detail: (slug, cardId) => {
    const m = /^real(group)?-(\d+)$/.exec(String(cardId));
    if (!m) return Promise.reject(new ApiError(404, { detail: 'Not found.' }));
    const kind = m[1] ? 'property-listing' : 'listing';
    return request(`/websites/public/${encodeURIComponent(slug)}/${kind}/${m[2]}/`, { auth: false }).then(r => r.data);
  },
};
