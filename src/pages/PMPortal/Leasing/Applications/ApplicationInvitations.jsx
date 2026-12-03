// src/pages/PMPortal/Leasing/Applications/ApplicationInvitations.jsx
//
// PM Direct Application Link — the invitations the PM sent with "Invite
// Application" (moved here from the old Approvals → Rental Applications panel
// so nothing is lost when that entry point is removed). Same behaviour:
// GET pm-invitations/ (LEASING scope, optional unit filter), status, the
// application once accepted (View opens the application drawer), Resend /
// Revoke. Hidden when no invitation has been sent. Labels come from the API.

import React, { useEffect, useState } from 'react';
import { DataTable } from '../../../../components/ui';
import { SP2, T2, TONES2, UI2 } from '../../../../constants';
import { apiPMInvitations, apiPMInvitationAction } from './applicationsApi';

const S = {
  section: UI2.pageSection,
  head:    { ...UI2.stack(SP2.xxs) },
  title:   { ...T2.sectionTitle, margin: 0 },
  sub:     { ...T2.label, margin: 0 },
  panel:   { ...UI2.card },
  meta:    { ...UI2.text.meta },
  actions: { ...UI2.row(SP2.xs) },
  btn:     { ...UI2.btn.soft, ...UI2.btnSm },
  danger:  { ...UI2.btn.outlineTone(TONES2.error), ...UI2.btnSm },
  error:   UI2.errorBanner,
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');

export default function ApplicationInvitations({ unitId, onOpenApplication }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let alive = true;
    apiPMInvitations(unitId)
      .then((r) => { if (alive) setRows(r); })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [unitId]);

  const act = async (row, action) => {
    setBusy(row.id); setError(null);
    try {
      const updated = await apiPMInvitationAction(row.id, action);
      setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (rows && rows.length === 0 && !error) return null;   // nothing sent yet
  if (!rows && !error) return null;                        // quiet while loading (secondary section)

  const columns = [
    { key: 'who', label: 'Recipient', type: 'primary', width: 1.4, render: (r) => (
      <div style={{ minWidth: 0 }}><div>{r.recipientName || r.email}</div>{r.recipientName && <div style={S.meta}>{r.email}</div>}</div>
    ) },
    { key: 'unit', label: 'Property / unit', render: (r) => (
      <div style={{ minWidth: 0 }}><div>{r.propertyName}</div><div style={S.meta}>Unit {r.unitNumber}</div></div>
    ) },
    { key: 'status', label: 'Invitation', type: 'status', fit: true, render: (r) => (
      <div><span style={UI2.statusPill(r.application ? TONES2.success : TONES2.primary)}>
        <span style={UI2.statusDot(r.application ? TONES2.success : TONES2.primary)} />{r.statusLabel}</span>
        {r.expiresAt && r.canResend && <div style={S.meta}>Expires {fmtDate(r.expiresAt)}</div>}</div>
    ) },
    { key: 'sent', label: 'Sent', type: 'secondary', fit: true, render: (r) => fmtDate(r.sentAt) },
    { key: 'app', label: 'Application', fit: true, render: (r) => (r.application
      ? <div><div>{r.application.applicationNumber}</div><div style={S.meta}>{r.application.statusLabel}</div></div> : '—') },
    { key: 'act', label: '', render: (r) => (
      <div style={S.actions}>
        {r.application?.canOpen && <button type="button" className="un2-btn" style={S.btn} onClick={() => onOpenApplication(r.application.id)}>View</button>}
        {r.canResend && <button type="button" className="un2-btn" style={S.btn} disabled={busy === r.id} onClick={() => act(r, 'resend')}>Resend</button>}
        {r.canRevoke && (
          <button type="button" className="un2-btn" style={S.danger} disabled={busy === r.id}
            onClick={() => { if (window.confirm(`Revoke the invitation sent to ${r.email}? The link will stop working.`)) act(r, 'revoke'); }}>Revoke</button>
        )}
      </div>
    ) },
  ];

  return (
    <section style={S.section} aria-label="Application invitations">
      <div style={S.head}>
        <h2 style={S.title}>Application invitations</h2>
        <p style={S.sub}>Prospective tenants you invited with “Invite Application”.</p>
      </div>
      {error && <div role="alert" style={S.error}><i className="ti ti-alert-circle" aria-hidden="true" /> {error}</div>}
      {rows && rows.length > 0 && (
        <div style={S.panel}><DataTable columns={columns} rows={rows} rowKey={(r) => r.id} /></div>
      )}
    </section>
  );
}
