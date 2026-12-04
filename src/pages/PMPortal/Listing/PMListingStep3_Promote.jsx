// src/pages/PMPortal/Listing/PMListingStep3_Promote.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Create Listing wizard — Step 3: Promote — PM Portal (Independent PM / Org
// PM staff, Individual Unit Listing)
//
// Session 47 third build slice. Deliberate duplicate of
// ../../Landlord/Listing/ListingStep3_Promote.jsx — see
// pmListingWizardShared.jsx's header comment for why (different shell, same
// portal-agnostic step content/logic). Field logic, backend shape
// conversions and the promotion-plan carousel below are copied unchanged
// from the Landlord file.
//
// listingApi.js is reused as-is from its existing location (already
// portal-agnostic) rather than duplicated — same reasoning as
// PMListingStep1_Property.jsx / PMListingStep2_Unit.jsx.
//
// PM Portal route param names: :id/:unitId (not Landlord's :id/:uid) —
// confirmed against App.js / PMUnitDetailPage.jsx before wiring this up.
//
// 2026-12-04 — REDESIGNED on Design System v2: the PM twin of the Landlord v2 step
//   (../../Landlord/Listing/ListingStep3_Promote.jsx) inside PMWizardPage, with the PM multi-unit flow's look.
//   Data loading, saving, validation and navigation are unchanged.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import { WizardFooter, PanelModal, PanelSection } from '../../../components/ui';
import { UI2 } from '../../../constants';
import { STEPS } from './pmListingWizardShared';
import PMWizardPage from './PMWizardPage';
import { WZ } from '../../Landlord/Listing/listingWizardV2';
import { ChannelsCard, PlansCard, LeadCards, PlanFeatures, PROMOTE_S as S } from '../../Landlord/Listing/listingPromoteV2';
import {
  getListing,
  getChannelCatalog, getListingChannels, saveListingChannels,
  getPromotionPlanCatalog, getPromotionSubscriptions,
  getLeadSettings, patchLeadSettings,
} from '../../Landlord/Listing/listingApi';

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

export default function PMListingStep3_Promote() {
  const { id: propId, unitId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const listingId = location.state?.listingId ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [propertyName] = useState(location.state?.propertyName || 'Property');
  const [unitLabel, setUnitLabel] = useState(`Unit ${unitId}`);

  const [channels, setChannels] = useState([]); // [{id,name,isAvailable,desc,comingSoon,checked}]
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [detailsPlanId, setDetailsPlanId] = useState(null);

  // Phase 4 (Session 49) — "Already Paid" standing entitlement. A
  // ListingPromotionSubscription only shows here as a usable option when
  // it's still active AND its plan already appears in `plans` above — that
  // catalog is fetched with ?listing=<id>, so it's already eligibility-
  // filtered (persona + market + portfolio_units=1) for THIS listing. If a
  // subscription's plan doesn't appear there, it wouldn't clear the
  // backend's own re-check at publish time either (listing_publish()),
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
    if (!listingId) {
      navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-2`, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [listing, channelCatalog, channelSelections, planCatalog, lead, mySubscriptions] = await Promise.all([
          getListing(listingId),
          getChannelCatalog(),
          getListingChannels(listingId),
          getPromotionPlanCatalog(),
          getLeadSettings(listingId),
          getPromotionSubscriptions().catch(() => []), // non-fatal — "Already Paid" just won't show
        ]);
        if (cancelled) return;

        setUnitLabel(`Unit ${listing.unit ?? unitId}`);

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
  }, [propId, unitId, listingId]);

  const toggleChannel = (id) => setChannels(prev => prev.map(c => (c.isAvailable && c.id === id) ? { ...c, checked: !c.checked } : c));

  const selectedPlan = plans.find(p => p.id === selectedPlanId) || plans[0] || { priceValue: 0, priceLabel: 'Free', priceSuffix: '', durationDays: 30 };
  const detailsPlan = plans.find(p => p.id === detailsPlanId);
  const selectedSubscription = subscriptions.find(s => s.id === selectedSubscriptionId) || null;

  const choosePlan = (planId) => { setSelectedPlanId(planId); setSelectedSubscriptionId(null); };
  const chooseSubscription = (subId) => { setSelectedSubscriptionId(subId); setSelectedPlanId(null); };

  const persist = async () => {
    const selectedChannelIds = channels.filter(c => c.checked).map(c => c.id);
    await saveListingChannels(listingId, selectedChannelIds);

    await patchLeadSettings(listingId, {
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
      navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-2`, { state: { listingId } });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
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
      navigate(`/pm-portal/properties/${propId}/units/${unitId}`);
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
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
      navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-4`, {
        state: { listingId, selectedPlanId, selectedSubscriptionId, propertyName },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <PMWizardPage steps={STEPS}
      propertyName={propertyName}
      unitLabel={unitLabel}
      current={3}
      subtitle="Choose where this listing appears and how it stands out to prospects."
    >
      {children}
    </PMWizardPage>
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
          <ChannelsCard topLine channels={channels} onToggle={toggleChannel} />
          <PlansCard
            arrowsOnTop
            variedArt
            style={WZ.fill}
            plans={plans} subscriptions={subscriptions}
            selectedPlanId={selectedPlanId} selectedSubscriptionId={selectedSubscriptionId}
            onChoosePlan={choosePlan} onChooseSubscription={chooseSubscription} onDetails={setDetailsPlanId}
            costValue={selectedSubscription ? 'Already Paid' : (selectedPlan.priceValue === 0 ? 'Free' : `$${selectedPlan.priceValue.toFixed(2)}`)}
            costSuffix={selectedSubscription ? '' : selectedPlan.priceSuffix}
          />
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>
          <LeadCards solidAi
            leadContact={leadContact} onContact={setLeadContactField}
            showing={showing} onShowing={setShowingField} onToggleDay={toggleDay}
            leadPrefs={leadPrefs} onTogglePref={toggleLeadPref}
          />
        </div>
      </Grid>

      <WizardFooter
        step={3}
        total={STEPS.length}
        note={saveError || undefined}
        onBack={handleBack}
        onSaveExit={handleSaveExit}
        onContinue={handleContinue}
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
            <div style={S.modalPrice}>
              {detailsPlan.priceLabel}
              {detailsPlan.priceSuffix && <span style={S.planSuffix}>{detailsPlan.priceSuffix}</span>}
            </div>
            <PlanFeatures features={detailsPlan.features} />
          </PanelSection>
          {detailsPlan.finePrint && (
            <PanelSection title="Fine Print">
              <div style={S.fine}>{detailsPlan.finePrint}</div>
            </PanelSection>
          )}
        </PanelModal>
      )}
    </>
  );
}
