// OrgOnboardingShell.jsx — page frame for the Org PMS onboarding steps (Design System v2)
//
// Same frame as PM My Profile (PMProfileView): navy sidebar │ PM top bar │ wave backdrop · page header ·
//   <Grid layout="steps">  vertical StepList │ scrolling form column (form in ONE white card) · PageFooter
// Every look comes from shared v2 pieces (PMPageShell · NavPM · StepList · UI2.stepForm) — nothing is styled here.
// The sidebar shows only what the v1 onboarding sidebar had: Onboarding · Help Center · Sign out (no portal menu yet).
//
//   <OrgOnboardingShell current={1} userName={userName} userRole={userRole}>
//     <div style={UI2.stepForm.card}>…</div>
//   </OrgOnboardingShell>
//
// Props: current (step 1–7) · note (the header line of that step) · userName · userRole (top bar, from /auth/me/) · children (the form card) ·
//        bare (opt-in: only the sidebar + top bar around children — the "submitted" screen has no header or step list, = v1)

import React from 'react';
import { PMPageShell, NavPM, Grid, PageFooter, ImageBackdrop } from '../../components/layout';
import { StepList } from '../../components/ui';
import { C2, SP2, T2, UI2 } from '../../constants';
import backdropArt from '../../assets/landlord/wizard-backdrop.jpg';

export const ORG_STEPS = [
  { n: 1, label: 'Company & Portfolio', sub: 'Organisation details and unit count' },
  { n: 2, label: 'Document Upload',     sub: 'Required verification documents' },
  { n: 3, label: 'Integration Method',  sub: 'PMS setup and data migration' },
  { n: 4, label: 'Plan Selection',      sub: 'Choose your UrbanNest plan' },
  { n: 5, label: 'Additional Services', sub: 'Optional add-on services' },
  { n: 6, label: 'Payment',             sub: 'Secure card tokenization' },
  { n: 7, label: 'Review & Submit',     sub: 'Confirm and activate your account' },
];

const MENU = [{ id: 'onboarding', label: 'Onboarding', icon: 'ti-layout-dashboard' }];

const S = {
  title: { ...T2.heroHeading, margin: 0 },
  sub:   { ...T2.lead, color: C2.primary, margin: `${SP2.xs}px 0 0` },
  note:  { ...T2.lead, margin: `${SP2.xs}px 0 0` },
};

const DEFAULT_NOTE = "Set up your organization's account on UrbanNest. Progress is auto-saved after every step. Fields marked * are required.";

export default function OrgOnboardingShell({ current, note = DEFAULT_NOTE, userName, userRole = 'Org PMS Admin', bare = false, children }) {
  return (
    <PMPageShell contained animate backdrop={<ImageBackdrop image={backdropArt} />}
      nav={<NavPM menu={MENU} activeId="onboarding" brandSub="Org PMS Portal" />}
      userName={userName} userRole={userRole} notificationDot={false}
      searchPlaceholder="Search portfolios, settings, or help…">
      {bare ? children : (<>
      <section style={UI2.pageHead.block}>
        <h1 style={S.title}>Organizational Property Management</h1>
        <p style={S.sub}>Account Registration &amp; Setup</p>
        <p style={S.note}>{note}</p>
      </section>

      <Grid layout="steps" as="div" style={UI2.stepForm.body}>
        {/* 7 steps: the list scrolls by itself on a short screen */}
        <div className="un2-scroll-hidden" style={UI2.stepForm.stepsScroll}><StepList steps={ORG_STEPS} current={current} /></div>
        <div style={UI2.stepForm.scroll}>
          {children}
          <PageFooter text="© 2026 URBANNEST. ALL RIGHTS RESERVED." links={[]} />
        </div>
      </Grid>
      </>)}
    </PMPageShell>
  );
}
