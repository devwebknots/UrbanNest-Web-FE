import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PMPageShell, Grid, Breadcrumb, PageFooter } from '../../components/layout';
import {
  SectionCard, ListRow, EmptyState, DataTable, TextLink, ActionTray, DetailHeader, StatGroup,
  PhotoBento, AssetRow, InsightCard, ChoiceTile, StatSpark,
} from '../../components/ui';
import { C2, TONES2, ACCENT2, SP2, SZ2, LAYOUT2, pad, UI2 } from '../../constants';
// LST-12 — PM Portal entry point into the Multi-Unit Listing flow, mirroring
// LandlordPropertyDetailPage.jsx's "List Multi Units" button + the real
// LST-8 "List Ready" readiness gate (see PMUnitSelection.jsx's own header
// note for why this is a duplicate of LandlordUnitSelection.jsx rather than
// a persona-prop extension of it).
import PMUnitSelection from '../PMPortal/Listing/PMUnitSelection';
// PM Direct Application Link — "Invite Application" (placement decided by the backend).
import InviteApplicationButton, { useInviteEligibility } from '../ApplicationIntake/InviteApplication';
// Sample month series for the header trend bars (same sample the Landlord property page uses)
import { PROPERTY_DEMO } from '../Landlord/propertyDemoData';

// ─── Design System v2 — PM Property Detail ───────────────────────────────────
// Same model as the Landlord property page (pages/Landlord/LandlordPropertyDetailPage.jsx), PM content kept.
// Data calls are unchanged:
//   GET /api/properties/<id>/                       (property)
//   GET /api/properties/<id>/units/                 (units)
//   GET /api/properties/<id>/ownerships/history/    (Owner Details → Historical, on demand)
// Layout:
//   Breadcrumb · DetailHeader (name · status · Invite / Delete / Edit · address │ StatGroup)
//   PhotoBento (main photo / video · 3 tiles, "+N more") — click → lightbox
//   one panel, divided columns (un2-cols): Overview + Special Features │ Property Type │ Financial Performance
//   Units Summary (AssetRow rows · Add Unit + List Multi Units)
//   Owner Details (Current / Historical table) │ Bank Accounts
//   Get Verified Elite Status │ Automate Rent Collection
// Values the API doesn't send yet use sample data (marked "Sample data" where a whole block is sample).

const STATUS_CFG = {
  ACTIVE:                       { label: 'Active',                     tone: TONES2.success },
  DRAFT:                        { label: 'Draft',                      tone: TONES2.neutral },
  PENDING:                      { label: 'Pending',                    tone: TONES2.purple },
  PENDING_OWNER_VERIFICATION:   { label: 'Pending',                    tone: TONES2.purple },   // every PENDING_* status reads just 'Pending'
  PENDING_OWNERSHIP_SUBMISSION: { label: 'Pending',                    tone: TONES2.purple },
  SUBMITTED:                    { label: 'Submitted',                  tone: TONES2.primary },
  INACTIVE:                     { label: 'Inactive',                   tone: TONES2.neutral },
  UNDER_REVIEW:                 { label: 'Under Review',               tone: TONES2.purple },
};

// Property Type tiles — every type once (no duplicates). The backend sends both TOWN_HOME and TOWNHOME for
// town homes, so TOWN_HOME is matched as an alias of TOWNHOME. Types marked future: true aren't in the backend
// yet — sample tiles so the column shows the full range (they're never selected).
const PROP_TYPES = [
  { key: 'APARTMENT_COMPLEX',  label: 'Apartment',        icon: 'ti-building'            },
  { key: 'MULTI_FAMILY',       label: 'Multi Family',     icon: 'ti-building-community'  },
  { key: 'SINGLE_FAMILY',      label: 'Single Family',    icon: 'ti-home-2',              future: true },
  { key: 'TOWNHOME',           label: 'Town Homes',       icon: 'ti-buildings'           },
  { key: 'INDIVIDUAL_HOUSE',   label: 'Individual Home',  icon: 'ti-home'                },
  { key: 'CONDOMINIUM',        label: 'Condos',           icon: 'ti-building-skyscraper' },
  { key: 'STUDENT_HOUSING',    label: 'Student Housing',  icon: 'ti-school'              },
  { key: 'VILLA',              label: 'Villa',            icon: 'ti-trees'               },
  { key: 'SERVICED_APARTMENT', label: 'Serviced Apt',     icon: 'ti-bell-ringing'        },
  { key: 'DUPLEX',             label: 'Duplex',           icon: 'ti-layout-columns',      future: true },
  { key: 'SENIOR_LIVING',      label: 'Senior Living',    icon: 'ti-heart-handshake',     future: true },
  { key: 'CO_LIVING',          label: 'Co-living',        icon: 'ti-users-group',         future: true },
  { key: 'VACATION_RENTAL',    label: 'Vacation Rental',  icon: 'ti-beach',               future: true },
  { key: 'MOBILE_HOME',        label: 'Mobile Home',      icon: 'ti-caravan',             future: true },
  { key: 'COMMERCIAL',         label: 'Commercial',       icon: 'ti-briefcase'           },
  { key: 'MIXED_USE',          label: 'Mixed Use',        icon: 'ti-building-store'      },
];
const TYPE_ALIAS = { TOWN_HOME: 'TOWNHOME' };
// Tiles shown: Apartment … Villa. The rest (Serviced Apt → Mixed Use) stay only so a property OF that type still
// shows its own (selected) tile.
const SHOWN_TYPES = PROP_TYPES.slice(0, PROP_TYPES.findIndex(p => p.key === 'SERVICED_APARTMENT'));

const MODULE_LABELS = {
  RENT_COLLECTION: 'Rent Account', OPERATIONAL: 'Operational Account',
  RENT: 'Rent Account',
  SECURITY_DEPOSIT: 'Security Deposit', SECURITY: 'Security Deposit',
  RESERVE: 'Reserve Account', OWNER_SETTLEMENT: 'Owner Settlement',
  TAX: 'Tax Account', MAINTENANCE: 'Maintenance Fund',
  PM_OPERATING: 'PM Operating', PM_TRUST: 'PM Trust',
};

// Unit status → tag (no yellow: pending / coming soon = violet)
const UNIT_STATUS = {
  AVAILABLE:                    TONES2.success,
  OCCUPIED:                     TONES2.primary,
  COMING_SOON:                  TONES2.purple,
  DRAFT:                        TONES2.neutral,
  PENDING_OWNERSHIP_SUBMISSION: TONES2.purple,
};

const HERO_FALLBACK = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=900&auto=format&fit=crop';
const THUMB_FALLBACKS = [
  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1615529182904-14819c35db37?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=400&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&auto=format&fit=crop',
];
const UNIT_PHOTOS = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=400&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=400&q=80',
  'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&q=80',
];

// ─── Sample data (shown only where the API sends nothing) ────────────────────
const SAMPLE = {
  description: 'A calm, light-filled residence with landscaped courtyards, secure parking and easy access to transport — designed for long-term, hassle-free living.',
  amenities: ['Swimming Pool', 'Gym', 'Parking', 'Elevator', '24 hours CCTV', 'Laundry', 'EV Charging'].map(n => ({ amenity_name: n })),
  // Owner Details → Historical, when the history API returns nothing
  history: [
    { id: 'S-0907', owner_name: 'Daniel Brooks', ownership_role: 'PRIMARY_OWNER', equity_percentage: 100, start_date: '2018-04-02', end_date: '2022-12-31' },
    { id: 'S-0911', owner_name: 'Helen Ortiz',   ownership_role: 'CO_OWNER',      equity_percentage: 40,  start_date: '2020-06-15', end_date: '2022-12-31' },
    { id: 'S-0688', owner_name: 'Arbor Holdings LLC', ownership_role: 'CORPORATE_OWNER', equity_percentage: 100, start_date: '2012-09-01', end_date: '2018-03-31' },
  ],
  // Owner Details → Current: 15 sample owners (stakes add up to 100%) shown after the real owners
  owners: [
    { id: 'S-1001', owner_name: 'Marcus Vance', ownership_role: 'PRIMARY_OWNER', equity_percentage: 20, start_date: '2023-01-15' },
    { id: 'S-1002', owner_name: 'Priya Nair', ownership_role: 'CO_OWNER', equity_percentage: 12, start_date: '2023-01-15' },
    { id: 'S-1003', owner_name: 'Leo Hartmann', ownership_role: 'CO_OWNER', equity_percentage: 10, start_date: '2023-03-01' },
    { id: 'S-1004', owner_name: 'Sofia Marquez', ownership_role: 'CO_OWNER', equity_percentage: 8, start_date: '2023-04-10' },
    { id: 'S-1005', owner_name: 'Ethan Clarke', ownership_role: 'INVESTOR', equity_percentage: 8, start_date: '2023-06-22' },
    { id: 'S-1006', owner_name: 'Amara Okafor', ownership_role: 'CO_OWNER', equity_percentage: 7, start_date: '2023-08-05' },
    { id: 'S-1007', owner_name: 'Noah Fischer', ownership_role: 'INVESTOR', equity_percentage: 6, start_date: '2023-09-18' },
    { id: 'S-1008', owner_name: 'Hannah Kim', ownership_role: 'CO_OWNER', equity_percentage: 6, start_date: '2023-11-02' },
    { id: 'S-1009', owner_name: 'Ravi Menon', ownership_role: 'INVESTOR', equity_percentage: 5, start_date: '2024-01-12' },
    { id: 'S-1010', owner_name: 'Grace Whitfield', ownership_role: 'CO_OWNER', equity_percentage: 5, start_date: '2024-02-27' },
    { id: 'S-1011', owner_name: 'Lucas Moreau', ownership_role: 'INVESTOR', equity_percentage: 4, start_date: '2024-04-08' },
    { id: 'S-1012', owner_name: 'Isabella Rossi', ownership_role: 'CO_OWNER', equity_percentage: 3, start_date: '2024-05-30' },
    { id: 'S-1013', owner_name: 'Owen Gallagher', ownership_role: 'INVESTOR', equity_percentage: 2, start_date: '2024-07-15' },
    { id: 'S-1014', owner_name: 'Mei Tanaka', ownership_role: 'CO_OWNER', equity_percentage: 2, start_date: '2024-09-03' },
    { id: 'S-1015', owner_name: 'Arbor Holdings LLC', ownership_role: 'CORPORATE_OWNER', equity_percentage: 2, start_date: '2024-10-21' },
  ],
  // Bank Accounts: sample accounts per group — each group is topped up to BANK_GROUP_MIN with these when the
  // property has fewer real accounts there, so every group shows 2 + Load more
  banks: [
    { module: 'RENT_COLLECTION',  account_number: '000123454821', routing_number: '021000021', bank_name: 'Chase Bank',      account_type: 'Checking', is_verified: true,  auto_refill: true },
    { module: 'SECURITY_DEPOSIT', account_number: '000987650274', routing_number: '026009593', bank_name: 'Bank of America', account_type: 'Savings',  is_verified: true,  auto_refill: false, min_threshold: 2500 },
    { module: 'TAX',              account_number: '000771204455', routing_number: '026009593', bank_name: 'Bank of America', account_type: 'Checking', is_verified: false, auto_refill: false },
    { module: 'MAINTENANCE',      account_number: '000610093318', routing_number: '121000248', bank_name: 'Wells Fargo',     account_type: 'Checking', is_verified: true,  auto_refill: true,  min_threshold: 1000 },
    { module: 'RESERVE',          account_number: '000556781390', routing_number: '121000248', bank_name: 'Wells Fargo',     account_type: 'Savings',  is_verified: true,  auto_refill: true,  min_threshold: 5000 },
    { module: 'RESERVE',          account_number: '000556784412', routing_number: '021000021', bank_name: 'Chase Bank',      account_type: 'Savings',  is_verified: true,  auto_refill: false, min_threshold: 3000 },
    { module: 'RESERVE',          account_number: '000556789035', routing_number: '026009593', bank_name: 'Bank of America', account_type: 'Money Market', is_verified: false, auto_refill: false },
    { module: 'OWNER_SETTLEMENT', account_number: '000342119867', routing_number: '021000021', bank_name: 'Chase Bank',      account_type: 'Checking', is_verified: false, auto_refill: false },
    { module: 'OWNER_SETTLEMENT', account_number: '000342115520', routing_number: '121000248', bank_name: 'Wells Fargo',     account_type: 'Checking', is_verified: true,  auto_refill: false },
    { module: 'OWNER_SETTLEMENT', account_number: '000342117793', routing_number: '026009593', bank_name: 'Bank of America', account_type: 'Savings',  is_verified: true,  auto_refill: true },
  ],
  unit: [
    { rooms: 2, baths: 2, area: '1,050 sqft', rent: 2850 },
    { rooms: 1, baths: 1, area: '720 sqft',   rent: 1950 },
    { rooms: 3, baths: 2, area: '1,380 sqft', rent: 3600 },
  ],
  // Financial Performance (no billing API yet) — this month, sample figures
  finance: [
    { lbl: 'Paid invoices',          val: '$18,400 · 12' },
    { lbl: 'Open invoices',          val: '$2,150 · 3', pos: false },
    { lbl: 'Rent',                   val: '$2,850 /unit' },
    { lbl: 'Collected this month',   val: '$24,600' },
    { lbl: 'Operating expenses',     val: '$6,320' },
    { lbl: 'Net operating income',   val: '$18,280', pos: true },
  ],
  occupancy: 92,
  collection: 96,
};

const API = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

function maskAcct(n) { if (!n) return '—'; const s = String(n).replace(/\s/g, ''); return s.length <= 4 ? s : `**** ${s.slice(-4)}`; }
function fmtDate(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
function fmtCurrency(v) { if (v == null) return null; return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v); }
function fmtPct(v) { if (v == null) return '—'; const n = parseFloat(v); return isNaN(n) ? String(v) : `${parseFloat(n.toFixed(2))}%`; }
const titleCase = s => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

function amenityIcon(name) {
  const map = {
    'Smart Home': 'ti-home-signal', '24 hours CCTV': 'ti-video', CCTV: 'ti-video', 'EV Charging': 'ti-bolt',
    'Near public transport': 'ti-bus', 'Short/Long term lease': 'ti-file-text', 'Zero Deposit': 'ti-shield-check',
    'Swimming Pool': 'ti-droplet', Gym: 'ti-barbell', Parking: 'ti-car', Elevator: 'ti-elevator', 'Pet Friendly': 'ti-paw',
    'Community Hall': 'ti-users', Laundry: 'ti-wash', Rooftop: 'ti-building',
  };
  return map[name] || 'ti-star';
}

function getUnitPhoto(unit, i) {
  return unit.primary_image || unit.main_image_url || UNIT_PHOTOS[i % UNIT_PHOTOS.length];
}

// Session 53 fix: large click-to-enlarge lightbox (same as the Landlord property page — unchanged)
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

// Header trend bars: sample months with the newest bar pinned to the live figure (same as the Landlord page)
const statTrend = (sample, current) => sample.map((m, i) => (i === sample.length - 1 ? { ...m, value: current } : m));

const MAX_AMENITIES = 6;   // feature chips shown before "See all"
const MAX_UNITS     = 5;   // unit rows shown before "View all units" (v1 showed 5)

// Page-specific layout only — same values as the Landlord property page (V there)
const V = {
  infoPanel: { padding: pad(SP2.xxl, SP2.xxl) },
  col:       { ...UI2.stack(SP2.md) },
  desc:      { ...UI2.text.label, whiteSpace: 'pre-wrap' },
  chips:     { display: 'flex', flexWrap: 'wrap', gap: SP2.sm },
  // Property Type tiles: TWO columns side by side, ONE line each, never cut. Each column is at least as wide as
  // its longest name (minmax(max-content, 1fr)) and the spare width is shared out after that — so the column with
  // "Individual Home" / "Student Housing" takes the room the shorter names don't need. Tiles fill their column
  // (same width per column), so both columns' edges line up.
  tiles:     { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(max-content, 1fr))', gap: SP2.sm },
  finNote:   { ...UI2.context, marginTop: SP2.xs },
  ownerTabs: { ...UI2.row(LAYOUT2.inlineGap) },
  bankHead:  { ...UI2.row(SP2.sm) },
  bankGrid:  { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: SP2.lg, rowGap: SP2.sm, padding: pad(0, 0, SP2.md) },
  bankItem:  { borderTop: `${SZ2.hairline}px solid ${C2.divider}` },
  kvLbl:     { ...UI2.text.caption },   // sentence-case field label — the CAPS style is the group sub-heading (UI2.subhead)
  firstSub:  { marginTop: 0 },
  moreRow:   { display: 'flex', justifyContent: 'flex-end', paddingBottom: SP2.md },   // Load more / Load less on the right
  kvVal:     { ...UI2.text.label, color: C2.textPrimary, marginTop: SP2.xxs },
  hidden:    { display: 'none' },
  // button pairs (header · unit rows): the standard inline gap between buttons, one line
  hug:       { alignSelf: 'start' },   // card grows with its content only — never stretched to the taller card beside it
  btnRow:    { ...UI2.row(LAYOUT2.inlineGap), flexWrap: 'nowrap' },
  notWired:  { cursor: 'not-allowed' },   // v1 buttons with no action yet: full look, no fade
};

export default function PMPropertyDetailPage() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [property, setProperty] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [units, setUnits]       = useState([]);
  const inviteElig = useInviteEligibility(id);

  useEffect(() => {
    setLoading(true);
    const token = localStorage.getItem('access_token');
    fetch(`${API}/api/properties/${id}/`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(data => { setProperty(data); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
    fetch(`${API}/api/properties/${id}/units/`, { headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } })
      .then(r => r.ok ? r.json() : []).then(data => setUnits(Array.isArray(data) ? data : [])).catch(() => {});
  }, [id]);

  // ── "Add images" (same tile as the Landlord property page) ──
  // PM properties show their photos from the gallery list (gallery_images), so a new photo goes to the
  // property's gallery — POST /api/properties/<id>/gallery/ (file_url + file_type IMAGE), the same endpoint the
  // Landlord Edit Property modal uses for its video — then the property is read again so the photo appears.
  const imageInputRef = useRef(null);
  const [uploadingImage, setUploadingImage]     = useState(false);
  const [imageUploadError, setImageUploadError] = useState(null);
  const handleAddImageFile = async (file) => {
    if (!file) return;
    setUploadingImage(true);
    setImageUploadError(null);
    try {
      const token = localStorage.getItem('access_token');
      const fd = new FormData();
      fd.append('file_url', file);
      fd.append('file_type', 'IMAGE');
      const res = await fetch(`${API}/api/properties/${id}/gallery/`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd,
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.detail || e.error || `Upload failed (${res.status})`);
      }
      const r = await fetch(`${API}/api/properties/${id}/`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setProperty(await r.json());
    } catch (e) {
      setImageUploadError(e.message || 'Upload failed. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  // ── Owner Details: Current / Historical (history fetched on first open — unchanged) ──
  const [ownerTab, setOwnerTab]           = useState('current');
  const [history, setHistory]             = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  function onOwnerTab(t) {
    setOwnerTab(t);
    if (t === 'historical' && !historyLoaded) {
      setHistoryLoading(true);
      const token = localStorage.getItem('access_token');
      fetch(`${API}/api/properties/${id}/ownerships/history/`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() : []).then(data => { setHistory(Array.isArray(data) ? data : data.results || []); setHistoryLoaded(true); })
        .catch(() => setHistoryLoaded(true)).finally(() => setHistoryLoading(false));
    }
  }

  const [showAllFeatures, setShowAllFeatures]     = useState(false);
  const [showAllUnits, setShowAllUnits]           = useState(false);
  const [showUnitSelection, setShowUnitSelection] = useState(false);
  const [lightboxIdx, setLightboxIdx]             = useState(null);
  const [showAllBanks, setShowAllBanks]           = useState(false);   // Bank Accounts: false = first BANKS_SHOWN only

  const prop = property || {};
  const ready = !loading && !!property;

  // ── Gallery (same rules as v1: a gallery video becomes the hero; every real item opens the lightbox) ──
  const galleryList = prop.gallery_images || [];
  const heroVideoIdx = galleryList.findIndex(g => g && typeof g !== 'string' && g.file_type === 'VIDEO');
  const heroIsVideo = heroVideoIdx !== -1;
  const heroVideoItem = heroIsVideo ? galleryList[heroVideoIdx] : null;
  const thumbItems = heroIsVideo ? galleryList.filter((_, i) => i !== heroVideoIdx) : galleryList;
  const heroObj = heroIsVideo ? { file_url: heroVideoItem.file_url, file_type: 'VIDEO' }
    : (prop.primary_image ? { file_url: prop.primary_image, file_type: 'IMAGE' } : null);
  const realThumbObjs = thumbItems.filter(t => t && typeof t !== 'string');
  const lightboxItems = [...(heroObj ? [heroObj] : []), ...realThumbObjs];
  const openLightbox = idx => { if (lightboxItems.length > 0 && idx != null) setLightboxIdx(idx); };
  const thumbSrc = t => (typeof t === 'string' ? t : t?.file_url || t?.image_url);
  const extraPhotos = Math.max(0, realThumbObjs.length - 3);
  const bentoMain = heroIsVideo
    ? { src: heroVideoItem.file_url || HERO_FALLBACK, video: true, onClick: () => openLightbox(0) }
    : { src: prop.primary_image || HERO_FALLBACK, onClick: heroObj ? () => openLightbox(0) : undefined };
  const bentoTiles = [0, 1, 2].map(i => {
    const t = realThumbObjs[i];
    if (!t) return { src: THUMB_FALLBACKS[i] };
    const tile = { src: thumbSrc(t) || THUMB_FALLBACKS[i], onClick: () => openLightbox((heroObj ? 1 : 0) + i) };
    if (i === 2 && extraPhotos > 0) tile.more = { count: `+${extraPhotos}`, text: 'Photos' };
    return tile;
  });

  // ── Stats (header) ──
  const occupiedCount = units.filter(u => u.status === 'OCCUPIED').length;
  const occ = units.length ? Math.round((occupiedCount / units.length) * 100) : SAMPLE.occupancy;
  const status = STATUS_CFG[prop.status] || (prop.status ? (prop.status.startsWith('PENDING') ? { label: 'Pending', tone: TONES2.purple } : { label: titleCase(prop.status), tone: TONES2.neutral }) : null);
  const address = [prop.street_address, prop.city, prop.state, prop.zip_code].filter(Boolean).join(', ');

  // ── Overview + Special Features ──
  const description = prop.description || (ready ? SAMPLE.description : '…');
  const amenities = ready ? (prop.amenities?.length ? prop.amenities : SAMPLE.amenities) : [];
  const shownAmenities = showAllFeatures ? amenities : amenities.slice(0, MAX_AMENITIES);

  // ── Property Type: the property's own type first (selected), then every other type ──
  const typeKey = TYPE_ALIAS[prop.property_type] || prop.property_type;
  const activeType = PROP_TYPES.find(p => p.key === typeKey);
  const typeTiles = activeType ? [activeType, ...SHOWN_TYPES.filter(p => p !== activeType)] : SHOWN_TYPES;

  // ── Owners / banks ──
  // Current: the real owners first, then the 15 sample owners (badge "Sample data") until the API sends more
  const realOwners = ready ? (prop.ownerships || []) : [];
  // empty cells get sample values so the table never shows bare dashes — End DT for a current owner = a sample
  // term end (spread over 2027–2031 by position)
  const SAMPLE_END = ['2027-12-31', '2028-06-30', '2029-03-31', '2030-12-31', '2031-09-30'];
  const fillOwner = (o, i) => ({
    ...o,
    owner_name: o.owner_name || SAMPLE.owners[i % SAMPLE.owners.length].owner_name,
    ownership_role: o.ownership_role || SAMPLE.owners[i % SAMPLE.owners.length].ownership_role,
    equity_percentage: o.equity_percentage ?? SAMPLE.owners[i % SAMPLE.owners.length].equity_percentage,
    start_date: o.start_date || SAMPLE.owners[i % SAMPLE.owners.length].start_date,
    end_date: o.end_date || SAMPLE_END[i % SAMPLE_END.length],
  });
  const currentOwners = ready ? [...realOwners, ...SAMPLE.owners].map(fillOwner) : [];
  const historyIsSample = historyLoaded && history.length === 0;
  const ownerRows = ownerTab === 'current' ? currentOwners : (historyIsSample ? SAMPLE.history : history.map(fillOwner));
  const ownersAreSample = ownerTab === 'current' ? ready : historyIsSample;
  // real accounts with empty details (number · routing · bank · type) get sample values in those fields, so no
  // row shows bare dashes — picked by position so each account differs
  const fillBank = (a, i) => {
    const d = SAMPLE.banks[i % SAMPLE.banks.length];
    return { ...a, account_number: a.account_number || d.account_number, routing_number: a.routing_number || d.routing_number,
      bank_name: a.bank_name || d.bank_name, account_type: a.account_type || d.account_type };
  };
  const banks = ready ? (prop.bank_accounts || []).map(fillBank) : [];
  // Bank Accounts grouped under 3 sub-headings: Reserve → Reserve Account · Owner Settlement → Owner Settlement ·
  // every other account (operational, rent, deposit, tax, PM trust …) → PM Operating
  const BANK_GROUP = m => (m === 'RESERVE' ? 'Reserve Account' : m === 'OWNER_SETTLEMENT' ? 'Owner Settlement' : 'PM Operating');
  // each group: its real accounts first, topped up with that group's sample accounts to BANK_GROUP_MIN
  const BANK_GROUP_MIN = 2;
  const bankGroups = ['PM Operating', 'Reserve Account', 'Owner Settlement'].map(title => {
    const real = banks.filter(a => BANK_GROUP(a.module) === title);
    // Reserve Account: real accounts only — never topped up with sample accounts
    const fill = ready && title !== 'Reserve Account' ? SAMPLE.banks.filter(a => BANK_GROUP(a.module) === title).slice(0, Math.max(0, BANK_GROUP_MIN - real.length)) : [];
    return { title, accounts: [...real, ...fill] };
  });
  // 3 accounts shown overall (in group order, headings only for groups with a shown account); the rest behind ONE
  // Load more / Load less link at the bottom right
  const BANKS_SHOWN = 3;
  const bankTotal = bankGroups.reduce((n, g) => n + g.accounts.length, 0);
  let bankLeft = showAllBanks ? bankTotal : BANKS_SHOWN;
  const shownBankGroups = bankGroups
    .map(g => { const accounts = g.accounts.slice(0, Math.max(0, bankLeft)); bankLeft -= accounts.length; return { ...g, accounts }; })
    .filter(g => g.accounts.length > 0);
  const banksAreSample = ready && (bankGroups.some(g => g.accounts.length > banks.filter(a => BANK_GROUP(a.module) === g.title).length)
    || (prop.bank_accounts || []).some(a => !a.account_number || !a.routing_number || !a.bank_name || !a.account_type));

  // ── Units ──
  const visibleUnits = showAllUnits ? units : units.slice(0, MAX_UNITS);
  const unitSample = i => SAMPLE.unit[i % SAMPLE.unit.length];
  const toUnit = u => navigate(`/pm-portal/properties/${id}/units/${u.id}`);

  // ════ Info panel columns ════
  const overviewCol = (
    <div style={V.col}>
      <div style={UI2.colHead}>
        <i className="ti ti-stack-2" style={UI2.colIcon} aria-hidden="true" />
        <span style={UI2.cardTitle}>Property Overview</span>
      </div>
      <div style={V.desc}>{description}</div>
      <div style={{ ...UI2.subhead, margin: pad(SP2.sm, 0, 0) }}>Special Features</div>
      {amenities.length === 0 ? (
        <div style={UI2.text.caption}>{loading ? '…' : 'No features listed.'}</div>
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
        <div><TextLink onClick={() => setShowAllFeatures(v => !v)}>{showAllFeatures ? 'Show less' : 'See all'}</TextLink></div>
      )}
    </div>
  );

  const typeCol = (
    <div style={V.col}>
      <div style={UI2.colHead}>
        <i className="ti ti-building" style={UI2.colIcon} aria-hidden="true" />
        <span style={UI2.cardTitle}>Property Type</span>
      </div>
      <div style={V.tiles}>
        {typeTiles.map(t => (
          <ChoiceTile key={t.key} icon={t.icon} label={t.label} selected={t.key === typeKey} />
        ))}
      </div>
    </div>
  );

  const financeCol = (
    <div style={V.col}>
      <div style={UI2.colHead}>
        <i className="ti ti-chart-bar" style={UI2.colIcon} aria-hidden="true" />
        <span style={UI2.cardTitle}>Financial Performance</span>
      </div>
      <div>
        {SAMPLE.finance.map((r, i) => (
          <div key={r.lbl} style={UI2.kvRow(i === 0)}>
            <span>{r.lbl}</span>
            <span style={{ ...UI2.kvVal, ...(r.pos != null ? UI2.signColor(r.pos) : {}) }}>{r.val}</span>
          </div>
        ))}
      </div>
      <div style={V.finNote}><i className="ti ti-info-circle" aria-hidden="true" /> Sample figures until billing is set up</div>
      <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, width: '100%', ...V.notWired }} title="Available after billing setup">
        <i className="ti ti-download" style={UI2.btnIcon} aria-hidden="true" /> Download PDF Report
      </button>
    </div>
  );

  // ════ Units Summary ════
  const unitActions = (
    <ActionTray
      compact
      primary={(
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...UI2.btnSm }} title="Add Unit" aria-label="Add Unit"
          onClick={() => navigate(`/pm-portal/properties/${id}/add-unit`)}>
          <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" /><span className="un2-hide-medium">Add Unit</span>
        </button>
      )}
    >
      {/* LST-12 — "List Multi Units": always enabled; the real "List Ready" gate is PMUnitSelection.jsx */}
      <button type="button" className="un2-raise" style={{ ...UI2.btn.outlineTone(TONES2.success), ...UI2.btnSm }}
        title="Choose which units to list on the marketplace" aria-label="List Multi Units" onClick={() => setShowUnitSelection(true)}>
        <i className="ti ti-layout-grid" style={UI2.btnIcon} aria-hidden="true" /><span className="un2-hide-medium">List Multi Units</span>
      </button>
    </ActionTray>
  );

  const unitsCard = (
    <SectionCard
      as="section" title="Units Summary"
      badge={<span style={UI2.pill()}>{units.length} Total</span>}
      action={unitActions}
    >
      {loading && [0, 1].map(i => <AssetRow key={i} loading first={i === 0} />)}
      {!loading && units.length === 0 && <EmptyState icon="ti-door" text="No units added yet." />}
      {!loading && visibleUnits.map((u, i) => {
        const s = unitSample(i);
        const rent = u.rent_amount ?? s.rent;
        const area = u.total_area ?? u.carpet_area ?? s.area;
        return (
          <AssetRow
            key={u.id || i}
            first={i === 0}
            image={getUnitPhoto(u, i)}
            name={`Unit ${u.unit_number}`}
            spread
            address={[u.unit_type ? titleCase(u.unit_type) : null, `${fmtCurrency(rent)}/mo`].filter(Boolean).join(' · ')}
            status={{ tone: UNIT_STATUS[u.status] || TONES2.neutral, label: !u.status ? '—' : u.status.startsWith('PENDING') ? 'Pending' : titleCase(u.status) }}   // any PENDING_* (ownership submission / verification) → 'Pending'
            metrics={[
              { label: 'Monthly rent', value: fmtCurrency(rent) },
              { label: 'Bedrooms',     value: u.total_rooms ?? s.rooms },
              { label: 'Bathrooms',    value: u.total_baths ?? s.baths },
              { label: 'Area',         value: area },
            ]}
            // Own row with the standard inline gap (LAYOUT2.inlineGap, 8px): AssetRow's compact width shrinks the gap
            // to 4px and resizes only bare buttons — Invite is wrapped (span), so the pair came out uneven.
            actions={<div style={V.btnRow}>
              {/* View Unit = the soft secondary (light blue) so it never sits as a second dark button beside Invite Application */}
              <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...UI2.btnSm }} onClick={() => toUnit(u)} title="View Unit">
                <span className="un2-label-full">View Unit</span><span className="un2-label-short">View</span>
              </button>
              {/* Multi-unit property: Invite Application per eligible unit */}
              <InviteApplicationButton eligibility={inviteElig} level="UNIT" unitId={u.id} label="Invite" />
            </div>}
          />
        );
      })}
      {units.length > MAX_UNITS && (
        <div style={UI2.cardFoot}>
          <span style={UI2.text.caption}>Showing {visibleUnits.length} of {units.length} units</span>
          <TextLink onClick={() => setShowAllUnits(p => !p)}>{showAllUnits ? 'Show fewer' : 'View all units'}</TextLink>
        </div>
      )}
    </SectionCard>
  );

  // ════ Owner Details ════
  const ownerCard = (
    <SectionCard
      style={V.hug} title="Owner Details"
      badge={ownersAreSample && <span style={UI2.pill()} title="Sample rows until the property has more ownership records">Sample data</span>}
      action={(
        <div style={V.ownerTabs}>
          {['current', 'historical'].map(t => (
            <button key={t} type="button" style={UI2.filterChip(ownerTab === t)} onClick={() => onOwnerTab(t)} aria-pressed={ownerTab === t}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      )}
    >
      <DataTable
        size="sm"   // mini table: tighter column gap / padding so all 6 columns fit the card without a sideways scrollbar
        columns={[
          { key: 'uid',   label: 'User ID',    type: 'secondary', fit: true, render: o => `#${o.owner_display_id || o.id}` },
          { key: 'name',  label: 'Owner Name', type: 'primary',   width: 1.4, render: o => <span style={UI2.tableClip} title={o.owner_name}>{o.owner_name || '—'}</span> },   // long names end in …
          { key: 'role',  label: 'Role',       type: 'text',      render: o => <span style={UI2.tableClip} title={titleCase(o.ownership_role)}>{titleCase(o.ownership_role) || '—'}</span> },
          { key: 'stake', label: 'Stake',      type: 'text',      fit: true, render: o => fmtPct(o.equity_percentage) },
          { key: 'start', label: 'Start DT',   type: 'secondary', fit: true, render: o => fmtDate(o.start_date) },
          { key: 'end',   label: 'End DT',     type: 'secondary', fit: true, render: o => (o.end_date ? fmtDate(o.end_date) : '—') },   // every column left-aligned (= PM Transactions mini table)
        ]}
        rows={historyLoading && ownerTab === 'historical' ? [] : ownerRows}
        rowKey={(o, i) => `${o.id}-${i}`}
        empty={<div style={UI2.emptyInline}>
          {historyLoading && ownerTab === 'historical' ? 'Loading…'
            : ownerTab === 'current' ? 'No current owners on record.' : 'No ownership history found.'}
        </div>}
      />
    </SectionCard>
  );

  // ════ Bank Accounts ════
  const bankCard = (
    <SectionCard
      style={V.hug} title="Bank Accounts"
      badge={banksAreSample && <span style={UI2.pill()} title="Sample accounts / details fill the gaps until the property has full bank account data">Sample data</span>}
    >
      {ready && shownBankGroups.map((g, gi) => (
        <div key={g.title}>
          <div style={{ ...UI2.subhead, ...(gi === 0 ? V.firstSub : {}) }}>{g.title}</div>
          {g.accounts.length === 0
            ? <div style={UI2.emptyInline}>No account set up.</div>
            : (<>
            {g.accounts.map((acct, i) => {
              const label = MODULE_LABELS[acct.module] || acct.module?.replace(/_/g, ' ') || 'Account';
              const stateTone = acct.is_skipped ? TONES2.purple : acct.is_verified ? TONES2.success : TONES2.neutral;
              return (
                <div key={i} style={i === 0 ? undefined : V.bankItem}>
                  <ListRow
                    leading={<div style={UI2.iconBox(SZ2.icon.md, TONES2.primary)}><i className="ti ti-building-bank" aria-hidden="true" /></div>}
                    title={label}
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
            </>)}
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

  return (
    <>
      <PMPageShell activeId="all-props" animate searchPlaceholder="Search…">
        {error && !property && (
          <div style={UI2.errorBanner}><i className="ti ti-alert-triangle" aria-hidden="true" /> Failed to load property: {error}</div>
        )}

        <Breadcrumb items={[
          { label: 'Properties', onClick: () => navigate(-1) },
          { label: prop.property_name || '…' },
        ]} />

        {/* ── HEADER: name · status · actions · address │ stats ── */}
        <DetailHeader
          title={loading ? <span className="un2-skel" style={UI2.skeleton(SZ2.skeletonTitle, SZ2.control.lg)} /> : (prop.property_name || '—')}
          badge={status?.label}
          badgeTone={status?.tone}
          // Header buttons in their own row with the standard inline gap (DetailHeader's action slot has no gap)
          action={ready && (
            <div style={V.btnRow}>
              {/* Single-unit property: Invite Application at property level */}
              <InviteApplicationButton eligibility={inviteElig} level="PROPERTY" />
              <button type="button" className="un2-raise" style={{ ...UI2.btn.outlineTone(TONES2.error), ...UI2.btnSm, ...V.notWired }}
                title="Delete property — coming soon" aria-label="Delete property">
                <i className="ti ti-trash" style={UI2.btnIcon} aria-hidden="true" /> Delete
              </button>
              <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...UI2.btnSm }} onClick={() => navigate(`/pm-portal/properties/${id}/edit`)}>
                <i className="ti ti-pencil" style={UI2.btnIcon} aria-hidden="true" /> Edit
              </button>
            </div>
          )}
          meta={loading ? null : (address || null)}
          aside={
            <StatGroup items={[
              { icon: 'ti-building', label: 'Total units', accent: ACCENT2.blue,
                value: loading ? '—' : `${units.length} ${units.length === 1 ? 'Unit' : 'Units'}` },
              // Occupancy / Collection: tinted icon + 5-month trend bars + % (StatSpark) — same as the Landlord property page
              { icon: 'ti-home-check', label: 'Occupancy', accent: ACCENT2.teal,
                value: loading ? '—' : <StatSpark value={occ} trend={statTrend(PROPERTY_DEMO.occupancy_trend, occ)} accent={ACCENT2.teal} label="Occupancy" /> },
              { icon: 'ti-receipt', label: 'Collection', accent: ACCENT2.violet,
                value: loading ? '—' : <StatSpark value={SAMPLE.collection} trend={statTrend(PROPERTY_DEMO.collection_trend, SAMPLE.collection)} accent={ACCENT2.violet} label="Collection" /> },
              { icon: 'ti-check', label: 'Maintenance', accent: ACCENT2.teal, value: 'Clear', valueColor: C2.successStrong },
            ]} />
          }
        />

        {/* ── GALLERY ── */}
        <PhotoBento
          main={bentoMain}
          tiles={bentoTiles}
          badge={heroIsVideo ? 'Video Tour' : undefined}
          add={{ label: uploadingImage ? 'Uploading…' : 'Add images', busy: uploadingImage, onClick: () => imageInputRef.current?.click() }}
        />
        <input
          ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" style={V.hidden}
          onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) handleAddImageFile(f); }}
        />
        {imageUploadError && <div style={UI2.errorBanner}><i className="ti ti-alert-circle" aria-hidden="true" /> {imageUploadError}</div>}

        {/* ── OVERVIEW │ PROPERTY TYPE │ FINANCIAL PERFORMANCE — one panel, divided columns ── */}
        <SectionCard as="section" style={V.infoPanel}>
          <div className="un2-cols" style={{ '--un2-cols': 3 }}>
            {overviewCol}
            {typeCol}
            {financeCol}
          </div>
        </SectionCard>

        {unitsCard}

        <Grid layout="wideLeft">{ownerCard}{bankCard}</Grid>

        {/* ── Promotions ── */}
        <Grid layout="two">
          <InsightCard tone={TONES2.primary} icon="ti-shield-check" title="Get Verified Elite Status" actionLabel="Apply Now">
            Verified Elite PMs receive 3× more landlord inquiries and priority listing placement across UrbanNest.
          </InsightCard>
          <InsightCard tone={TONES2.success} icon="ti-credit-card" title="Automate Rent Collection" actionLabel="Set Up">
            Set up auto-collection and never chase a late payment again.
          </InsightCard>
        </Grid>

        <PageFooter />
      </PMPageShell>

      {lightboxIdx !== null && lightboxItems.length > 0 && (
        <GalleryLightbox items={lightboxItems} index={lightboxIdx} onClose={() => setLightboxIdx(null)} onNav={setLightboxIdx} />
      )}
      {showUnitSelection && (
        <PMUnitSelection propId={id} onClose={() => setShowUnitSelection(false)} />
      )}
    </>
  );
}
