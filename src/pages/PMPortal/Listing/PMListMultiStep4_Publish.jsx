// src/pages/PMPortal/Listing/PMListMultiStep4_Publish.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Multi-Unit Listing wizard — Step 4: Publish (final step) (PM Portal —
// Independent PM / Org PM staff).
//
// Deliberate duplicate of ../../Landlord/Listing/ListMultiStep4_Publish.jsx
// (LST-12 — PM Portal entry point into the Multi-Unit flow), same reasoning
// as PMListMultiStep1_Property.jsx's own header note: shell differs
// (NavB+PMTopBar vs NavF), business logic/API calls are portal-agnostic and
// reused as-is.
//
// Wired to the real `listings` backend (Session 44 — LST-10), same pattern
// as Steps 1–3: reads the real PropertyListing rollup (GET
// /property-listings/<pk>/ — nested amenities/neighborhood/media/
// channel_selections/lead_settings/promotion_purchases/unit_listings) to
// render the read-only summary, and calls the real
// POST /property-listings/<pk>/publish/ on "Pay & Publish" — no payment
// gateway exists yet (see architecture doc §5), so a successful call here
// really does flip the group AND every member unit Listing ACTIVE.
//
// The group rollup's `unit_listings` is intentionally a trimmed summary
// (id/unit/listing_type/status/title/published_at/expires_at — see
// PropertyListingUnitSummarySerializer) with no rent/photo/deposit data, so
// Compliance & Validation and the rent-range/photo-count preview fields do
// one small per-unit fetch each (rental or sale terms + media + the Unit
// record) — the same N+1 tradeoff Step 2's Unit Matrix already makes and
// documents, accepted for realistic group sizes.
//
// The Promotion Plan chosen on Step 3 isn't persisted anywhere until
// publish actually creates the promotion-purchase row, so it's carried
// forward via router state (`selectedPlanId`) — same as the Individual
// wizard's Step 4.
//
// The group model (PropertyListing) has no video_url/virtual_tour_url of
// its own (those live only on the per-unit Listing) and group-level media
// is PHOTO-only (see PropertyListingMediaListCreateView.create()), so the
// "Video / Virtual Tour" row from the Individual wizard's preview is
// dropped here rather than faked.
//
// 2026-12-04 — REDESIGNED on Design System v2: PMWizardPage frame + the shared Publish cards
// (../../Landlord/Listing/listingPublishV2.jsx) · "Listing Published" = compact PanelModal. Data, checks,
// publishing and navigation unchanged.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import { SectionCard, CornerArt, WizardFooter, TextLink, PanelModal } from '../../../components/ui';
import { SP2, UI2 } from '../../../constants';
import { MULTI_STEPS } from './pmListingWizardShared';
import PMWizardPage from './PMWizardPage';
import { WZ } from '../../Landlord/Listing/listingWizardV2';
import { Item, EditLink, PreviewCard, DistributionCard, ComplianceCard, TotalDue, PUBLISH_S } from '../../Landlord/Listing/listingPublishV2';
import { getProperty, getUnit, getRentalTerms, getSaleTerms, getListingMedia } from '../../Landlord/Listing/listingApi';
import { getPropertyListing, getPropertyListingPromotionPlans, getPropertyListingAmenities, publishPropertyListing, deleteUnitListing } from '../../Landlord/Listing/propertyListingApi';
import { MIN_REQUIRED_PHOTOS } from '../../Landlord/Listing/mockListingData';

// Session 48 (continued) fix — was a local, still-hardcoded
// `const MIN_REQUIRED_PHOTOS = 4`, inherited by construction when this file
// was duplicated from the Landlord Multi-Unit wizard (Session 47) and never
// updated when mockListingData.js's constant was relaxed to 0 that same
// session. Reported live against the Landlord page (same underlying bug);
// fixed here too for parity since this file is a deliberate mirror. Now
// imports the same shared constant the Individual wizard (Landlord/PM
// Portal) already uses, so Org PM's Multi-Unit Compliance & Validation
// agrees with every other wizard.

// page-specific layout (tokens only)
const S = {
  fixUnits: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: SP2.lg, rowGap: SP2.sm, marginTop: SP2.sm, paddingBottom: SP2.xxs },
};

const WEEKDAY_ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const DAY_LABELS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };

function formatAvailableDays(list) {
  const selected = WEEKDAY_ORDER.filter(k => (list || []).map(v => String(v).toUpperCase()).includes(k));
  if (selected.length === 0) return 'None selected';
  const isMonFri = ['MON', 'TUE', 'WED', 'THU', 'FRI'].every(k => selected.includes(k)) && !selected.includes('SAT') && !selected.includes('SUN');
  if (isMonFri) return 'Mon – Fri';
  if (selected.length === 7) return 'Every day';
  return selected.map(k => DAY_LABELS[k]).join(', ');
}

function expiryDateFromToday(days) {
  const d = new Date();
  d.setDate(d.getDate() + (days || 30));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(isoStr) {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function planForDisplay(plan) {
  const priceValue = Number(plan.price) || 0;
  return { id: plan.id, name: plan.name, priceValue, durationDays: plan.duration_days };
}

// Per-unit compliance/preview data the group rollup's trimmed unit_listings
// summary doesn't carry — mirrors ListMultiUnits.jsx's loadUnitRow, trimmed
// to just what Step 4 needs (no description/internal notes here).
async function loadUnitCompliance(propId, summary) {
  const isRent = summary.listing_type === 'RENT';
  const [unit, media, terms] = await Promise.all([
    getUnit(propId, summary.unit).catch(() => ({})),
    getListingMedia(summary.id).catch(() => []),
    (isRent ? getRentalTerms(summary.id) : getSaleTerms(summary.id)).catch(() => ({})),
  ]);
  return {
    id: summary.id,
    unitName: `Unit ${unit.unit_number ?? summary.unit}`,
    floorPlanName: unit.floor_plan_name || '',
    // Session 55 fix: "Floor Plans" on this screen used to check
    // floor_plan_name (a free-text label typed on Step 2's Unit Details
    // tab) which has nothing to do with whether an actual floor plan
    // IMAGE exists. floor_plan_url is the real uploaded image (set from
    // the unit's own Edit page, same place its gallery photos/video come
    // from — not something this wizard uploads itself), so that's what
    // "set" should mean here.
    floorPlanUrl: unit.floor_plan_url || '',
    photoCount: Array.isArray(media) ? media.filter(m => m.media_type === 'PHOTO').length : 0,
    priceValue: isRent ? Number(terms.rent_amount) || 0 : Number(terms.asking_price) || 0,
    // 2026-11-28 fix — same as the single-unit Step 4 (Session 47): the API
    // returns decimals as strings, so an unset deposit arrives as "0.00",
    // which Boolean() treated as set. The server's readiness rule
    // (listing_readiness _eval_listing_terms_complete) needs a value > 0.
    depositOk: isRent ? Number(terms.security_deposit) > 0 : Number(terms.asking_price) > 0,
    isRent,
  };
}

export default function PMListMultiStep4_Publish() {
  const { id: propId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const propertyListingId = location.state?.propertyListingId ?? null;
  const requestedPlanId = location.state?.selectedPlanId;
  // AU-2 (Session 49, PM Portal extension) — set when Step 3 picked
  // "Already Paid" (an owned ListingPromotionSubscription) instead of a
  // fresh plan. Mutually exclusive with requestedPlanId — see
  // PMListMultiStep3_Promote.jsx's choosePlan/chooseSubscription. Same
  // contract as the Individual wizard's PMListingStep4_Publish.jsx.
  const selectedSubscriptionId = location.state?.selectedSubscriptionId ?? null;
  // Session 45 continuation — units the PM/Org PM user left unchecked on Step 2's
  // Unit Matrix are treated as excluded from THIS publish everywhere below
  // (compliance checks, price range, unit list) even though their Listing
  // rows haven't been deleted yet — handlePublish removes them for real,
  // right before actually publishing the rest. null = nothing was passed
  // (e.g. a direct URL nav) = include everyone, unchanged from before.
  const includedUnitListingIds = location.state?.includedUnitListingIds ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [published, setPublished] = useState(false);
  const [publishedGroup, setPublishedGroup] = useState(null);

  const [property, setProperty] = useState(null);
  const [group, setGroup] = useState(null);
  const [unitDetails, setUnitDetails] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  // Session 55 fix — see the "Highlights" derivation below.
  const [propertyAmenityNames, setPropertyAmenityNames] = useState([]);

  useEffect(() => {
    if (!propertyListingId) {
      navigate(`/pm-portal/properties/${propId}/list-multi/step-3`, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [propertyData, groupData, planCatalog, groupAmenities] = await Promise.all([
          getProperty(propId),
          getPropertyListing(propertyListingId),
          getPropertyListingPromotionPlans(propertyListingId),
          // Session 55 fix — see the "Highlights" derivation below.
          getPropertyListingAmenities(propertyListingId, 'PROPERTY').catch(() => []),
        ]);
        if (cancelled) return;

        setProperty(propertyData);
        setGroup(groupData);
        setPropertyAmenityNames((groupAmenities || []).map(ga => ga.amenity_detail?.name).filter(Boolean));

        const summaries = groupData.unit_listings || [];
        const details = await Promise.all(summaries.map(s => loadUnitCompliance(propId, s)));
        if (cancelled) return;
        setUnitDetails(details);

        const displayPlans = (planCatalog || []).map(planForDisplay);
        const plan = displayPlans.find(p => p.id === requestedPlanId)
          || displayPlans.find(p => planCatalog.find(pc => pc.id === p.id)?.is_default)
          || displayPlans[0]
          || null;
        setSelectedPlan(plan);
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not load this listing.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propId, propertyListingId]);

  const shell = (children) => (
    <PMWizardPage
      propertyName={property?.property_name || 'Property'}
      unitLabel="List Multiple Units"
      title="List Multiple Units"
      subtitle="Confirm everything looks right before this listing goes live."
      current={4}
      steps={MULTI_STEPS}
    >
      {children}
    </PMWizardPage>
  );

  if (loading) {
    return shell(<div style={WZ.stateBox}>Loading listing summary…</div>);
  }

  if (loadError || !property || !group) {
    return shell(
      <div style={WZ.stateBox}>
        <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {loadError || 'This listing could not be loaded.'}</div>
      </div>
    );
  }

  const addressLine1 = property.street_address || '';
  const addressLine2 = [property.city, [property.state, property.zip_code].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  const media = group.media || [];
  const channelSelections = group.channel_selections || [];
  const leadSettings = group.lead_settings || {};
  const groupPhotoCount = media.filter(m => m.media_type === 'PHOTO').length;

  const plan = selectedPlan || { name: 'Basic', priceValue: 0, durationDays: 30 };
  // AU-2 (Session 49, PM Portal extension) — "Already Paid" means $0 due
  // regardless of the underlying plan's own price, and the publish call
  // sends subscription_id instead of plan_id (see handlePublish below).
  const amountDueToday = selectedSubscriptionId ? 0 : plan.priceValue;
  const badgeLabel = selectedSubscriptionId ? `${plan.name} (Already Paid)` : (plan.priceValue > 0 ? plan.name : null);

  const units = includedUnitListingIds
    ? unitDetails.filter(u => includedUnitListingIds.includes(u.id))
    : unitDetails;
  const excludedUnits = includedUnitListingIds
    ? unitDetails.filter(u => !includedUnitListingIds.includes(u.id))
    : [];
  const readyCount = units.filter(u => u.photoCount >= MIN_REQUIRED_PHOTOS && u.depositOk).length;
  const prices = units.map(u => u.priceValue).filter(Boolean);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const totalUnitPhotos = units.reduce((sum, u) => sum + (u.photoCount || 0), 0);
  // Session 55 fix — "N of M units" against the real uploaded floor plan
  // image (floorPlanUrl), not the free-text name field. See
  // loadUnitCompliance's comment above for why the name was the wrong
  // signal.
  const unitsWithFloorPlan = units.filter(u => u.floorPlanUrl).length;
  const floorPlans = unitsWithFloorPlan > 0
    ? `${unitsWithFloorPlan} of ${units.length} unit${units.length === 1 ? '' : 's'}`
    : '';
  // Session 55 fix — `group.highlights` is a backend field no screen in
  // this wizard ever writes to (the "Highlights & Amenities" picker on
  // Step 2's Common Listing Info actually saves to the group's PROPERTY
  // amenities, a separate association — see persistCommon/
  // getPropertyListingAmenities there), so this row always read "None
  // added" regardless of what the PM/Org PM user picked. Now defaults to
  // those same amenities (capped at 6, with a "+N more" tail) when no
  // dedicated highlights have been set, so what's shown here actually
  // reflects what Step 2 collected.
  const HIGHLIGHTS_CAP = 6;
  const highlightsText = group.highlights?.length
    ? group.highlights.join(', ')
    : (propertyAmenityNames.length
        ? propertyAmenityNames.slice(0, HIGHLIGHTS_CAP).join(', ') + (propertyAmenityNames.length > HIGHLIGHTS_CAP ? ` +${propertyAmenityNames.length - HIGHLIGHTS_CAP} more` : '')
        : 'None added');

  // ── Compliance & Validation — every unit's readiness, mirroring the
  // backend's own publish-time aggregate checks (property_listing_publish
  // aggregates compliance across every unit_listings member) ──
  const notReadyPhotos = units.filter(u => u.photoCount < MIN_REQUIRED_PHOTOS);
  const photosOk = notReadyPhotos.length === 0;
  const photosCheck = {
    status: photosOk ? 'ok' : 'warn',
    title: photosOk ? 'All units meet the minimum photo count' : 'Attention Required',
    sub: photosOk
      ? `${units.length - notReadyPhotos.length} of ${units.length} units meet the ${MIN_REQUIRED_PHOTOS}-photo minimum`
      : `Needs at least ${MIN_REQUIRED_PHOTOS} photos before this listing can go live:`,
    fixStep: 2,
    // Each unit links straight to its Photos tab on Step 2.
    fixUnits: notReadyPhotos.map(u => ({ id: u.id, label: u.unitName })),
    fixTab: 'photos',
  };

  const notReadyDeposit = units.filter(u => !u.depositOk);
  const depositsOk = notReadyDeposit.length === 0;
  const depositsCheck = {
    status: depositsOk ? 'ok' : 'warn',
    title: depositsOk ? 'Security deposit / asking price set for every unit' : 'Security deposit / asking price missing',
    sub: depositsOk ? null : 'Required before publishing. Click a unit to enter it:',
    fixStep: 2,
    // Each unit links straight to its own Fees & Policies field on Step 2.
    fixUnits: notReadyDeposit.map(u => ({
      id: u.id, label: `${u.unitName} — ${u.isRent ? 'security deposit' : 'asking price'}`,
    })),
    fixTab: 'fees',
    fixField: 'security_deposit_or_price',
  };

  const contactOk = Boolean(leadSettings.contact_name && leadSettings.contact_phone && leadSettings.contact_email);
  const contactCheck = {
    status: contactOk ? 'ok' : 'warn',
    title: contactOk ? 'Lead contact information complete' : 'Attention Required',
    sub: contactOk ? null : 'Contact name, phone, and email are all required before publishing.',
    fixStep: 3,
  };

  const unitsCheck = {
    status: units.length > 0 ? 'ok' : 'warn',
    title: units.length > 0 ? `${units.length} unit${units.length === 1 ? '' : 's'} will be published` : 'No units left to publish',
    sub: units.length > 0
      ? (excludedUnits.length > 0
          ? `${excludedUnits.map(u => u.unitName).join(', ')} — left unchecked on Step 2, so ${excludedUnits.length === 1 ? 'it' : 'they'} won't be published with this group and will return to List Ready.`
          : null)
      : 'Every unit in this group is unchecked — go back to Step 2 and check at least one unit.',
    fixStep: 2,
  };

  const checks = [
    {
      status: 'ok',
      title: 'Ownership verified for this property',
      sub: 'Confirmed when this property was originally submitted — re-checked by the server at publish time.',
      fixStep: null,
    },
    unitsCheck,
    photosCheck,
    depositsCheck,
    contactCheck,
  ];
  const hasBlockingIssues = checks.some(c => c.status === 'warn');

  const goToStepPath = (step) => `/pm-portal/properties/${propId}/list-multi/step-${step}`;
  const goToStep = (step) => navigate(goToStepPath(step), {
    state: { propertyListingId, includedUnitListingIds },
  });
  // Opens Step 2 on one unit's tab (and field) to fix a compliance item.
  const goToFix = (c, unitListingId) => navigate(goToStepPath(2), {
    state: {
      propertyListingId, includedUnitListingIds,
      focusUnitListingId: unitListingId, focusTab: c.fixTab, focusField: c.fixField || null,
    },
  });
  const handleBack = () => goToStep(3);
  const handleSaveExit = () => navigate(`/pm-portal/properties/${propId}`);

  const handlePublish = async () => {
    if (hasBlockingIssues || !plan || publishing) return;
    setPublishError('');
    setPublishing(true);
    try {
      // Session 45 continuation — anything still unchecked at this point
      // gets removed for real, right before the group publishes. Same
      // guarded DELETE the Step 2 trash icon uses; sequential (not
      // Promise.all) so a failure partway through stops before publish
      // runs, instead of publishing a group that doesn't match what the
      // PM/Org PM user saw on screen.
      const excludedSummaries = includedUnitListingIds
        ? (group.unit_listings || []).filter(s => !includedUnitListingIds.includes(s.id))
        : [];
      for (const summary of excludedSummaries) {
        await deleteUnitListing(summary.id);
      }
      const result = await publishPropertyListing(propertyListingId, plan.id, { subscriptionId: selectedSubscriptionId });
      setPublishedGroup(result);
      setPublished(true);
    } catch (e) {
      setPublishError(e.message || 'Could not publish this listing.');
    } finally {
      setPublishing(false);
    }
  };

  // Session 48 (continued) fix — LST-17. This used to be a full-page swap
  // (an early `if (published) return <ListingPageShell>...` replacing the
  // entire Step 4 page with a near-empty "This listing is now live" screen)
  // — the exact full-page success screen already fixed in the Individual
  // wizard's Step 4 (both Landlord and PM Portal, Session 47 item 8) but
  // never applied here or to the Landlord Multi-Unit mirror
  // (ListMultiStep4_Publish.jsx, fixed alongside this file same pass). Now
  // a small popup over the still-visible Step 4 summary instead, naming
  // the listing and unit-ready count, with a single "Done" button back to
  // the property page — see the popup render, inserted as a sibling of
  // ListingPageShell further down, right before the component's closing
  // brace. Mirrors PMListingStep4_Publish.jsx's identical fix exactly.
  const handleDone = () => navigate(`/pm-portal/properties/${propId}`);

  const totalLabel = amountDueToday === 0 ? (selectedSubscriptionId ? 'Already Paid' : 'Free') : `$${amountDueToday.toFixed(2)}`;

  // checklist rows: a warning gets "Fix now" (its first unit, else its step) + one link per affected unit
  const complianceRows = checks.map(c => {
    const warn = c.status === 'warn';
    const fixUnits = warn ? (c.fixUnits || []) : [];
    return {
      ok: !warn,
      title: c.title,
      sub: c.sub,
      extra: fixUnits.length > 0 && (
        <div style={S.fixUnits}>
          {fixUnits.map(u => <TextLink key={u.id} onClick={() => goToFix(c, u.id)}>{u.label}</TextLink>)}
        </div>
      ),
      onFix: c.fixStep ? () => (c.fixUnits && c.fixUnits.length ? goToFix(c, c.fixUnits[0].id) : goToStep(c.fixStep)) : null,
    };
  });

  return shell(
    <>
      <Grid layout="wideLeft">

        {/* ── LEFT COLUMN ─────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Listing Preview */}
          <SectionCard
            title="Listing Preview"
            subtitle="How this will appear to prospects on the marketplace"
            action={<EditLink onClick={() => goToStep(2)} />}
            pattern={false}
            decoration={<CornerArt />}
          >
            <Grid layout="wideRight" as="div" style={{ ...PUBLISH_S.preview, ...WZ.body }}>
              <PreviewCard
                badge={badgeLabel}
                price={minPrice ? (minPrice === maxPrice ? `$${minPrice}` : `$${minPrice} – $${maxPrice}`) : '—'}
                suffix={group.listing_type === 'RENT' ? '/ month' : ''}
                title={group.title || 'Untitled Listing'}
                addressLines={[addressLine1, addressLine2]}
                meta={[
                  { icon: 'ti-building', text: `${units.length} units` },
                  { icon: 'ti-check', text: `${readyCount} ready` },
                ]}
              />
              <Grid layout="two" as="div" style={PUBLISH_S.items}>
                <Item icon="ti-tag" label="Listing Type" value={group.listing_type === 'RENT' ? 'For Rent' : 'For Sale'} wrap full />
                <Item icon="ti-building" label="Units" value={`${units.length} units (${readyCount} ready)`} wrap full />
                <Item icon="ti-photo" label="Photos" value={`${groupPhotoCount} building + ${totalUnitPhotos} unit photos`} wrap full />
                <Item icon="ti-stack-2" label="Floor Plans" value={floorPlans || 'Not set'} muted={!floorPlans} wrap full />
                <Item icon="ti-star" label="Highlights" value={highlightsText} muted={!group.highlights?.length} wrap full />
              </Grid>
            </Grid>
          </SectionCard>

          {/* Lead & Showing Summary */}
          <SectionCard
            title="Lead & Showing Summary"
            action={<EditLink onClick={() => goToStep(3)} />}
            pattern={false}
            style={WZ.fill}
            decoration={<CornerArt />}
          >
            <Grid layout="two" as="div" style={{ ...PUBLISH_S.items, ...WZ.body }}>
              <Item icon="ti-user" label="Contact" value={`${leadSettings.contact_name || '—'} · ${leadSettings.preferred_contact_method === 'PHONE' ? 'Phone' : 'Email'}`} muted={!leadSettings.contact_name} />
              <Item icon="ti-calendar-event" label="Showing Method" value={leadSettings.showing_method === 'SCHEDULED' ? 'Scheduled' : 'Self-Guided'} />
              <Item icon="ti-calendar" label="Available Days" value={formatAvailableDays(leadSettings.available_days)} />
              <Item icon="ti-bolt" label="Auto-Response" value={leadSettings.auto_response ? 'Enabled' : 'Disabled'} muted={!leadSettings.auto_response} />
            </Grid>
          </SectionCard>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>
          <DistributionCard
            channels={channelSelections}
            standard
            subtitle="Where this listing will appear and what it costs"
            action={<EditLink onClick={() => goToStep(3)} />}
            rows={[
              ['Promotion Plan', `${plan.name} (${plan.durationDays} days)${selectedSubscriptionId ? ' — Already Paid' : ''}`],
              ['Promotion Cost', totalLabel],
              ['Listing Expires', expiryDateFromToday(plan.durationDays)],
            ]}
          />
          <ComplianceCard blocked={hasBlockingIssues} checks={complianceRows} tidy />
        </div>
      </Grid>

      <WizardFooter
        left={<TotalDue value={totalLabel} />}
        note={publishError || undefined}
        info="Payment failure keeps this listing in Draft — nothing publishes until payment succeeds."
        onBack={handleBack}
        onSaveExit={handleSaveExit}
        onContinue={handlePublish}
        continueLabel="Pay & Publish"
        continueIcon={null}
        busy={publishing}
        busyLabel="Publishing…"
        continueDisabled={hasBlockingIssues || published}
      />

      {/* Published — a small popup over the still-visible Step 4 page, Done → property page */}
      {published && (
        <PanelModal
          compact
          layout="glass"
          icon="ti-circle-check"
          title="Listing Published"
          subtitle={`${group.title || 'This listing'} is now live on the marketplace — ${readyCount} of ${units.length} units.`}
          onClose={handleDone}
          footer={<button type="button" className="un2-btn" style={{ ...UI2.btn.brand, flex: 1 }} onClick={handleDone}>Done</button>}
        >
          <div style={{ ...UI2.text.label, marginBottom: SP2.xs }}>Runs through {formatDateTime(publishedGroup?.expires_at) || expiryDateFromToday(plan.durationDays)}</div>
        </PanelModal>
      )}
    </>
  );
}
