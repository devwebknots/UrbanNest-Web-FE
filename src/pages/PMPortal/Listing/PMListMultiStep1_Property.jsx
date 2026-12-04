// src/pages/PMPortal/Listing/PMListMultiStep1_Property.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Multi-Unit Listing wizard — Step 1: Property (PM Portal — Independent PM /
// Org PM staff).
//
// Entry point: PMPropertyDetailPage.jsx → "List Multi Units" button →
// PMUnitSelection.jsx (the real "List Ready" gate, LST-8's readiness engine,
// mirrored from LandlordUnitSelection.jsx — see that file's own header note).
// Route: /pm-portal/properties/:id/list-multi/step-1 (see App.js).
//
// Deliberate duplicate of ../../Landlord/Listing/ListMultiStep1_Property.jsx,
// not a persona-prop extension of it — same reasoning pmListingWizardShared.jsx
// gives for the Individual wizard (Session 47): the two portals' shells
// (NavB+PMTopBar here vs NavF there) are different enough that parametrizing
// one component would branch almost every line, while the step's own
// fields/logic/API calls are already portal-agnostic and reused as-is.
//
// listingApi.js and propertyListingApi.js are reused unduplicated from the
// Landlord Listing folder — both are already portal-agnostic (plain REST
// calls, no Landlord-specific paths) per PMListingStep1_Property.jsx's own
// precedent for listingApi.js.
//
// PM Portal route param: :id (matches PMPropertyDetailPage.jsx's own route,
// /pm-portal/properties/:id — no unit param needed, this step is
// property-level, same as the Landlord version's :id).
//
// 2026-12-04 — REDESIGNED on Design System v2 (same look as the v2 Create Listing Step 1); data loading,
// saving and navigation are unchanged:
//   PMWizardPage (PMPageShell · waves · breadcrumb · header │ Listing Status · Stepper)
//   <Grid wideLeft>  left : Property Information · Amenity(s) (ChoiceCard grid)
//                    right: Listing Type · Location & Marketing
//   WizardFooter (Step 1 of 4 · error note · Save & Exit · Continue)
// Steps 2–4 still use pmListingWizardShared (v1).
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import {
  SectionCard, CornerArt, FormField, ReadField, FIELD2,
  Switch, Checkbox, RadioPill, ChoiceCard, MapPreview, WizardFooter,
} from '../../../components/ui';
import { SP2, SZ2, UI2 } from '../../../constants';
import { MULTI_STEPS } from './pmListingWizardShared';
import PMWizardPage from './PMWizardPage';
import { MAP_PINS, AiAssist, ChipInput, WZ } from '../../Landlord/Listing/listingWizardV2';
import { MAP_PILLS } from '../../Landlord/Listing/mockListingData';
import { getProperty, getAmenityCatalog } from '../../Landlord/Listing/listingApi';
import {
  createPropertyListing, getPropertyListing, patchPropertyListing,
  getPropertyListingAmenities, savePropertyListingAmenities,
  getPropertyListingNeighborhood, patchPropertyListingNeighborhood,
  listPropertyListings,
} from '../../Landlord/Listing/propertyListingApi';

// Groups in these statuses are still "in progress" — worth resuming instead
// of starting a second one. EXPIRED/UNPUBLISHED groups are done; a fresh
// "List Multi Units" click should start clean for those.
const RESUMABLE_STATUSES = ['DRAFT', 'PENDING_PAYMENT'];

export default function PMListMultiStep1_Property() {
  const { id: propId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [propertyListingId, setPropertyListingId] = useState(location.state?.propertyListingId ?? null);
  // Session continuation (Unit Selection screen, LST-8's real gate) — when
  // this step was entered from PMUnitSelection.jsx with 2+ units already
  // checked, relay that selection through to Step 2 untouched (never
  // consumed here — this step has no concept of units at all, see its own
  // header note). null on every other entry point (the plain "List Multi
  // Units" href, or Back from Step 2), which Step 2 already treats as
  // "nothing to auto-attach".
  const preselectedUnitIds = location.state?.preselectedUnitIds ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [property, setProperty] = useState(null);

  const [description, setDescription] = useState('');
  const [amenities, setAmenities] = useState([]); // [{id, name, icon, selected}]
  const [syncAmenitiesToProperty, setSyncAmenitiesToProperty] = useState(false);
  const [listingType, setListingType] = useState('RENT');

  const [showExactAddress, setShowExactAddress] = useState(true);
  const [activePill, setActivePill] = useState('Highlights');
  const [landmarks, setLandmarks] = useState([]);
  const [landmarkDraft, setLandmarkDraft] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [resumedDraft, setResumedDraft] = useState(false);

  // ── Load everything this step needs ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [propData, catalog] = await Promise.all([
          getProperty(propId),
          getAmenityCatalog('PROPERTY'),
        ]);
        if (cancelled) return;
        setProperty(propData);

        // Resolve an existing in-progress group for this property when we
        // weren't handed one via router state — see this file's header
        // comment. PMPropertyDetailPage.jsx's "List Multi Units" button
        // navigates with a plain href (no state), so without this,
        // propertyListingId is always null on that entry point even when a
        // DRAFT group already exists, and every visit silently created a
        // new, empty group — same bug class the Landlord version fixed
        // during Session 44 continuation testing.
        let resolvedId = propertyListingId;
        if (!resolvedId) {
          try {
            const allGroups = await listPropertyListings();
            const candidates = (allGroups || [])
              .filter(g => String(g.property) === String(propId) && RESUMABLE_STATUSES.includes(g.status))
              .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            if (candidates.length > 0) {
              resolvedId = candidates[0].id;
              if (cancelled) return;
              setPropertyListingId(resolvedId);
              setResumedDraft(true);
            }
          } catch {
            // Non-fatal — worst case, Continue creates a new group, same as
            // today's behavior before this fix.
          }
        }

        let selectedAmenityIds = new Set();
        let seedDescription = '';
        let seedListingType = 'RENT';
        let seedShowExact = true;
        let seedLandmarks = [];
        let seedWebsiteUrl = '';

        if (resolvedId) {
          const [group, groupAmenities, neighborhood] = await Promise.all([
            getPropertyListing(resolvedId),
            getPropertyListingAmenities(resolvedId, 'PROPERTY'),
            getPropertyListingNeighborhood(resolvedId),
          ]);
          if (cancelled) return;
          seedDescription = group.description || seedDescription;
          seedListingType = group.listing_type || seedListingType;
          selectedAmenityIds = new Set(groupAmenities.map(ga => ga.amenity));
          seedShowExact = neighborhood.show_exact_address ?? seedShowExact;
          seedLandmarks = neighborhood.landmarks || [];
          seedWebsiteUrl = neighborhood.website_url || '';
        }

        setDescription(seedDescription);
        setListingType(seedListingType);
        setShowExactAddress(seedShowExact);
        setLandmarks(seedLandmarks);
        setWebsiteUrl(seedWebsiteUrl);
        setAmenities(catalog.map(a => ({
          id: a.id,
          name: a.name,
          icon: a.icon || 'ti-check',
          selected: selectedAmenityIds.has(a.id),
        })));
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not load this property.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propId]);

  const toggleAmenity = (id) => {
    setAmenities(prev => prev.map(a => a.id === id ? { ...a, selected: !a.selected } : a));
  };
  const addLandmark = () => {
    const v = landmarkDraft.trim();
    if (!v) return;
    setLandmarks(prev => [...prev, v]);
    setLandmarkDraft('');
  };
  const removeLandmark = (idx) => setLandmarks(prev => prev.filter((_, i) => i !== idx));

  // ── Persist this step against the real backend ───────────────────────────
  // Creates the PropertyListing on first Continue/Save & Exit, PATCHes it on
  // every later one — same create-vs-patch branch as
  // PMListingStep1_Property's persist().
  const persist = async () => {
    let id = propertyListingId;
    if (!id) {
      const group = await createPropertyListing({
        property: Number(propId),
        listing_type: listingType,
        description,
      });
      id = group.id;
      setPropertyListingId(id);
    } else {
      await patchPropertyListing(id, { description });
    }

    const selectedAmenityIds = amenities.filter(a => a.selected).map(a => a.id);
    await savePropertyListingAmenities(id, {
      category: 'PROPERTY',
      amenityIds: selectedAmenityIds,
      syncToProperty: syncAmenitiesToProperty,
    });

    await patchPropertyListingNeighborhood(id, {
      show_exact_address: showExactAddress,
      landmarks,
      website_url: websiteUrl,
    });

    return id;
  };

  const handleSaveExit = async () => {
    if (saving) return;
    setSaveError('');
    if (!propertyListingId && !description && amenities.every(a => !a.selected)) {
      navigate(`/pm-portal/properties/${propId}`);
      return;
    }
    setSaving(true);
    try {
      await persist();
      navigate(`/pm-portal/properties/${propId}`);
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing group.');
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = async () => {
    if (saving) return;
    setSaveError('');
    setSaving(true);
    try {
      const id = await persist();
      navigate(`/pm-portal/properties/${propId}/list-multi/step-2`, {
        state: { propertyListingId: id, preselectedUnitIds },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing group.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <PMWizardPage liftCrumbs
      propertyName={property?.property_name}
      unitLabel="List Multiple Units"
      title="List Multiple Units"
      subtitle={
        resumedDraft
          ? "Resumed your existing draft listing for this property — you'll add units and unit-specific pricing next."
          : "Set up the shared property details for this listing — you'll add units and unit-specific pricing next."
      }
      current={1}
      steps={MULTI_STEPS}
    >
      {children}
    </PMWizardPage>
  );

  if (loading) {
    return shell(<div style={WZ.stateBox}>Loading property…</div>);
  }

  if (loadError || !property) {
    return shell(
      <div style={WZ.stateBox}>
        <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {loadError || 'This property could not be loaded.'}</div>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, marginTop: SP2.md }} onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  return shell(
    <>
      <Grid layout="wideLeft">

        {/* ── LEFT COLUMN ─────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Property Information */}
          <SectionCard
            title="Property Information"
            subtitle="Pulled from the Property record — edits here apply to this listing only."
            pattern={false}
            decoration={<CornerArt />}
          >
            <Grid layout="two" as="div" style={{ ...WZ.fields, ...WZ.body }}>
              <FormField label="Property Name"><ReadField value={property.property_name} /></FormField>
              <FormField label="Property Type"><ReadField value={property.property_type} icon="ti-chevron-down" /></FormField>
              <FormField label="Address Line 1" full><ReadField value={property.street_address} /></FormField>
              <FormField label="Address Line 2" full><ReadField value={property.street2} placeholder="Optional" /></FormField>
              <FormField label="City"><ReadField value={property.city} icon="ti-chevron-down" /></FormField>
              <FormField label="State"><ReadField value={property.state} icon="ti-chevron-down" /></FormField>
              <FormField label="Zip / Postal Code"><ReadField value={property.zip_code} /></FormField>
              <FormField label="Country"><ReadField value={property.country} icon="ti-chevron-down" /></FormField>

              <FormField full label="Shared Listing Description" action={<AiAssist solid />}>
                <textarea
                  className="un2-focus-ring"
                  style={{ ...FIELD2.textarea, minHeight: SZ2.textarea * 2 }}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  aria-label="Shared listing description"
                />
                <p style={WZ.hint}>Shown on every unit's listing unless a unit overrides it in Step 2.</p>
              </FormField>
            </Grid>
          </SectionCard>

          {/* Amenity(s) */}
          <SectionCard
            title="Amenity(s)"
            subtitle="Building-level — sourced from the UN Reference amenity list."
            pattern={false}
            decoration={<CornerArt />}
            style={WZ.fill}
          >
            <div style={WZ.body}>
              {amenities.length === 0 ? (
                <div style={UI2.emptyInline}>No property amenities configured yet.</div>
              ) : (
                <Grid layout="three" as="div" style={WZ.tiles}>
                  {amenities.map(a => (
                    <ChoiceCard key={a.id} icon={a.icon} label={a.name} selected={a.selected} onClick={() => toggleAmenity(a.id)} />
                  ))}
                </Grid>
              )}
              <div style={WZ.rule} />
              <div style={{ marginTop: SP2.xs }}>
                <Checkbox
                  strong
                  checked={syncAmenitiesToProperty}
                  onChange={() => setSyncAmenitiesToProperty(v => !v)}
                  label="Also update the property record"
                  hint="Syncs these amenity selections back to the property's saved amenity list — otherwise this only affects the listing group."
                />
              </div>
            </div>
          </SectionCard>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Listing Type */}
          <SectionCard title="Listing Type" subtitle="What do you want to do with these units?" pattern={false}>
            <div style={WZ.typeRadios} role="radiogroup" aria-label="Listing type">
              <RadioPill label="Rent" on={listingType === 'RENT'} onClick={() => setListingType('RENT')} />
              <RadioPill label="Sell" on={listingType === 'SALE'} onClick={() => setListingType('SALE')} />
            </div>
            {propertyListingId && (
              <p style={{ ...WZ.hint, marginTop: SP2.md }}>Listing type is locked once this listing group is created — start a new group to change it.</p>
            )}
          </SectionCard>

          {/* Location & Marketing */}
          <SectionCard title="Location & Marketing" subtitle="How prospects see where this property is." pattern={false} style={WZ.fill}>
            <div style={WZ.body}>
              <div style={WZ.rowBetween}>
                <div>
                  <div style={WZ.strong}>Show exact address publicly</div>
                  <p style={WZ.hint}>Otherwise only the neighborhood is shown to prospects</p>
                </div>
                <Switch on={showExactAddress} onChange={() => setShowExactAddress(v => !v)} label="Show exact address publicly" />
              </div>

              <div style={WZ.rule} />

              <div style={WZ.hoodRow}>
                <h3 style={WZ.hood}>Neighborhood</h3>
                {property.zip_code && (
                  <span style={WZ.zipTag}><i className="ti ti-map-pin" aria-hidden="true" />{property.zip_code}</span>
                )}
              </div>
              <span style={WZ.areasLabel}>Areas of Interest</span>
              <p style={WZ.areasNote}>Illustrative preview only — a live, interactive map isn't wired up yet.</p>
              <div style={WZ.mapGap}><MapPreview pins={MAP_PINS} /></div>
              <div style={WZ.mapChips}>
                {MAP_PILLS.map(p => (
                  <button key={p} type="button" style={UI2.filterChip(activePill === p)} onClick={() => setActivePill(p)} aria-pressed={activePill === p}>{p}</button>
                ))}
              </div>

              <div style={WZ.rule} />

              <div style={UI2.stack(SP2.lg)}>
                <FormField label="Nearby Landmarks">
                  <ChipInput
                    items={landmarks}
                    draft={landmarkDraft}
                    onDraft={setLandmarkDraft}
                    onAdd={addLandmark}
                    onRemove={removeLandmark}
                    placeholder="Add landmark…"
                    label="Add landmark"
                  />
                </FormField>
                <FormField label="Property Website URL">
                  <input
                    className="un2-focus-ring"
                    style={FIELD2.input}
                    placeholder="https://"
                    value={websiteUrl}
                    onChange={e => setWebsiteUrl(e.target.value)}
                    aria-label="Property website URL"
                  />
                </FormField>
              </div>
            </div>
          </SectionCard>
        </div>
      </Grid>

      <WizardFooter
        step={1}
        total={MULTI_STEPS.length}
        note={saveError || undefined}
        onSaveExit={handleSaveExit}
        onContinue={handleContinue}
        busy={saving}
      />
    </>
  );
}
