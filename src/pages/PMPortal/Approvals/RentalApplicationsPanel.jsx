// RentalApplicationsPanel.jsx — Phase 3 Stage 3.5: the "Rental
// Applications" tab of Approvals → Overview.
//
// Lists the applications submitted on the PM's listings through the existing
// Application Intake endpoints (received/ and received/<id>/, LEASING scope on
// the server), from the UrbanNest Marketplace and from the PM's own website.
// The Source column shows which; labels (status and source) come from the
// intake references endpoint (UN Reference), never from this file.
// Read-only: the application review / decision workflow is a separate
// backlog item (AI-2) and is not part of this stage.
//
// PM Direct Application Link: an "Application invitations" section lists the
// invitations sent with "Invite Application" (GET pm-invitations/, LEASING
// scope) — status, the application once accepted, and Resend / Revoke. A
// DRAFT application is shown as started only (number + status, no detail),
// the same visibility rule received/ applies; it opens once submitted.
//
// Application Screening (Stages 1–5): a unit Listing filter, total / eligible
// counts, "Screen all eligible" for the selected unit, a per-application
// "Screen" action, each application's screening status / score / rank, and
// the Screening workspace (ScreeningWorkspace.jsx). Both initiation actions
// call the same backend service; statuses and labels come from the API.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import ScreeningWorkspace from './ScreeningWorkspace';
import { apiScreeningListings, apiInitiateListing, apiInitiateApplication } from './screeningApi';

const API = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';
const BASE = `${API}/marketplace/application`;
const C = {
  primary: '#002D5B', white: '#FFFFFF', border: 'rgba(0,0,0,0.06)', borderMed: 'rgba(0,0,0,0.10)',
  textPrimary: '#0F172A', textSec: '#64748B', textTert: '#94A3B8', web: '#1D4ED8', webBg: '#EFF6FF',
  neutralBg: '#F1F5F9', danger: '#DC2626',
};
const F = { headline: "'Noto Serif', serif", body: "'Nunito Sans', sans-serif" };

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('access_token')}` };
}

async function getJson(url) {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Could not load applications (${res.status}).`);
  return res.json();
}

async function postJson(url) {
  const res = await fetch(url, { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: '{}' });
  let body = null;
  try { body = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error((body && body.detail) || `Request failed (${res.status}).`);
  return body;
}

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');

function Badge({ children, strong }) {
  return (
    <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: 99, fontFamily: F.body, fontSize: 11, fontWeight: 700,
      background: strong ? C.webBg : C.neutralBg, color: strong ? C.web : C.textSec }}>{children}</span>
  );
}

function Detail({ appId, onClose, sourceLabel }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    getJson(`${BASE}/received/${appId}/`).then(setData).catch(e => setError(e.message));
  }, [appId]);
  const download = async (path) => {
    const res = await fetch(`${API}${path}`, { headers: authHeaders() });
    if (!res.ok) return;
    const url = URL.createObjectURL(await res.blob());
    window.open(url, '_blank', 'noopener');
  };
  // Portal to <body>: inside PMPageShell the scrolling content is its own stacking layer, so the page top bar would
  // cover this drawer's title and Close button.
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.35)', zIndex: 50, display: 'flex', justifyContent: 'flex-end' }} onClick={onClose}>
      <div style={{ width: 480, maxWidth: '100%', background: C.white, height: '100%', overflowY: 'auto', padding: 24, fontFamily: F.body }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontFamily: F.headline, fontSize: 20, color: C.textPrimary }}>{data ? data.applicationNumber : 'Application'}</h2>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18 }} aria-label="Close"><i className="ti ti-x" /></button>
        </div>
        {error && <p style={{ color: C.danger, fontSize: 13 }}>{error}</p>}
        {!data && !error && <p style={{ fontSize: 13, color: C.textSec }}>Loading…</p>}
        {data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13, color: C.textPrimary }}>
            <div><strong>Status:</strong> {[data.statusLabel, data.subStatusLabel].filter(Boolean).join(' · ')}</div>
            {data.subStatusDescription && <div style={{ color: C.textSec }}>{data.subStatusDescription}</div>}
            <div><strong>Source:</strong> {sourceLabel(data)}</div>
            <div><strong>Property:</strong> {data.listingSummary?.propertyName} · {data.listingSummary?.unitLabel}</div>
            <div><strong>Address:</strong> {data.listingSummary?.address}</div>
            <div><strong>Submitted:</strong> {fmtDate(data.submittedAt)}</div>
            {/* Owner of a PM-managed property: the API sends high-level progress only (Dec 2026). */}
            {data.restricted && (
              <div style={{ color: C.textSec }} data-testid="restricted-application">
                Your property manager handles this application. Applicant details, documents and screening are not shared with owners.
              </div>
            )}
            {!data.restricted && <div><strong>Desired move-in:</strong> {fmtDate(data.desiredMoveInDate)}</div>}
            {!data.restricted && <div><strong>Occupants:</strong> {data.occupantCount}</div>}
            {(data.applicants || []).map(a => (
              <div key={a.id} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 12 }}>
                <div style={{ fontWeight: 700 }}>{[a.legalFirstName, a.legalLastName].filter(Boolean).join(' ') || a.email} <Badge>{a.roleLabel}</Badge></div>
                <div style={{ color: C.textSec }}>{a.email} · {a.phone}</div>
                <div style={{ color: C.textSec }}>{a.statusLabel}</div>
                {(a.documents || []).length > 0 && (
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    {a.documents.map(d => (
                      <li key={d.id}><button type="button" onClick={() => download(d.downloadPath)}
                        style={{ border: 'none', background: 'none', color: C.web, cursor: 'pointer', padding: 0, fontSize: 13 }}>
                        {d.label || d.documentType} — {d.fileName || 'file'}</button></li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function InvitationsSection({ onOpenApplication }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let alive = true;
    getJson(`${BASE}/pm-invitations/`)
      .then(r => { if (alive) setRows(r); })
      .catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, []);

  const act = async (row, action) => {
    setBusy(row.id); setError(null);
    try {
      const updated = await postJson(`${BASE}/pm-invitations/${row.id}/${action}/`);
      setRows(prev => prev.map(r => (r.id === row.id ? updated : r)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const th = { textAlign: 'left', padding: '10px 12px', fontSize: 11, fontWeight: 700, color: C.textTert, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` };
  const td = { padding: '12px', fontSize: 13, color: C.textPrimary, borderBottom: `1px solid ${C.border}`, verticalAlign: 'top' };
  const btn = { border: `1px solid ${C.borderMed}`, background: C.white, borderRadius: 7, padding: '5px 10px', cursor: 'pointer', fontFamily: F.body, fontSize: 12, marginRight: 6 };

  if (rows && rows.length === 0 && !error) return null;   // nothing sent yet — keep the tab as it was
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ fontFamily: F.headline, fontSize: 15, fontWeight: 700, color: C.textPrimary }}>Application invitations</div>
      <div style={{ fontSize: 12, color: C.textSec, marginBottom: 10 }}>Prospective tenants you invited with “Invite Application”.</div>
      {error && <p style={{ color: C.danger, fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13, color: C.textSec }}>Loading invitations…</p>}
      {rows && rows.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>
            <th style={th}>Recipient</th><th style={th}>Property / unit</th><th style={th}>Invitation</th>
            <th style={th}>Sent</th><th style={th}>Application</th><th style={th} />
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td style={td}>{r.recipientName || r.email}{r.recipientName && <div style={{ color: C.textSec, fontSize: 12 }}>{r.email}</div>}</td>
                <td style={td}>{r.propertyName}<div style={{ color: C.textSec, fontSize: 12 }}>Unit {r.unitNumber}</div></td>
                <td style={td}><Badge strong={Boolean(r.application)}>{r.statusLabel}</Badge>
                  {r.expiresAt && r.canResend && <div style={{ color: C.textSec, fontSize: 12, marginTop: 4 }}>Expires {fmtDate(r.expiresAt)}</div>}</td>
                <td style={td}>{fmtDate(r.sentAt)}</td>
                <td style={td}>{r.application ? (
                  <>
                    {r.application.applicationNumber}
                    <div style={{ color: C.textSec, fontSize: 12 }}>{r.application.statusLabel}</div>
                  </>
                ) : '—'}</td>
                <td style={{ ...td, whiteSpace: 'nowrap' }}>
                  {r.application?.canOpen && <button type="button" style={btn} onClick={() => onOpenApplication(r.application.id)}>View</button>}
                  {r.canResend && <button type="button" style={btn} disabled={busy === r.id} onClick={() => act(r, 'resend')}>Resend</button>}
                  {r.canRevoke && <button type="button" style={{ ...btn, color: C.danger }} disabled={busy === r.id} onClick={() => { if (window.confirm(`Revoke the invitation sent to ${r.email}? The link will stop working.`)) act(r, 'revoke'); }}>Revoke</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// Screening status for one application row (labels from the API).
function ScreeningCell({ row }) {
  if (!row) return <span style={{ color: C.textTert }}>—</span>;
  if (!row.screening) {
    return row.eligible
      ? <span style={{ fontSize: 12, color: C.textSec }}>Eligible — not started</span>
      : <span style={{ fontSize: 12, color: C.textTert }} title={row.ineligibleReason || ''}>Not eligible</span>;
  }
  const s = row.screening;
  return (
    <div>
      <Badge strong={s.applicationScore !== null}>{s.statusLabel}</Badge>
      <div style={{ fontSize: 12, color: C.textSec, marginTop: 3 }}>
        {s.applicationScore !== null ? `Score ${s.applicationScore}` : `${s.unresolvedCount} unresolved`}
        {row.rank ? ` · Rank #${row.rank}` : ''}{s.requiresPmReview ? ' · Review needed' : ''}
      </div>
    </div>
  );
}

export default function RentalApplicationsPanel({ onCount }) {
  const [rows, setRows] = useState(null);
  const [refs, setRefs] = useState(null);
  const [error, setError] = useState(null);
  const [source, setSource] = useState('');
  const [open, setOpen] = useState(null);
  // Application Screening
  const [screenListings, setScreenListings] = useState([]);
  const [listingId, setListingId] = useState('');
  const [screenOpen, setScreenOpen] = useState(null);
  const [screenMsg, setScreenMsg] = useState(null);
  const [screenErr, setScreenErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadScreening = useCallback(() => apiScreeningListings()
    .then(setScreenListings)
    .catch(() => setScreenListings([])), []);
  useEffect(() => { loadScreening(); }, [loadScreening]);

  const screeningByApp = useMemo(() => {
    const out = {};
    screenListings.forEach((l) => (l.applications || []).forEach((a) => { out[a.id] = a; }));
    return out;
  }, [screenListings]);
  const selectedListing = screenListings.find((l) => String(l.id) === String(listingId));

  const screenAll = async () => {
    setBusy(true); setScreenErr(null); setScreenMsg(null);
    try {
      const { counts, summary } = await apiInitiateListing(listingId);
      const failed = (summary.FAILED || []).map((f) => `${f.applicationNumber}: ${f.reason}`);
      setScreenMsg(`Screening started for ${counts.initiated} application(s); ${counts.updated} updated with newly eligible applicants; ${counts.already_initiated} already screened; ${counts.ineligible} not eligible; ${counts.failed} failed.${failed.length ? ` ${failed.join(' · ')}` : ''}`);
      await loadScreening();
    } catch (e) {
      setScreenErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const screenOne = async (appId) => {
    setBusy(true); setScreenErr(null); setScreenMsg(null);
    try {
      await apiInitiateApplication(appId);
      await loadScreening();
      setScreenOpen(appId);
    } catch (e) {
      setScreenErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let alive = true;
    Promise.all([getJson(`${BASE}/received/`), getJson(`${BASE}/references/`)])
      .then(([r, f]) => { if (alive) { setRows(r); setRefs(f); if (onCount) onCount(r.length); } })
      .catch(e => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [onCount]);

  const sources = useMemo(() => (refs && refs.statuses && refs.statuses.APPLICATION_SOURCE) || [], [refs]);
  const sourceLabel = (row) => {
    if (!row.sourceChannel) return 'Not recorded';
    return row.sourceLabel || (sources.find(s => s.code === row.sourceChannel) || {}).label || row.sourceChannel;
  };
  const shown = (rows || []).filter(r => (!source || r.sourceChannel === source)
    && (!listingId || String(r.listingId) === String(listingId)));
  const th = { textAlign: 'left', padding: '10px 12px', fontSize: 11, fontWeight: 700, color: C.textTert, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` };
  const td = { padding: '12px', fontSize: 13, color: C.textPrimary, borderBottom: `1px solid ${C.border}`, verticalAlign: 'top' };

  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18, fontFamily: F.body }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontFamily: F.headline, fontSize: 17, fontWeight: 700, color: C.textPrimary }}>Rental applications</div>
          <div style={{ fontSize: 12, color: C.textSec }}>Submitted applications on your listings, from the UrbanNest Marketplace, your own website and your invitations.</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select value={listingId} onChange={e => { setListingId(e.target.value); setScreenMsg(null); setScreenErr(null); }} aria-label="Filter by unit listing"
            style={{ height: 32, border: `1px solid ${C.borderMed}`, borderRadius: 7, padding: '0 10px', fontFamily: F.body, fontSize: 12 }}>
            <option value="">All units</option>
            {screenListings.map(l => <option key={l.id} value={l.id}>{l.propertyName} · Unit {l.unitNumber} ({l.totalApplications})</option>)}
          </select>
          <select value={source} onChange={e => setSource(e.target.value)} aria-label="Filter by source"
            style={{ height: 32, border: `1px solid ${C.borderMed}`, borderRadius: 7, padding: '0 10px', fontFamily: F.body, fontSize: 12 }}>
            <option value="">All sources</option>
            {sources.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
          </select>
        </div>
      </div>
      {error && <p style={{ color: C.danger, fontSize: 13 }}>{error}</p>}
      {selectedListing && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', background: C.neutralBg, borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>
          <div style={{ fontSize: 13, color: C.textPrimary }}>
            <b>{selectedListing.propertyName} · Unit {selectedListing.unitNumber}</b> — {selectedListing.totalApplications} application(s), {selectedListing.eligibleApplications} eligible for screening
            {(selectedListing.ranking || []).length > 0 && (
              <div style={{ fontSize: 12, color: C.textSec, marginTop: 3 }}>
                Ranking: {selectedListing.ranking.map(r => `#${r.rank} ${r.applicationNumber} (${r.score})`).join(' · ')}
              </div>
            )}
          </div>
          <button type="button" onClick={screenAll} disabled={busy || selectedListing.eligibleApplications === 0}
            style={{ border: 'none', background: C.primary, color: C.white, borderRadius: 7, padding: '7px 14px', cursor: 'pointer', fontFamily: F.body, fontSize: 12, fontWeight: 700 }}>
            Screen all eligible ({selectedListing.eligibleApplications})
          </button>
        </div>
      )}
      {screenMsg && <p style={{ color: C.textPrimary, fontSize: 12.5 }} role="status">{screenMsg}</p>}
      {screenErr && <p style={{ color: C.danger, fontSize: 13 }} role="alert">{screenErr}</p>}
      {!rows && !error && <p style={{ fontSize: 13, color: C.textSec }}>Loading applications…</p>}
      {rows && shown.length === 0 && <p style={{ fontSize: 13, color: C.textSec }}>No submitted applications yet.</p>}
      {rows && shown.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>
            <th style={th}>Application</th><th style={th}>Applicant</th><th style={th}>Property / unit</th>
            <th style={th}>Source</th><th style={th}>Status</th><th style={th}>Submitted</th><th style={th}>Screening</th><th style={th} />
          </tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.id}>
                <td style={td}>{r.applicationNumber}</td>
                <td style={td}>{r.primaryApplicantName || '—'}{r.coApplicants?.length ? <span style={{ color: C.textSec }}> +{r.coApplicants.length}</span> : null}</td>
                <td style={td}>{r.listingSummary?.propertyName}<div style={{ color: C.textSec, fontSize: 12 }}>{r.listingSummary?.unitLabel}</div></td>
                <td style={td}><Badge strong={Boolean(r.websiteId)}>{sourceLabel(r)}</Badge></td>
                <td style={td}>{r.statusLabel}{r.subStatusLabel && <div style={{ color: C.textSec, fontSize: 12 }}>{r.subStatusLabel}</div>}</td>
                <td style={td}>{fmtDate(r.submittedAt)}</td>
                <td style={td}><ScreeningCell row={screeningByApp[r.id]} /></td>
                <td style={{ ...td, whiteSpace: 'nowrap' }}>
                  <button type="button" onClick={() => setOpen(r.id)}
                    style={{ border: `1px solid ${C.borderMed}`, background: C.white, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontFamily: F.body, fontSize: 12, marginRight: 6 }}>View</button>
                  {screeningByApp[r.id]?.eligible && !screeningByApp[r.id]?.screening && (
                    <button type="button" disabled={busy} onClick={() => screenOne(r.id)}
                      style={{ border: 'none', background: C.primary, color: C.white, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontFamily: F.body, fontSize: 12, marginRight: 6 }}>Screen</button>
                  )}
                  {screeningByApp[r.id] && (
                    <button type="button" onClick={() => setScreenOpen(r.id)}
                      style={{ border: `1px solid ${C.borderMed}`, background: C.white, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontFamily: F.body, fontSize: 12 }}>Screening</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <InvitationsSection onOpenApplication={setOpen} />
      {open && <Detail appId={open} onClose={() => setOpen(null)} sourceLabel={sourceLabel} />}
      {screenOpen && <ScreeningWorkspace appId={screenOpen} onClose={() => setScreenOpen(null)} onChanged={loadScreening} />}
    </div>
  );
}
