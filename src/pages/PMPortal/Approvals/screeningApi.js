// src/pages/PMPortal/Approvals/screeningApi.js
//
// Application Screening — PM/LL API (/api/pm/screening/, see
// rules_engine/tenant_screening/screening_urls.py). Same apiFetch shape as
// the other feature API modules (each feature owns its own module).

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';
const BASE = '/pm/screening';

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('access_token')}` };
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${BASE}${path}`, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } });
  let body = null;
  try { body = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error((body && (body.detail || body.error)) || `Request failed (${res.status})`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

const post = (path, data) => apiFetch(path, { method: 'POST', body: JSON.stringify(data || {}) });

export const apiScreeningListings = () => apiFetch('/listings/');
export const apiScreeningListing = (listingId) => apiFetch(`/listings/${listingId}/`);
export const apiInitiateListing = (listingId) => post(`/listings/${listingId}/initiate/`);
export const apiScreeningWorkspace = (applicationId) => apiFetch(`/applications/${applicationId}/`);
export const apiInitiateApplication = (applicationId) => post(`/applications/${applicationId}/initiate/`);
export const apiVerifyCheck = (checkId, data) => post(`/checks/${checkId}/verify/`, data);
export const apiDispositionCheck = (checkId, data) => post(`/checks/${checkId}/disposition/`, data);
export const apiDecideApplication = (applicationId, data) => post(`/applications/${applicationId}/decision/`, data);
// Application lifecycle (Dec 2026)
export const apiRequestInfo = (checkId, text) => post(`/checks/${checkId}/info-request/`, { text });
export const apiWithdrawOffer = (applicationId, reason) => post(`/applications/${applicationId}/offer/withdraw/`, { reason });
// body: { action: 'PROCEED' | 'CLOSE', reason, confirmed }
export const apiCoApplicantExpiry = (applicationId, body) => post(`/applications/${applicationId}/co-applicant-expiry/`, body);
