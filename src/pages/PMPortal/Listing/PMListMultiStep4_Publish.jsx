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
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { C } from './pmListingTokens';
import { LS, ListingPageShell, ListingFooter, SectionHead, MULTI_STEPS } from './pmListingWizardShared';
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

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: C.txtSec }}>
        Loading listing summary…
      </div>
    );
  }

  if (loadError || !property || !group) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 10, color: C.txtSec }}>
        <div>{loadError || 'This listing could not be loaded.'}</div>
      </div>
    );
  }

  const propertyName = property.property_name || 'Property';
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

  return (
    <>
    <ListingPageShell
      propertyName={propertyName}
      unitLabel="List Multiple Units"
      title="List Multiple Units"
      current={4}
      steps={MULTI_STEPS}
      pageSub="Confirm everything looks right before this listing goes live."
      footer={
        <ListingFooter
          current={4}
          onBack={handleBack}
          onSaveExit={handleSaveExit}
          onContinue={handlePublish}
          continueLabel={publishing ? 'Publishing…' : 'Pay & Publish'}
          continueDisabled={hasBlockingIssues || publishing || published}
          leftContent={
            <>
              <span style={LS.footerTotalLbl}>Total Due Today</span>
              <span style={LS.footerTotalVal}>{amountDueToday === 0 ? (selectedSubscriptionId ? 'Already Paid' : 'Free') : `$${amountDueToday.toFixed(2)}`}</span>
            </>
          }
          noteContent={publishError || 'Payment failure keeps this listing in Draft — nothing publishes until payment succeeds.'}
        />
      }
    >
      <div style={LS.split}>

        {/* ── LEFT COLUMN ─────────────────────────────────────────── */}
        <div style={LS.splitCol}>

          {/* Listing Preview */}
          <div style={LS.card}>
            <SectionHead
              icon="ti-eye"
              bg={C.blueLight}
              color={C.blue}
              title="Listing Preview"
              note="How this will appear to prospects on the marketplace"
              action={
                <span style={LS.editLink} onClick={() => goToStep(2)}>
                  <i className="ti ti-pencil" aria-hidden="true" />Edit
                </span>
              }
            />
            <div style={LS.previewWrap}>
              <div style={LS.previewCard}>
                <div style={LS.previewImg}>
                  {badgeLabel && <span style={LS.previewBadge}>{badgeLabel}</span>}
                  <i className="ti ti-photo" style={{ fontSize: 28, color: 'rgba(255,255,255,0.75)' }} aria-hidden="true" />
                </div>
                <div style={LS.previewBody}>
                  <div style={LS.previewPrice}>
                    {minPrice ? (minPrice === maxPrice ? `$${minPrice}` : `$${minPrice} – $${maxPrice}`) : '—'}
                    {group.listing_type === 'RENT' && <span style={LS.previewPriceSub}> / month</span>}
                  </div>
                  <div style={LS.previewTitle}>{group.title || 'Untitled Listing'}</div>
                  <div style={LS.previewAddr}>
                    {addressLine1 && <div>{addressLine1}</div>}
                    {addressLine2 && <div>{addressLine2}</div>}
                    {!addressLine1 && !addressLine2 && '—'}
                  </div>
                  <div style={LS.previewMeta}>
                    <span style={LS.previewMetaItem}><i className="ti ti-building" style={{ fontSize: 12, color: C.txtMuted }} aria-hidden="true" />{units.length} units</span>
                    <span style={LS.previewMetaItem}><i className="ti ti-check" style={{ fontSize: 12, color: C.txtMuted }} aria-hidden="true" />{readyCount} ready</span>
                  </div>
                </div>
              </div>
              <div style={LS.summaryCols(false)}>
                <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Listing Type</span><span style={LS.summaryVal(false)}>{group.listing_type === 'RENT' ? 'For Rent' : 'For Sale'}</span></div>
                <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Units</span><span style={LS.summaryVal(false)}>{units.length} units ({readyCount} ready)</span></div>
                <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Photos</span><span style={LS.summaryVal(false)}>{groupPhotoCount} building + {totalUnitPhotos} unit photos</span></div>
                <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Floor Plans</span><span style={LS.summaryVal(!floorPlans)}>{floorPlans || 'Not set'}</span></div>
                <div style={LS.summaryRow(true)}><span style={LS.summaryLbl}>Highlights</span><span style={LS.summaryVal(!group.highlights?.length)}>{highlightsText}</span></div>
              </div>
            </div>
          </div>

          {/* Lead & Showing Summary */}
          <div style={LS.card}>
            <SectionHead
              icon="ti-headset"
              bg={C.greenLight}
              color={C.green}
              title="Lead & Showing Summary"
              action={
                <span style={LS.editLink} onClick={() => goToStep(3)}>
                  <i className="ti ti-pencil" aria-hidden="true" />Edit
                </span>
              }
            />
            <div style={LS.summaryCols(false)}>
              <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Contact</span><span style={LS.summaryVal(!leadSettings.contact_name)}>{leadSettings.contact_name || '—'} · {leadSettings.preferred_contact_method === 'PHONE' ? 'Phone' : 'Email'}</span></div>
              <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Showing Method</span><span style={LS.summaryVal(false)}>{leadSettings.showing_method === 'SCHEDULED' ? 'Scheduled' : 'Self-Guided'}</span></div>
              <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Available Days</span><span style={LS.summaryVal(false)}>{formatAvailableDays(leadSettings.available_days)}</span></div>
              <div style={LS.summaryRow(true)}><span style={LS.summaryLbl}>Auto-Response</span><span style={LS.summaryVal(!leadSettings.auto_response)}>{leadSettings.auto_response ? 'Enabled' : 'Disabled'}</span></div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={LS.splitCol}>

          {/* Distribution & Promotion Summary */}
          <div style={LS.card}>
            <SectionHead
              icon="ti-share"
              bg={C.blueLight}
              color={C.blue}
              title="Distribution & Promotion Summary"
              action={
                <span style={LS.editLink} onClick={() => goToStep(3)}>
                  <i className="ti ti-pencil" aria-hidden="true" />Edit
                </span>
              }
            />
            <div style={LS.summaryCols(true)}>
              <div style={LS.summaryRow(false)}>
                <span style={LS.summaryLbl}>Published To</span>
                {channelSelections.length > 0 ? (
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {channelSelections.map(cs => (
                      <span key={cs.id} style={LS.channelTag(true)}><i className="ti ti-check" style={{ fontSize: 10 }} aria-hidden="true" />{cs.channel_detail?.name}</span>
                    ))}
                  </span>
                ) : (
                  <span style={LS.channelTag(false)}>None selected</span>
                )}
              </div>
              <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Promotion Plan</span><span style={LS.summaryVal(false)}>{plan.name} ({plan.durationDays} days){selectedSubscriptionId ? ' — Already Paid' : ''}</span></div>
              <div style={LS.summaryRow(false)}><span style={LS.summaryLbl}>Promotion Cost</span><span style={LS.summaryVal(false)}>{amountDueToday === 0 ? (selectedSubscriptionId ? 'Already Paid' : 'Free') : `$${amountDueToday.toFixed(2)}`}</span></div>
              <div style={LS.summaryRow(true)}><span style={LS.summaryLbl}>Listing Expires</span><span style={LS.summaryVal(false)}>{expiryDateFromToday(plan.durationDays)}</span></div>
            </div>
          </div>

          {/* Compliance & Validation */}
          <div style={LS.card}>
            <SectionHead
              icon="ti-alert-triangle"
              bg={C.amberLight}
              color={C.amber}
              title="Compliance & Validation"
              note="All items must be resolved before this listing can go live"
            />
            <div style={LS.checkList}>
              {checks.map((c, i) => (
                <div key={i} style={LS.checkItem(i === checks.length - 1)}>
                  <div style={LS.checkIcon(c.status)}>
                    <i className={`ti ${c.status === 'ok' ? 'ti-check' : 'ti-exclamation-mark'}`} aria-hidden="true" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={LS.checkTitle(c.status)}>{c.title}</div>
                    {c.sub && <div style={LS.checkSub}>{c.sub}</div>}
                    {c.status === 'warn' && c.fixUnits && c.fixUnits.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {c.fixUnits.map(u => (
                          <span key={u.id} role="button" tabIndex={0} style={LS.checkFix}
                            onClick={() => goToFix(c, u.id)}
                            onKeyDown={e => { if (e.key === 'Enter') goToFix(c, u.id); }}>
                            {u.label}<i className="ti ti-arrow-right" style={{ fontSize: 10 }} aria-hidden="true" />
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {c.status === 'warn' && c.fixStep && (
                    <span style={LS.checkFix} onClick={() => (c.fixUnits && c.fixUnits.length ? goToFix(c, c.fixUnits[0].id) : goToStep(c.fixStep))}>
                      Fix now<i className="ti ti-arrow-right" style={{ fontSize: 10 }} aria-hidden="true" />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </ListingPageShell>

    {published && (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
        <div style={{ ...LS.card, width: 400, maxWidth: '90vw', margin: 0, textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.2)' }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: C.greenLight, color: C.greenDark, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', fontSize: 20 }}>
            <i className="ti ti-check" aria-hidden="true" />
          </div>
          <p style={{ fontSize: 17, fontWeight: 700, color: C.txtPrimary, margin: '0 0 6px' }}>Listing Published</p>
          <p style={{ fontSize: 13, color: C.txtSec, margin: '0 0 4px' }}>
            {group.title || 'This listing'} is now live on the marketplace — {readyCount} of {units.length} units.
          </p>
          <p style={{ fontSize: 12, color: C.txtMuted, margin: '0 0 16px' }}>
            Runs through {formatDateTime(publishedGroup?.expires_at) || expiryDateFromToday(plan.durationDays)}
          </p>
          <button
            onClick={handleDone}
            style={{ ...LS.btn, ...LS.btnPrimary, width: '100%', marginTop: 6, justifyContent: 'center' }}
          >
            Done
          </button>
        </div>
      </div>
    )}
    </>
  );
}
