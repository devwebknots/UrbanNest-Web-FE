// LandlordSettingsFrame.jsx — page frame of the v2 Landlord Settings tabs (Services · Transactions · Integrations)
// Same frame as the PM Account Settings pages (PMPageShell top bar, backdrop, breadcrumb, header block, footer) with the
// Landlord sidebar (NavF). No tab strip: the sidebar lists the Settings pages under "Settings", as on PM (user 2026-12-01).
// Props: tab · onTab(id) · userName · title · subtitle · action (right of the title) · stats (own wrapper) · children · overlays

import React from 'react';
import NavF from '../../../components/layout/NavF';
import { PMPageShell, Breadcrumb, PageFooter, ImageBackdrop } from '../../../components/layout';
import { SP2, T2, UI2 } from '../../../constants';
import backdropArt from '../../../assets/landlord/wizard-backdrop.jpg';

const PAGES = [   // same icons as the PM sidebar
  { id: 'profile',      label: 'My Profile',             icon: 'ti-user' },
  { id: 'bank',         label: 'Bank Accounts',          icon: 'ti-building-bank' },
  { id: 'subscription', label: 'Subscription & Billing', icon: 'ti-credit-card' },
  { id: 'services',     label: 'Services',               icon: 'ti-stack-2' },
  { id: 'transactions', label: 'Transactions',           icon: 'ti-receipt' },
  { id: 'integrations', label: 'Integrations',           icon: 'ti-plug' },
];

// Landlord sidebar with the Settings sub-pages — used by every Settings page
export function LandlordSettingsNav({ tab, onTab }) {
  return <NavF activePage="settings" sub={{ parent: 'settings', items: PAGES, active: tab, onSelect: onTab }} />;
}

const S = {
  head:  { ...UI2.rowBetween(SP2.lg), alignItems: 'flex-start', flexWrap: 'wrap' },
  title: { ...T2.heroHeading, margin: 0 },
  sub:   { ...T2.lead, margin: `${SP2.xs}px 0 0` },
};

export default function LandlordSettingsFrame({ tab, onTab, userName, title, subtitle, action, stats, children, overlays }) {
  return (
    <PMPageShell key={tab} nav={<LandlordSettingsNav tab={tab} onTab={onTab} />} userName={userName} userRole="Landlord" animate
      backdrop={<ImageBackdrop image={backdropArt} />} searchPlaceholder="Search portfolios, settings, or help…">
      <Breadcrumb regular items={[{ label: 'Account Settings', onClick: () => onTab('profile') }, { label: title }]} />
      <section style={UI2.pageHead.block}>
        <div style={S.head}>
          <div style={UI2.minWidth0}>
            <h1 style={S.title}>{title}</h1>
            <p style={S.sub}>{subtitle}</p>
          </div>
          {action}
        </div>
        {stats}
      </section>

      {children}

      <PageFooter />

      {overlays}
    </PMPageShell>
  );
}
