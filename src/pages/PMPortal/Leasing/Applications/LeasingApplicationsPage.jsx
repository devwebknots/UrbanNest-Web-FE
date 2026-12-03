// src/pages/PMPortal/Leasing/Applications/LeasingApplicationsPage.jsx
//
// Leasing → Applications (moved from Approvals → Overview → Rental Applications).
//   /pm-portal/leasing/applications                 Screen 1 — portfolio: properties → unit cards → counts
//   /pm-portal/leasing/applications/units/:unitId   Screen 2 — the applications of one unit (+ drawers)
// Same PM Portal frame and header block as Approvals → Overview (PMPageShell, wave backdrop,
// Breadcrumb, T2.heroHeading title + T2.lead subtitle).

import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PMPageShell, Breadcrumb, PageFooter, ImageBackdrop } from '../../../../components/layout';
import { R2, SP2, T2, TONES2, UI2, pad } from '../../../../constants';
import backdropArt from '../../../../assets/landlord/wizard-backdrop.jpg';
import PortfolioApplications from './PortfolioApplications';
import UnitApplications from './UnitApplications';
import ApplicationInvitations from './ApplicationInvitations';
import ApplicationDrawer from './ApplicationDrawer';
import { apiIntakeAvailability } from './applicationsApi';

const ROOT = '/pm-portal/leasing/applications';

const S = {
  headBlock: UI2.pageHead.block,
  head:      { ...UI2.stack(SP2.xs) },
  title:     { ...T2.heroHeading, margin: 0 },
  sub:       { ...T2.lead, margin: 0 },
  notice:    { ...UI2.row(SP2.sm), background: TONES2.warning.tint, color: TONES2.warning.fg, borderRadius: R2.md, padding: pad(SP2.sm, SP2.md), ...T2.body, marginBottom: SP2.md },
};

export default function LeasingApplicationsPage() {
  const { unitId } = useParams();
  const navigate = useNavigate();
  const [unitInfo, setUnitInfo] = useState(null);
  const [viewApp, setViewApp] = useState(null);   // invitations "View" on the portfolio screen
  const onBreadcrumb = useCallback((info) => setUnitInfo(info), []);
  // Application Intake depends on Lease Management (backend-enforced on new applications);
  // existing applications stay available here either way.
  const [intakeEnabled, setIntakeEnabled] = useState(null);
  useEffect(() => {
    let alive = true;
    apiIntakeAvailability().then((d) => { if (alive) setIntakeEnabled(d.applicationIntakeEnabled); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const crumbs = [
    { label: 'Leasing' },
    { label: 'Applications', ...(unitId ? { onClick: () => navigate(ROOT) } : {}) },
  ];
  if (unitId) {
    crumbs.push({ label: unitInfo?.propertyName || 'Property', onClick: () => navigate(ROOT) });
    crumbs.push({ label: unitInfo ? `Unit ${unitInfo.unitNumber}` : 'Unit' });
  }

  return (
    <PMPageShell activeId="applications" animate backdrop={<ImageBackdrop image={backdropArt} />}>
      <Breadcrumb items={crumbs} />
      <section style={S.headBlock}>
        <div style={S.head}>
          <h1 style={S.title}>{unitId ? (unitInfo ? `Unit ${unitInfo.unitNumber}` : 'Unit applications') : 'Applications'}</h1>
          <p style={S.sub}>
            {unitId
              ? `${unitInfo?.propertyName ? `${unitInfo.propertyName} · ` : ''}Applications received for this unit, grouped by application.`
              : 'Units with active applications across your portfolio — choose a unit to review its applications.'}
          </p>
        </div>
      </section>

      {intakeEnabled === false && (
        <div role="status" style={S.notice} data-testid="intake-disabled">
          <i className="ti ti-lock" aria-hidden="true" /> Application Intake needs the Lease Management module, which is not enabled on your plan.
          New applications can't be received; existing applications remain available below.
        </div>
      )}
      {unitId
        ? <UnitApplications key={unitId} unitId={unitId} onBreadcrumb={onBreadcrumb} />
        : (
          <>
            <PortfolioApplications onOpenUnit={(p, u) => navigate(`${ROOT}/units/${u.unitId}`)} />
            <ApplicationInvitations onOpenApplication={setViewApp} />
          </>
        )}

      <PageFooter />
      {viewApp && <ApplicationDrawer applicationId={viewApp} onClose={() => setViewApp(null)} />}
    </PMPageShell>
  );
}
