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

// map preview pins kept clear of the map's top edge (the default top pin touches it)
export const MAP_PINS = [
  { x: '22%', y: '32%' }, { x: '68%', y: '40%' }, { x: '34%', y: '72%' }, { x: '48%', y: '56%', active: true },
];

export default function PMWizardPage({ propertyName, unitLabel, title = 'Create Listing', subtitle = DEFAULT_SUB, current, steps, children }) {
  return (
    <PMPageShell activeId="listings" animate backdrop={<ImageBackdrop image={backdropArt} />} searchPlaceholder={null}>
      <Breadcrumb items={[
        { label: 'Properties', href: '/pm-portal/properties' },
        { label: propertyName || '…', onClick: () => window.history.back() },
        { label: unitLabel },
      ]} />
      <WizardHeader title={title} subtitle={subtitle} current={current} steps={steps} />
      {children}
    </PMPageShell>
  );
}
