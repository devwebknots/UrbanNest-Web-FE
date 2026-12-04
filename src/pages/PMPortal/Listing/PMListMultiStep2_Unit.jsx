// src/pages/PMPortal/Listing/PMListMultiStep2_Unit.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// Multi-Unit Listing wizard — Step 2: "List Multiple Units" (PM Portal —
// Independent PM / Org PM staff).
//
// Deliberate duplicate of ../../Landlord/Listing/ListMultiUnits.jsx (LST-12
// — PM Portal entry point into the Multi-Unit flow), same reasoning as
// PMListMultiStep1_Property.jsx's own header note: shell differs
// (NavB+PMTopBar vs NavF), business logic/API calls are portal-agnostic and
// reused as-is. Renamed PMListMultiStep2_Unit.jsx (vs. the Landlord file's
// ListMultiUnits.jsx name) to match this PM Portal wizard's own
// Step-numbered file-naming convention (PMListMultiStep1/3/4) — purely a
// naming choice, no behavior difference.
//
// Wired to the real PropertyListing/Listing backend (Session 44 — LST-10, see
// propertyListingApi.js + listingApi.js). Structurally unchanged from the
// Session 43 mock-data build (Common Listing Details / Unit Matrix / inline
// Edit Unit Specifics panel / Preview All Listings) — only the data layer
// changed.
//
// Real data model this screen works against (see
// UrbanNest_Listing_Architecture.md §8):
//  - `common` (Common Listing Details) = the real PropertyListing group row
//    (`GET /property-listings/<pk>/`) — description/amenities are real
//    group-level fields, saved via propertyListingApi.js.
//  - `units` (Unit Matrix rows) are NOT PropertyListing fields — each row is
//    a per-unit `Listing` (from the group rollup's `unit_listings` summary),
//    enriched on load with that Listing's real rental terms / description /
//    available_date (getListing/getRentalTerms) and photo count
//    (getListingMedia), plus the underlying Unit's floor_plan_name
//    (getUnit) — one Promise.all per unit alongside the group rollup fetch.
//    Editing a unit's rent/terms/description/floor-plan PATCHes that unit's
//    own Listing/Unit sub-resources directly, exactly like
//    ListingStep2_Unit.jsx does for a single listing.
//  - "Add Units" fetches the property's real unit list (getPropertyUnits)
//    and lets the PM/Org PM user attach any unit not already in the group via
//    `POST /api/listings/` with `property_listing` set (createUnitListing) —
//    the §8.2/§8.6 retrofit, smoke-tested this session.
//
// Two real scope gaps, deliberately left as such rather than faked:
//  - "Standard Lease Terms" / "Application Fee" in Common Listing Details
//    have no group-level backend field — ListingRentalTerms/ListingSaleTerms
//    were NOT part of the §8.3 dual-owner retrofit (genuinely per-unit,
//    price never shared). These stay a local-only "template" used to seed a
//    newly-added unit's rental terms, not persisted anywhere themselves.
//  - Per-unit "Internal Notes" has no backend field anywhere (neither
//    Listing nor Unit) — stays local-only, same honesty convention as the
//    AI Assist buttons (visibly not persisted, not silently discarded).
//
// 2026-12-04 — REDESIGNED on Design System v2 (data loading, saving and navigation unchanged):
//   PMWizardPage · <Grid steps> sticky navigation card │ Common Listing Details · Unit Matrix (DataTable) ·
//   Edit Unit Specifics (underline tabs) · Preview All Listings · WizardFooter · remove confirm = PanelModal
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import {
  SectionCard, CornerArt, FormField, SelectField, FIELD2, Checkbox, RadioPill, TabBar, DataTable,
  WizardFooter, TextLink, PanelModal,
} from '../../../components/ui';
import { C2, G2, TONES2, FS2, SP2, SZ2, R2, SH2, LAYOUT2, UI2 } from '../../../constants';
import { MULTI_STEPS } from './pmListingWizardShared';
import PMWizardPage from './PMWizardPage';
import { AiAssist, ChipInput, WZ } from '../../Landlord/Listing/listingWizardV2';
import {
  getProperty, getAmenityCatalog, getPropertyUnits, getUnit, patchUnit,
  getListing, patchListing,
  getRentalTerms, patchRentalTerms,
  getListingMedia, saveListingMedia,
  getListingDropdownOptions,
} from '../../Landlord/Listing/listingApi';
import {
  getPropertyListing, patchPropertyListing,
  getPropertyListingAmenities, savePropertyListingAmenities,
  createUnitListing, deleteUnitListing,
} from '../../Landlord/Listing/propertyListingApi';
import { MIN_REQUIRED_PHOTOS } from '../../Landlord/Listing/mockListingData';

const UTILITY_KEYS = [
  { key: 'water', label: 'Water' },
  { key: 'trash', label: 'Trash' },
  { key: 'electricity', label: 'Electricity' },
  { key: 'gas', label: 'Gas' },
  { key: 'internet', label: 'Internet' },
];

const READINESS_LABEL = { ready: 'Ready', editing: 'Editing', needs_info: 'Needs Info', draft: 'Draft' };
const READINESS_TONE = { ready: TONES2.success, editing: TONES2.primary, needs_info: TONES2.error, draft: TONES2.neutral };

// ── Page-specific layout (tokens only) ──────────────────────────────────────
const S = {
  rail:      { ...UI2.card, ...UI2.stack(SP2.xxs), position: 'sticky', top: 0, alignSelf: 'start', minWidth: 0 },
  railLabel: { ...UI2.capsLabel, display: 'block', margin: `${SP2.sm}px 0 ${SP2.xs}px` },
  railItem:  (on) => ({ ...UI2.row(SP2.sm), width: '100%', minHeight: SZ2.control.lg, boxSizing: 'border-box', padding: `0 ${SP2.sm}px`, border: 'none', borderRadius: R2.lg, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', background: on ? C2.chipBlueHover : 'transparent' }),
  railIcon:  { fontSize: FS2.lg, color: C2.primary, flexShrink: 0 },
  railName:  { ...UI2.text.rowTitle, flex: 1, minWidth: 0, ...UI2.truncate },
  railState: (tone) => ({ ...UI2.statusPill(tone), fontSize: FS2.sm }),
  main:      { ...UI2.stack(LAYOUT2.gridGap), minWidth: 0 },
  anchor:    { scrollMarginTop: SZ2.topbar + SP2.lg },
  actions:   { ...UI2.row(SP2.sm) },
  soft:      { ...UI2.btn.soft, ...UI2.btnSm },
  brand:     { ...UI2.btn.brand, ...UI2.btnSm },
  soon:      { cursor: 'not-allowed' },          // unavailable: full look, tooltip says so
  addPanel:  { ...UI2.inset, ...UI2.stack(SP2.sm), marginBottom: SP2.lg },
  addHead:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP2.md },
  error:     { ...FIELD2.error },
  cellInput: { ...FIELD2.inputSm, width: SZ2.thumbLg.w, boxSizing: 'border-box' },
  dateInput: { ...FIELD2.inputSm, width: 'auto', boxSizing: 'border-box' },
  low:       { color: C2.errorDark },
  status:    (tone) => ({ ...UI2.statusPill(tone), fontSize: 'inherit' }),
  iconBtn:   (color) => ({ ...UI2.btn.icon(SZ2.control.sm), color }),
  rowActions: { ...UI2.row(SP2.sm), justifyContent: 'flex-end' },
  rowIcon:   (tone) => UI2.btn.rowIcon(tone),   // = the round tinted row action of the other tables
  tabs:      { marginBottom: SP2.lg },
  gap:       { marginTop: SP2.lg },
  photoWrap: { position: 'relative', minWidth: 0 },
  star:      (on) => ({ ...UI2.btn.icon(SZ2.control.sm), position: 'absolute', left: SP2.sm, bottom: SP2.sm, boxShadow: SH2.control, background: on ? G2.primaryButton : C2.white, color: on ? C2.white : C2.textSecondary }),
  videoTile: { position: 'relative', width: '100%', border: 'none', padding: 0, cursor: 'pointer', overflow: 'hidden' },
  videoEl:   { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  videoPlay: { position: 'relative' },
  previewHead: { ...WZ.title, marginBottom: SP2.md },
  preview:   { ...UI2.card, ...UI2.stack(SP2.sm), padding: SP2.md, minWidth: 0 },
  pvTop:     { ...UI2.stack(SP2.xxs), minWidth: 0 },
  pvName:    { ...UI2.text.rowTitle, ...UI2.truncate },
  pvSpecs:   { ...UI2.text.meta, ...UI2.truncate },
  pvPhoto:   { position: 'relative', height: SZ2.thumbLg.w, borderRadius: R2.md, overflow: 'hidden', background: C2.surfaceMuted },
  pvImg:     { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  pvArrow:   (side) => ({ ...UI2.carouselArrow(false), width: SZ2.control.sm, height: SZ2.control.sm, minWidth: 0, minHeight: 0, padding: 0, fontSize: FS2.md, position: 'absolute', top: '50%', transform: 'translateY(-50%)', [side]: SP2.xs }),
  pvDesc:    { ...UI2.text.meta, margin: 0 },
};

// text input in the standard field box
function Field({ value, onChange, label, ...rest }) {
  return <input className="un2-focus-ring" style={FIELD2.input} value={value} onChange={e => onChange(e.target.value)} aria-label={label} {...rest} />;
}

// Session 48 (continued) fix — was a local, still-hardcoded
// `const MIN_REQUIRED_PHOTOS = 4`, same bug as ListMultiUnits.jsx (this
// file's Landlord counterpart) whose own comment made the identical false
// "already shared" claim. Now actually imports the shared constant, so
// this Unit Matrix's "Needs Info" gate agrees with Step 4's Compliance &
// Validation and with every other wizard's 0-minimum. The real gate is
// enforced server-side at publish time regardless
// (property_listing_publish's compliance check).

function unitReadiness(u) {
  if ((u.photoCount || 0) < MIN_REQUIRED_PHOTOS) return 'needs_info';
  return u.status === 'ACTIVE' ? 'ready' : 'draft';
}

const numOrZero = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

function listToUtilObj(list) {
  const set = new Set((list || []).map(v => String(v).toLowerCase()));
  return {
    water: set.has('water'), trash: set.has('trash'), electricity: set.has('electricity'),
    gas: set.has('gas'), internet: set.has('internet'),
  };
}
function utilObjToList(obj) {
  return Object.entries(obj || {}).filter(([, v]) => v).map(([k]) => k.toUpperCase());
}

function termsFromBackend(rt) {
  return {
    monthlyRent: rt.rent_amount != null ? String(rt.rent_amount) : '',
    securityDeposit: rt.security_deposit != null ? String(rt.security_deposit) : '',
    leaseTermMonths: rt.lease_term_months != null ? String(rt.lease_term_months) : '',
    applicationFee: rt.application_fee != null ? String(rt.application_fee) : '',
    petPolicy: rt.pets_allowed ? 'ALLOWED' : 'NOT_ALLOWED',
    petDeposit: rt.pet_deposit != null ? String(rt.pet_deposit) : '',
    petRent: rt.pet_rent != null ? String(rt.pet_rent) : '',
    utilitiesIncluded: listToUtilObj(rt.utilities_included),
    utilitiesTenantPaid: listToUtilObj(rt.utilities_tenant_paid),
    smokingAllowed: !!rt.smoking_allowed,
    parkingFeeEnabled: !!rt.parking_fee,
    parkingFeeType: rt.parking_fee?.type || '',
    parkingFeeAmount: rt.parking_fee?.amount != null ? String(rt.parking_fee.amount) : '',
    otherFeesEnabled: !!(rt.other_fees && rt.other_fees.length),
    otherFees: rt.other_fees && rt.other_fees.length ? rt.other_fees : [{ type: '', amount: '' }],
    rentConcession: rt.rent_concession || '',
    concessionAmount: rt.concession_amount != null ? String(rt.concession_amount) : '',
  };
}
function termsToBackend(terms) {
  return {
    rent_amount: numOrZero(terms.monthlyRent),
    security_deposit: numOrZero(terms.securityDeposit),
    lease_term_months: numOrNull(terms.leaseTermMonths),
    application_fee: numOrNull(terms.applicationFee),
    pets_allowed: terms.petPolicy === 'ALLOWED',
    pet_deposit: numOrNull(terms.petDeposit),
    pet_rent: numOrNull(terms.petRent),
    utilities_included: utilObjToList(terms.utilitiesIncluded),
    utilities_tenant_paid: utilObjToList(terms.utilitiesTenantPaid),
    smoking_allowed: terms.smokingAllowed,
    parking_fee: terms.parkingFeeEnabled ? { type: terms.parkingFeeType, amount: terms.parkingFeeAmount } : null,
    other_fees: terms.otherFeesEnabled ? terms.otherFees.filter(f => f.type || f.amount) : [],
    rent_concession: terms.rentConcession,
    concession_amount: numOrNull(terms.concessionAmount),
  };
}

// Loads one unit-listing row's full detail (rental terms, description,
// available date, photo count, floor plan name) alongside the group rollup.
// One Promise.all per row — acceptable N+1 for a Multi-Unit group's realistic
// size (a handful to a few dozen units), same tradeoff the group's own
// per-endpoint smoke test accepted for the amenities/channels bulk shape.
async function loadUnitRow(propId, summary) {
  const [listing, rentalTerms, media, unit] = await Promise.all([
    getListing(summary.id),
    getRentalTerms(summary.id).catch(() => ({})),
    getListingMedia(summary.id).catch(() => []),
    getUnit(propId, summary.unit).catch(() => ({})),
  ]);

  // Session 54 fix: the Photos tab and the "Preview All Listings" cards
  // both need the unit's REAL gallery (UnitGallery, via unit.gallery_images
  // — already returned by GET /properties/<pk>/units/<uid>/, just never
  // read here) rather than an empty placeholder grid sized only by a photo
  // count. `media` is this listing's already-saved ListingMedia selection
  // (PHOTO rows only — see ListingMediaListCreateView's own docstring on
  // the backend; video isn't selected this way, it's Listing.video_url).
  // When nothing has been saved yet (the common case for a brand-new
  // group), default to including every one of the unit's current photos
  // rather than showing a blank listing by default.
  const unitGalleryImages = (unit.gallery_images || []).filter(g => g.file_type === 'IMAGE');
  const unitGalleryVideos = (unit.gallery_images || []).filter(g => g.file_type === 'VIDEO');
  const savedGalleryIds = (media || []).map(m => m.source_gallery_item).filter(Boolean);
  const savedCover = (media || []).find(m => m.is_cover);
  const selectedPhotoIds = savedGalleryIds.length ? savedGalleryIds : unitGalleryImages.map(g => g.id);
  const coverPhotoId = savedCover ? savedCover.source_gallery_item : (selectedPhotoIds[0] ?? null);

  return {
    id: summary.id,                 // Listing id — the key for every per-unit API call below
    unitId: summary.unit,           // Unit id — for patchUnit (floor_plan_name)
    unitName: `Unit ${unit.unit_number ?? summary.unit}`,
    bedsBaths: `${unit.total_rooms ?? '—'} bd / ${unit.total_baths ?? '—'} ba`,
    status: summary.status,
    availableDate: listing.available_date || '',
    description: listing.description || '',
    floorPlanName: unit.floor_plan_name || '',
    floorPlanUrl: unit.floor_plan_url || '',
    internalNotes: '',              // no backend field anywhere — local-only, see header note
    galleryImages: unitGalleryImages,   // this unit's full photo set to choose from
    galleryVideos: unitGalleryVideos,   // this unit's uploaded video(s)
    selectedPhotoIds,                   // which gallery image ids go on this listing
    coverPhotoId,
    videoUrl: listing.video_url || '',
    photoCount: selectedPhotoIds.length,
    rentalTerms: termsFromBackend(rentalTerms),
  };
}

export default function PMListMultiStep2_Unit() {
  const { id: propertyId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const propertyListingId = location.state?.propertyListingId ?? null;
  // Session 45 continuation — if we're arriving back here from Step 3/4
  // (the PM/Org PM user hit Back), honor whatever checked/unchecked set they left
  // with instead of silently resetting everyone to checked on reload.
  const incomingIncludedIds = location.state?.includedUnitListingIds ?? null;
  // Unit Selection screen continuation (LST-8's real gate,
  // PMUnitSelection.jsx — mirrors LandlordUnitSelection.jsx) — Unit ids
  // (not Listing ids) the PM/Org PM user already checked before Step 1,
  // relayed here unchanged by that step. Auto-attached below, once, right
  // after the group rollup loads, so the PM/Org PM user isn't asked to
  // re-pick the same units through "Add Units".
  // Read once via a ref rather than the raw location.state value so a
  // later re-render (e.g. after Add/Remove Unit) can't re-trigger the
  // attach effect a second time.
  const preselectedUnitIdsRef = useRef(location.state?.preselectedUnitIds ?? null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [property, setProperty] = useState(null);
  const [group, setGroup] = useState(null); // real PropertyListing rollup
  const [common, setCommon] = useState({
    description: '', amenities: [], amenityDraft: '',
    // Local-only template (no backend field — see header note): seeds a
    // newly-added unit's rental terms, never itself persisted.
    leaseTermMonths: '', applicationFee: '',
  });
  const [units, setUnits] = useState([]);
  const [activeUnitId, setActiveUnitId] = useState(null); // Listing id
  const [activeTab, setActiveTab] = useState('details');
  // selectedRowIds (Session 45 continuation): repurposed from dead UI state
  // into "will this unit be included when the group is finally published" —
  // defaults to every unit in the group (see the load effect below, and
  // confirmAddUnits, which both keep this in sync with `units`). Unchecking
  // does NOT delete anything by itself — it's just remembered and carried
  // forward through the wizard (see handleContinue below) so Step 4 can
  // drop any still-unchecked unit right before it actually publishes.
  const [selectedRowIds, setSelectedRowIds] = useState([]);
  const [removingId, setRemovingId] = useState(null); // Listing id currently being deleted
  const [removeError, setRemoveError] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState(null); // the unit row awaiting confirm, or null

  const [leaseTermOptions, setLeaseTermOptions] = useState([]);
  const [parkingFeeTypeOptions, setParkingFeeTypeOptions] = useState([]);
  const [otherFeeTypeOptions, setOtherFeeTypeOptions] = useState([]);

  const [addingUnits, setAddingUnits] = useState(false);
  const [availableUnits, setAvailableUnits] = useState([]); // property units not yet in the group
  const [pickedUnitIds, setPickedUnitIds] = useState([]);
  const [addUnitsError, setAddUnitsError] = useState('');
  const [addUnitsBusy, setAddUnitsBusy] = useState(false);

  // Session 55 fix — "Preview All Listings" left/right arrows were purely
  // decorative (title="Not wired yet"). Now cycle through each unit's
  // actually-selected photos (falling back to its full gallery if nothing's
  // been explicitly selected yet), independently per card. Index is kept
  // per unit id rather than inside `units` itself since it's pure view
  // state, not anything that gets saved.
  const [previewIdxByUnit, setPreviewIdxByUnit] = useState({});
  const previewPhotosFor = (u) => {
    const chosen = (u.selectedPhotoIds || [])
      .map(id => u.galleryImages.find(g => g.id === id))
      .filter(Boolean);
    return chosen.length ? chosen : u.galleryImages;
  };
  const cyclePreview = (unitId, dir, count) => {
    if (!count || count < 2) return;
    setPreviewIdxByUnit(prev => {
      const cur = prev[unitId] || 0;
      return { ...prev, [unitId]: (cur + dir + count) % count };
    });
  };

  const commonRef = useRef(null);
  const matrixRef = useRef(null);
  const specRef = useRef(null);
  const previewRef = useRef(null);

  const scrollTo = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  useEffect(() => {
    if (!propertyListingId) {
      navigate(`/pm-portal/properties/${propertyId}/list-multi/step-1`, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [propData, groupData, catalog, groupAmenities, leaseTermDd, parkingFeeTypeDd, otherFeeTypeDd] = await Promise.all([
          getProperty(propertyId),
          getPropertyListing(propertyListingId),
          getAmenityCatalog('PROPERTY'),
          getPropertyListingAmenities(propertyListingId, 'PROPERTY'),
          getListingDropdownOptions('LEASE_TERM_MONTHS'),
          getListingDropdownOptions('PARKING_FEE_TYPE'),
          getListingDropdownOptions('OTHER_FEE_TYPE'),
        ]);
        if (cancelled) return;

        const toOptions = (dd) => (dd?.options || []).map(o => ({ value: o.option_code, label: o.option_label }));
        setLeaseTermOptions(toOptions(leaseTermDd));
        setParkingFeeTypeOptions(toOptions(parkingFeeTypeDd));
        setOtherFeeTypeOptions(toOptions(otherFeeTypeDd));

        setProperty(propData);
        setGroup(groupData);
        const selectedAmenityNames = new Set(groupAmenities.map(ga => (ga.amenity_detail?.name || '').toLowerCase()));
        setCommon(prev => ({
          ...prev,
          description: groupData.description || '',
          amenities: catalog
            .filter(a => selectedAmenityNames.has((a.name || '').toLowerCase()))
            .map(a => a.name),
        }));

        let rows = await Promise.all((groupData.unit_listings || []).map(s => loadUnitRow(propertyId, s)));
        if (cancelled) return;

        // Auto-attach any Unit Selection-screen preselected units not
        // already in this group (see this file's header + the
        // preselectedUnitIdsRef declaration above) — same
        // createUnitListing() call confirmAddUnits uses below, just run
        // once on load instead of through the "Add Units" picker, so the
        // PM/Org PM user isn't asked to re-pick the units they already checked.
        const preselectedUnitIds = preselectedUnitIdsRef.current;
        if (preselectedUnitIds && preselectedUnitIds.length) {
          const existingUnitIds = new Set(rows.map(r => r.unitId));
          const toAttach = preselectedUnitIds.filter(unitId => !existingUnitIds.has(unitId));
          if (toAttach.length) {
            try {
              const created = await Promise.all(toAttach.map(unitId => createUnitListing({
                unit: unitId,
                listing_type: groupData.listing_type || 'RENT',
                property_listing: Number(propertyListingId),
              })));
              if (cancelled) return;
              const newRows = await Promise.all(created.map(c => loadUnitRow(propertyId, { id: c.id, unit: c.unit, status: c.status })));
              if (cancelled) return;
              rows = [...rows, ...newRows];
            } catch (e) {
              // Non-fatal — the PM/Org PM user can still add them manually via
              // "Add Units" below.
              if (!cancelled) {
                setLoadError(prev => prev || `Some preselected units couldn't be added automatically: ${e.message || 'unknown error'}`);
              }
            }
          }
          // One-shot — never re-attach on a later reload within this
          // mount's lifetime (e.g. Back-then-Continue).
          preselectedUnitIdsRef.current = null;
        }

        setUnits(rows);
        // Default every unit to "included" — unless we're arriving back
        // from a later step with a checked/unchecked set already in hand,
        // in which case honor it (filtered to units still actually in the
        // group, in case one was deleted meanwhile).
        const rowIds = new Set(rows.map(r => r.id));
        setSelectedRowIds(
          incomingIncludedIds ? incomingIncludedIds.filter(id => rowIds.has(id)) : rows.map(r => r.id)
        );
      } catch (e) {
        if (!cancelled) setLoadError(e.message || 'Could not load this listing group.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, propertyListingId]);

  const activeUnit = units.find(u => u.id === activeUnitId) || null;

  const openUnit = (unitListingId, tab = 'details') => {
    setActiveUnitId(unitListingId);
    setActiveTab(tab);
    setTimeout(() => scrollTo(specRef), 0);
  };

  // 2026-11-28 — arriving from a Step 4 compliance link: open that unit on
  // the named tab and, for a missing deposit, put the cursor in the field.
  const focusRequestRef = useRef(location.state?.focusUnitListingId
    ? { id: location.state.focusUnitListingId, tab: location.state.focusTab || 'details', field: location.state.focusField || null }
    : null);
  useEffect(() => {
    const req = focusRequestRef.current;
    if (!req || !units.some(u => u.id === req.id)) return;
    focusRequestRef.current = null;          // one-shot
    openUnit(req.id, req.tab);
    if (req.field) {
      setTimeout(() => {
        const el = document.getElementById('un-multi-security-deposit');
        if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      }, 150);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  const updateUnit = (unitListingId, patch) => {
    setUnits(prev => prev.map(u => (u.id === unitListingId ? { ...u, ...patch } : u)));
  };
  const updateUnitTerms = (unitListingId, patch) => {
    setUnits(prev => prev.map(u => (
      u.id === unitListingId ? { ...u, rentalTerms: { ...u.rentalTerms, ...patch } } : u
    )));
  };
  // Session 54 fix — Photos tab selection handlers. Toggling a photo keeps
  // `photoCount` (used by the tab label, the Ready threshold, and the Unit
  // Matrix row) in sync in the same update rather than needing a second
  // effect to recompute it. If the removed photo was the cover, falls back
  // to the next still-selected one (or null if none remain).
  const toggleUnitPhoto = (unitListingId, galleryId) => {
    setUnits(prev => prev.map(u => {
      if (u.id !== unitListingId) return u;
      const nowSelected = u.selectedPhotoIds.includes(galleryId)
        ? u.selectedPhotoIds.filter(id => id !== galleryId)
        : [...u.selectedPhotoIds, galleryId];
      const coverPhotoId = nowSelected.includes(u.coverPhotoId) ? u.coverPhotoId : (nowSelected[0] ?? null);
      return { ...u, selectedPhotoIds: nowSelected, coverPhotoId, photoCount: nowSelected.length };
    }));
  };
  const setUnitCoverPhoto = (unitListingId, galleryId) => {
    setUnits(prev => prev.map(u => (u.id === unitListingId ? { ...u, coverPhotoId: galleryId } : u)));
  };
  const toggleRowSelected = (unitListingId) => {
    setSelectedRowIds(prev => prev.includes(unitListingId) ? prev.filter(id => id !== unitListingId) : [...prev, unitListingId]);
  };

  // Session 45 continuation — immediate, permanent removal from this DRAFT
  // group (as opposed to unchecking, which is reversible until Publish).
  // Backend guards this to DRAFT + grouped listings only (listings/views.py's
  // ListingRetrieveUpdateView.perform_destroy) and recomputes the unit's
  // readiness on delete, so it's genuinely List Ready again and reappears in
  // Add Units — has_active_listing flips back to false once the row's gone.
  //
  // The confirmation itself is an in-app modal (pendingRemoval below), not
  // window.confirm() — a browser-native "localhost:3000 says" dialog looks
  // like a bug report, not part of the product.
  const requestRemoveUnit = (row) => {
    if (removingId) return;
    setPendingRemoval(row);
  };
  const cancelRemoveUnit = () => setPendingRemoval(null);
  const confirmRemoveUnit = async () => {
    const row = pendingRemoval;
    if (!row) return;
    setPendingRemoval(null);
    setRemoveError('');
    setRemovingId(row.id);
    try {
      await deleteUnitListing(row.id);
      setUnits(prev => prev.filter(u => u.id !== row.id));
      setSelectedRowIds(prev => prev.filter(id => id !== row.id));
      if (activeUnitId === row.id) setActiveUnitId(null);
    } catch (e) {
      setRemoveError(e.message || `Could not remove ${row.unitName} from this group.`);
    } finally {
      setRemovingId(null);
    }
  };

  // ── Common Listing Details — real group-level save (description + amenities) ──
  const persistCommon = async () => {
    await patchPropertyListing(propertyListingId, { description: common.description });
    const catalog = await getAmenityCatalog('PROPERTY');
    const selectedAmenityIds = catalog
      .filter(a => common.amenities.some(name => name.toLowerCase() === (a.name || '').toLowerCase()))
      .map(a => a.id);
    await savePropertyListingAmenities(propertyListingId, { category: 'PROPERTY', amenityIds: selectedAmenityIds });
  };

  const addAmenity = (v) => {
    const name = v.trim();
    if (!name || common.amenities.some(a => a.toLowerCase() === name.toLowerCase())) {
      setCommon(c => ({ ...c, amenityDraft: '' }));
      return;
    }
    setCommon(c => ({ ...c, amenities: [...c.amenities, name], amenityDraft: '' }));
  };
  const removeAmenity = (name) => setCommon(c => ({ ...c, amenities: c.amenities.filter(a => a !== name) }));

  // ── Per-unit persistence — mirrors ListingStep2_Unit.jsx's persist() ─────
  const persistUnitRow = async (row) => {
    await patchUnit(propertyId, row.unitId, { floor_plan_name: row.floorPlanName });
    await patchRentalTerms(row.id, termsToBackend(row.rentalTerms));
    await patchListing(row.id, {
      description: row.description,
      available_date: row.availableDate || null,
      video_url: row.videoUrl || '',
    });
    // Session 54 fix: the Photos tab's include/exclude + cover selection
    // previously had nowhere to save to — this listing's real ListingMedia
    // set (GET/POST /listings/<id>/media/) was never called from this file
    // at all. video_url above covers the video slot (ListingMedia's PHOTO
    // bulk-replace endpoint rejects/ignores non-photo items per its own
    // docstring), this covers photos + cover.
    await saveListingMedia(row.id, {
      galleryItemIds: row.selectedPhotoIds,
      coverId: row.coverPhotoId,
    });
  };

  // Session 55 fix — Continue/Save & Exit/Back previously only persisted
  // the Common Listing Details (persistCommon), never each unit's row. A
  // unit's photo selection, floor plan name, description, available date
  // and video default to sensible values the moment it's loaded
  // (loadUnitRow — e.g. every gallery photo auto-selected) but those
  // defaults only ever reached the backend if the PM/Org PM user happened
  // to open "Edit Unit Specifics" and click Save Changes for that specific
  // unit. Anyone who just reviewed the Unit Matrix and moved on left every
  // unit's real ListingMedia/floor-plan/description empty — which is
  // exactly why Step 4's Photos/Floor Plans rows read 0/Not Set even though
  // the Unit Matrix itself showed real photo counts (those counts are the
  // *local* selection, not what's actually been saved). Now every
  // navigation action below saves every unit's current row alongside the
  // common details, so what Step 4 reads back always matches what Step 2
  // displayed.
  const persistAllUnits = async () => {
    await Promise.all(units.map(persistUnitRow));
  };

  const handleSaveUnit = async () => {
    if (!activeUnit || saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await persistUnitRow(activeUnit);
      setActiveUnitId(null);
    } catch (e) {
      setSaveError(e.message || 'Could not save this unit.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelUnit = async () => {
    if (!activeUnit) return;
    // Revert local edits by re-loading this row's saved state from the backend.
    try {
      const summary = (group?.unit_listings || []).find(s => s.id === activeUnit.id);
      const fresh = await loadUnitRow(propertyId, summary || { id: activeUnit.id, unit: activeUnit.unitId, status: activeUnit.status });
      setUnits(prev => prev.map(u => (u.id === activeUnit.id ? { ...fresh, internalNotes: u.internalNotes } : u)));
    } catch {
      // If the re-fetch fails, just close the panel — the next full reload will resync.
    }
    setActiveUnitId(null);
  };

  // ── Add Units ─────────────────────────────────────────────────────────────
  const openAddUnits = async () => {
    setAddUnitsError('');
    setPickedUnitIds([]);
    setAddingUnits(true);
    try {
      const all = await getPropertyUnits(propertyId);
      const existingUnitIds = new Set(units.map(u => u.unitId));
      // Session 44 continuation — exclude units already in THIS group
      // (existingUnitIds, as before) AND units that already have their own
      // active listing elsewhere (has_active_listing, from the backend —
      // properties/serializers.py's UnitListSerializer). Without the second
      // check, a unit already listed individually (or in another group)
      // still showed up here as addable, which doesn't make sense — a unit
      // can't be part of two listings at once. Reported during testing.
      setAvailableUnits((all || []).filter(u => !existingUnitIds.has(u.id) && !u.has_active_listing));
    } catch (e) {
      setAddUnitsError(e.message || 'Could not load this property\'s units.');
    }
  };
  const togglePickedUnit = (unitId) => {
    setPickedUnitIds(prev => prev.includes(unitId) ? prev.filter(id => id !== unitId) : [...prev, unitId]);
  };
  const confirmAddUnits = async () => {
    if (!pickedUnitIds.length || addUnitsBusy) return;
    setAddUnitsBusy(true);
    setAddUnitsError('');
    try {
      const created = await Promise.all(pickedUnitIds.map(unitId => createUnitListing({
        unit: unitId,
        listing_type: group?.listing_type || 'RENT',
        property_listing: Number(propertyListingId),
      })));
      const newRows = await Promise.all(created.map(c => loadUnitRow(propertyId, { id: c.id, unit: c.unit, status: c.status })));
      setUnits(prev => [...prev, ...newRows]);
      setSelectedRowIds(prev => [...prev, ...newRows.map(r => r.id)]);
      setAddingUnits(false);
    } catch (e) {
      setAddUnitsError(e.message || 'Could not add the selected unit(s).');
    } finally {
      setAddUnitsBusy(false);
    }
  };

  const readyCount = units.filter(u => unitReadiness(u) === 'ready').length;

  const handleBack = async () => {
    if (saving) return;
    setSaveError('');
    setSaving(true);
    try {
      await Promise.all([persistCommon(), persistAllUnits()]);
      navigate(`/pm-portal/properties/${propertyId}/list-multi/step-1`, { state: { propertyListingId } });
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
      await Promise.all([persistCommon(), persistAllUnits()]);
      navigate(`/pm-portal/properties/${propertyId}`);
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = async () => {
    if (saving || selectedRowIds.length === 0) return;
    setSaveError('');
    setSaving(true);
    try {
      await Promise.all([persistCommon(), persistAllUnits()]);
      // Carry the checked/unchecked set forward — Step 3 relays it
      // untouched, and Step 4 uses it right before Publish to drop any
      // unit that's still unchecked at that point (Session 45
      // continuation). Unchecking here does NOT delete anything yet.
      navigate(`/pm-portal/properties/${propertyId}/list-multi/step-3`, {
        state: { propertyListingId, includedUnitListingIds: selectedRowIds },
      });
    } catch (e) {
      setSaveError(e.message || 'Could not save this listing.');
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <PMWizardPage
      propertyName={property?.property_name || 'Property'}
      unitLabel="List Multiple Units"
      title="List Multiple Units"
      subtitle="Configure shared listing details and manage unit-specific pricing and availability."
      current={2}
      steps={MULTI_STEPS}
    >
      {children}
    </PMWizardPage>
  );

  if (loading) {
    return shell(<div style={WZ.stateBox}>Loading listing group…</div>);
  }
  if (loadError || !group) {
    return shell(
      <div style={WZ.stateBox}>
        <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {loadError || 'This listing group could not be loaded.'}</div>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, marginTop: SP2.md }} onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  const terms = activeUnit?.rentalTerms;
  const setTerm = (patch) => updateUnitTerms(activeUnit.id, patch);
  const termField = (label, key, extra) => (
    <FormField label={label}><Field label={label} value={terms[key]} onChange={v => setTerm({ [key]: v })} {...extra} /></FormField>
  );
  const termSelect = (label, value, options, onChange) => (
    <FormField label={label}><SelectField label={label} options={options} value={value} onChange={v => onChange(v ?? '')} /></FormField>
  );
  const yesNo = (label, key) => (
    <div>
      <span style={WZ.group}>{label}</span>
      <div style={WZ.radios} role="radiogroup" aria-label={label}>
        <RadioPill label="Yes" on={terms[key]} onClick={() => setTerm({ [key]: true })} />
        <RadioPill label="No" on={!terms[key]} onClick={() => setTerm({ [key]: false })} />
      </div>
    </div>
  );
  const updateOtherFee = (idx, field, value) =>
    setTerm({ otherFees: terms.otherFees.map((f, i) => (i === idx ? { ...f, [field]: value } : f)) });

  // width = what the column holds + one equal gap, so the space between columns is even; actions hug the right
  const columns = [
    { key: 'pick', label: '', render: u => <Checkbox checked={selectedRowIds.includes(u.id)} onChange={() => toggleRowSelected(u.id)} /> },
    { key: 'unit', label: 'Unit', width: 0.61, type: 'primary', fit: true, render: u => u.unitName.replace(/^Unit\s+/i, '') },
    { key: 'beds', label: 'Beds / baths', width: 1.27, type: 'secondary', fit: true, render: u => u.bedsBaths },
    { key: 'rent', label: 'Rent' /* (override) */, width: 0.65, fit: true, render: u => (activeUnitId === u.id
      ? <input className="un2-focus-ring" style={S.cellInput} value={u.rentalTerms.monthlyRent} onChange={e => updateUnitTerms(u.id, { monthlyRent: e.target.value })} aria-label="Rent" />
      : `$${Number(u.rentalTerms.monthlyRent || 0).toLocaleString()}`) },
    { key: 'date', label: 'Available', width: 1, type: 'secondary', fit: true, render: u => (activeUnitId === u.id
      ? <input type="date" className="un2-focus-ring" style={S.dateInput} value={u.availableDate} onChange={e => updateUnit(u.id, { availableDate: e.target.value })} aria-label="Available date" />
      : (u.availableDate || '—')) },
    { key: 'photos', label: 'Photos', width: 0.85, type: 'secondary', fit: true, render: u => (
      <>{u.photoCount}{u.photoCount < MIN_REQUIRED_PHOTOS && <span style={S.low}> (min {MIN_REQUIRED_PHOTOS})</span>}</>
    ) },
    { key: 'common', label: 'Common desc', width: 1.42, fit: true, render: u => (
      <Checkbox checked={!u.description} onChange={() => updateUnit(u.id, { description: u.description ? '' : common.description })} />
    ) },
    { key: 'status', label: 'Status', width: 0.86, type: 'status', fit: true, render: u => {
      const r = activeUnitId === u.id ? 'editing' : unitReadiness(u);
      return <span style={S.status(READINESS_TONE[r])}><span style={UI2.statusDot(READINESS_TONE[r])} />{READINESS_LABEL[r]}</span>;
    } },
    { key: 'actions', label: 'Actions', width: 0.01, align: 'right', render: u => (
      <span style={S.rowActions}>
        {activeUnitId === u.id ? (
          <>
            <button type="button" style={S.rowIcon(TONES2.primary)} onClick={handleSaveUnit} title="Save changes" aria-label="Save changes"><i className="ti ti-check" aria-hidden="true" /></button>
            <button type="button" style={S.rowIcon(TONES2.neutral)} onClick={handleCancelUnit} title="Discard changes" aria-label="Discard changes"><i className="ti ti-x" aria-hidden="true" /></button>
          </>
        ) : (
          <>
            <button type="button" style={S.rowIcon(TONES2.primary)} onClick={() => openUnit(u.id)} title="Edit specifics" aria-label="Edit specifics"><i className="ti ti-pencil" aria-hidden="true" /></button>
            <button type="button" style={{ ...S.rowIcon(TONES2.error), ...(removingId ? S.soon : {}) }} onClick={() => requestRemoveUnit(u)}
              title={removingId === u.id ? 'Removing…' : 'Remove this unit from the group'} aria-label="Remove unit"><i className="ti ti-trash" aria-hidden="true" /></button>
          </>
        )}
      </span>
    ) },
  ];

  return shell(
    <>
      <Grid layout="steps">

        {/* ── LEFT NAVIGATION RAIL ─────────────────────────────────────── */}
        <nav style={S.rail} aria-label="Navigation">
          <span style={S.railLabel}>Navigation</span>
          <button type="button" style={S.railItem(!activeUnitId)} onClick={() => scrollTo(commonRef)}>
            <i className="ti ti-file-text" style={S.railIcon} aria-hidden="true" /><span style={S.railName}>Common Listing Info</span>
          </button>

          <span style={S.railLabel}>Unit Specific</span>
          {units.map(u => {
            const readiness = activeUnitId === u.id ? 'editing' : unitReadiness(u);
            return (
              <button key={u.id} type="button" style={S.railItem(activeUnitId === u.id)} onClick={() => openUnit(u.id)}>
                <i className="ti ti-building" style={S.railIcon} aria-hidden="true" />
                <span style={S.railName}>{u.unitName}</span>
                <span style={S.railState(READINESS_TONE[readiness])}><span style={UI2.statusDot(READINESS_TONE[readiness])} />{READINESS_LABEL[readiness]}</span>
              </button>
            );
          })}

          <div style={WZ.rule} />
          <button type="button" style={S.railItem(false)} onClick={() => scrollTo(previewRef)}>
            <i className="ti ti-eye" style={S.railIcon} aria-hidden="true" /><span style={S.railName}>Preview All Listings</span>
          </button>
        </nav>

        {/* ── MAIN COLUMN ──────────────────────────────────────────────── */}
        <div style={S.main}>

          {/* Common Listing Details */}
          <div ref={commonRef} style={S.anchor}>
            <SectionCard
              title="Common Listing Details"
              subtitle="Shared by every unit in this listing."
              pattern={false}
              decoration={<CornerArt />}
              action={(
                <div style={S.actions}>
                  <button type="button" style={{ ...S.soft, ...S.soon }} title="Not wired yet — coming soon">
                    <i className="ti ti-copy" style={UI2.btnIcon} aria-hidden="true" /> Add Bulk Items
                  </button>
                  <button type="button" className="un2-btn" style={S.brand} onClick={persistCommon} title="Save the shared description + amenities now">
                    <i className="ti ti-check" style={UI2.btnIcon} aria-hidden="true" /> Apply Change
                  </button>
                </div>
              )}
            >
              <Grid layout="two" as="div" style={{ ...WZ.fields, ...WZ.body }}>
                <FormField full label="Listing Description (Shared)" action={<AiAssist />}>
                  <textarea className="un2-focus-ring" style={FIELD2.textarea} value={common.description}
                    onChange={e => setCommon(c => ({ ...c, description: e.target.value }))} aria-label="Shared listing description" />
                </FormField>
                <FormField label="Highlights & Amenities" action={<AiAssist />}>
                  <ChipInput
                    items={common.amenities}
                    draft={common.amenityDraft}
                    onDraft={v => setCommon(c => ({ ...c, amenityDraft: v }))}
                    onAdd={() => addAmenity(common.amenityDraft)}
                    onRemove={i => removeAmenity(common.amenities[i])}
                    placeholder="Add amenity…"
                    label="Add amenity"
                  />
                  <p style={WZ.hint}>Amenity names are matched against the UN Reference catalog when saved — a name that doesn't match anything in the catalog won't be saved.</p>
                </FormField>
                <div style={UI2.stack(SP2.lg)}>
                  <FormField label="Standard Lease Terms" action={<AiAssist />}>
                    <SelectField label="Standard lease terms" options={leaseTermOptions} value={common.leaseTermMonths} onChange={v => setCommon(c => ({ ...c, leaseTermMonths: v ?? '' }))} />
                    <p style={WZ.hint}>Used to pre-fill newly added units below — no shared backend field exists for lease terms (each unit's terms are its own).</p>
                  </FormField>
                  <FormField label="Application Fee" action={<AiAssist />}>
                    <Field label="Application fee" value={common.applicationFee} onChange={v => setCommon(c => ({ ...c, applicationFee: v }))} placeholder="$50 per applicant" />
                  </FormField>
                </div>
              </Grid>
            </SectionCard>
          </div>

          {/* Unit Matrix */}
          <div ref={matrixRef} style={S.anchor}>
            <SectionCard
              title={`Unit Matrix (${units.length} units)`}
              subtitle="Configure individual unit specifics below"
              pattern={false}
              action={(
                <div style={S.actions}>
                  <button type="button" style={{ ...S.soft, ...S.soon }} title="Not wired yet — coming soon">
                    <i className="ti ti-filter" style={UI2.btnIcon} aria-hidden="true" /> Filter
                  </button>
                  <button type="button" className="un2-btn" style={S.brand} onClick={openAddUnits}>
                    <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" /> Add Units
                  </button>
                </div>
              )}
            >
              <div style={WZ.body}>
                {addingUnits && (
                  <div style={S.addPanel}>
                    <div style={S.addHead}>
                      <span style={WZ.strong}>Add Units to This Group</span>
                      <button type="button" style={S.iconBtn(C2.textSecondary)} onClick={() => setAddingUnits(false)} aria-label="Close"><i className="ti ti-x" aria-hidden="true" /></button>
                    </div>
                    {availableUnits.length === 0 ? (
                      <p style={WZ.hint}>Every unit on this property is already part of this listing group.</p>
                    ) : (
                      availableUnits.map(u => (
                        <Checkbox key={u.id} checked={pickedUnitIds.includes(u.id)} onChange={() => togglePickedUnit(u.id)}
                          label={`Unit ${u.unit_number} — ${u.total_rooms ?? '—'} bd / ${u.total_baths ?? '—'} ba, ${u.status}`} />
                      ))
                    )}
                    {addUnitsError && <span style={S.error}>{addUnitsError}</span>}
                    <div>
                      <button type="button" className="un2-btn" style={{ ...S.brand, ...(!pickedUnitIds.length || addUnitsBusy ? S.soon : {}) }}
                        onClick={confirmAddUnits} disabled={!pickedUnitIds.length || addUnitsBusy}>
                        {addUnitsBusy ? 'Adding…' : `Add ${pickedUnitIds.length || ''} Unit(s)`}
                      </button>
                    </div>
                  </div>
                )}
                <DataTable
                  size="sm"
                  columns={columns}
                  rows={units}
                  rowKey={u => u.id}
                  empty={<div style={UI2.emptyInline}>No units in this group yet — use Add Units above.</div>}
                />
              </div>
            </SectionCard>
          </div>

          {/* Inline Edit Unit Specifics */}
          {activeUnit && (
            <div ref={specRef} style={S.anchor}>
              <SectionCard
                title={`Edit ${activeUnit.unitName} Specifics`}
                subtitle={`Overrides common property values for ${activeUnit.unitName} only.`}
                pattern={false}
                action={(
                  <div style={S.actions}>
                    <button type="button" className="un2-btn" style={S.soft} onClick={handleCancelUnit}>Cancel</button>
                    <button type="button" className="un2-btn" style={S.brand} onClick={handleSaveUnit} disabled={saving}>
                      {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                )}
              >
                <div style={WZ.body}>
                  {saveError && <p style={S.error}>{saveError}</p>}
                  <div style={S.tabs}>
                    <TabBar
                      variant="underline"
                      value={activeTab}
                      onChange={setActiveTab}
                      tabs={[
                        { id: 'details', label: 'Unit Details' },
                        { id: 'photos', label: `Photos (${activeUnit.selectedPhotoIds.length})` },
                        { id: 'fees', label: 'Fees & Policies' },
                      ]}
                    />
                  </div>

                  {activeTab === 'details' && (
                    <Grid layout="two" as="div" style={WZ.fields}>
                      {termField('Monthly Rent ($)', 'monthlyRent')}
                      <FormField label="Available Date">
                        <Field type="date" label="Available date" value={activeUnit.availableDate} onChange={v => updateUnit(activeUnit.id, { availableDate: v })} />
                      </FormField>
                      <FormField full label="Description Override (Optional)">
                        <textarea className="un2-focus-ring" style={FIELD2.textarea} value={activeUnit.description}
                          onChange={e => updateUnit(activeUnit.id, { description: e.target.value })}
                          placeholder="Leave blank to use the shared listing description above" aria-label="Description override" />
                      </FormField>
                      <FormField label="Floor Plan Name">
                        <Field label="Floor plan name" value={activeUnit.floorPlanName} onChange={v => updateUnit(activeUnit.id, { floorPlanName: v })} />
                        <p style={WZ.hint}>Saved on the Unit record, not the listing — same field the single-unit flow's Step 2 uses.</p>
                      </FormField>
                      <FormField label="Internal Notes">
                        <Field label="Internal notes" value={activeUnit.internalNotes} onChange={v => updateUnit(activeUnit.id, { internalNotes: v })} />
                        <p style={WZ.hint}>Not saved yet — no backend field exists for internal notes.</p>
                      </FormField>
                    </Grid>
                  )}

                  {activeTab === 'photos' && (
                    <>
                      {/* the unit's real gallery: click = include / exclude on THIS listing · star = cover photo · one video */}
                      <FormField label="Unit Images & Videos" action={<AiAssist />} />
                      {activeUnit.galleryImages.length === 0 && activeUnit.galleryVideos.length === 0 && !activeUnit.floorPlanUrl ? (
                        <p style={WZ.hint}>
                          This unit has no photos, videos, or floor plan yet. Add them from the unit's own
                          Gallery tab (Properties → this unit → Edit → Gallery), then come back here to choose
                          which ones appear on this listing.
                        </p>
                      ) : (
                        <>
                          {activeUnit.galleryImages.length > 0 && (
                            <>
                              <p style={WZ.hint}>Click a photo to include/exclude it on this listing. The star sets the cover photo.</p>
                              <Grid layout="four" as="div" style={{ ...WZ.tiles, ...WZ.body }}>
                                {activeUnit.galleryImages.map(img => {
                                  const on = activeUnit.selectedPhotoIds.includes(img.id);
                                  const cover = activeUnit.coverPhotoId === img.id;
                                  return (
                                    <div key={img.id} style={S.photoWrap}>
                                      <button type="button" style={WZ.photoTile(on, img.file_url)} onClick={() => toggleUnitPhoto(activeUnit.id, img.id)}
                                        role="checkbox" aria-checked={on} aria-label="Include this photo"
                                        title={on ? 'Click to remove from this listing' : 'Click to include on this listing'}>
                                        {on && <span style={WZ.photoCheck}><i className="ti ti-check" aria-hidden="true" /></span>}
                                      </button>
                                      {on && (
                                        <button type="button" style={S.star(cover)} onClick={() => setUnitCoverPhoto(activeUnit.id, img.id)}
                                          title={cover ? 'Cover photo' : 'Set as cover photo'} aria-label={cover ? 'Cover photo' : 'Set as cover photo'}>
                                          <i className="ti ti-star" aria-hidden="true" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                                <div style={{ ...WZ.upload, opacity: 1 }} title="Uploading a new photo here isn't available yet — add it from the unit's own Gallery tab" aria-disabled="true">
                                  <i className="ti ti-plus" style={UI2.addTileIcon} aria-hidden="true" />Add More
                                </div>
                              </Grid>
                            </>
                          )}

                          {activeUnit.galleryVideos.length > 0 && (
                            <div style={S.gap}>
                              <p style={WZ.hint}>Video — only one can be used on this listing.</p>
                              <Grid layout="four" as="div" style={{ ...WZ.tiles, ...WZ.body }}>
                                {activeUnit.galleryVideos.map(v => {
                                  const on = activeUnit.videoUrl === v.file_url;
                                  return (
                                    <button key={v.id} type="button" style={{ ...WZ.video, ...S.videoTile }}
                                      onClick={() => updateUnit(activeUnit.id, { videoUrl: on ? '' : v.file_url })}
                                      role="checkbox" aria-checked={on} aria-label="Use this video"
                                      title={on ? 'Click to remove from this listing' : 'Click to use on this listing'}>
                                      <video src={v.file_url} muted style={S.videoEl} />
                                      <i className="ti ti-player-play-filled" style={S.videoPlay} aria-hidden="true" />
                                      {on && <span style={WZ.photoCheck}><i className="ti ti-check" aria-hidden="true" /></span>}
                                    </button>
                                  );
                                })}
                              </Grid>
                            </div>
                          )}

                          {activeUnit.floorPlanUrl && (
                            <div style={S.gap}>
                              <span style={WZ.group}>Floor plan</span>
                              <Grid layout="four" as="div" style={WZ.tiles}>
                                <div style={{ ...WZ.plan, backgroundImage: `url(${activeUnit.floorPlanUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                              </Grid>
                              <p style={WZ.hint}>Managed from the unit's own Gallery tab — shown here for reference.</p>
                            </div>
                          )}
                        </>
                      )}
                      {activeUnit.selectedPhotoIds.length < MIN_REQUIRED_PHOTOS && (
                        <p style={S.error}>
                          Include {MIN_REQUIRED_PHOTOS - activeUnit.selectedPhotoIds.length} more photo(s) to mark this unit Ready.
                        </p>
                      )}
                    </>
                  )}

                  {activeTab === 'fees' && (
                    <>
                      <Grid layout="two" as="div" style={WZ.fields}>
                        {termField('Monthly Rent ($)', 'monthlyRent')}
                        {termField('Security Deposit ($)', 'securityDeposit', { id: 'un-multi-security-deposit' })}
                        {termSelect('Lease Term (Months)', terms.leaseTermMonths, leaseTermOptions, v => setTerm({ leaseTermMonths: v }))}
                        {termField('Application Fee ($)', 'applicationFee')}
                      </Grid>

                      <div style={WZ.rule} />

                      <span style={WZ.group}>Pet Policy</span>
                      <div style={WZ.radios} role="radiogroup" aria-label="Pet policy">
                        <RadioPill label="Allowed" on={terms.petPolicy === 'ALLOWED'} onClick={() => setTerm({ petPolicy: 'ALLOWED' })} />
                        <RadioPill label="Not Allowed" on={terms.petPolicy === 'NOT_ALLOWED'} onClick={() => setTerm({ petPolicy: 'NOT_ALLOWED' })} />
                      </div>
                      <Grid layout="two" as="div" style={{ ...WZ.fields, ...WZ.body }}>
                        {termField('Pet Deposit ($)', 'petDeposit')}
                        {termField('Pet Rent ($ / Month)', 'petRent')}
                      </Grid>

                      <div style={WZ.rule} />

                      <div style={UI2.stack(SP2.lg)}>
                        <div>
                          <span style={WZ.group}>Utilities Included in Rent</span>
                          <div style={WZ.checks}>
                            {UTILITY_KEYS.map(u => (
                              <Checkbox key={u.key} label={u.label} checked={!!terms.utilitiesIncluded[u.key]}
                                onChange={() => setTerm({ utilitiesIncluded: { ...terms.utilitiesIncluded, [u.key]: !terms.utilitiesIncluded[u.key] } })} />
                            ))}
                          </div>
                        </div>
                        <div>
                          <span style={WZ.group}>Smoking Policy</span>
                          <Checkbox label="Smoking Allowed" checked={terms.smokingAllowed} onChange={() => setTerm({ smokingAllowed: !terms.smokingAllowed })} />
                        </div>
                      </div>

                      <div style={WZ.rule} />

                      <div style={UI2.stack(SP2.lg)}>
                        {yesNo('Parking Fees', 'parkingFeeEnabled')}
                        {terms.parkingFeeEnabled && (
                          <Grid layout="two" as="div" style={WZ.fields}>
                            {termSelect('Parking Items', terms.parkingFeeType, parkingFeeTypeOptions, v => setTerm({ parkingFeeType: v }))}
                            {termField('Amount ($)', 'parkingFeeAmount')}
                          </Grid>
                        )}
                        {yesNo('Other Fees', 'otherFeesEnabled')}
                        {terms.otherFeesEnabled && (
                          <>
                            {terms.otherFees.map((fee, idx) => (
                              <Grid key={idx} layout="two" as="div" style={WZ.fields}>
                                {termSelect('Other Items', fee.type, otherFeeTypeOptions, v => updateOtherFee(idx, 'type', v))}
                                <FormField label="Amount ($)"><Field label="Other fee amount" value={fee.amount} onChange={v => updateOtherFee(idx, 'amount', v)} /></FormField>
                              </Grid>
                            ))}
                            <div>
                              <TextLink arrow={false} onClick={() => setTerm({ otherFees: [...terms.otherFees, { type: '', amount: '' }] })}>+ Add Fees</TextLink>
                            </div>
                          </>
                        )}
                      </div>

                      <div style={WZ.rule} />

                      <Grid layout="two" as="div" style={WZ.fields}>
                        {termField('Rent Concession', 'rentConcession', { placeholder: 'e.g. 1 Month Free on 13 Month Lease' })}
                        {termField('Concession Amount ($)', 'concessionAmount')}
                      </Grid>
                    </>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {/* Preview All Listings */}
          <div ref={previewRef} style={S.anchor}>
            <h3 style={S.previewHead}>Preview All Listings</h3>
            {units.length === 0 ? (
              <div style={UI2.emptyInline}>Add units above to preview their listings here.</div>
            ) : (
              <Grid layout="four" as="div">
                {units.map(u => {
                  // arrows cycle this unit's selected photos (cover shown first on load)
                  const previewPhotos = previewPhotosFor(u);
                  const idx = previewPhotos.length ? (previewIdxByUnit[u.id] || 0) % previewPhotos.length : 0;
                  const coverImg = previewPhotos.length
                    ? previewPhotos[idx]
                    : (u.galleryImages.find(g => g.id === u.coverPhotoId) || u.galleryImages[0]);
                  return (
                    <article key={u.id} style={S.preview}>
                      <div style={S.pvTop}>
                        <span style={S.pvName}>{u.unitName}</span>
                        <span style={S.pvSpecs}>{u.bedsBaths} · ${Number(u.rentalTerms.monthlyRent || 0).toLocaleString()}</span>
                      </div>
                      <div style={S.pvPhoto}>
                        {coverImg && <img src={coverImg.file_url} alt={u.unitName} style={S.pvImg} />}
                        {previewPhotos.length > 1 && (
                          <>
                            <button type="button" style={S.pvArrow('left')} title="Previous photo" aria-label="Previous photo" onClick={() => cyclePreview(u.id, -1, previewPhotos.length)}><i className="ti ti-chevron-left" aria-hidden="true" /></button>
                            <button type="button" style={S.pvArrow('right')} title="Next photo" aria-label="Next photo" onClick={() => cyclePreview(u.id, 1, previewPhotos.length)}><i className="ti ti-chevron-right" aria-hidden="true" /></button>
                          </>
                        )}
                      </div>
                      <p style={S.pvDesc}>{u.description || common.description}</p>
                    </article>
                  );
                })}
              </Grid>
            )}
          </div>
        </div>
      </Grid>

      <WizardFooter
        left={`${readyCount} of ${units.length} units ready`}
        note={saveError || removeError || (selectedRowIds.length === 0 ? 'Check at least one unit to continue.' : undefined)}
        onBack={handleBack}
        onSaveExit={handleSaveExit}
        onContinue={handleContinue}
        continueLabel="Continue to Promote"
        busy={saving}
        continueDisabled={selectedRowIds.length === 0}
      />

      {/* Remove-unit confirmation */}
      {pendingRemoval && (
        <PanelModal
          compact
          layout="photo"
          icon="ti-trash"
          title={`Remove ${pendingRemoval.unitName} from this listing group?`}
          subtitle={'It will not be published with this group, and returns to List Ready — you can add it back later via "Add Units".'}
          onClose={cancelRemoveUnit}
          footer={(
            <>
              <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={cancelRemoveUnit}>Cancel</button>
              <button type="button" className="un2-btn" style={UI2.btn.danger} onClick={confirmRemoveUnit}>Remove Unit</button>
            </>
          )}
        />
      )}
    </>
  );
}
