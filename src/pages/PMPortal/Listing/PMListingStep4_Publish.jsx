// src/pages/PMPortal/Listing/PMListingStep4_Publish.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// PM Portal — Create Listing wizard — Step 4: Publish (final step)
//
// Session 47 — Independent PM / Org PM Listing capability. A deliberate
// duplicate of the Landlord wizard's Step 4 (`ListingStep4_Publish.jsx`),
// not a persona-prop extension — see pmListingWizardShared.jsx's header
// comment for why. Route params use PM Portal's naming (`unitId`, not
// `uid`) and the shell/tokens come from ./pmListingWizardShared and
// ./pmListingTokens. `listingApi.js` and `mockListingData.js` are
// portal-agnostic and reused as-is via cross-folder imports — no logic is
// duplicated, only the shell/route wiring.
//
// Same real-backend wiring as Landlord's Step 4: reads the Listing rollup
// (GET /listings/<pk>/), renders the read-only summary + Compliance &
// Validation checklist mirroring the backend's own publish-time checks,
// then calls POST /listings/<pk>/publish/ on "Pay & Publish" — no payment
// gateway exists yet, so a successful call here really does flip the
// listing ACTIVE. The Promotion Plan chosen on Step 3 is carried forward
// via router state (`selectedPlanId`) since publish is what actually
// persists it (ListingPromotionPurchase row).
//
// 2026-12-04 — REDESIGNED on Design System v2: the PM twin of the Landlord v2 step
//   (../../Landlord/Listing/ListingStep4_Publish.jsx) inside PMWizardPage, with the PM multi-unit flow's look.
//   Data loading, saving, validation and navigation are unchanged.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import { SectionCard, CornerArt, WizardFooter, PanelModal } from '../../../components/ui';
import { SP2, UI2 } from '../../../constants';
import { STEPS } from './pmListingWizardShared';
import PMWizardPage from './PMWizardPage';
import { WZ } from '../../Landlord/Listing/listingWizardV2';
import { Item, EditLink, PreviewCard, DistributionCard, ComplianceCard, TotalDue, PUBLISH_S as S } from '../../Landlord/Listing/listingPublishV2';
import { MIN_REQUIRED_PHOTOS } from '../../Landlord/Listing/mockListingData';
import { getListing, getUnit, getPromotionPlanCatalog, publishListing } from '../../Landlord/Listing/listingApi';

const fmtMoney = (v) => `$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const WEEKDAY_ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const DAY_LABELS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(isoStr) {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function expiryDateFromToday(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatAvailableDays(list) {
  const selected = WEEKDAY_ORDER.filter(k => (list || []).map(v => String(v).toUpperCase()).includes(k));
  if (selected.length === 0) return 'None selected';
  const isMonFri = ['MON', 'TUE', 'WED', 'THU', 'FRI'].every(k => selected.includes(k)) && !selected.includes('SAT') && !selected.includes('SUN');
  if (isMonFri) return 'Mon – Fri';
  if (selected.length === 7) return 'Every day';
  return selected.map(k => DAY_LABELS[k]).join(', ');
}

function planForDisplay(plan) {
  const priceValue = Number(plan.price) || 0;
  return {
    id: plan.id,
    name: plan.name,
    priceValue,
    durationDays: plan.duration_days,
  };
}

export default function PMListingStep4_Publish() {
  const { id: propId, unitId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const listingId = location.state?.listingId ?? null;
  const propertyNameFromState = location.state?.propertyName;
  // Phase 4 (Session 49) — set when Step 3 picked "Already Paid" (an owned
  // ListingPromotionSubscription) instead of a fresh plan. Mutually
  // exclusive with selectedPlanId — see ListingStep3_Promote.jsx's
  // choosePlan/chooseSubscription.
  const selectedSubscriptionId = location.state?.selectedSubscriptionId ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [published, setPublished] = useState(false);
  const [publishedListing, setPublishedListing] = useState(null);

  const [listing, setListing] = useState(null);
  const [unit, setUnit] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);

  useEffect(() => {
    if (!listingId) {
      navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-3`, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [listingData, unitData, planCatalog] = await Promise.all([
          getListing(listingId),
          getUnit(propId, unitId),
          getPromotionPlanCatalog(),
        ]);
        if (cancelled) return;

        setListing(listingData);
        setUnit(unitData);

        const displayPlans = (planCatalog || []).map(planForDisplay);
        const requestedId = location.state?.selectedPlanId;
        const plan = displayPlans.find(p => p.id === requestedId)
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
  }, [propId, unitId, listingId]);

  const shell = (children) => (
    <PMWizardPage steps={STEPS}
      propertyName={propertyNameFromState || unit?.property?.name || 'Property'}
      unitLabel={unit ? `Unit ${unit.unit_number}` : `Unit ${unitId}`}
      current={4}
      subtitle="Confirm everything looks right before this listing goes live."
    >
      {children}
    </PMWizardPage>
  );

  if (loading) {
    return shell(<div style={WZ.stateBox}>Loading listing summary…</div>);
  }

  if (loadError || !listing || !unit) {
    return shell(
      <div style={WZ.stateBox}>
        <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {loadError || 'This listing could not be loaded.'}</div>
      </div>
    );
  }

  const property = unit.property || {};
  const listingType = listing.listing_type || 'RENT';
  const rentalTerms = listing.rental_terms || {};
  const saleTerms = listing.sale_terms || {};
  const leadSettings = listing.lead_settings || {};
  const media = listing.media || [];
  const channelSelections = listing.channel_selections || [];

  const selectedPhotoCount = media.filter(m => m.media_type === 'PHOTO').length;
  const priceValue = listingType === 'RENT' ? rentalTerms.rent_amount : saleTerms.asking_price;
  const priceSuffix = listingType === 'RENT' ? '/ month' : '';
  // Rendered as two lines in the preview card: street address, then city/state/zip.
  const addressLine1 = property.street1 || '';
  const addressLine2 = [property.city, [property.state, property.zip_code].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  const availableDateDisplay = listingType === 'SALE'
    ? formatDate(saleTerms.available_date)
    : formatDate(listing.available_date);

  const highlightsText = listing.highlights?.length ? listing.highlights.join(', ') : 'None added';
  const hasVideoOrTour = Boolean(listing.video_url || listing.virtual_tour_url);
  const propertyName = propertyNameFromState || property.name || 'Property';

  const plan = selectedPlan || { name: 'Basic', priceValue: 0, durationDays: 30 };
  // Phase 4 (Session 49) — "Already Paid" means $0 due regardless of the
  // underlying plan's own price, and the publish call sends subscription_id
  // instead of plan_id (see handlePublish below).
  const amountDueToday = selectedSubscriptionId ? 0 : plan.priceValue;
  const badgeLabel = selectedSubscriptionId ? `${plan.name} (Already Paid)` : (plan.priceValue > 0 ? plan.name : null);

  // ── Compliance & Validation — mirrors the backend's own publish-time checks ──
  // Session 47 fix: was Boolean(rentalTerms.security_deposit) /
  // Boolean(saleTerms.asking_price). ListingRentalTermsView/ListingSaleTermsView
  // get_or_create these rows with a numeric default of 0 the first time the
  // wizard touches Step 2 — DRF serializes that Decimal(0) as the STRING
  // "0.00", and Boolean("0.00") is true in JS (any non-empty string is
  // truthy), so this check silently showed "Security deposit set"/"Asking
  // price set" as passed even when the value was still genuinely 0/unset.
  // The backend's own gate (rules_engine/listing_readiness/evaluators.py
  // _eval_listing_terms_complete) never had this bug — it checks a real
  // Python Decimal, where bool(Decimal('0.00')) is correctly False — so
  // publishing was never actually let through on a zero deposit/price; only
  // this checklist's display was wrong. Numeric comparison matches the
  // backend's real semantics. (Same fix applied to PMListingStep4_Publish.jsx.)
  const requiredFieldOk = listingType === 'RENT' ? Number(rentalTerms.security_deposit) > 0 : Number(saleTerms.asking_price) > 0;
  const requiredFieldCheck = {
    status: requiredFieldOk ? 'ok' : 'warn',
    title: requiredFieldOk
      ? (listingType === 'RENT' ? 'Security deposit set' : 'Asking price set')
      : 'Attention Required',
    sub: requiredFieldOk
      ? null
      : (listingType === 'RENT'
        ? 'Security deposit not set — required for Rent listings before publishing.'
        : 'Asking price not set — required for Sale listings before publishing.'),
    fixStep: 2,
  };

  const photosOk = selectedPhotoCount >= MIN_REQUIRED_PHOTOS;
  const photosCheck = {
    status: photosOk ? 'ok' : 'warn',
    title: photosOk ? 'Minimum photo count met' : 'Attention Required',
    sub: photosOk
      ? `${selectedPhotoCount} of ${MIN_REQUIRED_PHOTOS} required photos selected`
      : `Only ${selectedPhotoCount} of ${MIN_REQUIRED_PHOTOS} required photos selected — add more before publishing.`,
    fixStep: 2,
  };

  const contactOk = Boolean(leadSettings.contact_name && leadSettings.contact_phone && leadSettings.contact_email);
  const contactCheck = {
    status: contactOk ? 'ok' : 'warn',
    title: contactOk ? 'Lead contact information complete' : 'Attention Required',
    sub: contactOk ? null : 'Contact name, phone, and email are all required before publishing.',
    fixStep: 3,
  };

  const checks = [
    {
      status: 'ok',
      title: 'Ownership verified for this unit',
      sub: 'Confirmed when this unit was originally submitted — re-checked by the server at publish time.',
      fixStep: null,
    },
    photosCheck,
    requiredFieldCheck,
    contactCheck,
  ];
  const hasBlockingIssues = checks.some(c => c.status === 'warn');

  const goToStep = (step) => {
    navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-${step}`, {
      state: { listingId, propertyName },
    });
  };

  const handleBack = () => goToStep(3);
  const handleSaveExit = () => navigate(`/pm-portal/properties/${propId}/units/${unitId}`);

  const handlePublish = async () => {
    if (hasBlockingIssues || !plan) return;
    setPublishError('');
    setPublishing(true);
    try {
      const result = await publishListing(listingId, plan.id, { subscriptionId: selectedSubscriptionId });
      setPublishedListing(result);
      setPublished(true);
    } catch (e) {
      setPublishError(e.message || 'Could not publish this listing.');
    } finally {
      setPublishing(false);
    }
  };

  // Session 47 fix: this used to be a second, full-page render (an early
  // return swapping the ENTIRE Step 4 page for a near-empty success screen)
  // — reported directly by the user during live testing (of the PM Portal
  // twin of this file) as disorienting ("shows the full page"). Now a small
  // popup over the still-visible Step 4 page instead, naming the property/
  // unit, with a single "Done" button that goes back to the unit page (same
  // destination Save & Exit already used) — see the popup render, inserted
  // as a sibling of ListingPageShell further down, right before the
  // component's closing brace. Mirrors the identical fix in
  // PMListingStep4_Publish.jsx.
  const handleDone = () => navigate(`/pm-portal/properties/${propId}/units/${unitId}`);

  // ── v2 render ────────────────────────────────────────────────────────────
  // Preview photo: the listing's cover photo (media rows point at the unit's gallery items — same source Step 2
  // selects from), else the first selected photo, else the placeholder.
  const gallery = unit.gallery_images || [];
  const photoMedia = media.filter(m => m.media_type === 'PHOTO');
  const coverMedia = photoMedia.find(m => m.is_cover) || photoMedia[0];
  const coverUrl = coverMedia ? (gallery.find(g => g.id === coverMedia.source_gallery_item)?.file_url || null) : null;

  const totalLabel = amountDueToday === 0 ? (selectedSubscriptionId ? 'Already Paid' : 'Free') : `$${amountDueToday.toFixed(2)}`;

  const editLink = (step) => <EditLink onClick={() => goToStep(step)} />;

  return shell(
    <>
      <Grid layout="wideLeft">

        {/* ── LEFT COLUMN ─────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Listing Preview */}
          <SectionCard
            title="Listing Preview"
            subtitle="How this will appear to prospects on the marketplace"
            action={editLink(2)}
            pattern={false}
            decoration={<CornerArt />}
          >
            <Grid layout="wideRight" as="div" style={{ ...S.preview, ...WZ.body }}>
              {/* marketplace card */}
              <PreviewCard
                cover={coverUrl}
                badge={badgeLabel}
                price={priceValue ? fmtMoney(priceValue) : '—'}
                suffix={priceSuffix}
                title={listing.title || 'Untitled Listing'}
                addressLines={[addressLine1, addressLine2]}
                meta={[
                  { icon: 'ti-bed', text: `${unit.total_rooms ?? '—'} bed` },
                  { icon: 'ti-bath', text: `${unit.total_baths ?? '—'} bath` },
                  { icon: 'ti-ruler-2', text: unit.total_area ? `${Number(unit.total_area)} sq ft` : '—' },
                ]}
              />

              {/* summary items */}
              <Grid layout="two" as="div" style={S.items}>
                <Item icon="ti-building" label="Listing Type" value={listingType === 'RENT' ? 'For Rent' : 'For Sale'} wrap full />
                <Item icon="ti-calendar" label="Available Date" value={availableDateDisplay || 'Not set'} muted={!availableDateDisplay} wrap full />
                <Item icon="ti-photo" label="Photos" value={`${selectedPhotoCount} selected`} wrap full />
                <Item icon="ti-stack-2" label="Floor Plan" value={unit.floor_plan_name || 'Not set'} muted={!unit.floor_plan_name} wrap full />
                <Item icon="ti-player-play" label="Video / Virtual Tour" value={hasVideoOrTour ? 'Added' : 'Not added'} muted={!hasVideoOrTour} wrap full />
                <Item icon="ti-star" label="Highlights" value={highlightsText} muted={!listing.highlights?.length} wrap full />
              </Grid>
            </Grid>
          </SectionCard>

          {/* Lead & Showing Summary */}
          <SectionCard
            title="Lead & Showing Summary"
            action={editLink(3)}
            pattern={false}
            style={WZ.fill}
            decoration={<CornerArt />}
          >
            <Grid layout="two" as="div" style={{ ...S.items, ...WZ.body }}>
              <Item icon="ti-user" label="Contact" value={`${leadSettings.contact_name || '—'} · ${leadSettings.preferred_contact_method === 'PHONE' ? 'Phone' : 'Email'}`} />
              <Item icon="ti-calendar-event" label="Showing Method" value={leadSettings.showing_method === 'SCHEDULED' ? 'Scheduled' : 'Self-Guided'} />
              <Item icon="ti-calendar" label="Available Days" value={formatAvailableDays(leadSettings.available_days)} />
              <Item icon="ti-bolt" label="Auto-Response" value={leadSettings.auto_response ? 'Enabled' : 'Disabled'} muted={!leadSettings.auto_response} />
            </Grid>
          </SectionCard>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Distribution & Promotion Summary */}
          <DistributionCard
            standard
            subtitle="Where this listing will appear and what it costs"
            channels={channelSelections}
            action={editLink(3)}
            rows={[
              ['Promotion Plan', `${plan.name} (${plan.durationDays} days)`],
              ['Promotion Cost', plan.priceValue === 0 ? 'Free' : `$${plan.priceValue.toFixed(2)}`],
              ['Listing Expires', expiryDateFromToday(plan.durationDays)],
            ]}
          />

          {/* Compliance & Validation */}
          <ComplianceCard
            tidy
            blocked={hasBlockingIssues}
            checks={checks.map(c => ({ ok: c.status === 'ok', title: c.title, sub: c.sub, onFix: c.fixStep ? () => goToStep(c.fixStep) : null }))}
          />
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

      {/* Published — a small popup over the still-visible Step 4 page (Session 47 fix), Done → unit page */}
      {/* Published — a small popup over the still-visible Step 4 page, Done → unit page */}
      {published && (
        <PanelModal
          compact
          layout="glass"
          icon="ti-circle-check"
          title="Listing Published"
          subtitle={`${propertyName} · Unit ${unit.unit_number} is now live on the marketplace.`}
          onClose={handleDone}
          footer={<button type="button" className="un2-btn" style={{ ...UI2.btn.brand, flex: 1 }} onClick={handleDone}>Done</button>}
        >
          {publishedListing?.expires_at && (
            <div style={{ ...UI2.text.label, marginBottom: SP2.xs }}>Runs through {formatDateTime(publishedListing.expires_at)}</div>
          )}
        </PanelModal>
      )}
    </>
  );
}
