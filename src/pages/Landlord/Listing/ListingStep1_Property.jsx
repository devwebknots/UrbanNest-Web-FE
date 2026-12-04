// src/pages/Landlord/Listing/ListingStep1_Property.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Create Listing wizard — Step 1: Property
//
// Entry point: LandlordUnitDetailPage → "List on Marketplace" button
// (UrbanNest_Listing_Architecture.md §2).
//
// Wired to the real `listings` backend (Session 42 build + curl testing,
// Session 43 FE wiring — see listingApi.js). A Listing row doesn't exist
// yet the first time a landlord reaches this page, so nothing is created
// until "Continue" — at that point this step POSTs the real Listing (unit +
// listing_type), then saves amenities + neighborhood info against it.
// Coming back here later (Back from Step 2, or re-opening a Draft) carries
// `listingId` forward via router state and this step re-fetches and PATCHes
// the same row instead of creating a second one.
//
// Two real backend gaps surfaced while wiring this: the Property model has
// no `neighborhood` text field (the closest real field is `landmark`, used
// here for that display slot) and no AI-populated schools/restaurants/
// transportation data exists yet — those POI lists come from
// ListingNeighborhoodInfo, which starts empty for a new listing rather than
// the old mock's canned examples.
//
// 2026-11-23 — REDESIGNED on Design System v2 (design: Downloads/image 78.png). Layout from the design,
// every style from v2 tokens / shared v2 components; ALL data loading, saving and navigation is unchanged:
//   PageShell (+ ImageBackdrop — Downloads/image 86.png waves) · Breadcrumb · DetailHeader (Create Listing · subtitle │ Listing Status pill)
//   Stepper (Property · Unit · Promote · Publish)
//   <Grid wideLeft>
//     left : (both cards carry the wave art in their top-right corner — CornerArt, like the design)
//            Property Information (ReadFields from the Property record · description + AI Assist + "also update")
//            Amenity(s) (ChoiceCard grid · "also update the property record")
//     right: Listing Type (RadioPill Rent / Sell) · Location & Marketing (Switch · neighbourhood · MapPreview ·
//            area chips) · Schools, Restaurants & Transportation (POI groups · landmarks · website URL)
//   WizardFooter (sticky: Step 1 of 4 · error note · Save & Exit · Continue)
// Steps 2–4 still use the old listingWizardShared styles (not touched).
// ─────────────────────────────────────────────────────────────────────────────
//
// 2026-12-04 — REDESIGNED on Design System v2 with the PM Portal flow's approved look (WizardPage frame).
//   Data loading, saving, validation and navigation are unchanged.

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import {
  SectionCard, CornerArt, FormField, ReadField, FIELD2,
  Switch, Checkbox, RadioPill, ChoiceCard, MapPreview, WizardFooter,
} from '../../../components/ui';
import { SP2, SZ2, UI2 } from '../../../constants';
import { STEPS } from './listingWizardShared';
import { WizardPage, MAP_PINS, AiAssist, ChipInput, WZ, PoiGroup } from './listingWizardV2';   // shared v2 frame (backdrop · breadcrumb · header · stepper)
import { MAP_PILLS } from './mockListingData';
import {
  getProperty, patchProperty, getUnit, getAmenityCatalog,
  getListing, patchListing, createListing,
  getListingAmenities, saveListingAmenities,
  getListingNeighborhood, patchListingNeighborhood,
} from './listingApi';



export default function ListingStep1_Property() {
  const { id: propId, uid: unitId } = useParams();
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
      navigate(`/landlord-portal/property/${propId}/unit/${unitId}`);
      return;
    }
    setSaving(true);
    try {
      await persist();
      navigate(`/landlord-portal/property/${propId}/unit/${unitId}`);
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
      navigate(`/landlord-portal/property/${propId}/unit/${unitId}/list/step-2`, {
        state: { listingId: id },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <WizardPage propertyName={property?.property_name} unitLabel={unitLabel} current={1}>{children}</WizardPage>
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

