// src/pages/PMPortal/Listing/PMWizardPage.jsx
//
// VERSION 2 frame for the PM Portal listing wizards — the PM twin of WizardPage (listingWizardV2.jsx): same
// waves, header, status pill and stepper, inside PMPageShell with the PM breadcrumb targets.
// The v1 equivalent is ListingPageShell in pmListingWizardShared.jsx (steps not redesigned yet).
//
//   <PMWizardPage propertyName="…" unitLabel="List Multiple Units" title="…" subtitle="…" current={1} steps={MULTI_STEPS}>

import React from 'react';
import { PMPageShell, Breadcrumb, ImageBackdrop } from '../../../components/layout';
import { WizardHeader, DEFAULT_SUB } from '../../Landlord/Listing/listingWizardV2';
import backdropArt from '../../../assets/landlord/wizard-backdrop.jpg';
import { LAYOUT2 } from '../../../constants';

// liftCrumbs (opt-in, List Multiple Units only): breadcrumb moved up to sit just under the top bar (user 2026-12-04); the bottom margin gives the space back,
// so the header and everything under it stay exactly where they were
const LIFT = LAYOUT2.pageTop;
const S = { crumbs: { marginTop: -LIFT, marginBottom: LIFT } };

export default function PMWizardPage({ propertyName, unitLabel, title = 'Create Listing', subtitle = DEFAULT_SUB, current, steps, liftCrumbs = false, children }) {
  return (
    <PMPageShell activeId="listings" animate backdrop={<ImageBackdrop image={backdropArt} />} searchPlaceholder={null}>
      <div style={liftCrumbs ? S.crumbs : undefined}>
        <Breadcrumb regular items={[
          { label: 'Properties', href: '/pm-portal/properties' },
          { label: propertyName || '…', onClick: () => window.history.back() },
          { label: unitLabel },
        ]} />
      </div>
      <WizardHeader title={title} subtitle={subtitle} current={current} steps={steps} />
      {children}
    </PMPageShell>
  );
}
