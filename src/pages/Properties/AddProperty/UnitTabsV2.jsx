// UnitTabsV2.jsx — Add Property · UNIT tab, Design System v2 look (PM personas; the Landlord route keeps v1 UnitTabs.jsx).
//
// LOOK ONLY: every state change, rule, text and handler is the v1 one from UnitTabs.jsx (same unit object, same keys, same
// onChange calls). The unit tabs are built from the SAME pieces as the redesigned Property tabs (AddPropertyV2.jsx) so both
// sides of the page look identical:
//   Unit/Home Info  = Basic tab layout   — <Grid wideLeft>: form cards (left) │ unit switcher · context · summary · floor plan · guide (right)
//                     Add / Edit Room pop-up = PanelModal (layout 'curve' — forms)
//   Amenities       = Amenities tab      — ChoiceCard picker (left) │ Selected Amenities (ChoiceTile) + About card (right)
//   Gallery         = Basic tab media    — photo / video tiles (UI2.photoTile, glass tags, round play) + dashed add tiles;
//                     viewer = PanelModal 'photo' (same as the property video player)
//   Ownership       = Ownership tab      — same rows, fields, form, equity ring + guide; + "same as property" step
//   Bank Account    = Bank Account tab   — list card │ account card (small Cancel · Save in the header), short descriptions
// Styles: only shared ones (UI2 / T2 / FIELD2 + the Property tab's ADD_S / AM / OW / BK), arranged — no own sizes or colours.

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Grid } from '../../../components/layout';
import {
  SectionCard, CornerArt, FormField, IconField, SelectField, ReadField, FIELD2, PanelModal, PanelSection, RadioPill, Switch,
  ChoiceCard, ChoiceTile, EmptyState, Checkbox, ProgressRing, ListRow, MetricBar, TabBar, DataTable,
} from '../../../components/ui';
import { C2, SP2, SZ2, UI2, TONES2, GSTOPS2, pad } from '../../../constants';
import {
  ADD_S as S, AM, OW, BK, ImageGallery, makePreviewUrl, OwnerFields, BankExisting, BankNew, OWNER_STATUS, BANK_MODES, BANK_STATUS, BANK_ICON_FIX,
} from './AddPropertyV2';
import {
  UNIT_TYPE_OPTIONS, UNIT_OWNERSHIP_TYPE_OPTIONS, LEASE_TYPE_OPTIONS, MANAGEMENT_MODEL_OPTIONS, ROOM_TYPE_OPTIONS, BATH_TYPE_OPTIONS,
  UNIT_SERVICES, UNIT_EXISTING_ACCOUNTS, UNIT_ACCOUNT_TYPE_OPTIONS, UNIT_ACCOUNT_CATEGORIES, MAX_UNIT_IMAGES, MAX_UNIT_VIDEOS,
  emptyUnitAccountState, emptyUnitReserveExtras,
} from './UnitTabs';

// v1 option lists start with a '' "Select…" row — SelectField shows the placeholder itself
const opts = list => list.filter(o => o.value);
const ROLE_OPTIONS = [
  { value: 'individual_owner', label: 'Individual Owner' },
  { value: 'co_owner',         label: 'Co-Owner' },
  { value: 'corporate',        label: 'Corporate / LLC' },
  { value: 'trust',            label: 'Trust' },
];

// ── Unit-only arrangement (shared styles only) ───────────────────────────────
const U = {
  req:       { color: C2.errorDark, marginLeft: SP2.xxs },               // = Basic tab required star
  // student housing switch row — the light tinted row of the Ownership step rows
  switchRow: { ...UI2.tintRow, background: C2.background, justifyContent: 'space-between' },
  switchText:{ ...UI2.stack(SP2.xxs), minWidth: 0 },
  addLink:   { ...UI2.btn.link, alignSelf: 'flex-start' },
  eye:       UI2.btn.icon(SZ2.control.sm),
  services:  { gap: SP2.md, paddingTop: SP2.md },
  // right column cards
  switcher:  { ...UI2.row(SP2.sm), paddingTop: SP2.md },
  grow:      { flex: 1, minWidth: 0 },
  kvList:    S.body,
  kvFoot:    { paddingTop: SP2.md },
  draft:     UI2.pill(TONES2.neutral),
  // room pop-up — bed rows: 4 fields + delete
  bedHead:   { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto', columnGap: SP2.sm, alignItems: 'center' },
  bedDel:    UI2.btn.rowIcon(TONES2.error),
  bedCount:  UI2.text.meta,
  secHead:   { ...UI2.rowBetween(SP2.md) },
  // gallery tiles
  tiles:     { gap: SP2.md, paddingTop: SP2.md },
  // videos (max 2): one under the other, SHARING the card height (flex) — the photo side + free space set it, so the two
  // rectangles never make the row taller than the photos and push the page buttons off screen (user 2026-12-03)
  vidList:   { ...UI2.stack(SP2.md), paddingTop: SP2.md, flex: 1 },
  vidWrap:   { ...S.slotWrap, flex: 1, minHeight: SZ2.thumb.h },
  vidTile:   S.video('100%'),
  vidAdd:    { ...UI2.addTile(false), flex: 1, height: 'auto', minHeight: SZ2.thumb.h },
  vidTags:   { ...S.videoTag, ...UI2.rowBetween(SP2.xs) },
  tile:      { ...UI2.photoTile, aspectRatio: '4 / 3', width: '100%', padding: 0, border: 'none', cursor: 'pointer', display: 'block' },
  addTile:   { ...UI2.addTile(false), aspectRatio: '4 / 3', height: 'auto' },
  addWide:   { ...OW.addTile, flex: 1, width: '100%', padding: pad(SP2.lg, SP2.xl) },   // empty card: full tile = Ownership "Add Stakeholder" (+ padding for the description); flex → fills the card
  // option C, both empty: the cards grow down to the page footer (no white gap under them) — row, cards and tiles stretch
  // no inner scroll (user 2026-12-03): the row grows down to the page buttons; tiles are sized so a full gallery still fits
  fillWrap:  { flex: 1, display: 'flex', flexDirection: 'column' },        // tab area: passes the page height down
  fillRow:   { flex: 1 },                                                  // the <Grid wideLeft> row (stays a grid — only grows; its cards stretch)
  fillCard:  { display: 'flex', flexDirection: 'column' },
  fillBody:  { ...S.body, flex: 1, display: 'flex', flexDirection: 'column' },
  addDesc:   { ...UI2.text.meta, color: C2.textSecondary, textAlign: 'center' },   // description line in the wide tile
  view:      { ...S.player, objectFit: 'contain' },
  viewWrap:  S.slotWrap,
  viewTag:   { ...S.galTags, justifyContent: 'center' },
  count:     UI2.pill(TONES2.primary),
};
// ── Photo previews: the SAME optimisation as the Property tab ──────────────────
// Camera photos are 3000–4000px; tiles show them ≈400px wide. Each picked file gets a small display copy (makePreviewUrl,
// max 1280px, decoded once) — the ORIGINAL file / URL in the unit is untouched and is still what gets uploaded.
// Copies are kept per file, freed when the file is gone or the tab is left. Returns file → copy URL (null while it's made).
function usePreviewCopies(files) {
  const cache = useRef(new Map());
  const alive = useRef(true);
  const [, redraw] = useState(0);
  useEffect(() => {
    const keep = new Set(files.filter(Boolean));
    cache.current.forEach((url, file) => { if (!keep.has(file)) { if (url) URL.revokeObjectURL(url); cache.current.delete(file); } });
    keep.forEach(file => {
      if (cache.current.has(file)) return;
      cache.current.set(file, null);
      makePreviewUrl(file).then(url => {
        if (alive.current && cache.current.has(file) && !cache.current.get(file)) { cache.current.set(file, url); redraw(n => n + 1); }
        else URL.revokeObjectURL(url);   // removed / tab left meanwhile / a copy already made
      });
    });
  });
  // mount → alive; leave → free every copy + forget them (React dev mounts twice: the 2nd mount must switch back on and remake them)
  useEffect(() => {
    alive.current = true;
    const map = cache.current;
    return () => { alive.current = false; map.forEach(u => u && URL.revokeObjectURL(u)); map.clear(); };
  }, []);
  return file => (file ? cache.current.get(file) || null : null);
}

const Label = ({ children, required }) => <>{children}{required && <span style={U.req}>*</span>}</>;

function TextIn({ value, onChange, placeholder, type = 'text', label, disabled }) {
  return (
    <input className="un2-focus-ring" type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      aria-label={label || placeholder} disabled={disabled} style={FIELD2.input} />
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// UNIT / HOME INFO — v1 UnitHomeInfoTab
// ═════════════════════════════════════════════════════════════════════════════
function RoomModal({ onSave, onCancel, existingRoom = null }) {
  const [room, setRoom] = useState(existingRoom || {
    roomNo: '', roomType: '', bedCount: '', bathroomCount: '',
    bathroomType: '', status: 'vacant',
  });
  const [beds, setBeds] = useState(existingRoom?.beds || []);
  const updRoom = patch => setRoom(r => ({ ...r, ...patch }));

  const maxBeds = parseInt(room.bedCount, 10) || 0;
  const canAddBed = beds.length < maxBeds && maxBeds > 0;
  const canSave = Boolean(room.roomNo && room.roomType);

  function addBed() {
    if (!canAddBed) return;
    setBeds(prev => [...prev, { id: Math.random().toString(36).slice(2), bedNumber: `B${prev.length + 1}`, status: 'vacant', rent_amount: '', security_deposit: '' }]);
  }
  function updateBed(id, patch) { setBeds(prev => prev.map(b => b.id === id ? { ...b, ...patch } : b)); }
  function removeBed(id)         { setBeds(prev => prev.filter(b => b.id !== id)); }
  function handleSave() {
    if (!room.roomNo || !room.roomType) return;
    onSave({ ...room, beds, id: existingRoom?.id || Math.random().toString(36).slice(2) });
  }

  return (
    <PanelModal layout="curve" title={existingRoom ? 'Edit Room' : 'Add Room'} subtitle="Room details and the beds in it" onClose={onCancel}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onCancel}>Cancel</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(canSave ? {} : { cursor: 'not-allowed' }) }} onClick={handleSave}
          aria-disabled={!canSave} title={canSave ? undefined : 'Enter the room number and type first'}>
          {existingRoom ? 'Update Room' : 'Add Room'}
        </button>
      </>}>
      <PanelSection title="Room Details">
        <Grid layout="two" as="div" style={S.fields}>
          <FormField label={<Label required>Room No.</Label>}>
            <TextIn value={room.roomNo} onChange={v => updRoom({ roomNo: v })} placeholder="e.g. A, 101" label="Room number" />
          </FormField>
          <FormField label={<Label required>Room Type</Label>}>
            <SelectField label="Room type" options={opts(ROOM_TYPE_OPTIONS)} value={room.roomType} onChange={v => updRoom({ roomType: v })} placeholder="Select type…" />
          </FormField>
          <FormField label="Bed Count">
            <TextIn type="number" value={room.bedCount} placeholder="0" label="Bed count" onChange={v => {
              updRoom({ bedCount: v });
              const max = parseInt(v, 10) || 0;
              if (beds.length > max) setBeds(prev => prev.slice(0, max));
            }} />
          </FormField>
          <FormField label="Bathroom Count">
            <TextIn type="number" value={room.bathroomCount} onChange={v => updRoom({ bathroomCount: v })} placeholder="0" label="Bathroom count" />
          </FormField>
          <FormField label="Bathroom Type">
            <SelectField label="Bathroom type" options={opts(BATH_TYPE_OPTIONS)} value={room.bathroomType} onChange={v => updRoom({ bathroomType: v })} placeholder="Select type…" />
          </FormField>
          <FormField label="Room Status">
            <ReadField value="Vacant (default)" />
          </FormField>
        </Grid>
      </PanelSection>

      <PanelSection>
        <div style={U.secHead}>
          <h4 style={UI2.popup.sectionTitle}>Bed Details</h4>
          <span style={U.bedCount}>{beds.length} of {maxBeds || '—'} beds added</span>
        </div>
        {maxBeds === 0 ? (
          <EmptyState icon="ti-bed" text="Enter a bed count in Room Details to add beds." />
        ) : (
          <>
            {beds.length > 0 && (
              <div style={U.bedHead}>
                {['Bed Number', 'Status', 'Rent/mo', 'Security Dep.'].map(h => <span key={h} style={UI2.capsLabel}>{h}</span>)}
                <span />
                {beds.map((bed, idx) => (
                  <React.Fragment key={bed.id}>
                    <TextIn value={bed.bedNumber} onChange={v => updateBed(bed.id, { bedNumber: v })} placeholder={`Bed ${idx + 1}`} label={`Bed ${idx + 1} number`} />
                    <ReadField value="Vacant" />
                    <IconField icon="ti-currency-dollar" type="number" value={bed.rent_amount || ''} placeholder="0.00" onChange={e => updateBed(bed.id, { rent_amount: e.target.value })} aria-label={`Bed ${idx + 1} rent per month`} />
                    <IconField icon="ti-currency-dollar" type="number" value={bed.security_deposit || ''} placeholder="0.00" onChange={e => updateBed(bed.id, { security_deposit: e.target.value })} aria-label={`Bed ${idx + 1} security deposit`} />
                    <button type="button" className="un2-btn" style={U.bedDel} onClick={() => removeBed(bed.id)} aria-label={`Remove bed ${idx + 1}`}><i className="ti ti-trash" aria-hidden="true" /></button>
                  </React.Fragment>
                ))}
              </div>
            )}
            <button type="button" style={{ ...U.addLink, ...(canAddBed ? {} : { cursor: 'not-allowed' }) }} onClick={addBed} aria-disabled={!canAddBed}>
              <i className="ti ti-plus" aria-hidden="true" />Add Bed
              {!canAddBed && beds.length > 0 && <span style={UI2.text.meta}>(limit reached)</span>}
            </button>
          </>
        )}
      </PanelSection>
    </PanelModal>
  );
}

const UNIT_GUIDE = [
  ['Studio', 'open plan, no separate bedroom'],
  ['1BR–4BR+', 'bedroom count'],
  ['Student room', 'per-room bed config'],
  ['Serviced', 'hotel-style amenities'],
  ['Commercial', 'non-residential use'],
];

function KvRows({ rows }) {
  return rows.map(([label, value], i) => (
    <div key={label} style={UI2.kvRow(i === 0)}><span>{label}</span><span style={UI2.kvVal}>{value}</span></div>
  ));
}

function UnitHomeInfoV2({ unit, onChange, propName, propType, units, activeUnitId, onSwitchUnit, onAddUnit, isLandlord = false }) {
  const upd = patch => onChange({ ...unit, ...patch });
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom]     = useState(null);

  function handleRoomSave(room) {
    if (editingRoom) upd({ rooms: unit.rooms.map(r => r.id === room.id ? room : r) });
    else upd({ rooms: [...unit.rooms, room] });
    setShowRoomModal(false);
    setEditingRoom(null);
  }
  function toggleService(id) {
    const next = new Set(unit.services);
    next.has(id) ? next.delete(id) : next.add(id);
    upd({ services: next });
  }

  const unitTypeLabel = opts(UNIT_TYPE_OPTIONS).find(o => o.value === unit.unitType)?.label || '—';
  const isAuto = unit.studentHousing && unit.rooms.length > 0;
  const totalRent = isAuto ? unit.rooms.reduce((s, r) => s + (r.beds || []).reduce((bs, b) => bs + (parseFloat(b.rent_amount) || 0), 0), 0) : 0;
  const totalSD   = isAuto ? unit.rooms.reduce((s, r) => s + (r.beds || []).reduce((bs, b) => bs + (parseFloat(b.security_deposit) || 0), 0), 0) : 0;
  // floor plan: same storage as v1 — floorPlanMain / floorPlanMainFile (slot 0) · floorPlanThumbs / floorPlanThumbFiles (slots 1–3);
  // several files picked at once fill the picked slot, then the empty ones (as the Property image gallery) — one onChange per action
  function setFloorPlanSlots(entries) {
    const prevs = [unit.floorPlanMain, ...unit.floorPlanThumbs];
    const files = [unit.floorPlanMainFile || null, ...(unit.floorPlanThumbFiles || [null, null, null])];
    entries.forEach(([slot, file]) => { prevs[slot] = file ? URL.createObjectURL(file) : null; files[slot] = file; });
    upd({ floorPlanMain: prevs[0], floorPlanMainFile: files[0], floorPlanThumbs: prevs.slice(1), floorPlanThumbFiles: files.slice(1) });
  }
  // actions keep one identity (they read the latest unit through a ref) → the memo gallery skips redraws while typing (as Property)
  const slotsRef = useRef(setFloorPlanSlots);
  slotsRef.current = setFloorPlanSlots;
  const heldRef = useRef([]);
  heldRef.current = [unit.floorPlanMain, ...unit.floorPlanThumbs];
  const floorPlanActions = useMemo(() => ({
    onImageFiles: (start, picked) => {
      const order = [start, ...[0, 1, 2, 3].filter(i => i !== start && !heldRef.current[i])];
      slotsRef.current(picked.slice(0, order.length).map((file, k) => [order[k], file]));
    },
    onImageRemove: slot => slotsRef.current([[slot, null]]),
  }), []);
  // display copies (small) for the gallery; a slot with no File (e.g. filled earlier without one) shows its own URL
  const fpFiles = [unit.floorPlanMainFile || null, ...(unit.floorPlanThumbFiles || [null, null, null])];
  const fpCopy = usePreviewCopies(fpFiles);
  const fpUrls = [unit.floorPlanMain, ...unit.floorPlanThumbs];
  const fpShow = fpUrls.map((url, i) => (url ? (fpFiles[i] ? fpCopy(fpFiles[i]) : url) : null));
  const fpKey = fpShow.join('|');
  const fpMain = fpShow[0];
  const fpThumbs = useMemo(() => fpKey.split('|').slice(1).map(u => u || null), [fpKey]);   // same array while nothing changed → memo holds

  return (
    <Grid layout="wideLeft" as="div">
      {/* ── LEFT: the unit form ── */}
      <div style={S.col}>
        <SectionCard title="Unit Basics" subtitle="Core details about this unit" pattern={false} decoration={<CornerArt />}>
          <Grid layout="two" as="div" style={{ ...S.fields, ...S.body }}>
            <FormField label={<Label required>Unit Number</Label>}>
              <TextIn value={unit.unitNumber} onChange={v => upd({ unitNumber: v })} placeholder="e.g. 101, A1" label="Unit number" />
            </FormField>
            <FormField label="Tower">
              <TextIn value={unit.tower} onChange={v => upd({ tower: v })} placeholder="e.g. Tower A" label="Tower" />
            </FormField>
            <FormField label={<Label required>Unit Type</Label>}>
              <SelectField label="Unit type" options={opts(UNIT_TYPE_OPTIONS)} value={unit.unitType} onChange={v => upd({ unitType: v })} placeholder="Select unit type…" />
            </FormField>
            <FormField label="Floor">
              <TextIn type="number" value={unit.floor} onChange={v => upd({ floor: v })} placeholder="e.g. 1" label="Floor" />
            </FormField>
            <FormField label={<Label required>Ownership Type</Label>}>
              <SelectField label="Ownership type" options={opts(UNIT_OWNERSHIP_TYPE_OPTIONS)} value={unit.ownershipType} onChange={v => upd({ ownershipType: v })} placeholder="Select ownership…" />
            </FormField>
            <FormField label="Lease Type">
              <SelectField label="Lease type" options={opts(LEASE_TYPE_OPTIONS)} value={unit.leaseType} onChange={v => upd({ leaseType: v })} placeholder="Select lease type…" />
            </FormField>
            <FormField label="Management Model">
              <SelectField label="Management model" options={opts(MANAGEMENT_MODEL_OPTIONS)} value={unit.managementModel} onChange={v => upd({ managementModel: v })} placeholder="Select model…" />
            </FormField>
            <FormField label="Unit Description" full>
              <textarea className="un2-focus-ring" style={FIELD2.textarea} value={unit.description || ''} onChange={e => upd({ description: e.target.value })} rows={4}
                placeholder="Describe this unit — layout highlights, unique features, recent upgrades, views, etc." aria-label="Unit description" />
            </FormField>
          </Grid>
        </SectionCard>

        <SectionCard title="Size & Configuration" subtitle="Area, rooms and bathrooms" pattern={false} decoration={<CornerArt variant="hill" />}>
          <div style={{ ...UI2.stack(SP2.lg), ...S.body }}>
            <Grid layout="two" as="div" style={S.fields}>
              <FormField label="Carpet Area">
                <IconField icon="ti-ruler-measure" type="number" value={unit.carpetArea} onChange={e => upd({ carpetArea: e.target.value })} placeholder="0 sq ft" aria-label="Carpet area in sq ft" />
              </FormField>
              <FormField label="Total Area">
                <IconField icon="ti-ruler-measure" type="number" value={unit.totalArea} onChange={e => upd({ totalArea: e.target.value })} placeholder="0 sq ft" aria-label="Total area in sq ft" />
              </FormField>
              <FormField label="Total Rooms">
                <TextIn type="number" value={unit.totalRooms} onChange={v => upd({ totalRooms: v })} placeholder="0" label="Total rooms" />
              </FormField>
              <FormField label="Total Bathrooms">
                <TextIn type="number" value={unit.totalBathrooms} onChange={v => upd({ totalBathrooms: v })} placeholder="0" label="Total bathrooms" />
              </FormField>
            </Grid>

            <div style={U.switchRow}>
              <span style={U.switchText}>
                <span style={UI2.text.title}>Student housing — room details</span>
                <span style={UI2.text.meta}>Configure per-room bed &amp; bathroom breakdown</span>
              </span>
              <Switch on={unit.studentHousing} onChange={() => upd({ studentHousing: !unit.studentHousing })} label="Student housing — room details" />
            </div>

            {unit.studentHousing && (
              <>
                <DataTable
                  columns={[
                    { key: 'n', label: 'Room', type: 'primary', render: (r, i) => `Room ${i + 1}` },
                    { key: 'no', label: 'Room No.', type: 'secondary', render: r => r.roomNo || '—' },
                    { key: 't', label: 'Room Type', render: r => (opts(ROOM_TYPE_OPTIONS).find(o => o.value === r.roomType)?.label || r.roomType || '—') },
                    { key: 'a', label: '', render: r => (
                      <button type="button" className="un2-btn" style={U.eye} onClick={() => { setEditingRoom(r); setShowRoomModal(true); }} aria-label={`View room ${r.roomNo || ''}`}>
                        <i className="ti ti-eye" aria-hidden="true" />
                      </button>
                    ) },
                  ]}
                  rows={unit.rooms} rowKey={r => r.id}
                  empty={<div style={UI2.emptyInline}>No rooms added yet. Click "+ Add Room" below.</div>} />
                <button type="button" style={U.addLink} onClick={() => { setEditingRoom(null); setShowRoomModal(true); }}>
                  <i className="ti ti-plus" aria-hidden="true" />Add room
                </button>
              </>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Financials" subtitle="Rent and security deposit" pattern={false} style={isLandlord ? S.fill : undefined}>
          <div style={{ ...UI2.stack(SP2.lg), ...S.body }}>
            {isAuto && (
              <div style={AM.info}>
                <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
                <span>Auto-calculated from bed-level rent. Edit values in the room/bed configuration above.</span>
              </div>
            )}
            <Grid layout="two" as="div" style={S.fields}>
              <FormField label={isAuto ? 'Rent Amount' : <Label required>Rent Amount</Label>}>
                {isAuto
                  ? <ReadField value={`$ ${totalRent.toFixed(2)}`} />
                  : <IconField icon="ti-currency-dollar" type="number" value={unit.rentAmount} onChange={e => upd({ rentAmount: e.target.value })} placeholder="0.00" aria-label="Rent amount" />}
              </FormField>
              <FormField label="Security Deposit">
                {isAuto
                  ? <ReadField value={`$ ${totalSD.toFixed(2)}`} />
                  : <IconField icon="ti-currency-dollar" type="number" value={unit.securityDeposit} onChange={e => upd({ securityDeposit: e.target.value })} placeholder="0.00" aria-label="Security deposit" />}
              </FormField>
            </Grid>
          </div>
        </SectionCard>

        {/* Session 39 — hidden for landlord self-registration (services are added later) */}
        {!isLandlord && (
          <SectionCard title="Unit Services" subtitle="Based on your plan and add-ons. Select services applicable to this unit." pattern={false} style={S.fill}>
            <Grid layout="three" as="div" style={U.services}>
              {UNIT_SERVICES.map(svc => (
                <Checkbox key={svc.id} label={svc.label} checked={unit.services.has(svc.id)} onChange={() => toggleService(svc.id)} />
              ))}
            </Grid>
          </SectionCard>
        )}
      </div>

      {/* ── RIGHT: switcher · context · summary · floor plan · guide ── */}
      <div style={S.col}>
        <SectionCard title="Units added so far" subtitle="Switch between units or add another one." pattern={false}>
          <div style={U.switcher}>
            <div style={U.grow}>
              <SelectField label="Switch unit" value={activeUnitId} onChange={onSwitchUnit}
                options={units.map((u, idx) => ({ value: u.id, label: u.unitNumber ? `Unit ${idx + 1}: #${u.unitNumber}` : `Unit ${idx + 1}` }))} />
            </div>
            <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={onAddUnit}><i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" />Add Unit</button>
          </div>
        </SectionCard>

        <SectionCard title="Property Context" subtitle="The property this unit belongs to." pattern={false}>
          <div style={U.kvList}>
            <KvRows rows={[['Property', propName || '—'], ['Type', propType || '—'], ['Units so far', '—']]} />
          </div>
        </SectionCard>

        <SectionCard title="Unit Summary" subtitle="A quick look at this unit's details." pattern={false}>
          <div style={U.kvList}>
            <KvRows rows={[
              ['Unit no.', unit.unitNumber || '—'],
              ['Type', unitTypeLabel],
              ['Floor', unit.floor || '—'],
              ['Area', unit.totalArea ? `${unit.totalArea} sq ft` : '—'],
              ['Rent', unit.rentAmount ? `$${Number(unit.rentAmount).toLocaleString()}/mo` : '—'],
            ]} />
            <div style={U.kvFoot}><span style={U.draft}><i className="ti ti-clock" aria-hidden="true" />Draft</span></div>
          </div>
        </SectionCard>

        {/* Session 52 fix kept: floorPlanMainFile / floorPlanThumbFiles hold the real files beside the preview URLs */}
        <SectionCard title="Floor Plan" subtitle="Upload technical drawings" pattern={false}>
          <div style={S.body}>
            {/* same image gallery as the Property tab's "Upload Property Image" (slot 0 = main plan, 1–3 = the 3 thumbs) */}
            <ImageGallery mainPrev={fpMain} thumbPrevs={fpThumbs} actions={floorPlanActions}
              title="Upload Technical Drawings" hint="PDF, JPG, or PNG up to 15MB" note="PDF, JPG, or PNG up to 15MB"
              accept="image/jpeg,image/png,application/pdf" coverLabel="Main" size="sm" />
          </div>
        </SectionCard>

        <SectionCard title="Unit types guide" subtitle="Which unit type to choose." pattern={false} style={S.fill}>
          <div style={AM.aboutBody}>
            {UNIT_GUIDE.map(([name, text]) => (
              <div key={name} style={AM.point}><i className="ti ti-check" style={AM.pointIcon} aria-hidden="true" /><span><span style={UI2.strong}>{name}</span> — {text}</span></div>
            ))}
          </div>
        </SectionCard>
      </div>

      {showRoomModal && (
        <RoomModal existingRoom={editingRoom} onSave={handleRoomSave} onCancel={() => { setShowRoomModal(false); setEditingRoom(null); }} />
      )}
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// AMENITIES — v1 UnitAmenitiesTab (search · click a tile = select / unselect · selected list with remove)
// Same look as the Property Amenities tab: ChoiceCard picker │ Selected Amenities (ChoiceTile — click = remove) + about card
// ═════════════════════════════════════════════════════════════════════════════
function UnitAmenitiesV2({ unit, onChange, unitAmenities = [] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const selectedAmenities = unit.amenities || new Set();
  function setSelectedAmenities(updater) {
    const next = typeof updater === 'function' ? updater(selectedAmenities) : updater;
    onChange({ ...unit, amenities: next });
  }
  const filtered = searchQuery.trim()
    ? unitAmenities.filter(a => a.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : unitAmenities;
  const selectedList = unitAmenities.filter(a => selectedAmenities.has(a.id));
  const selectedCount = selectedList.length;
  function toggleAmenity(id) {
    setSelectedAmenities(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }

  const search = (
    <label className="un2-focus-ring" style={AM.search}>
      <i className="ti ti-search" style={AM.searchIcon} aria-hidden="true" />
      <input style={AM.searchIn} type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
        placeholder="Search amenities..." aria-label="Search amenities" />
      {searchQuery && (
        <button type="button" style={AM.clear} onClick={() => setSearchQuery('')} aria-label="Clear search"><i className="ti ti-x" aria-hidden="true" /></button>
      )}
    </label>
  );

  return (
    <Grid layout="wideLeft" as="div">
      <SectionCard title="Unit Amenities" subtitle="Select all that apply." pattern={false} action={search}>
        {filtered.length > 0 ? (
          <Grid layout="three" as="div" style={AM.tiles}>
            {filtered.map(a => (
              <ChoiceCard key={a.id} icon={a.icon} label={a.label} selected={selectedAmenities.has(a.id)} onClick={() => toggleAmenity(a.id)} />
            ))}
          </Grid>
        ) : (
          <div style={AM.noMatch}>
            <i className="ti ti-search-off" style={AM.emptyIcon} aria-hidden="true" />
            No amenities match "{searchQuery}"
          </div>
        )}
      </SectionCard>

      <div style={AM.col}>
        <SectionCard title="Selected Amenities" subtitle="Click an amenity to remove it." pattern={false}
          action={<span style={AM.accCount}>{selectedCount} {selectedCount === 1 ? 'Item' : 'Items'}</span>}>
          <div style={AM.accBody}>
            {selectedCount > 0 ? (
              <Grid layout="two" as="div" style={AM.accTiles}>
                {selectedList.map(a => (
                  <ChoiceTile key={a.id} icon={a.icon} label={a.label} selected onClick={() => toggleAmenity(a.id)} />
                ))}
              </Grid>
            ) : (
              <EmptyState icon="ti-sparkles" title="No amenities selected yet" text="Select amenities from the left to add them here." />
            )}
          </div>
        </SectionCard>
        <SectionCard title="About unit amenities" subtitle="How unit and property amenities differ." pattern={false} style={AM.about}>
          <div style={AM.aboutBody}>
            <div style={AM.info}>
              <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
              <span>Unit amenities are in-unit features specific to this unit only. Building-wide amenities are configured in the Property tab.</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// GALLERY — v1 UnitGalleryTab (up to 8 images · 2 videos · remove · open in a viewer with ‹ ›)
// Tiles = the Basic tab's photo / video tiles; viewer = PanelModal 'photo' (same as the property video player)
// ═════════════════════════════════════════════════════════════════════════════
// picked video = a short wide rectangle (user 2026-12-03: "not bulky, just rectangles one under the other") — height = the
// Property tab's video slot (SZ2.propertyCardPhoto): first frame · round play · name + size glass tags · ×
function VideoTile({ video, onOpen, onRemove }) {
  return (
    <div style={U.vidWrap}>
      <button type="button" className="un2-zoom" style={U.vidTile} onClick={onOpen} aria-label={`Play ${video.name}`}>
        <video src={`${video.url}#t=0.1`} muted playsInline preload="metadata" style={UI2.photoMedia} aria-hidden="true" />
        <span style={S.videoPlay} aria-hidden="true"><i className="ti ti-player-play-filled" /></span>
        <span style={U.vidTags}>
          <span style={S.videoName}>{video.name.replace(/.[^.]+$/, '') || 'Video'}</span>
          <span style={UI2.photoTagGlass}>{video.size}</span>
        </span>
      </button>
      <button type="button" style={S.remove} onClick={onRemove} title="Remove" aria-label="Remove video"><i className="ti ti-x" aria-hidden="true" /></button>
    </div>
  );
}

function UnitGalleryV2({ unit, onChange }) {
  const imageInputRef = useRef();
  const videoInputRef = useRef();
  const [lightbox, setLightbox] = useState(null);
  const images = unit.galleryImages || [];
  const videos = unit.galleryVideos || [];

  function setImages(updater) { const next = typeof updater === 'function' ? updater(images) : updater; onChange({ ...unit, galleryImages: next }); }
  function setVideos(updater) { const next = typeof updater === 'function' ? updater(videos) : updater; onChange({ ...unit, galleryVideos: next }); }
  function handleImageFiles(files) {
    const accepted = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, MAX_UNIT_IMAGES - images.length);
    // `file: f` kept (Session 52 fix) — the real file travels with the preview
    setImages(prev => [...prev, ...accepted.map(f => ({ id: Math.random().toString(36).slice(2), url: URL.createObjectURL(f), name: f.name, file: f }))].slice(0, MAX_UNIT_IMAGES));
  }
  function handleVideoFile(file) {
    if (!file || !file.type.startsWith('video/') || videos.length >= MAX_UNIT_VIDEOS) return;
    setVideos(prev => [...prev, { id: Math.random().toString(36).slice(2), url: URL.createObjectURL(file), name: file.name, size: (file.size / (1024 * 1024)).toFixed(1) + ' MB', file }]);
  }
  const copy = usePreviewCopies(images.map(i => i.file));
  const tileSrc = img => (img.file ? copy(img.file) : img.url);   // small copy (as Property); original stays for upload + viewer
  // add tiles — card empty: ONE full-width tile (OW.addTile, the "Add Stakeholder" empty tile: icon · title · hint), no blank grid;
  // once something is added: the small dashed tile at the end of the grid (user 2026-12-03 "empty space must not be visible")
  const pickImages = () => imageInputRef.current.click();
  const pickVideo  = () => videoInputRef.current.click();
  // wide tile (empty card): icon · title · short description · file hint (option C, user 2026-12-03: "with some description")
  const addTile = (wide, icon, title, hint, onClick, desc) => (
    <button type="button" className="un2-raise" style={wide ? U.addWide : U.addTile} onClick={onClick}>
      <i className={`ti ${icon}`} style={S.slotIcon} aria-hidden="true" />
      <span style={S.slotTitle}>{title}</span>
      {wide && desc && <span style={U.addDesc}>{desc}</span>}
      {wide && <span style={S.slotHint}>{hint}</span>}
    </button>
  );
  // option C (user 2026-12-03): Photos │ Videos ALWAYS side by side (photos wider, <Grid wideLeft>) — also once files are added,
  // with smaller tiles to fit, no inner scroll (photos 4 across — max 8 = always two short rows; videos one column, max 2). The row grows to the page footer; an empty card's tile fills it.
  const step = d => setLightbox(l => ({ ...l, index: (l.index + d + images.length) % images.length }));
  const cur = lightbox && (lightbox.type === 'image' ? images[lightbox.index] : videos[lightbox.index]);

  const photoCard = (
      <SectionCard title="Photo Gallery" subtitle="Upload interior photos for this unit's listing." pattern={false} style={U.fillCard}
        action={<span style={U.count}>{images.length} / {MAX_UNIT_IMAGES}</span>}>
        <input ref={imageInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" style={S.hidden}
          onChange={e => { handleImageFiles(e.target.files); e.target.value = ''; }} />
        {images.length === 0 ? (
          <div style={U.fillBody}>{addTile(true, 'ti-camera-plus', 'Upload Images', `Up to ${MAX_UNIT_IMAGES} photos · JPG, PNG or WEBP`, pickImages, 'Bright, well-lit photos of every room help this unit stand out in its listing.')}</div>
        ) : (
        <Grid layout="four" as="div" style={U.tiles}>
          {images.map((img, idx) => (
            <div key={img.id} style={S.slotWrap}>
              <button type="button" className="un2-zoom" style={U.tile} onClick={() => setLightbox({ type: 'image', index: idx })} aria-label={`Open ${img.name}`}>
                {tileSrc(img) && <img src={tileSrc(img)} alt={img.name} decoding="async" style={UI2.photoMedia} />}
              </button>
              <button type="button" style={S.remove} onClick={() => setImages(prev => prev.filter(i => i.id !== img.id))} title="Remove" aria-label="Remove image">
                <i className="ti ti-x" aria-hidden="true" />
              </button>
            </div>
          ))}
          {images.length < MAX_UNIT_IMAGES && addTile(false, 'ti-camera-plus', 'Upload Images', null, pickImages)}
        </Grid>
        )}
      </SectionCard>
  );
  const videoCard = (
      <SectionCard title="Video(s)" subtitle="Add walkthrough videos of this unit." pattern={false} style={U.fillCard}
        action={<span style={U.count}>{videos.length} / {MAX_UNIT_VIDEOS}</span>}>
        <input ref={videoInputRef} type="file" accept="video/mp4,video/quicktime,video/webm" style={S.hidden}
          onChange={e => { handleVideoFile(e.target.files[0]); e.target.value = ''; }} />
        {videos.length === 0 ? (
          <div style={U.fillBody}>{addTile(true, 'ti-video-plus', 'Upload Video', `Up to ${MAX_UNIT_VIDEOS} videos · MP4, MOV or WEBM`, pickVideo, 'A short walkthrough lets tenants picture the space before a visit.')}</div>
        ) : (
        <div style={U.vidList}>
          {videos.map((v, idx) => (
            <VideoTile key={v.id} video={v} onOpen={() => setLightbox({ type: 'video', index: idx })} onRemove={() => setVideos(prev => prev.filter(x => x.id !== v.id))} />
          ))}
          {videos.length < MAX_UNIT_VIDEOS && (
            // add another: dashed tile, same short height as the video rectangles
            <button type="button" className="un2-raise" style={U.vidAdd} onClick={pickVideo}>
              <i className="ti ti-video-plus" style={S.slotIcon} aria-hidden="true" />
              <span style={S.slotTitle}>Upload Video</span>
            </button>
          )}
        </div>
        )}
      </SectionCard>
  );

  return (
    <div style={U.fillWrap}>
      <Grid layout="wideLeft" as="div" style={U.fillRow}>{photoCard}{videoCard}</Grid>

      {lightbox && cur && (
        <PanelModal layout="photo" icon={lightbox.type === 'image' ? 'ti-photo' : 'ti-video'}
          title={lightbox.type === 'image' ? 'Unit Photo' : 'Unit Video'} subtitle={cur.name} onClose={() => setLightbox(null)}>
          {lightbox.type === 'image' ? (
            <div style={U.viewWrap}>
              <img src={cur.url} alt={cur.name} style={U.view} />
              {images.length > 1 && (
                <>
                  <button type="button" style={S.galArrow('left')} onClick={() => step(-1)} aria-label="Previous photo"><i className="ti ti-chevron-left" aria-hidden="true" /></button>
                  <button type="button" style={S.galArrow('right')} onClick={() => step(1)} aria-label="Next photo"><i className="ti ti-chevron-right" aria-hidden="true" /></button>
                  <div style={U.viewTag}><span style={UI2.photoTagGlass}>{lightbox.index + 1} / {images.length}</span></div>
                </>
              )}
            </div>
          ) : (
            <video src={cur.url} controls autoPlay playsInline style={S.player} />
          )}
        </PanelModal>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// OWNERSHIP — v1 UnitOwnershipTab / UnitOwnerCard / UnitNewStakeholderForm
// Same look as the Property Ownership tab (OW styles, OwnerFields); + Step 1 "same as property" (copied owners are read-only)
// ═════════════════════════════════════════════════════════════════════════════
const UNIT_OWNER_GUIDE = [
  { icon: 'ti-circle-check', text: 'Active owners sign leases and approve expenses above threshold.' },
  { icon: 'ti-eye',          text: 'Passive owners receive financial reports only.' },
  { icon: 'ti-copy',         text: 'Use "same as property" to save time for same-owner units.' },
];

function UnitOwnerRow({ owner, onUpdate, onRemove, isSelf = false, isSaved = false, isCopied = false }) {
  const [open, setOpen]         = useState(!isSaved);
  const [editMode, setEditMode] = useState(!isSaved);
  const displayName = owner.firstName && owner.lastName ? `${owner.firstName} ${owner.lastName}` : owner.firstName || owner.email || 'Owner';
  const subInfo = `${isSelf ? 'Internal Account' : (owner.inUN ? 'UrbanNest Account' : 'External')}${isCopied ? ' · Copied from property' : ''}`;
  const st = OWNER_STATUS[owner.status] || OWNER_STATUS.pending;
  const initials = (displayName[0] || 'O').toUpperCase() + (owner.lastName?.[0] || '').toUpperCase();
  const edit = editMode && !isCopied;
  return (
    <div style={OW.owner}>
      <div style={OW.ownerHead}>
        <span style={UI2.avatar(SZ2.icon.md, isSelf ? TONES2.success : TONES2.primary)} aria-hidden="true">{initials}</span>
        <div style={OW.ownerText}>
          <div style={OW.nameRow}>
            <span style={UI2.text.title}>{displayName}</span>
            {isSelf && <span style={OW.you}>You</span>}
            {owner.ownershipPct && <span style={UI2.pill(TONES2.primary)}>{owner.ownershipPct}%</span>}
          </div>
          <span style={UI2.text.meta}>{subInfo}</span>
        </div>
        <span style={OW.status(st.tone)}><i className={`ti ${st.icon}`} aria-hidden="true" />{st.label}</span>
        <button type="button" className="un2-btn" style={OW.chevron} onClick={() => setOpen(o => !o)} aria-expanded={open}
          aria-label={open ? `Collapse ${displayName}` : `Expand ${displayName}`}>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div style={OW.ownerBody}>
          {/* v1 unit card: changing involvement only sets the involvement (the type ticks stay as they are) */}
          <OwnerFields data={{ ...owner, ownershipRole: owner.ownershipRole || 'individual_owner' }} onPatch={onUpdate} onInvolvement={v => onUpdate({ involvement: v })}
            edit={edit} roleOptions={ROLE_OPTIONS} rolePlaceholder="Individual Owner" thresholdPlaceholder="5,000" thresholdIcon="ti-currency-dollar" />
          {isCopied ? (
            <div style={OW.note(TONES2.primary)}>
              <i className="ti ti-lock" style={AM.noteIcon} aria-hidden="true" />
              <span>This owner was copied from the property. Toggle "Ownership same as property" off to edit independently.</span>
            </div>
          ) : isSaved ? (
            <div style={OW.foot}>
              <button type="button" style={OW.delete} onClick={onRemove}><i className="ti ti-trash" aria-hidden="true" />Delete</button>
              <div style={OW.footEnd}>
                <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => setOpen(false)}>Close</button>
                <button type="button" className="un2-btn" style={UI2.btn.brand}
                  onClick={() => { if (editMode) { setEditMode(false); setOpen(false); } else setEditMode(true); }}>
                  {editMode ? 'Save Owner' : 'Edit Owner'}
                </button>
              </div>
            </div>
          ) : (
            <div style={OW.foot}>
              <div style={OW.footEnd}>
                <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onRemove}>Cancel</button>
                <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => { setEditMode(false); setOpen(false); }}>Add Owner</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UnitNewOwnerForm({ onAdd, onCancel }) {
  const [form, setForm] = useState({
    search: '', firstName: '', lastName: '', email: '', phone: '',
    ownershipRole: '', ownershipPct: '',
    involvement: 'active',
    involvementType: { leaseSig: false, maintenance: true, infoOnly: false },
    maintenanceThreshold: '500',
  });
  const upd = patch => setForm(f => ({ ...f, ...patch }));
  function handleInvolvementChange(v) {
    if (v === 'passive') upd({ involvement: 'passive', involvementType: { leaseSig: false, maintenance: false, infoOnly: true } });
    else upd({ involvement: 'active', involvementType: { leaseSig: false, maintenance: true, infoOnly: false } });
  }
  const text = (key, label, type = 'text') => (
    <FormField label={label}>
      <input className="un2-focus-ring" type={type} value={form[key]} onChange={e => upd({ [key]: e.target.value })} aria-label={label} style={FIELD2.input} />
    </FormField>
  );
  return (
    <div style={OW.form}>
      <span style={OW.formTitle}>New Stakeholder</span>
      <IconField icon="ti-search" value={form.search} onChange={e => upd({ search: e.target.value })} placeholder="Search by name, email or phone" aria-label="Search stakeholders" />
      <Grid layout="two" as="div" style={OW.fields}>
        {text('firstName', 'First Name')}
        {text('lastName', 'Last Name')}
        {text('email', 'Email', 'email')}
        {text('phone', 'Phone Number', 'tel')}
      </Grid>
      <OwnerFields data={form} onPatch={upd} onInvolvement={handleInvolvementChange} edit roleOptions={ROLE_OPTIONS}
        rolePlaceholder="Select Role" thresholdPlaceholder="500" thresholdIcon="ti-currency-dollar" />
      <div style={OW.foot}>
        <div style={OW.footEnd}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onCancel}>Cancel</button>
          <button type="button" className="un2-btn" style={UI2.btn.brand}
            onClick={() => { if (!form.firstName || !form.email) return; onAdd({ ...form, inUN: false, status: 'pending', id: Math.random().toString(36).slice(2) }); }}>
            Add Owner
          </button>
        </div>
      </div>
    </div>
  );
}

// the step rows ("same as property" · "I own this unit") — the Property tab's selectable row (OW.selfRow)
function StepRow({ on, icon, title, text, onClick }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!on} style={OW.selfRow(!!on)} onClick={onClick}>
      <span style={UI2.avatar(SZ2.icon.md, on ? TONES2.primary : TONES2.neutral)} aria-hidden="true"><i className={`ti ${icon}`} /></span>
      <span style={OW.selfText}>
        <span style={UI2.text.title}>{title}</span>
        <span style={UI2.text.meta}>{text}</span>
      </span>
      {on && <i className="ti ti-circle-check-filled" style={OW.selfCheck} aria-hidden="true" />}
    </button>
  );
}

function UnitOwnershipV2({ unit, onChange, propOwners, propSelfOwner, selfUser }) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [expiryDays, setExpiryDays]   = useState('7');
  const [savedIds, setSavedIds]       = useState(new Set());
  const [selfSaved, setSelfSaved]     = useState(false);

  const sameAsProperty = unit.sameAsProperty || false;
  const owners         = unit.owners || [];
  const selfOwner      = unit.selfOwner || null;
  function upd(patch) { onChange({ ...unit, ...patch }); }

  const copiedOwners = sameAsProperty
    ? [
        ...(propSelfOwner ? [{ ...propSelfOwner, id: 'copied_self', isCopiedSelf: true }] : []),
        ...(propOwners || []).map(o => ({ ...o, id: `copied_${o.id}` })),
      ]
    : [];
  const allOwners  = sameAsProperty ? copiedOwners : [...(selfOwner ? [selfOwner] : []), ...owners];
  const ownerCount = allOwners.length;
  const totalPct = sameAsProperty
    ? copiedOwners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0)
    : owners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0) + (selfOwner ? parseFloat(selfOwner.ownershipPct) || 0 : 0);
  const pctOk  = Math.round(totalPct) === 100;
  const ringPct = Math.round(Math.min(totalPct, 100));

  function handleToggleSameAsProperty() {
    if (!sameAsProperty) upd({ sameAsProperty: true, owners: [], selfOwner: null });
    else upd({ sameAsProperty: false, owners: [], selfOwner: null });
    setSavedIds(new Set());
    setSelfSaved(false);
    setShowNewForm(false);
  }
  function addOwner(data) {
    const newId = Math.random().toString(36).slice(2);
    upd({ owners: [...owners, { ...data, id: newId }] });
    setSavedIds(prev => new Set([...prev, newId]));
    setShowNewForm(false);
  }
  function updateOwner(id, patch) { upd({ owners: owners.map(o => o.id === id ? { ...o, ...patch } : o) }); }
  function removeOwner(id) { upd({ owners: owners.filter(o => o.id !== id) }); setSavedIds(prev => { const n = new Set(prev); n.delete(id); return n; }); }
  function toggleSelf() {
    if (selfOwner) { upd({ selfOwner: null }); setSelfSaved(false); }
    else upd({ selfOwner: { firstName: selfUser.firstName, lastName: selfUser.lastName, email: selfUser.email, inUN: true, status: 'verified', ownershipPct: '', ownershipRole: 'individual_owner', involvement: 'active', involvementType: { leaseSig: true, maintenance: true, infoOnly: false }, maintenanceThreshold: '5000', id: 'self' } });
  }

  const expiry = (
    <label style={OW.expiry}>
      Invite expiry
      <input className="un2-focus-ring" type="number" min="1" max="30" value={expiryDays} onChange={e => setExpiryDays(e.target.value)} style={OW.expiryIn} aria-label="Invite expiry in days" />
      days
    </label>
  );
  const addLink = (
    <button type="button" style={OW.addLink} onClick={() => setShowNewForm(true)}><i className="ti ti-plus" aria-hidden="true" />Add Stakeholder</button>
  );

  return (
    <Grid layout="wideLeft" as="div">
      <SectionCard title="Unit Ownership" subtitle="Add all owners and distribute legal equity for this unit." pattern={false} action={expiry}>
        <div style={OW.body}>
          <h4 style={OW.capsLabel}>Step 1 — Is ownership same as property?</h4>
          <StepRow on={sameAsProperty} icon="ti-copy" title="Ownership same as property" onClick={handleToggleSameAsProperty}
            text={sameAsProperty ? 'Click to use independent unit ownership' : 'Click to copy ownership from property'} />

          {sameAsProperty && (
            <div style={OW.note(TONES2.success)}>
              <i className="ti ti-circle-check" style={AM.noteIcon} aria-hidden="true" />
              <span><span style={UI2.strong}>Ownership copied from property.</span>{' '}
                {copiedOwners.length} owner{copiedOwners.length !== 1 ? 's' : ''} imported. You can still add unit-specific owners below or toggle off to use independent ownership.</span>
            </div>
          )}

          {!sameAsProperty && (
            <>
              <h4 style={OW.capsLabel}>Step 2 — Do you own this unit?</h4>
              <StepRow on={!!selfOwner} icon="ti-user-check" title="I own this unit" onClick={toggleSelf}
                text={selfOwner ? 'Click to remove yourself as owner' : 'Click to select yourself as owner'} />
            </>
          )}

          <div style={OW.listHead}>
            <div style={OW.listTitle}>
              <h4 style={OW.capsLabel}>Stakeholder List</h4>
              <span style={OW.count}>{ownerCount} added{sameAsProperty ? ' — copied' : ''}</span>
            </div>
            {ownerCount > 0 && !showNewForm && addLink}
          </div>

          {ownerCount > 0 && (
            <div style={OW.list}>
              {sameAsProperty && copiedOwners.map(o => (
                <UnitOwnerRow key={o.id} owner={o} onUpdate={() => {}} onRemove={() => {}} isSelf={o.isCopiedSelf} isSaved isCopied />
              ))}
              {!sameAsProperty && selfOwner && (
                <UnitOwnerRow owner={selfOwner} onUpdate={patch => upd({ selfOwner: { ...selfOwner, ...patch } })} onRemove={() => { upd({ selfOwner: null }); setSelfSaved(false); }} isSelf isSaved={selfSaved} />
              )}
              {!sameAsProperty && owners.map(o => (
                <UnitOwnerRow key={o.id} owner={o} onUpdate={patch => updateOwner(o.id, patch)} onRemove={() => removeOwner(o.id)} isSaved={savedIds.has(o.id)} />
              ))}
            </div>
          )}

          {ownerCount === 0 && !showNewForm && (
            <button type="button" className="un2-raise" style={OW.addTile} onClick={() => setShowNewForm(true)}>
              <span style={OW.addIcon} aria-hidden="true"><i className="ti ti-user-plus" /></span>
              <span style={OW.addTitle}>Add Stakeholder</span>
              <span style={UI2.text.meta}>Invite partners or entities to share unit equity</span>
            </button>
          )}

          {showNewForm && <UnitNewOwnerForm onAdd={addOwner} onCancel={() => setShowNewForm(false)} />}
          {sameAsProperty && !showNewForm && addLink}
        </div>
      </SectionCard>

      <div style={AM.col}>
        <SectionCard title="Equity Summary" subtitle="Ownership must total 100%." pattern={false}>
          <div style={OW.body}>
            <div style={OW.ringWrap}>
              <ProgressRing value={ringPct} gradient={pctOk ? GSTOPS2.success : GSTOPS2.primary} track={pctOk ? C2.successLight : C2.chipBlue} ariaLabel="Ownership allocated">
                <div style={OW.ring}><span style={OW.ringVal}>{ringPct}%</span><span style={OW.ringCap}>Allocated</span></div>
              </ProgressRing>
            </div>
            <div style={OW.sumRows}>
              <div style={OW.sumRow}><span style={OW.sumLabel}>Requirement</span><span style={OW.sumVal()}>100%</span></div>
              <div style={OW.sumRow}><span style={OW.sumLabel}>Remaining</span><span style={OW.sumVal(pctOk ? TONES2.success.fg : TONES2.error.fg)}>{Math.max(0, 100 - Math.round(totalPct))}%</span></div>
            </div>
            {pctOk ? (
              <div style={OW.note(TONES2.success)}><i className="ti ti-circle-check" style={AM.noteIcon} aria-hidden="true" /><span>Ownership fully allocated</span></div>
            ) : (
              <div style={OW.note(TONES2.error)}><i className="ti ti-alert-circle" style={AM.noteIcon} aria-hidden="true" /><span>Ownership must equal 100% before the unit can be published.</span></div>
            )}
          </div>
        </SectionCard>
        <SectionCard title="Ownership Guide" subtitle="Add all legal entities who have a stake in this unit." pattern={false} style={OW.guide}>
          <div style={OW.body}>
            {UNIT_OWNER_GUIDE.map(g => (
              <div key={g.text} style={AM.point}><i className={`ti ${g.icon}`} style={AM.pointIcon} aria-hidden="true" /><span>{g.text}</span></div>
            ))}
          </div>
        </SectionCard>
      </div>
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// BANK ACCOUNT — v1 UnitBankAccountTab / UnitAccountCard
// Same look as the Property Bank Account tab (BK styles, small Cancel · Save in the card header, short descriptions)
// ═════════════════════════════════════════════════════════════════════════════
const UNIT_BANK_SHORT_DESC = {
  owner_settlement: 'Where collected rent is paid out to the owner.',
  unit_reserve:     'Optional reserve for unit repairs and upkeep.',
};
const UNIT_BANK = { existing: UNIT_EXISTING_ACCOUNTS, typeOptions: UNIT_ACCOUNT_TYPE_OPTIONS };

// v1 unit top-up "new account": bank name · nickname · account number · routing only
function UnitTopUpNew({ extras, onChange }) {
  const field = (key, label, placeholder, type = 'text') => (
    <FormField label={label}>
      <input className="un2-focus-ring" type={type} value={extras[key] || ''} placeholder={placeholder} onChange={e => onChange({ ...extras, [key]: e.target.value })}
        aria-label={label.replace(' *', '')} style={FIELD2.input} />
    </FormField>
  );
  return (
    <Grid layout="two" as="div" style={BK.fields}>
      {field('topUpBankName', 'Bank Name *', 'e.g. Chase Manhattan')}
      {field('topUpNickname', 'Account Nickname *', 'e.g. Reserve Source')}
      {field('topUpAccountNumber', 'Account Number *', 'Enter account number', 'password')}
      {field('topUpRouting', 'Routing / IFSC *', 'e.g. 021000021')}
    </Grid>
  );
}

function UnitBankPanel({ categoryId, accountData, onChange, reserveExtras, onReserveExtrasChange, onSaved }) {
  const cat = UNIT_ACCOUNT_CATEGORIES.find(c => c.id === categoryId);
  const isReserve = categoryId === 'unit_reserve';
  const canSave = accountData.skipped ? false
    : accountData.mode === 'existing'
      ? Boolean((accountData.existingId || '').trim())
      : Boolean((accountData.bankName || '').trim() && (accountData.accountNumber || '').trim() && (accountData.routing || '').trim());
  function handleSave()   { if (!canSave) return; if (onSaved) onSaved({ ...accountData, saved: true, skipped: false }); }
  function handleSkip()   { if (onSaved) onSaved({ ...accountData, saved: false, skipped: true }); }
  function handleCancel() { onChange({ ...accountData, saved: false, skipped: false }); }
  const ex = reserveExtras;

  const headActions = (
    <div style={BK.headActs}>
      {accountData.saved && <span style={BK.pill}><i className="ti ti-circle-check" aria-hidden="true" />Saved</span>}
      {accountData.skipped && <span style={UI2.pill(TONES2.neutral)}><i className="ti ti-minus" aria-hidden="true" />Skipped</span>}
      {!accountData.skipped && (<>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...UI2.btnSm }} onClick={handleCancel}>Cancel</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...UI2.btnSm, ...(canSave ? {} : { cursor: 'not-allowed' }) }} onClick={handleSave}
          aria-disabled={!canSave} title={canSave ? undefined : 'Fill in the required fields first'}>Save Changes</button>
      </>)}
    </div>
  );

  return (
    <SectionCard title={cat.label} badge={!cat.required ? <span style={UI2.pill(TONES2.neutral)}>Optional</span> : undefined}
      subtitle={UNIT_BANK_SHORT_DESC[categoryId] || cat.description} pattern={false} action={headActions}>
      <div style={BK.body}>
        {accountData.skipped ? (
          <EmptyState icon="ti-circle-dashed" title="This account has been skipped.">
            <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => onChange({ ...accountData, skipped: false })}>Set up this account</button>
          </EmptyState>
        ) : (<>
          {isReserve && !accountData.saved && (
            <div style={BK.note(TONES2.primary)}>
              <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
              <div style={{ ...BK.noteRow, ...BK.noteText }}>
                <span>This account is optional. You can skip it and manage reserves at the property level instead.</span>
                <button type="button" style={UI2.btn.link} onClick={handleSkip}>Skip this account</button>
              </div>
            </div>
          )}
          <TabBar variant="underline" tabs={BANK_MODES} value={accountData.mode} onChange={v => onChange({ ...accountData, mode: v, saved: false })} ariaLabel="Account source" />
          {accountData.mode === 'existing'
            ? <BankExisting existingId={accountData.existingId} onChange={v => onChange({ ...accountData, existingId: v })} bank={UNIT_BANK} />
            : <BankNew data={accountData} onChange={d => onChange({ ...accountData, ...d })} bank={UNIT_BANK} nicknamePlaceholder="e.g. Unit 101 Settlement" />}

          {isReserve && (
            <div style={BK.reserve}>
              <Grid layout="two" as="div" style={BK.fields}>
                <FormField label="Minimum Threshold Amount">
                  <IconField icon="ti-currency-dollar" type="number" value={ex.minThreshold} placeholder="0.00" onChange={e => onReserveExtrasChange({ ...ex, minThreshold: e.target.value })} aria-label="Minimum threshold amount" />
                  <span style={BK.hint}>Auto-refill triggers when balance falls below this amount.</span>
                </FormField>
                <FormField label="Top Up">
                  <div style={BK.radios} role="radiogroup" aria-label="Top up">
                    {[['manual', 'Manual'], ['auto', 'Auto']].map(([v, l]) => <RadioPill key={v} label={l} on={ex.topUp === v} onClick={() => onReserveExtrasChange({ ...ex, topUp: v })} />)}
                  </div>
                  <span style={BK.hint}>{ex.topUp === 'auto' ? 'Funds will be automatically transferred from the source account.' : 'You will manually transfer funds when the balance runs low.'}</span>
                </FormField>
              </Grid>
              {ex.topUp === 'auto' && (
                <div style={BK.topUp}>
                  <span style={BK.topUpTitle}>Top Up From Account</span>
                  <TabBar variant="underline" tabs={BANK_MODES} value={ex.topUpMode} onChange={v => onReserveExtrasChange({ ...ex, topUpMode: v })} ariaLabel="Top up account source" />
                  {ex.topUpMode === 'existing' ? (
                    <FormField label="Existing Account *">
                      <SelectField label="Existing account" value={ex.topUpExistingId} options={UNIT_EXISTING_ACCOUNTS} placeholder="Select an account…"
                        onChange={v => onReserveExtrasChange({ ...ex, topUpExistingId: v })} />
                    </FormField>
                  ) : (
                    <UnitTopUpNew extras={ex} onChange={onReserveExtrasChange} />
                  )}
                </div>
              )}
            </div>
          )}

          <div style={UI2.stepForm.foot}>
            <span style={BK.secure}><i className="ti ti-lock" aria-hidden="true" />Account details are encrypted at rest. Banking credentials are never stored in plain text.</span>
          </div>
        </>)}
      </div>
    </SectionCard>
  );
}

function UnitBankAccountV2({ unit, onChange }) {
  const accounts      = unit.unitBankAccounts  || Object.fromEntries(UNIT_ACCOUNT_CATEGORIES.map(c => [c.id, emptyUnitAccountState()]));
  const reserveExtras = unit.unitReserveExtras || emptyUnitReserveExtras();
  const activeId      = unit.unitBankActiveId  || 'owner_settlement';
  function updateAccount(id, data) { onChange({ ...unit, unitBankAccounts: { ...accounts, [id]: data } }); }
  function setActiveId(id) { onChange({ ...unit, unitBankActiveId: id }); }

  const savedCount = UNIT_ACCOUNT_CATEGORIES.filter(c => accounts[c.id]?.saved || accounts[c.id]?.skipped).length;
  const totalCount = UNIT_ACCOUNT_CATEGORIES.length;
  const pct = Math.round((savedCount / totalCount) * 100);

  return (
    <Grid layout="steps" as="div" style={BK.grid}>
      <section style={BK.listCard}>
        <h2 style={BK.listTitle}>Bank Accounts</h2>
        <div style={BK.group}>
          <h4 style={BK.section}>Unit Bank Accounts</h4>
          {UNIT_ACCOUNT_CATEGORIES.map(cat => {
            const a = accounts[cat.id] || {};
            const st = a.saved ? BANK_STATUS.saved : a.skipped ? BANK_STATUS.skipped : BANK_STATUS.todo;
            return (
              <ListRow key={cat.id} variant="hover" onClick={() => setActiveId(cat.id)}
                style={activeId === cat.id ? BK.rowSel : undefined}
                leading={<span style={BK.rowIcon(st.tone)} aria-hidden="true"><i className={`ti ${BANK_ICON_FIX[cat.icon] || cat.icon}`} /></span>}
                title={cat.label} meta={a.skipped ? 'Skipped' : cat.sub}
                trailing={st.icon ? <i className={`ti ${st.icon}`} style={BK.rowDone(st.tone)} aria-hidden="true" /> : <i className="ti ti-chevron-right" style={UI2.chevron} aria-hidden="true" />} />
            );
          })}
        </div>
        <MetricBar label={`${savedCount} of ${totalCount} configured`} value={`${pct}%`} pct={pct} tone={savedCount === totalCount ? TONES2.success : TONES2.primary} />
      </section>

      <UnitBankPanel
        key={activeId}
        categoryId={activeId}
        accountData={accounts[activeId] || emptyUnitAccountState()}
        onChange={data => updateAccount(activeId, data)}
        onSaved={savedData => {
          const ids = UNIT_ACCOUNT_CATEGORIES.map(c => c.id);
          const idx = ids.indexOf(activeId);
          const nextId = idx < ids.length - 1 ? ids[idx + 1] : activeId;
          onChange({ ...unit, unitBankAccounts: { ...accounts, [activeId]: savedData }, unitBankActiveId: nextId });
        }}
        reserveExtras={reserveExtras}
        onReserveExtrasChange={extras => onChange({ ...unit, unitReserveExtras: extras })}
      />
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Main export — same props + same sub-tab switch as v1 UnitTabContent
// ═════════════════════════════════════════════════════════════════════════════
export default function UnitTabContentV2({ subTab, unit, onChange, propName, propType, units, activeUnitId, onSwitchUnit, onAddUnit, propOwners, propSelfOwner, selfUser, unitAmenities = [], isLandlord = false }) {
  if (subTab === 'Unit/Home Info') {
    return <UnitHomeInfoV2 unit={unit} onChange={onChange} propName={propName} propType={propType} units={units} activeUnitId={activeUnitId} onSwitchUnit={onSwitchUnit} onAddUnit={onAddUnit} isLandlord={isLandlord} />;
  }
  if (subTab === 'Amenities') return <UnitAmenitiesV2 unit={unit} onChange={onChange} unitAmenities={unitAmenities} />;
  if (subTab === 'Gallery') return <UnitGalleryV2 unit={unit} onChange={onChange} />;
  if (subTab === 'Ownership') return <UnitOwnershipV2 unit={unit} onChange={onChange} propOwners={propOwners} propSelfOwner={propSelfOwner} selfUser={selfUser} />;
  if (subTab === 'Bank Account') return <UnitBankAccountV2 unit={unit} onChange={onChange} />;
  return (
    <SectionCard title={`Unit ${subTab}`} pattern={false}>
      <EmptyState icon="ti-layout" text="Coming in the next step of this session." />
    </SectionCard>
  );
}
