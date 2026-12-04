// src/pages/Landlord/Listing/ListMultiStep3_Promote.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Multi-Unit Listing wizard — Step 3: Promote.
//
// Wired to the real PropertyListing backend (Session 44 — LST-10, see
// propertyListingApi.js). Same layout as ListingStep3_Promote.jsx
// (Individual wizard) — Distribution Channels + Promotion Plan on the left,
// Lead Contact + Showing Settings + Lead Preferences on the right, same plan
// details modal — but PATCHes the group's own channel-selection/lead-settings
// endpoints (`/api/property-listings/<pk>/channels/` and `.../lead-settings/`)
// instead of a per-Listing one. Same guard pattern as every downstream step
// in both wizards: no `propertyListingId` in router state → bounce back to
// Step 2.
//
// 2026-12-04 — REDESIGNED on Design System v2 with the PM Portal flow's approved look (WizardPage frame).
//   Data loading, saving and navigation are unchanged.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import { WizardFooter, PanelModal, PanelSection } from '../../../components/ui';
import { UI2 } from '../../../constants';
import { MULTI_STEPS } from './listingWizardShared';
import { WizardPage, WZ } from './listingWizardV2';
import { ChannelsCard, PlansCard, LeadCards, PlanFeatures, PROMOTE_S } from './listingPromoteV2';
import { getProperty, getChannelCatalog, getPromotionSubscriptions } from './listingApi';
import {
  getPropertyListing,
  getPropertyListingChannels, savePropertyListingChannels,
  getPropertyListingPromotionPlans,
  getPropertyListingLeadSettings, patchPropertyListingLeadSettings,
} from './propertyListingApi';

const CHANNEL_ICON_BY_NAME = {
  'UrbanNest Marketplace': 'ti-home',
};
const CHANNEL_ICON_FALLBACK = 'ti-building-skyscraper';

function daysListToObj(list) {
  const set = new Set((list || []).map(v => String(v).toLowerCase()));
  return { mon: set.has('mon'), tue: set.has('tue'), wed: set.has('wed'), thu: set.has('thu'), fri: set.has('fri'), sat: set.has('sat'), sun: set.has('sun') };
}
function daysObjToList(obj) {
  return Object.entries(obj || {}).filter(([, v]) => v).map(([k]) => k.toUpperCase());
}

function planForDisplay(plan) {
  const priceValue = Number(plan.price) || 0;
  return {
    id: plan.id,
    name: plan.name,
    tag: plan.tag || null,
    priceLabel: priceValue === 0 ? 'Free' : `$${priceValue.toFixed(0)}`,
    priceSuffix: priceValue === 0 ? '' : `/ ${plan.duration_days} days`,
    priceValue,
    durationDays: plan.duration_days,
    desc: plan.short_description || '',
    features: plan.features || [],
    finePrint: plan.fine_print || '',
  };
}

export default function ListMultiStep3_Promote() {
  const { id: propId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const propertyListingId = location.state?.propertyListingId ?? null;
  // Session 45 continuation — Step 2's Unit Matrix checkbox state, relayed
  // through untouched (this step doesn't read or change unit membership).
  // null means "no selection was passed" (e.g. a direct URL nav) — Step 4
  // treats that as "include every unit currently in the group."
  const includedUnitListingIds = location.state?.includedUnitListingIds ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [propertyName, setPropertyName] = useState('Property');

  const [channels, setChannels] = useState([]); // [{id,name,isAvailable,desc,checked}]
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [detailsPlanId, setDetailsPlanId] = useState(null);

  // AU-2 (Session 49) — "Already Paid" standing entitlement, same pattern as
  // ListingStep3_Promote.jsx (Individual wizard). A ListingPromotionSubscription
  // only shows here when it's still active AND its plan already appears in
  // `plans` above — that catalog is fetched scoped to THIS group (persona +
  // market + this group's own live unit count), so it's already eligibility-
  // filtered for this exact publish. If a subscription's plan doesn't appear
  // there, it wouldn't clear the backend's own re-check at publish time
  // either (property_listing_publish's plan_clears_portfolio_units check),
  // so it's left out here rather than shown and then rejected later.
  const [subscriptions, setSubscriptions] = useState([]);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);

  const [leadContact, setLeadContact] = useState({ contactName: '', contactPhone: '', contactEmail: '', preferredContactMethod: 'Email' });
  const setLeadContactField = (key, value) => setLeadContact(prev => ({ ...prev, [key]: value }));

  const [showing, setShowing] = useState({ showingMethod: 'SELF_GUIDED', showingInstructions: '', availableDays: daysListToObj([]) });
  const setShowingField = (key, value) => setShowing(prev => ({ ...prev, [key]: value }));
  const toggleDay = (key) => setShowing(prev => ({ ...prev, availableDays: { ...prev.availableDays, [key]: !prev.availableDays[key] } }));

  const [leadPrefs, setLeadPrefs] = useState({ sendAutoResponse: true, requirePreScreening: false });
  const toggleLeadPref = (key) => setLeadPrefs(prev => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    if (!propertyListingId) {
      navigate(`/landlord-portal/property/${propId}/list-multi/step-2`, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [propData, group, channelCatalog, channelSelections, planCatalog, lead, mySubscriptions] = await Promise.all([
          getProperty(propId),
          getPropertyListing(propertyListingId),
          getChannelCatalog(),
          getPropertyListingChannels(propertyListingId),
          // Session 48: eligibility-filtered server-side for this group —
          // persona, market (this group's own Property.country), AND
          // portfolio_units (this group's own live unit count) against each
          // plan's Tab 3 min/max portfolio-units bounds. See
          // listings/views.py's PropertyListingPromotionPlanListView.
          getPropertyListingPromotionPlans(propertyListingId),
          getPropertyListingLeadSettings(propertyListingId),
          getPromotionSubscriptions().catch(() => []), // non-fatal — "Already Paid" just won't show
        ]);
        if (cancelled) return;

        setPropertyName(propData.property_name || 'Property');
        void group; // rollup fetched for parity with the single-unit flow; nothing else here reads it yet

        const selectedChannelIds = channelSelections.length
          ? new Set(channelSelections.map(cs => cs.channel))
          : new Set(channelCatalog.filter(c => c.is_available).map(c => c.id));
        setChannels(channelCatalog.map(c => ({
          id: c.id,
          name: c.name,
          isAvailable: c.is_available,
          icon: CHANNEL_ICON_BY_NAME[c.name] || CHANNEL_ICON_FALLBACK,
          desc: c.is_available
            ? (c.coming_soon_note || 'Included with every listing — visible to all UrbanNest prospects immediately on publish.')
            : c.coming_soon_note,
          checked: c.is_available && selectedChannelIds.has(c.id),
        })));

        const displayPlans = (planCatalog || []).map(planForDisplay);
        setPlans(displayPlans);

        const eligiblePlanIds = new Set((planCatalog || []).map(p => p.id));
        const usable = (mySubscriptions || []).filter(
          s => s.is_active && eligiblePlanIds.has(s.plan_detail ? s.plan_detail.id : s.plan)
        );
        setSubscriptions(usable);

        if (usable.length > 0) {
          // Default to reusing the standing entitlement rather than a fresh
          // paid plan, since it's already paid for.
          setSelectedSubscriptionId(usable[0].id);
          setSelectedPlanId(null);
        } else {
          const defaultPlan = planCatalog.find(p => p.is_default) || planCatalog[0];
          setSelectedPlanId(defaultPlan ? defaultPlan.id : null);
        }

        setLeadContact({
          contactName: lead.contact_name || '',
          contactPhone: lead.contact_phone || '',
          contactEmail: lead.contact_email || '',
          preferredContactMethod: lead.preferred_contact_method === 'PHONE' ? 'Phone' : 'Email',
        });
        setShowing({
          showingMethod: lead.showing_method || 'SELF_GUIDED',
          showingInstructions: lead.showing_instructions || '',
          availableDays: daysListToObj(lead.available_days),
        });
        setLeadPrefs({
          sendAutoResponse: lead.auto_response !== false,
          requirePreScreening: !!lead.pre_screening_required,
        });
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not load promotion options.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propId, propertyListingId]);

  const toggleChannel = (id) => setChannels(prev => prev.map(c => (c.isAvailable && c.id === id) ? { ...c, checked: !c.checked } : c));

  const selectedPlan = plans.find(p => p.id === selectedPlanId) || plans[0] || { priceValue: 0, priceLabel: 'Free', priceSuffix: '', durationDays: 30 };
  const detailsPlan = plans.find(p => p.id === detailsPlanId);
  const selectedSubscription = subscriptions.find(s => s.id === selectedSubscriptionId) || null;

  const choosePlan = (planId) => { setSelectedPlanId(planId); setSelectedSubscriptionId(null); };
  const chooseSubscription = (subId) => { setSelectedSubscriptionId(subId); setSelectedPlanId(null); };

  const persist = async () => {
    const selectedChannelIds = channels.filter(c => c.checked).map(c => c.id);
    await savePropertyListingChannels(propertyListingId, selectedChannelIds);

    await patchPropertyListingLeadSettings(propertyListingId, {
      contact_name: leadContact.contactName,
      contact_phone: leadContact.contactPhone,
      contact_email: leadContact.contactEmail,
      preferred_contact_method: leadContact.preferredContactMethod === 'Phone' ? 'PHONE' : 'EMAIL',
      showing_method: showing.showingMethod,
      showing_instructions: showing.showingInstructions,
      available_days: daysObjToList(showing.availableDays),
      auto_response: leadPrefs.sendAutoResponse,
      pre_screening_required: leadPrefs.requirePreScreening,
    });
  };

  const handleBack = async () => {
    if (saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await persist();
      navigate(`/landlord-portal/property/${propId}/list-multi/step-2`, {
        state: { propertyListingId, includedUnitListingIds },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save promotion settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExit = async () => {
    if (saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await persist();
      navigate(`/landlord-portal/property/${propId}`);
    } catch (e) {
      setSaveError(e.message || 'Could not save promotion settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = async () => {
    if (saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await persist();
      navigate(`/landlord-portal/property/${propId}/list-multi/step-4`, {
        state: { propertyListingId, selectedPlanId, selectedSubscriptionId, includedUnitListingIds },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save promotion settings.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <WizardPage
      propertyName={propertyName}
      unitLabel="List Multiple Units"
      title="List Multiple Units"
      subtitle="Choose where this listing appears and how it stands out to prospects."
      current={3}
      steps={MULTI_STEPS}
    >
      {children}
    </WizardPage>
  );

  if (loading) {
    return shell(<div style={WZ.stateBox}>Loading promotion options…</div>);
  }

  if (loadError) {
    return shell(
      <div style={WZ.stateBox}>
        <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {loadError}</div>
      </div>
    );
  }

  return shell(
    <>
      <Grid layout="wideLeft">

        {/* ── LEFT COLUMN ─────────────────────────────────────────── */}
        <div style={WZ.col}>
          <ChannelsCard channels={channels} onToggle={toggleChannel} />
          <PlansCard
            arrowsOnTop
            variedArt
            plans={plans} subscriptions={subscriptions}
            selectedPlanId={selectedPlanId} selectedSubscriptionId={selectedSubscriptionId}
            onChoosePlan={choosePlan} onChooseSubscription={chooseSubscription} onDetails={setDetailsPlanId}
            costLabel="Promotion cost for this listing group"
            costValue={selectedSubscription ? 'Already Paid' : (selectedPlan.priceValue === 0 ? 'Free' : `$${selectedPlan.priceValue.toFixed(2)}`)}
            costSuffix={selectedSubscription ? '' : selectedPlan.priceSuffix}
            style={WZ.fill}
          />
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>
          <LeadCards solidAi
            leadContact={leadContact} onContact={setLeadContactField}
            showing={showing} onShowing={setShowingField} onToggleDay={toggleDay}
            leadPrefs={leadPrefs} onTogglePref={toggleLeadPref}
            contactSubtitle="Who receives inquiries from this listing group"
          />
        </div>
      </Grid>

      <WizardFooter
        step={3}
        total={MULTI_STEPS.length}
        note={saveError || undefined}
        onBack={handleBack}
        onSaveExit={handleSaveExit}
        onContinue={handleContinue}
        continueLabel="Continue to Publish"
        busy={saving}
      />

      {/* Plan details */}
      {detailsPlan && (
        <PanelModal
          layout="header"
          title={`${detailsPlan.name} Plan`}
          subtitle={detailsPlan.tag || 'What this promotion plan includes'}
          onClose={() => setDetailsPlanId(null)}
          footer={(
            <>
              <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => setDetailsPlanId(null)}>Close</button>
              <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => { choosePlan(detailsPlan.id); setDetailsPlanId(null); }}>
                Select This Plan
              </button>
            </>
          )}
        >
          <PanelSection>
            <div style={PROMOTE_S.modalPrice}>
              {detailsPlan.priceLabel}
              {detailsPlan.priceSuffix && <span style={PROMOTE_S.planSuffix}>{detailsPlan.priceSuffix}</span>}
            </div>
            <PlanFeatures features={detailsPlan.features} />
          </PanelSection>
          {detailsPlan.finePrint && (
            <PanelSection title="Fine Print">
              <div style={PROMOTE_S.fine}>{detailsPlan.finePrint}</div>
            </PanelSection>
          )}
        </PanelModal>
      )}
    </>
  );
}
