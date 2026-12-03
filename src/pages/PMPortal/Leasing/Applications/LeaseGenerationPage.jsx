// src/pages/PMPortal/Leasing/Applications/LeaseGenerationPage.jsx
//
// Leasing → Lease Generation — HANDOFF PLACEHOLDER (application lifecycle,
// Dec 2026). Lists the applications whose applicant accepted the PM's approval
// offer (LEASE_PREPARATION / READY_FOR_LEASE_GENERATION), on properties the PM
// operates: GET /marketplace/application/received/lease-generation/.
// No lease is generated here — the Lease Generation module is a later phase.
// "View" opens the existing View Application drawer. Labels from the API.

import React, { useEffect, useState } from 'react';
import { PMPageShell, Breadcrumb, PageFooter, ImageBackdrop } from '../../../../components/layout';
import { EmptyState } from '../../../../components/ui';
import { C2, R2, SP2, SZ2, T2, TONES2, UI2, pad } from '../../../../constants';
import backdropArt from '../../../../assets/landlord/wizard-backdrop.jpg';
import { apiIntakeAvailability, apiLeaseGenerationQueue } from './applicationsApi';
import ApplicationDrawer from './ApplicationDrawer';

const S = {
  headBlock: UI2.pageHead.block,
  head:      { ...UI2.stack(SP2.xs) },
  title:     { ...T2.heroHeading, margin: 0 },
  sub:       { ...T2.lead, margin: 0 },
  panel:     { ...UI2.card, overflowX: 'auto' },
  table:     { width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 820 },
  th:        { ...UI2.table.th, textAlign: 'left', padding: pad(SP2.sm, SP2.md), background: C2.background },
  td:        { ...UI2.table.text, padding: pad(SP2.sm, SP2.md), verticalAlign: 'top', borderTop: `1px solid ${C2.divider}` },
  bold:      { ...T2.bodyBold },
  meta:      { ...UI2.text.meta },
  pill:      UI2.statusPill(TONES2.success),
  dot:       UI2.statusDot(TONES2.success),
  act:       UI2.btn.rowIcon(TONES2.primary),
  notice:    { ...UI2.row(SP2.sm), background: TONES2.warning.tint, color: TONES2.warning.fg, borderRadius: R2.md, padding: pad(SP2.sm, SP2.md), ...T2.body, marginBottom: SP2.md },
  error:     UI2.errorBanner,
};

const fmt = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

export default function LeaseGenerationPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [available, setAvailable] = useState(null);
  const [viewApp, setViewApp] = useState(null);

  useEffect(() => {
    let alive = true;
    apiLeaseGenerationQueue().then((d) => { if (alive) setRows(d); }).catch((e) => { if (alive) setError(e.message); });
    apiIntakeAvailability().then((d) => { if (alive) setAvailable(d.applicationIntakeEnabled); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <PMPageShell activeId="gen-lease" animate backdrop={<ImageBackdrop image={backdropArt} />}>
      <Breadcrumb items={[{ label: 'Leasing' }, { label: 'Lease Generation' }]} />
      <section style={S.headBlock}>
        <div style={S.head}>
          <h1 style={S.title}>Lease Generation</h1>
          <p style={S.sub}>Applications whose applicant accepted your approval offer — ready for lease generation.</p>
        </div>
      </section>

      {available === false && (
        <div role="status" style={S.notice} data-testid="lease-management-disabled">
          <i className="ti ti-lock" aria-hidden="true" /> Lease Management is not enabled on your plan.
        </div>
      )}
      {error && <div role="alert" style={S.error}><i className="ti ti-alert-circle" aria-hidden="true" /> {error}</div>}
      {!rows && !error && (
        <div style={S.panel}>{[0, 1, 2].map((i) => <div key={i} className="un2-skel" style={UI2.skeleton('100%', SZ2.field)} />)}</div>
      )}
      {rows && rows.length === 0 && (
        <div style={UI2.card}><EmptyState icon="ti-file-certificate" title="Nothing ready for lease generation"
          text="Applications appear here once the applicant accepts your approval offer." /></div>
      )}
      {rows && rows.length > 0 && (
        <div style={S.panel}>
          <table style={S.table} aria-label="Applications ready for lease generation">
            <thead>
              <tr>{['Application #', 'Primary applicant', 'Property / unit', 'Offer accepted', 'Status', 'Actions']
                .map((h) => <th key={h} style={S.th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} data-testid={`lease-ready-${a.id}`}>
                  <td style={S.td}><span style={S.bold}>{a.applicationNumber}</span></td>
                  <td style={S.td}>
                    <div>{a.primaryApplicantName}</div>
                    {a.primaryApplicantNumber && <div style={S.meta}>{a.primaryApplicantNumber}</div>}
                    {(a.coApplicants || []).length > 0 && <div style={S.meta}>+ {a.coApplicants.length} co-applicant(s)</div>}
                  </td>
                  <td style={S.td}>
                    <div>{a.listingSummary?.propertyName}</div>
                    <div style={S.meta}>Unit {a.listingSummary?.unitNumber}</div>
                  </td>
                  <td style={S.td}>{fmt(a.offerAcceptedAt)}</td>
                  <td style={S.td}><span style={S.pill}><span style={S.dot} />{a.subStatusLabel || a.statusLabel}</span></td>
                  <td style={S.td}>
                    <button type="button" style={S.act} title="View application" aria-label={`View application ${a.applicationNumber}`}
                      onClick={() => setViewApp(a.id)}>
                      <i className="ti ti-eye" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PageFooter />
      {viewApp && <ApplicationDrawer applicationId={viewApp} onClose={() => setViewApp(null)} />}
    </PMPageShell>
  );
}
