// src/pages/PMPortal/Listing/PMListingStep1_Property.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Create Listing wizard — Step 1: Property (PM Portal — Independent PM / Org
// PM staff, Individual Unit Listing)
//
// Session 47 first build slice. Entry point: PMUnitDetailPage.jsx → "List on
// Marketplace" button. Deliberate duplicate of
// ../../Landlord/Listing/ListingStep1_Property.jsx — see
// pmListingWizardShared.jsx's header comment for why this is a duplicate
// (different shell) rather than a persona-prop extension of the Landlord
// file. The step's own fields/logic below are copied unchanged from that
// file; only route params, navigation targets, and the shell/token imports
// differ.
//
// listingApi.js is reused as-is from the Landlord Listing folder rather than
// duplicated — it's already portal-agnostic (plain REST calls to
// /properties/... and /listings/..., no Landlord-specific paths anywhere in
// it). Worth centralizing to a shared, non-portal-specific location in a
// later pass; not done here to avoid touching Landlord's already-working
// imports in this slice.
//
// PM Portal route param names differ from Landlord's: this route is
// /pm-portal/properties/:id/units/:unitId/list/step-1 (plural "units",
// param "unitId" — matches PMUnitDetailPage.jsx's own route), vs Landlord's
// /landlord-portal/property/:id/unit/:uid/list/step-1 (singular "unit",
// param "uid"). Confirmed against App.js before wiring this up.
//
// KNOWN GAP (not fixed this slice): unlike LandlordUnitDetailPage, the
// backend's UnitDetailSerializer (properties/serializers.py) doesn't expose
// has_active_listing / active_listing_status / active_listing_id — those
// fields exist only on UnitListSerializer today. So PMUnitDetailPage's
// "List on Marketplace" button can't yet show "Listing in Progress"/"Listed"
// state the way Landlord's does; it always reads "List on Marketplace".
// Creating a second Listing for an already-listed unit is still blocked
// server-side ("a unit can't be part of two listings at once, enforced
// elsewhere" — properties/serializers.py's own comment), so this is a UX
// gap, not a data-integrity one. Flagged for a follow-up slice.
//
// 2026-12-04 — REDESIGNED on Design System v2: the PM twin of the Landlord v2 step
//   (../../Landlord/Listing/ListingStep1_Property.jsx) inside PMWizardPage, with the PM multi-unit flow's look.
//   Data loading, saving, validation and navigation are unchanged.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import {
  SectionCard, CornerArt, FormField, ReadField, FIELD2,
  Switch, Checkbox, RadioPill, ChoiceCard, MapPreview, WizardFooter,
} from '../../../components/ui';
import { SP2, SZ2, UI2 } from '../../../constants';
import { STEPS } from './pmListingWizardShared';
import PMWizardPage, { MAP_PINS } from './PMWizardPage';
import { AiAssist, ChipInput, WZ, PoiGroup } from '../../Landlord/Listing/listingWizardV2';
import { MAP_PILLS } from '../../Landlord/Listing/mockListingData';
import {
  getProperty, patchProperty, getUnit, getAmenityCatalog,
  getListing, patchListing, createListing,
  getListingAmenities, saveListingAmenities,
  getListingNeighborhood, patchListingNeighborhood,
} from '../../Landlord/Listing/listingApi';



export default function PMListingStep1_Property() {
  const { id: propId, unitId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [listingId, setListingId] = useState(location.state?.listingId ?? null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [property, setProperty] = useState(null);
  const [unitLabel, setUnitLabel] = useState(`Unit ${unitId}`);

  const [description, setDescription] = useState('');
  const [updatePropertyDescription, setUpdatePropertyDescription] = useState(false);

  const [amenities, setAmenities] = useState([]); // [{id, name, icon, selected}]
  const [syncAmenitiesToProperty, setSyncAmenitiesToProperty] = useState(true);

  const [listingType, setListingType] = useState('RENT'); // RENT | SALE

  const [showExactAddress, setShowExactAddress] = useState(true);
  const [activePill, setActivePill] = useState('Highlights');
  const [neighborhoodInfo, setNeighborhoodInfo] = useState({ schools: [], restaurants: [], transportation: [] });
  const [landmarks, setLandmarks] = useState([]);
  const [landmarkDraft, setLandmarkDraft] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  // ── Load everything this step needs ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [propData, unitData, catalog] = await Promise.all([
          getProperty(propId),
          getUnit(propId, unitId),
          getAmenityCatalog('PROPERTY'),
        ]);
        if (cancelled) return;

        setProperty(propData);
        setUnitLabel(`Unit ${unitData.unit_number ?? unitId}`);

        let selectedAmenityIds = new Set((propData.amenities || []).map(a => a.amenity));
        let seedDescription = propData.description || '';
        let seedListingType = 'RENT';
        let seedShowExact = true;
        let seedLandmarks = [];
        let seedWebsiteUrl = '';
        let seedNeighborhood = { schools: [], restaurants: [], transportation: [] };

        if (listingId) {
          const [listing, listingAmenities, neighborhood] = await Promise.all([
            getListing(listingId),
            getListingAmenities(listingId, 'PROPERTY'),
            getListingNeighborhood(listingId),
          ]);
          if (cancelled) return;
          seedDescription = listing.description || seedDescription;
          seedListingType = listing.listing_type || seedListingType;
          selectedAmenityIds = new Set(listingAmenities.map(la => la.amenity));
          seedShowExact = neighborhood.show_exact_address ?? seedShowExact;
          seedLandmarks = neighborhood.landmarks || [];
          seedWebsiteUrl = neighborhood.website_url || '';
          seedNeighborhood = {
            schools: neighborhood.schools || [],
            restaurants: neighborhood.restaurants || [],
            transportation: neighborhood.transportation || [],
          };
        }

        setDescription(seedDescription);
        setListingType(seedListingType);
        setShowExactAddress(seedShowExact);
        setLandmarks(seedLandmarks);
        setWebsiteUrl(seedWebsiteUrl);
        setNeighborhoodInfo(seedNeighborhood);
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
  }, [propId, unitId]);

  const toggleAmenity = (id) => {
    setAmenities(prev => prev.map(a => a.id === id ? { ...a, selected: !a.selected } : a));
  };

  const addLandmark = () => {
    const v = landmarkDraft.trim();
    if (!v) return;
    setLandmarks(prev => [...prev, v]);
    setLandmarkDraft('');
  };

  const removeLandmark = (idx) => {
    setLandmarks(prev => prev.filter((_, i) => i !== idx));
  };

  // AI Assist isn't wired to anything yet (see AiAssistButton), so these
  // start empty for every new listing rather than being auto-populated —
  // added and edited here manually in the meantime.
  const addPoi = (category, item) => {
    setNeighborhoodInfo(prev => ({ ...prev, [category]: [...(prev[category] || []), item] }));
  };
  const removePoi = (category, idx) => {
    setNeighborhoodInfo(prev => ({ ...prev, [category]: prev[category].filter((_, i) => i !== idx) }));
  };

  // ── Persist this step against the real backend ───────────────────────────
  // Creates the Listing on first Continue/Save & Exit, PATCHes it on every
  // later one. Returns the listing id on success, throws on failure.
  const persist = async () => {
    let id = listingId;
    if (!id) {
      const listing = await createListing({
        unit: Number(unitId),
        listing_type: listingType,
        description,
      });
      id = listing.id;
      setListingId(id);
    } else {
      await patchListing(id, { description });
    }

    if (updatePropertyDescription) {
      await patchProperty(propId, { description });
    }

    const selectedAmenityIds = amenities.filter(a => a.selected).map(a => a.id);
    await saveListingAmenities(id, {
      category: 'PROPERTY',
      amenityIds: selectedAmenityIds,
      syncToProperty: syncAmenitiesToProperty,
    });

    await patchListingNeighborhood(id, {
      show_exact_address: showExactAddress,
      landmarks,
      website_url: websiteUrl,
      schools: neighborhoodInfo.schools,
      restaurants: neighborhoodInfo.restaurants,
      transportation: neighborhoodInfo.transportation,
    });

    return id;
  };

  const handleSaveExit = async () => {
    if (saving) return;
    setSaveError('');
    if (!listingId && !description && amenities.every(a => !a.selected)) {
      // Nothing entered yet and nothing created yet — just leave.
      navigate(`/pm-portal/properties/${propId}/units/${unitId}`);
      return;
    }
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
      const id = await persist();
      navigate(`/pm-portal/properties/${propId}/units/${unitId}/list/step-2`, {
        state: { listingId: id },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <PMWizardPage steps={STEPS} propertyName={property?.property_name} unitLabel={unitLabel} current={1}>{children}</PMWizardPage>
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

  const descChanged = description !== (property.description || '');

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
              <FormField label="Neighborhood"><ReadField value={property.landmark} /></FormField>
              <FormField label="Year Built"><ReadField value={property.build_year} icon="ti-calendar" /></FormField>

              <FormField
                full
                label={(
                  <span style={WZ.labelWrap}>
                    Property Description
                    {descChanged && (
                      <span style={WZ.changed}><i className="ti ti-check" aria-hidden="true" />Changed for this listing</span>
                    )}
                  </span>
                )}
                action={<AiAssist solid />}
              >
                <textarea
                  className="un2-focus-ring"
                  style={{ ...FIELD2.textarea, minHeight: SZ2.textarea * 2 }}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  aria-label="Property description"
                />
                <div style={{ marginTop: SP2.xs }}>
                  <Checkbox
                    checked={updatePropertyDescription}
                    onChange={() => setUpdatePropertyDescription(v => !v)}
                    label="Also update the Property record"
                  />
                </div>
              </FormField>
            </Grid>
          </SectionCard>

          {/* Amenity(s) */}
          <SectionCard
            title="Amenity(s)"
            subtitle="Sourced from the UN Reference amenity list — not free text."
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
              <Checkbox
                strong
                checked={syncAmenitiesToProperty}
                onChange={() => setSyncAmenitiesToProperty(v => !v)}
                label="Also update the property record"
                hint="Syncs these amenity selections back to the property's saved amenity list — otherwise this only affects the listing."
              />
            </div>
          </SectionCard>
        </div>

        {/* ── RIGHT COLUMN ────────────────────────────────────────── */}
        <div style={WZ.col}>

          {/* Listing Type */}
          <SectionCard title="Listing Type" subtitle="What do you want to do with this unit?" pattern={false}>
            <div style={WZ.typeRadios} role="radiogroup" aria-label="Listing type">
              <RadioPill label="Rent" on={listingType === 'RENT'} onClick={() => setListingType('RENT')} />
              <RadioPill label="Sell" on={listingType === 'SALE'} onClick={() => setListingType('SALE')} />
            </div>
            {listingId && (
              <p style={{ ...WZ.hint, marginTop: SP2.md }}>Listing type is locked once this listing is created — start a new listing to change it.</p>
            )}
          </SectionCard>

          {/* Location & Marketing */}
          <SectionCard title="Location & Marketing" subtitle="How prospects see where this property is." pattern={false}>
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
            </div>
          </SectionCard>

          {/* Schools, Restaurants & Transportation · landmarks · website */}
          <SectionCard
            title="Schools, Restaurants & Transportation"
            subtitle="AI Assist will auto-populate this from the property address once available — add entries manually for now."
            action={<AiAssist solid />}
            pattern={false}
            style={WZ.fill}
          >
            <PoiGroup icon="ti-school" label="Schools" items={neighborhoodInfo.schools} onAdd={item => addPoi('schools', item)} onRemove={idx => removePoi('schools', idx)} />
            <PoiGroup icon="ti-tools-kitchen-2" label="Restaurants" items={neighborhoodInfo.restaurants} onAdd={item => addPoi('restaurants', item)} onRemove={idx => removePoi('restaurants', idx)} />
            <PoiGroup icon="ti-bus" label="Transportation" items={neighborhoodInfo.transportation} onAdd={item => addPoi('transportation', item)} onRemove={idx => removePoi('transportation', idx)} />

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
          </SectionCard>
        </div>
      </Grid>

      <WizardFooter
        step={1}
        total={STEPS.length}
        note={saveError || undefined}
        onSaveExit={handleSaveExit}
        onContinue={handleContinue}
        busy={saving}
      />
    </>
  );
}

