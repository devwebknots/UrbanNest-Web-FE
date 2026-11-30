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

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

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
            <div><strong>Status:</strong> {data.statusLabel}</div>
            <div><strong>Source:</strong> {sourceLabel(data)}</div>
            <div><strong>Property:</strong> {data.listingSummary?.propertyName} · {data.listingSummary?.unitLabel}</div>
            <div><strong>Address:</strong> {data.listingSummary?.address}</div>
            <div><strong>Desired move-in:</strong> {fmtDate(data.desiredMoveInDate)}</div>
            <div><strong>Submitted:</strong> {fmtDate(data.submittedAt)}</div>
            <div><strong>Occupants:</strong> {data.occupantCount}</div>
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

export default function RentalApplicationsPanel({ onCount }) {
  const [rows, setRows] = useState(null);
  const [refs, setRefs] = useState(null);
  const [error, setError] = useState(null);
  const [source, setSource] = useState('');
  const [open, setOpen] = useState(null);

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
  const shown = (rows || []).filter(r => !source || r.sourceChannel === source);
  const th = { textAlign: 'left', padding: '10px 12px', fontSize: 11, fontWeight: 700, color: C.textTert, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` };
  const td = { padding: '12px', fontSize: 13, color: C.textPrimary, borderBottom: `1px solid ${C.border}`, verticalAlign: 'top' };

  return (
    <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, padding: 18, fontFamily: F.body }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontFamily: F.headline, fontSize: 17, fontWeight: 700, color: C.textPrimary }}>Rental applications</div>
          <div style={{ fontSize: 12, color: C.textSec }}>Submitted applications on your listings, from the UrbanNest Marketplace and your own website.</div>
        </div>
        <select value={source} onChange={e => setSource(e.target.value)} aria-label="Filter by source"
          style={{ height: 32, border: `1px solid ${C.borderMed}`, borderRadius: 7, padding: '0 10px', fontFamily: F.body, fontSize: 12 }}>
          <option value="">All sources</option>
          {sources.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
        </select>
      </div>
      {error && <p style={{ color: C.danger, fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13, color: C.textSec }}>Loading applications…</p>}
      {rows && shown.length === 0 && <p style={{ fontSize: 13, color: C.textSec }}>No submitted applications yet.</p>}
      {rows && shown.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>
            <th style={th}>Application</th><th style={th}>Applicant</th><th style={th}>Property / unit</th>
            <th style={th}>Source</th><th style={th}>Status</th><th style={th}>Submitted</th><th style={th} />
          </tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.id}>
                <td style={td}>{r.applicationNumber}</td>
                <td style={td}>{r.primaryApplicantName || '—'}{r.coApplicants?.length ? <span style={{ color: C.textSec }}> +{r.coApplicants.length}</span> : null}</td>
                <td style={td}>{r.listingSummary?.propertyName}<div style={{ color: C.textSec, fontSize: 12 }}>{r.listingSummary?.unitLabel}</div></td>
                <td style={td}><Badge strong={Boolean(r.websiteId)}>{sourceLabel(r)}</Badge></td>
                <td style={td}>{r.statusLabel}</td>
                <td style={td}>{fmtDate(r.submittedAt)}</td>
                <td style={td}><button type="button" onClick={() => setOpen(r.id)}
                  style={{ border: `1px solid ${C.borderMed}`, background: C.white, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontFamily: F.body, fontSize: 12 }}>View</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open && <Detail appId={open} onClose={() => setOpen(null)} sourceLabel={sourceLabel} />}
    </div>
  );
}
