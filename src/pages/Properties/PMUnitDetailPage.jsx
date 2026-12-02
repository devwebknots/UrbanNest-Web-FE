import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PMPageShell, Grid, Breadcrumb, PageFooter } from '../../components/layout';
import {
  SectionCard, ListRow, DataTable, TextLink, ActionTray, DetailHeader, StatGroup, PhotoBento, CardWave,
  InsightCard, PanelModal, PanelSection, FormField, ReadField,
} from '../../components/ui';
import { C2, TONES2, ACCENT2, SP2, SZ2, LAYOUT2, UI2 } from '../../constants';
// PM Direct Application Link — unit-level "Invite Application" (multi-unit properties only).
import InviteApplicationButton, { useInviteEligibility } from '../ApplicationIntake/InviteApplication';

// ─── Design System v2 — PM Unit Detail ───────────────────────────────────────
// Same model as the Landlord unit page (pages/Landlord/LandlordUnitDetailPage.jsx), PM content kept.
// Data calls are unchanged:
//   GET /api/properties/<id>/units/<unitId>/                       (unit)
//   GET /api/properties/<id>/units/<unitId>/ownerships/history/    (Owner Details → Historical, on demand)
//   GET /api/properties/<id>/units/<unitId>/tenants/history/       (Tenant Details → Historical, on demand)
// Layout:
//   Breadcrumb · DetailHeader (Unit N · status · Invite · address │ Options: Edit / Delete · List on Marketplace)
//   PhotoBento gallery (main photo / video · 2 × 2, "+N more") — click → lightbox
//   StatGroup: Rent · Security Dep. · Unit Type · Beds · Baths · Lease Type
//   Unit Overview │ Financial Performance
//   Special Features │ Unit Services
//   Owner Details (Current / Historical) │ Bank Accounts
//   Room-Bed Details (student housing) — eye → room pop-up (PanelModal)
//   Tenant Details (Current / Historical) │ Get Verified Elite Status + Automate Rent Collection
// Values the API doesn't send yet use sample data (marked "Sample data").

const API = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// Unit status → header tag (no yellow: draft = neutral, pending / coming soon = violet)
const STATUS_CFG = {
  AVAILABLE:                      { label: 'Available',            tone: TONES2.success },
  OCCUPIED:                       { label: 'Occupied',             tone: TONES2.primary },
  COMING_SOON:                    { label: 'Coming Soon',          tone: TONES2.purple },
  DRAFT:                          { label: 'Draft',                tone: TONES2.neutral },
  PENDING_OWNERSHIP_SUBMISSION:   { label: 'Pending Submission',   tone: TONES2.purple },
  PENDING_OWNERSHIP_VERIFICATION: { label: 'Pending Verification', tone: TONES2.purple },
  SUSPENDED:                      { label: 'Suspended',            tone: TONES2.neutral },
};

const UNIT_TYPE_MAP = {
  studio: 'Studio', '1br': '1 Bedroom', '2br': '2 Bedroom', '3br': '3 Bedroom', '4br_plus': '4 Bedroom+',
  penthouse: 'Penthouse', student_room: 'Student Room', serviced: 'Serviced Unit', commercial: 'Commercial',
};
const LEASE_TYPE_MAP = { fixed: 'Fixed-Term', month: 'Month-to-Month', short: 'Short-Term', student: 'Student Lease' };
const MODULE_LABELS  = { OWNER_SETTLEMENT: 'Owner Settlement', UNIT_RESERVE: 'Unit Reserve' };

const UNIT_SERVICES = [
  { id: 'tenant_onboarding', label: 'Tenant Onboarding', icon: 'ti-user-plus' },
  { id: 'rent_collection',   label: 'Rent Collection',   icon: 'ti-cash' },
  { id: 'lease_management',  label: 'Lease Management',  icon: 'ti-file-text' },
  { id: 'maintenance',       label: 'Maintenance',       icon: 'ti-tool' },
  { id: 'utility_billing',   label: 'Utility Billing',   icon: 'ti-bolt' },
  { id: 'inspection',        label: 'Inspection',        icon: 'ti-clipboard-check' },
];

const ROOM_TYPES = { single: 'Single', double: 'Double', triple: 'Triple', quad: 'Quad', suite: 'Suite' };
const BATH_TYPES = { ensuite: 'Ensuite', shared: 'Shared', private: 'Private' };
// Room occupancy (no yellow: partial = violet)
const OCCUPANCY = {
  occupied: { label: 'Full',    tone: TONES2.error },
  partial:  { label: 'Partial', tone: TONES2.purple },
  vacant:   { label: 'Vacant',  tone: TONES2.success },
};

const HERO_FALLBACK = 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&auto=format&fit=crop';
const THUMB_FALLBACKS = [
  'https://images.unsplash.com/photo-1615529182904-14819c35db37?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&auto=format&fit=crop',
];

// Sample data — used only where the API sends nothing (each block marked "Sample data")
const SAMPLE = {
  description: 'A bright, well-kept unit with an open living area, a modern kitchen and generous natural light — close to transport, shops and parks.',
  amenities: ['Air Condition', 'Furnished', 'Balcony', 'Intercom', 'Dishwasher', 'Parking', 'Elevator', 'Smart Home'].map(n => ({ amenity_name: n })),
  services: ['rent_collection', 'lease_management', 'maintenance', 'tenant_onboarding'],
  overview: { lease_term: '12 Months', notice_period: '30 Days' },
  stats: { rent: 2850, deposit: 2850, rooms: 2, baths: 2, unit_type: '2br', lease_type: 'fixed' },
  owners: [
    { id: 'S-2001', owner_name: 'Marcus Vance',    ownership_role: 'PRIMARY_OWNER', equity_percentage: 50, start_date: '2023-01-15' },
    { id: 'S-2002', owner_name: 'Priya Nair',      ownership_role: 'CO_OWNER',      equity_percentage: 25, start_date: '2023-01-15' },
    { id: 'S-2003', owner_name: 'Leo Hartmann',    ownership_role: 'INVESTOR',      equity_percentage: 15, start_date: '2023-06-01' },
    { id: 'S-2004', owner_name: 'Grace Whitfield', ownership_role: 'CO_OWNER',      equity_percentage: 10, start_date: '2024-02-27' },
  ],
  ownerHistory: [
    { id: 'S-1907', owner_name: 'Daniel Brooks', ownership_role: 'PRIMARY_OWNER', equity_percentage: 100, start_date: '2018-04-02', end_date: '2022-12-31' },
    { id: 'S-1911', owner_name: 'Helen Ortiz',   ownership_role: 'CO_OWNER',      equity_percentage: 40,  start_date: '2020-06-15', end_date: '2022-12-31' },
  ],
  ownerEnd: ['2027-12-31', '2028-06-30', '2029-03-31', '2030-12-31'],
  tenants: [
    { id: 'S-3104', tenant_name: 'Olivia Bennett', lease_id: 'LS-2025-041', lease_start: '2025-04-01', lease_end: '2027-03-31', room: 'Room 1', bed: 'Bed A' },
    { id: 'S-3105', tenant_name: 'Aiden Park',     lease_id: 'LS-2025-057', lease_start: '2025-06-15', lease_end: '2026-06-14', room: 'Room 1', bed: 'Bed B' },
    { id: 'S-3106', tenant_name: 'Zara Collins',   lease_id: 'LS-2025-063', lease_start: '2025-08-01', lease_end: '2026-07-31', room: 'Room 2', bed: 'Bed A' },
  ],
  tenantHistory: [
    { id: 'S-2987', tenant_name: 'James Whitaker', lease_id: 'LS-2023-018', lease_start: '2023-03-15', lease_end: '2025-03-14', room: 'Room 1', bed: 'Bed A' },
    { id: 'S-2815', tenant_name: 'Sophia Clarke',  lease_id: 'LS-2021-007', lease_start: '2021-02-01', lease_end: '2023-01-31', room: 'Room 2', bed: 'Bed B' },
  ],
  // Bank Accounts — each group is topped up to BANK_GROUP_MIN with these when the unit has fewer real accounts there
  banks: [
    { module: 'OWNER_SETTLEMENT', account_number: '000342119867', routing_number: '021000021', bank_name: 'Chase Bank',      account_type: 'Checking', is_verified: true,  auto_refill: false },
    { module: 'OWNER_SETTLEMENT', account_number: '000342115520', routing_number: '121000248', bank_name: 'Wells Fargo',     account_type: 'Checking', is_verified: false, auto_refill: false },
    { module: 'UNIT_RESERVE',     account_number: '000556781390', routing_number: '026009593', bank_name: 'Bank of America', account_type: 'Savings',  is_verified: true,  auto_refill: true, min_threshold: 1500 },
    { module: 'UNIT_RESERVE',     account_number: '000556784412', routing_number: '021000021', bank_name: 'Chase Bank',      account_type: 'Savings',  is_verified: true,  auto_refill: false, min_threshold: 1000 },
  ],
  // Financial Performance (no billing API yet) — this month, sample figures
  finance: [
    { lbl: 'Paid invoices',        val: '$5,700 · 2' },
    { lbl: 'Rent',                 val: '$2,850 /unit' },
    { lbl: 'Open invoices',        val: '$450 · 1', pos: false },
    { lbl: 'Collected this month', val: '$2,850' },
    { lbl: 'Unit expenses',        val: '$320' },
    { lbl: 'Net income',           val: '$2,530', pos: true },
  ],
  rooms: [
    { room_number: '1', bed_count: 2, bathroom_count: 1, room_type: 'double', bathroom_type: 'ensuite', status: 'occupied', beds: [{ bed_number: 'Bed A', status: 'occupied' }, { bed_number: 'Bed B', status: 'occupied' }] },
    { room_number: '2', bed_count: 2, bathroom_count: 1, room_type: 'double', bathroom_type: 'shared',  status: 'partial',  beds: [{ bed_number: 'Bed A', status: 'occupied' }, { bed_number: 'Bed B', status: 'vacant' }] },
    { room_number: '3', bed_count: 1, bathroom_count: 1, room_type: 'single', bathroom_type: 'private', status: 'vacant',   beds: [{ bed_number: 'Bed A', status: 'vacant' }] },
  ],
};

function maskAcct(n) { if (!n) return '—'; const s = String(n).replace(/\s/g, ''); return s.length <= 4 ? s : `**** ${s.slice(-4)}`; }
function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
function fmtCurrency(v) { if (v == null) return '—'; return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v); }
function fmtPct(v) { if (v == null) return '—'; const n = parseFloat(v); return isNaN(n) ? String(v) : `${parseFloat(n.toFixed(2))}%`; }
const titleCase = s => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const ordinal = n => {
  if (n == null || n === '' || isNaN(n)) return null;
  const v = Number(n); const s = ['th', 'st', 'nd', 'rd']; const r = v % 100;
  return `${v}${s[(r - 20) % 10] || s[r] || s[0]}`;
};

function amenityIcon(name) {
  const map = {
    'Smart Home': 'ti-home-signal', '24 hours CCTV': 'ti-video', CCTV: 'ti-video', 'EV Charging': 'ti-bolt',
    'Near public transport': 'ti-bus', 'Short/Long term lease': 'ti-file-text', 'Zero Deposit': 'ti-shield-check',
    'Swimming Pool': 'ti-droplet', Gym: 'ti-barbell', Parking: 'ti-car', Elevator: 'ti-elevator', 'Pet Friendly': 'ti-paw',
    'Air Condition': 'ti-snowflake', Furnished: 'ti-sofa', Balcony: 'ti-door', Intercom: 'ti-phone', Dishwasher: 'ti-wash-dry',
  };
  return map[name] || 'ti-star';
}

// Session 53 fix: large click-to-enlarge lightbox (same as the PM / Landlord property pages — unchanged)
function GalleryLightbox({ items, index, onClose, onNav }) {
  const item = items[index];
  const total = items.length;
  const go = (delta) => { if (total < 1) return; onNav(((index + delta) % total + total) % total); };
  const isVideo = item?.file_type === 'VIDEO';
  const src = item?.file_url;
  return (
    <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.88)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:999 }}>
      <button onClick={onClose} style={{ position:'absolute', top:20, right:20, width:38, height:38, borderRadius:'50%', background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', zIndex:1000 }}>
        <i className="ti ti-x" style={{ fontSize:18, color:'#fff' }} />
      </button>
      {isVideo ? (
        <video src={src} controls autoPlay onClick={e => e.stopPropagation()} style={{ maxWidth:'90vw', maxHeight:'88vh', borderRadius:10, outline:'none', display:'block' }} />
      ) : (
        <img src={src} alt="" onClick={e => e.stopPropagation()} style={{ maxWidth:'90vw', maxHeight:'88vh', borderRadius:10, objectFit:'contain', display:'block' }} />
      )}
      {total > 1 && (
        <>
          <button onClick={e => { e.stopPropagation(); go(-1); }} style={{ position:'absolute', left:20, top:'50%', transform:'translateY(-50%)', width:40, height:40, borderRadius:'50%', background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
            <i className="ti ti-chevron-left" style={{ fontSize:20, color:'#fff' }} />
          </button>
          <button onClick={e => { e.stopPropagation(); go(1); }} style={{ position:'absolute', right:20, top:'50%', transform:'translateY(-50%)', width:40, height:40, borderRadius:'50%', background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
            <i className="ti ti-chevron-right" style={{ fontSize:20, color:'#fff' }} />
          </button>
          <div style={{ position:'absolute', bottom:20, left:'50%', transform:'translateX(-50%)', color:'rgba(255,255,255,0.7)', fontSize:13 }}>{index + 1} / {total}</div>
        </>
      )}
    </div>
  );
}

const MAX_AMENITIES  = 6;   // feature chips shown before "See all" (v1 showed 6)
const BANK_GROUP_MIN = 2;   // each bank group topped up to this with sample accounts
const BANKS_SHOWN    = 3;   // bank accounts shown overall before "Load more"
// StatGroup: accent per stat, cycling the harmonised ACCENT2 set (= Landlord unit page)
const FACT_ACCENTS = [ACCENT2.blue, ACCENT2.teal, ACCENT2.violet, ACCENT2.rose];

// Page-specific layout only — same values as the PM property page / Landlord unit page (V there)
const V = {
  chips:     { display: 'flex', flexWrap: 'wrap', gap: SP2.sm, paddingTop: SP2.xs },
  seeAll:    { marginTop: SP2.md },
  tabs:      { ...UI2.row(LAYOUT2.inlineGap) },
  btnRow:    { ...UI2.row(LAYOUT2.inlineGap), flexWrap: 'nowrap' },
  stack:     { ...UI2.stack(LAYOUT2.gridGap) },
  finNote:   { ...UI2.context, margin: `${SP2.md}px 0` },
  bankGrid:  { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: SP2.lg, rowGap: SP2.sm, paddingBottom: SP2.md },
  bankItem:  { borderTop: `${SZ2.hairline}px solid ${C2.divider}` },
  kvLbl:     { ...UI2.text.caption },
  kvVal:     { ...UI2.text.label, color: C2.textPrimary, marginTop: SP2.xxs },
  firstSub:  { marginTop: 0 },
  moreRow:   { display: 'flex', justifyContent: 'flex-end', paddingBottom: SP2.md },
  // Owner · Tenant │ Bank: cards fill their column, so both columns end on the same line
  fillCard:  { ...UI2.cardFill, flex: 1 },
  // Owner / Tenant tables: constant height, rows scroll inside it with the thin indicator (.un2-scroll-thin)
  tableScroll: { maxHeight: SZ2.tableScrollMax },
  eyeBtn:    UI2.btn.rowIcon(TONES2.primary, true),
  roomGrid:  { columnGap: SP2.lg, rowGap: SP2.lg },
  notWired:  { cursor: 'not-allowed' },   // v1 buttons with no action yet: full look, no fade
};

// ─── Room view pop-up (was a hand-built overlay) — standard PanelModal, 'header' layout ───
function RoomViewModal({ room, onClose }) {
  const beds = room.beds || [];
  return (
    <PanelModal
      layout="header"
      title={`Room ${room.room_number} — Details`}
      subtitle="View only"
      onClose={onClose}
      footer={<button type="button" className="un2-btn" style={UI2.btn.brand} onClick={onClose}>Close</button>}
    >
      <PanelSection title="Room Details">
        <Grid layout="two" as="div" style={V.roomGrid}>
          <FormField label="Room No."><ReadField value={room.room_number} /></FormField>
          <FormField label="Room Type"><ReadField value={ROOM_TYPES[room.room_type] || room.room_type} /></FormField>
          <FormField label="Bed Count"><ReadField value={room.bed_count} /></FormField>
          <FormField label="Bathroom Count"><ReadField value={room.bathroom_count} /></FormField>
          <FormField label="Bathroom Type"><ReadField value={BATH_TYPES[room.bathroom_type] || room.bathroom_type} /></FormField>
          <FormField label="Room Status"><ReadField value={titleCase(room.status || 'vacant')} /></FormField>
        </Grid>
      </PanelSection>
      <PanelSection title="Bed Details">
        {beds.length === 0 ? (
          <div style={UI2.emptyInline}>No bed records found for this room.</div>
        ) : (
          <Grid layout="two" as="div" style={V.roomGrid}>
            {beds.map((bed, i) => (
              <React.Fragment key={bed.id || i}>
                <FormField label="Bed Number"><ReadField value={bed.bed_number || `Bed ${i + 1}`} /></FormField>
                <FormField label="Status"><ReadField value={titleCase(bed.status || 'vacant')} /></FormField>
              </React.Fragment>
            ))}
          </Grid>
        )}
      </PanelSection>
    </PanelModal>
  );
}

// Current / Historical tab + the history list, fetched on first open of Historical (owners · tenants — unchanged calls)
function useUnitHistory(id, unitId, path) {
  const [tab, setTab]         = useState('current');
  const [rows, setRows]       = useState([]);
  const [busy, setBusy]       = useState(false);
  const [loaded, setLoaded]   = useState(false);
  const onTab = (t) => {
    setTab(t);
    if (t === 'historical' && !loaded) {
      setBusy(true);
      fetch(`${API}/api/properties/${id}/units/${unitId}/${path}/history/`, { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } })
        .then(r => (r.ok ? r.json() : [])).then(data => { setRows(Array.isArray(data) ? data : data.results || []); setLoaded(true); })
        .catch(() => setLoaded(true)).finally(() => setBusy(false));
    }
  };
  return { tab, onTab, rows, busy, loaded };
}

export default function PMUnitDetailPage() {
  const { id, unitId } = useParams();
  const inviteElig = useInviteEligibility(id);
  const navigate   = useNavigate();

  const [unit, setUnit]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch(`${API}/api/properties/${id}/units/${unitId}/`, { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(data => { setUnit(data); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [id, unitId]);

  // ── Owner / Tenant: Current / Historical (history fetched on first open — unchanged) ──
  const ownerH  = useUnitHistory(id, unitId, 'ownerships');
  const tenantH = useUnitHistory(id, unitId, 'tenants');

  const [showAllFeatures, setShowAllFeatures] = useState(false);
  const [showAllBanks, setShowAllBanks]       = useState(false);
  const [lightboxIdx, setLightboxIdx]         = useState(null);
  const [viewRoom, setViewRoom]               = useState(null);

  const u = unit || {};
  const prop = u.property || {};
  const ready = !loading && !!unit;

  // ── Header ──
  const unitNo = u.unit_number || '';
  const unitTitle = /^unit\b/i.test(unitNo) ? unitNo : `Unit ${unitNo || '—'}`;
  const status = STATUS_CFG[u.status] || (u.status ? { label: titleCase(u.status), tone: TONES2.neutral } : null);
  const address = [
    [prop.street1, prop.city, prop.state].filter(Boolean).join(', '),
    u.floor ? `Floor ${u.floor}` : null,
    u.tower || null,
  ].filter(Boolean).join(' · ');

  // ── Gallery (same rules as v1: a gallery video becomes the hero; every real item opens the lightbox) ──
  const galleryList = u.gallery_images || [];
  const heroVideoIdx = galleryList.findIndex(g => g.file_type === 'VIDEO');
  const heroIdx = heroVideoIdx !== -1 ? heroVideoIdx : 0;
  const heroItem = galleryList[heroIdx];
  const openLightbox = (idx) => { if (galleryList.length > 0 && idx != null) setLightboxIdx(idx); };
  const sideItems = galleryList.filter((_, i) => i !== heroIdx);
  const extraPhotos = Math.max(0, sideItems.length - 4);
  const bentoTiles = [0, 1, 2, 3].map(i => {
    const t = sideItems[i];
    if (!t) return { src: THUMB_FALLBACKS[i] };   // sample photo — display only
    const tile = { src: t.file_url || THUMB_FALLBACKS[i], video: t.file_type === 'VIDEO', onClick: () => openLightbox(galleryList.indexOf(t)) };
    if (i === 3 && extraPhotos > 0) tile.more = { count: `+${extraPhotos} more` };
    return tile;
  });

  // ── Stats ──
  const sampleIf = (v, s) => (v != null && v !== '' ? v : (ready ? s : null));
  const rent      = sampleIf(u.rent_amount, SAMPLE.stats.rent);
  const deposit   = sampleIf(u.security_deposit, SAMPLE.stats.deposit);
  const rooms     = sampleIf(u.total_rooms, SAMPLE.stats.rooms);
  const baths     = sampleIf(u.total_baths, SAMPLE.stats.baths);
  const unitType  = sampleIf(u.unit_type, SAMPLE.stats.unit_type);
  const leaseType = sampleIf(u.lease_type, SAMPLE.stats.lease_type);
  const facts = [
    { label: 'Rent / Mo',     icon: 'ti-cash',         value: fmtCurrency(rent) },
    { label: 'Security Dep.', icon: 'ti-shield-check', value: fmtCurrency(deposit) },
    { label: 'Unit Type',     icon: 'ti-layout-grid',  value: UNIT_TYPE_MAP[unitType] || unitType || '—' },
    { label: 'Total Beds',    icon: 'ti-bed',          value: rooms ?? '—' },
    { label: 'Total Baths',   icon: 'ti-bath',         value: baths ?? '—' },
    { label: 'Lease Type',    icon: 'ti-file-text',    value: LEASE_TYPE_MAP[leaseType] || leaseType || '—' },
  ];

  // ── Overview ──
  const floorLabel = ordinal(u.floor) ? `${ordinal(u.floor)} Floor` : '—';
  const areaLabel = (u.total_area || u.carpet_area) ? `${u.total_area ?? '—'} / ${u.carpet_area ?? '—'} sq ft` : '—';
  const listing = u.has_active_listing;
  const listingLabel = listing ? (u.active_listing_status === 'ACTIVE' ? 'Listed' : 'Listing in Progress') : 'List on Marketplace';
  const listingTitle = listing
    ? (u.active_listing_status === 'ACTIVE' ? 'This unit is already listed on the Marketplace.' : 'A listing is already in progress for this unit.')
    : undefined;

  // ── Features / services ──
  const amenitiesAreSample = ready && !(u.amenities?.length);
  const amenities = ready ? (amenitiesAreSample ? SAMPLE.amenities : u.amenities) : [];
  const shownAmenities = showAllFeatures ? amenities : amenities.slice(0, MAX_AMENITIES);
  const servicesAreSample = ready && !(u.services?.length);
  const services = (ready ? (servicesAreSample ? SAMPLE.services : u.services) : [])
    .map(s => UNIT_SERVICES.find(x => x.id === s) || { id: s, label: titleCase(s), icon: 'ti-adjustments' });

  // ── Owners: real current owners first, then sample owners; empty cells get sample values ──
  const fillOwner = (o, i) => {
    const d = SAMPLE.owners[i % SAMPLE.owners.length];
    return { ...o, owner_name: o.owner_name || d.owner_name, ownership_role: o.ownership_role || d.ownership_role,
      equity_percentage: o.equity_percentage ?? d.equity_percentage, start_date: o.start_date || d.start_date,
      end_date: o.end_date || SAMPLE.ownerEnd[i % SAMPLE.ownerEnd.length] };
  };
  const ownerHistSample = ownerH.loaded && ownerH.rows.length === 0;
  const ownerRows = ownerH.tab === 'current'
    ? (ready ? [...(u.ownerships || []), ...SAMPLE.owners].map(fillOwner) : [])
    : (ownerHistSample ? SAMPLE.ownerHistory : ownerH.rows.map(fillOwner));
  const ownersAreSample = ownerH.tab === 'current' ? ready : ownerHistSample;

  // ── Tenants: real first, sample rows when there are none ──
  const tenantCurSample = ready && !(u.tenants?.length);
  const tenantHistSample = tenantH.loaded && tenantH.rows.length === 0;
  const tenantRows = tenantH.tab === 'current'
    ? (ready ? (tenantCurSample ? SAMPLE.tenants : u.tenants) : [])
    : (tenantHistSample ? SAMPLE.tenantHistory : tenantH.rows);
  const tenantsAreSample = tenantH.tab === 'current' ? tenantCurSample : tenantHistSample;

  // ── Room-Bed (student housing only — same condition as v1) ──
  const roomsAreSample = ready && !(u.rooms?.length);
  const roomRows = ready ? (roomsAreSample ? SAMPLE.rooms : u.rooms) : [];

  // ── Bank Accounts: unit modules only (Owner Settlement · Unit Reserve — same filter as v1) ──
  const fillBank = (a, i) => {
    const d = SAMPLE.banks[i % SAMPLE.banks.length];
    return { ...a, account_number: a.account_number || d.account_number, routing_number: a.routing_number || d.routing_number,
      bank_name: a.bank_name || d.bank_name, account_type: a.account_type || d.account_type };
  };
  const realBanks = ready ? (u.bank_accounts || []).filter(a => ['OWNER_SETTLEMENT', 'UNIT_RESERVE'].includes(a.module)) : [];
  const banks = realBanks.map(fillBank);
  const bankGroups = ['OWNER_SETTLEMENT', 'UNIT_RESERVE'].map(module => {
    const real = banks.filter(a => a.module === module);
    const fill = ready ? SAMPLE.banks.filter(a => a.module === module).slice(0, Math.max(0, BANK_GROUP_MIN - real.length)) : [];
    return { title: MODULE_LABELS[module], accounts: [...real, ...fill], sample: fill.length > 0 };
  });
  const bankTotal = bankGroups.reduce((n, g) => n + g.accounts.length, 0);
  let bankLeft = showAllBanks ? bankTotal : BANKS_SHOWN;
  const shownBankGroups = bankGroups
    .map(g => { const accounts = g.accounts.slice(0, Math.max(0, bankLeft)); bankLeft -= accounts.length; return { ...g, accounts }; })
    .filter(g => g.accounts.length > 0);
  const banksAreSample = ready && (bankGroups.some(g => g.sample)
    || realBanks.some(a => !a.account_number || !a.routing_number || !a.bank_name || !a.account_type));

  const samplePill = (on, title) => on && <span style={UI2.pill()} title={title}>Sample data</span>;
  const tabChips = (h) => (
    <div style={V.tabs}>
      {['current', 'historical'].map(t => (
        <button key={t} type="button" style={UI2.filterChip(h.tab === t)} onClick={() => h.onTab(t)} aria-pressed={h.tab === t}>
          {t === 'current' ? 'Current' : 'Historical'}
        </button>
      ))}
    </div>
  );
  const kvRows = (rows) => rows.map((r, i) => (
    <div key={r.lbl} style={UI2.kvRow(i === 0)}>
      <span>{r.lbl}</span>
      <span style={{ ...UI2.kvVal, ...(r.pos != null ? UI2.signColor(r.pos) : {}) }}>{r.val}</span>
    </div>
  ));

  // ════ Header actions — Options (Edit · Delete) + List on Marketplace (same tray as the Landlord unit page) ════
  const headerActions = (
    <ActionTray
      label="Options"
      primary={(
        // Session 47 — PM listing wizard entry; once a DRAFT / PENDING_PAYMENT / ACTIVE listing exists the button is
        // relabelled and does nothing (duplicate listings are also blocked server-side)
        <button
          type="button" className="un2-btn"
          style={{ ...UI2.btn.brand, ...(listing ? V.notWired : {}) }}
          disabled={!!listing} title={listingTitle}
          onClick={() => { if (listing) return; navigate(`/pm-portal/properties/${id}/units/${unitId}/list/step-1`); }}
        >
          <i className="ti ti-building-store" style={UI2.btnIcon} aria-hidden="true" /> {listingLabel}
        </button>
      )}
    >
      <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate(`/pm-portal/properties/${id}/units/${unitId}/edit`)}>
        <i className="ti ti-pencil" style={UI2.btnIcon} aria-hidden="true" /> Edit
      </button>
      <button type="button" className="un2-raise" style={{ ...UI2.btn.outlineTone(TONES2.error), ...V.notWired }}
        title="Delete unit — coming soon" aria-label="Delete unit">
        <i className="ti ti-trash" style={UI2.btnIcon} aria-hidden="true" /> Delete
      </button>
    </ActionTray>
  );

  // ════ Unit Overview │ Financial Performance ════
  const overviewCard = (
    <SectionCard
      style={UI2.cardFill} title="Unit Overview"
      subtitle={u.description || (ready ? SAMPLE.description : '…')}
      decoration={<CardWave variant="single" height="35%" />}
    >
      <div className="un2-cols" style={{ '--un2-cols': 2 }}>
        <div>
          {kvRows([
            { lbl: 'Property / Unit',     val: `${prop.name || '—'} / ${unitNo || '—'}` },
            { lbl: 'Floor Placement',     val: floorLabel },
            { lbl: 'Tower',               val: u.tower || '—' },
            { lbl: 'Total / Carpet Area', val: areaLabel },
            { lbl: 'Rooms / Baths',       val: `${rooms ?? '—'} / ${baths ?? '—'}` },
          ])}
        </div>
        <div>
          {kvRows([
            { lbl: 'Contractual Model', val: `${LEASE_TYPE_MAP[leaseType] || leaseType || '—'} / ${SAMPLE.overview.lease_term}` },
            { lbl: 'Notice Period',     val: u.notice_period ? `${u.notice_period} Days` : SAMPLE.overview.notice_period },
            { lbl: 'Services',          val: services.length ? `${services.length} Active` : '—' },
            { lbl: 'Marketplace',       val: listing ? listingLabel : 'Not listed' },
            { lbl: 'Unit Status',       val: status ? <><span style={UI2.statusDot(status.tone)} />{status.label}</> : '—' },
          ])}
        </div>
      </div>
    </SectionCard>
  );

  const financialCard = (
    <SectionCard
      style={UI2.cardFill} title="Financial Performance"
      badge={samplePill(ready, 'Sample figures until billing is set up')}
      action={(
        <button type="button" style={{ ...UI2.btn.icon(SZ2.control.sm), ...V.notWired }} title="Open full report — available after billing setup" aria-label="Open full report">
          <i className="ti ti-external-link" aria-hidden="true" />
        </button>
      )}
    >
      {kvRows(SAMPLE.finance)}
      <div style={V.finNote}><i className="ti ti-info-circle" aria-hidden="true" /> Available after billing setup</div>
      <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, width: '100%', ...V.notWired }} title="Available after billing setup">
        <i className="ti ti-download" style={UI2.btnIcon} aria-hidden="true" /> Download PDF Report
      </button>
    </SectionCard>
  );

  // ════ Special Features │ Unit Services ════
  const featuresCard = (
    <SectionCard style={UI2.cardFill} title="Special Features" badge={samplePill(amenitiesAreSample, 'Sample features until the unit has amenities')}>
      {amenities.length === 0 ? (
        <div style={UI2.emptyInline}>{loading ? '…' : 'No features listed.'}</div>
      ) : (
        <div style={V.chips}>
          {shownAmenities.map((a, i) => {
            const name = a.amenity_name || a.name || '';
            return (
              <span key={`${name}-${i}`} style={UI2.featureChip()}>
                <i className={`ti ${amenityIcon(name)}`} style={UI2.featureChipIcon(i)} aria-hidden="true" /> {name}
              </span>
            );
          })}
        </div>
      )}
      {amenities.length > MAX_AMENITIES && (
        <div style={V.seeAll}><TextLink onClick={() => setShowAllFeatures(v => !v)}>{showAllFeatures ? 'Show less' : 'See all'}</TextLink></div>
      )}
    </SectionCard>
  );

  const servicesCard = (
    <SectionCard
      style={UI2.cardFill} title="Unit Services"
      badge={servicesAreSample ? samplePill(true, 'Sample services until the unit has services') : (services.length > 0 && <span style={UI2.pill(TONES2.success)}>{services.length} Active</span>)}
    >
      {services.length === 0 ? (
        <div style={UI2.emptyInline}>{loading ? '…' : 'No services active.'}</div>
      ) : (
        <div style={V.chips}>
          {services.map((s, i) => (
            <span key={s.id} style={UI2.featureChip()}>
              <i className={`ti ${s.icon}`} style={UI2.featureChipIcon(i)} aria-hidden="true" /> {s.label}
            </span>
          ))}
        </div>
      )}
    </SectionCard>
  );

  // ════ Owner Details │ Bank Accounts ════
  const ownerCard = (
    <SectionCard
      style={V.fillCard} title="Owner Details"
      badge={samplePill(ownersAreSample, 'Sample rows until the unit has more ownership records')}
      action={tabChips(ownerH)}
    >
      <div className="un2-scroll-thin" style={V.tableScroll}>
        <DataTable
          size="sm"   // mini table (= PM property Owner Details)
          columns={[
            { key: 'uid',   label: 'User ID',    type: 'secondary', fit: true, render: o => `#${o.owner_display_id || o.id}` },
            { key: 'name',  label: 'Owner Name', type: 'primary',   width: 1.4, render: o => <span style={UI2.tableClip} title={o.owner_name}>{o.owner_name || '—'}</span> },
            { key: 'role',  label: 'Role',       type: 'text',      render: o => <span style={UI2.tableClip} title={titleCase(o.ownership_role)}>{titleCase(o.ownership_role) || '—'}</span> },
            { key: 'stake', label: 'Stake',      type: 'text',      fit: true, render: o => fmtPct(o.equity_percentage) },
            { key: 'start', label: 'Start DT',   type: 'secondary', fit: true, render: o => fmtDate(o.start_date) },
            { key: 'end',   label: 'End DT',     type: 'secondary', fit: true, render: o => (o.end_date ? fmtDate(o.end_date) : '—') },
          ]}
          rows={ownerH.busy && ownerH.tab === 'historical' ? [] : ownerRows}
          rowKey={(o, i) => `${o.id}-${i}`}
          empty={<div style={UI2.emptyInline}>
            {ownerH.busy && ownerH.tab === 'historical' ? 'Loading…' : ownerH.tab === 'current' ? 'No current owners on record.' : 'No ownership history found.'}
          </div>}
        />
      </div>
    </SectionCard>
  );

  const bankCard = (
    <SectionCard
      style={V.fillCard} title="Bank Accounts"
      badge={samplePill(banksAreSample, 'Sample accounts / details fill the gaps until the unit has full bank account data')}
    >
      {!ready && <div style={UI2.emptyInline}>{loading ? '…' : 'No bank accounts configured.'}</div>}
      {ready && shownBankGroups.map((g, gi) => (
        <div key={g.title}>
          <div style={{ ...UI2.subhead, ...(gi === 0 ? V.firstSub : {}) }}>{g.title}</div>
          {g.accounts.map((acct, i) => {
            const stateTone = acct.is_skipped ? TONES2.purple : acct.is_verified ? TONES2.success : TONES2.neutral;
            return (
              <div key={i} style={i === 0 ? undefined : V.bankItem}>
                <ListRow
                  leading={<div style={UI2.iconBox(SZ2.icon.md, TONES2.primary)}><i className="ti ti-building-bank" aria-hidden="true" /></div>}
                  title={MODULE_LABELS[acct.module] || titleCase(acct.module) || 'Account'}
                  meta={acct.auto_refill != null ? `Auto-refill: ${acct.auto_refill ? 'Yes' : 'No'}` : undefined}
                  trailing={(
                    <span style={UI2.statusPill(stateTone)}>
                      <span style={UI2.statusDot(stateTone)} />{acct.is_skipped ? 'Skipped' : acct.is_verified ? 'Verified' : 'Locked'}
                    </span>
                  )}
                />
                {acct.is_skipped ? (
                  <div style={{ ...UI2.text.caption, paddingBottom: SP2.md }}>Not configured</div>
                ) : (
                  <div style={V.bankGrid}>
                    <div><div style={V.kvLbl}>Account #</div><div style={V.kvVal}>{maskAcct(acct.account_number)}</div></div>
                    <div><div style={V.kvLbl}>Routing / IFSC</div><div style={V.kvVal}>{acct.routing_number || '—'}</div></div>
                    <div><div style={V.kvLbl}>Bank Name</div><div style={V.kvVal}>{acct.bank_name || '—'}</div></div>
                    <div><div style={V.kvLbl}>Account Type</div><div style={V.kvVal}>{acct.account_type || '—'}</div></div>
                    {acct.min_threshold != null && (
                      <div><div style={V.kvLbl}>Min Threshold</div><div style={V.kvVal}>{fmtCurrency(acct.min_threshold)}</div></div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {bankTotal > BANKS_SHOWN && (
        <div style={V.moreRow}>
          <TextLink onClick={() => setShowAllBanks(p => !p)}>{showAllBanks ? 'Load less' : 'Load more'}</TextLink>
        </div>
      )}
      <div style={UI2.cardFoot}>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, width: '100%', ...V.notWired }} title="Coming soon">
          <i className="ti ti-settings" style={UI2.btnIcon} aria-hidden="true" /> Manage Credentials
        </button>
      </div>
    </SectionCard>
  );

  // ════ Room-Bed Details (student housing) ════
  const roomBedCard = (
    <SectionCard title="Room-Bed Details" badge={samplePill(roomsAreSample, 'Sample rooms until the unit has room records')}>
      <DataTable
        size="sm"
        columns={[
          { key: 'room',  label: 'Room',      type: 'primary', render: r => `Room ${r.room_number}` },
          { key: 'beds',  label: 'Beds',      type: 'text',    fit: true, render: r => r.bed_count ?? '—' },
          { key: 'baths', label: 'Baths',     type: 'text',    fit: true, render: r => r.bathroom_count ?? '—' },
          { key: 'type',  label: 'Type',      type: 'secondary', render: r => ROOM_TYPES[r.room_type] || titleCase(r.room_type) || '—' },
          { key: 'occ',   label: 'Occupancy', type: 'status',  fit: true, render: r => {
            const o = OCCUPANCY[r.status] || OCCUPANCY.vacant;
            return <span style={{ ...UI2.statusPill(o.tone), fontSize: 'inherit' }}><span style={UI2.statusDot(o.tone)} />{o.label}</span>;
          } },
          { key: 'act',   label: 'Action',    fit: true, render: r => (
            <button type="button" style={V.eyeBtn} onClick={() => setViewRoom(r)} title="View room" aria-label={`View room ${r.room_number}`}>
              <i className="ti ti-eye" aria-hidden="true" />
            </button>
          ) },
        ]}
        rows={roomRows}
        rowKey={(r, i) => r.id || `${r.room_number}-${i}`}
      />
    </SectionCard>
  );

  // ════ Tenant Details ════
  const studentHousing = !!u.student_housing;
  const tenantCard = (
    <SectionCard
      style={V.fillCard} title="Tenant Details"
      badge={samplePill(tenantsAreSample, 'Sample rows until the unit has tenant records')}
      action={tabChips(tenantH)}
    >
      <div className="un2-scroll-thin" style={V.tableScroll}>
        <DataTable
          size="sm"
          columns={[
            ...(studentHousing ? [
              { key: 'room', label: 'Room', type: 'primary', fit: true, render: t => t.room || '—' },
              { key: 'bed',  label: 'Bed',  type: 'text',    fit: true, render: t => t.bed || '—' },
            ] : []),
            { key: 'tid',   label: 'Tenant ID',   type: 'secondary', fit: true, render: t => `#${t.id}` },
            { key: 'name',  label: 'Tenant Name', type: 'primary',   width: 1.4, render: t => <span style={UI2.tableClip} title={t.tenant_name}>{t.tenant_name || '—'}</span> },
            { key: 'lease', label: 'Lease ID',    type: 'secondary', fit: true, render: t => t.lease_id || '—' },
            { key: 'start', label: 'LS Start DT', type: 'secondary', fit: true, render: t => fmtDate(t.lease_start) },
            { key: 'end',   label: 'LS End DT',   type: 'secondary', fit: true, render: t => fmtDate(t.lease_end) },
          ]}
          rows={tenantH.busy && tenantH.tab === 'historical' ? [] : tenantRows}
          rowKey={(t, i) => `${t.id}-${i}`}
          empty={<div style={UI2.emptyInline}>
            {tenantH.busy && tenantH.tab === 'historical' ? 'Loading…' : tenantH.tab === 'current' ? 'No current tenants.' : 'No tenant history found.'}
          </div>}
        />
      </div>
    </SectionCard>
  );

  return (
    <>
      <PMPageShell activeId="all-props" animate searchPlaceholder="Search…">
        {error && !unit && (
          <div style={UI2.errorBanner}><i className="ti ti-alert-triangle" aria-hidden="true" /> Failed to load unit: {error}</div>
        )}

        <Breadcrumb items={[
          { label: 'Properties', onClick: () => navigate(-1) },
          { label: prop.name || '…', onClick: () => navigate(`/pm-portal/properties/${id}`) },
          { label: unitNo ? unitTitle : '…' },
        ]} />

        {/* ── HEADER: Unit N · status · Invite · property, address, floor, tower │ Options + List on Marketplace ── */}
        <DetailHeader
          title={loading ? <span className="un2-skel" style={UI2.skeleton(SZ2.skeletonTitle, SZ2.control.lg)} /> : unitTitle}
          badge={status?.label}
          badgeTone={status?.tone}
          action={ready && <InviteApplicationButton eligibility={inviteElig} level="UNIT" unitId={unitId} />}
          meta={loading ? null : ([prop.name, address].filter(Boolean).join(' – ') || null)}
          aside={ready && headerActions}
        />

        {/* ── GALLERY: wide main photo / video · 2 × 2 photos ── */}
        <PhotoBento
          gallery
          label="Primary view"
          main={{
            src: heroItem?.file_url || HERO_FALLBACK,
            video: heroItem?.file_type === 'VIDEO',
            onClick: heroItem ? () => openLightbox(heroIdx) : undefined,
          }}
          tiles={bentoTiles}
          badge={heroVideoIdx !== -1 && <><i className="ti ti-player-play-filled" aria-hidden="true" /> Video Tour</>}
        />

        {/* ── 6 FACTS — same StatGroup as the Landlord unit page ── */}
        <StatGroup fill items={facts.map((f, i) => ({ ...f, value: ready ? f.value : '—', accent: FACT_ACCENTS[i % FACT_ACCENTS.length] }))} />

        <Grid layout="wideLeft">{overviewCard}{financialCard}</Grid>
        <Grid layout="two">{featuresCard}{servicesCard}</Grid>
        {/* Two stacked columns, so a short card never leaves a hole beside a tall one:
            left = Owner Details · Room-Bed (student housing) · Tenant Details │ right = Bank Accounts */}
        <Grid layout="wideLeft">
          <div style={V.stack}>
            {ownerCard}
            {studentHousing && roomBedCard}
            {tenantCard}
          </div>
          <div style={V.stack}>
            {bankCard}
          </div>
        </Grid>

        {/* ── Promotions — side by side, full width (= PM property page) ── */}
        <Grid layout="two">
          <InsightCard tone={TONES2.primary} icon="ti-shield-check" title="Get Verified Elite Status" actionLabel="Apply Now">
            Verified Elite PMs receive 3× more landlord inquiries and priority listing placement.
          </InsightCard>
          <InsightCard tone={TONES2.success} icon="ti-credit-card" title="Automate Rent Collection" actionLabel="Set Up">
            Set up auto-collection and never chase a late payment again.
          </InsightCard>
        </Grid>

        <PageFooter />
      </PMPageShell>

      {lightboxIdx !== null && galleryList.length > 0 && (
        <GalleryLightbox items={galleryList} index={lightboxIdx} onClose={() => setLightboxIdx(null)} onNav={setLightboxIdx} />
      )}
      {viewRoom && <RoomViewModal room={viewRoom} onClose={() => setViewRoom(null)} />}
    </>
  );
}
