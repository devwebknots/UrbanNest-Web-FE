// src/pages/PMPortal/Leasing/Applications/applicationsApi.js
//
// Leasing → Applications — the read side of the existing Application Intake
// PM endpoints (/api/marketplace/application/, LEASING scope on the server).
// Screening calls stay in ../../Approvals/screeningApi.js (one module per
// feature API); document files only ever come through the authenticated
// download endpoint (apiDownloadDocument in the intake API module).

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';
const BASE = '/marketplace/application';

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
    throw err;
  }
  return body;
}

// Properties → units → applications received (distinct, non-draft) — all units, including empty ones.
export const apiApplicationsPortfolio = () => apiFetch('/received/portfolio/');
// Applications received on one unit (any of its listings), non-draft.
export const apiUnitApplications = (unitId) => apiFetch(`/received/?unit_id=${encodeURIComponent(unitId)}`);
// One application with every applicant's full record and document download paths.
export const apiReceivedApplication = (applicationId) => apiFetch(`/received/${applicationId}/`);
// PM Direct Link invitations (Invite Application) — optional unit filter.
export const apiPMInvitations = (unitId) => apiFetch(`/pm-invitations/${unitId ? `?unit_id=${encodeURIComponent(unitId)}` : ''}`);
export const apiPMInvitationAction = (invitationId, action) =>
  apiFetch(`/pm-invitations/${invitationId}/${action}/`, { method: 'POST', body: '{}' });
// Application lifecycle (Dec 2026)
// Whether Application Intake (Lease Management dependency) is available to the caller.
export const apiIntakeAvailability = () => apiFetch('/received/availability/');
// Leasing → Lease Generation handoff: applications whose applicant accepted the approval offer.
export const apiLeaseGenerationQueue = () => apiFetch('/received/lease-generation/');
