/**
 * PMPortfolioPage.jsx — Design System v2
 * Route: /pm-portal/properties/portfolio/:propertyType
 *
 * Same layout as the Landlord Property List (pages/Landlord/LandlordPortfolioPage.jsx):
 *   WaveHero — Portfolio Overview · Property List · 4 stats
 *   <Grid layout="mainSide">
 *     property-category tabs (PM only) · My Properties (title · filter tabs │ search · type filter · Add Property,
 *       PropertyRow list, pager) — the toolbar is the Landlord one
 *     │ Property Insight (property picker · figure + delta + LineChart) · Unit Activities
 *   PageFooter
 * Data: GET /api/properties/ (list) + GET /api/properties/:id/units/ (selected property's units → activities).
 * Fields the PM API doesn't send yet (address, occupancy, upcoming, rent, monthly series) use sample values.
 * Units are no longer listed as cards here (the Landlord list doesn't list units either).
 */

import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PMPageShell, Grid, PageFooter } from '../../components/layout';
import {
  WaveHero, SectionCard, TabBar, PropertyRow, ListRow, FilterMenu,
  EmptyState, LineChart, CountUp, TextLink,
} from '../../components/ui';
import {
  C2, TONES2, ACCENT2, accentTone,
  T2, F2, FS2, SP2, SZ2, LAYOUT2, UI2,
} from '../../constants';
import heroImage from '../../assets/landlord/portfolio-hero-banner.png';
import propertyPlaceholder from '../../assets/landlord/property-placeholder.jpg';
// one picture per property in the list, no repeats (shared with the Landlord portfolio page)
import { SAMPLE_PROPERTY_PHOTOS, uniquePropertyPhotos } from '../Landlord/propertyDemoData';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

const PROPERTY_TYPE_CONFIG = {
  APARTMENT_COMPLEX:  { label: 'Apartment',        icon: 'ti-building'            },
  MULTI_FAMILY:       { label: 'Multi-family',     icon: 'ti-building-community'  },
  INDIVIDUAL_HOUSE:   { label: 'Individual Homes', icon: 'ti-home'                },
  CONDOMINIUM:        { label: 'Condos',           icon: 'ti-building-skyscraper' },
  STUDENT_HOUSING:    { label: 'Student Housing',  icon: 'ti-school'              },
  TOWNHOME:           { label: 'Town Homes',       icon: 'ti-building-arch'       },
  VILLA:              { label: 'Villa',            icon: 'ti-pool'                },
  SERVICED_APARTMENT: { label: 'Serviced Apt',     icon: 'ti-star'                },
  COMMERCIAL:         { label: 'Commercial',       icon: 'ti-briefcase'           },
  MIXED_USE:          { label: 'Mixed Use',        icon: 'ti-layout-grid'         },
};
const typeCfg = t => PROPERTY_TYPE_CONFIG[t] || { label: (t || '').replace(/_/g, ' '), icon: 'ti-building' };

// v1 badges: ACTIVE → "✓ Verified Elite", DRAFT → "Draft"
const PROP_STATUS = {
  ACTIVE: { tone: TONES2.success, label: 'Verified Elite' },
  DRAFT:  { tone: TONES2.neutral, label: 'Draft' },
};

// v1 unit status labels → activity rows (no yellow: maintenance = rose, pending / reserved = violet)
const UNIT_STATUS = {
  OCCUPIED:                       { label: 'Occupied',    tone: TONES2.success,               icon: 'ti-circle-check' },
  VACANT:                         { label: 'Vacant',      tone: TONES2.neutral,               icon: 'ti-door' },
  ACTIVE:                         { label: 'Active',      tone: TONES2.primary,               icon: 'ti-circle-check' },
  DRAFT:                          { label: 'Draft',       tone: TONES2.neutral,               icon: 'ti-pencil' },
  PENDING_OWNERSHIP_SUBMISSION:   { label: 'Pending',     tone: accentTone(ACCENT2.violet),   icon: 'ti-clock' },
  PENDING_OWNERSHIP_VERIFICATION: { label: 'Verifying',   tone: accentTone(ACCENT2.violet),   icon: 'ti-clock' },
  MAINTENANCE:                    { label: 'Maintenance', tone: accentTone(ACCENT2.rose),     icon: 'ti-tool' },
  RESERVED:                       { label: 'Reserved',    tone: accentTone(ACCENT2.violet),   icon: 'ti-bookmark' },
};

const PROPERTIES_PER_PAGE = 5;

// My Properties filter tabs — same as the Landlord Property List
const FILTERS = [
  { id: 'ALL',      label: 'All Properties' },
  { id: 'ACTIVE',   label: 'Active' },
  { id: 'OCCUPIED', label: 'High Occupancy' },
  { id: 'ALERT',    label: 'Needs Attention' },
];

// ─── Sample data (PM properties API doesn't send these yet) ─────────────────
const SAMPLE_OCC   = [92, 85, 78, 96, 88];
const SAMPLE_UP    = [2, 1, 0, 3, 1];
const SAMPLE_CITY  = ['Downtown, New York, US', 'Midtown, Chicago, US', 'Bayview, San Francisco, US', 'Riverside, Austin, US', 'Uptown, Seattle, US'];
const sampleIdx = id => { const n = parseInt(String(id).replace(/\D/g, ''), 10); return isNaN(n) ? 0 : n % 5; };
const SAMPLE_RENT = [2400, 3400, 4100, 4250, 4000, 6200];
const SAMPLE_ACTIVITY = [
  { tone: TONES2.success,             icon: 'ti-circle-check',   title: '{p} — Unit 101',      meta: 'Lease marked as Paid',  time: '2h ago' },
  { tone: accentTone(ACCENT2.rose),   icon: 'ti-tool',           title: 'Maintenance request', meta: 'Unit 101 — AC service', time: '5h ago' },
  { tone: accentTone(ACCENT2.violet), icon: 'ti-calendar-event', title: 'Lease updated',       meta: '{p} — Unit 101',        time: '1d ago' },
];

const fmtCurrency = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const lastSixMonths = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
};
const monthShort = d => d.toLocaleString('en-US', { month: 'short' });
const monthYear  = d => d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
const fmtK = v => (v === 0 ? '$0' : `$${Math.round(v / 1000)}k`);

// Per-property values: real when the API sends them, sample otherwise
const occOf   = p => p.occupancy_pct ?? SAMPLE_OCC[sampleIdx(p.id)];
const unitsOf = p => p.unit_count ?? p.total_units ?? 0;
const upOf    = p => p.renewals_30d ?? SAMPLE_UP[sampleIdx(p.id)];
const addrOf  = p => p.address || p.city || SAMPLE_CITY[sampleIdx(p.id)];

// ─── Page-specific layout (tokens only) — same as the Landlord Property List ─
const S = {
  side:      UI2.stack(LAYOUT2.gridGap),
  tools:     { ...UI2.row(LAYOUT2.inlineGap) },
  toolBtn:   (on) => ({ ...UI2.btn.iconOutline(SZ2.control.md), ...(on ? { color: C2.primary, borderColor: C2.primary } : {}) }),
  search:    { ...UI2.toolbar.search, marginTop: LAYOUT2.cardHeaderGap },
  input:     UI2.searchInput,
  addOff:    { cursor: 'not-allowed' },   // no permission: full look, no fade
  // property-category picker in the heading: "My Properties [Apartment ▾]" — our light-blue soft button
  // (UI2.btn.soft + btnSm) opening a FilterMenu list of the categories. Title → button spacing = the standard
  // title + badge row (CardHeader: UI2.row(LAYOUT2.rowGap)), no separator.
  headRow:   { ...UI2.row(LAYOUT2.rowGap), flexWrap: 'wrap' },
  catWrap:   { flex: '0 0 auto' },   // FilterMenu's custom-trigger wrapper is width 100% — keep it the button's size
  catBtn:    { ...UI2.btn.soft, ...UI2.btnSm },
  catChev:   (open) => ({ fontSize: FS2.md, transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'none' }),
  open:      { display: 'flex', flexDirection: 'column', minWidth: 0 },
  openHead:  { marginBottom: LAYOUT2.cardHeaderGap },
  toolbar:   { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: SP2.md, flexWrap: 'wrap' },
  tabsWrap:  { flex: '1 1 auto', minWidth: 0 },
  picker:    { ...UI2.row(SP2.md), width: '100%', padding: SP2.sm, border: 'none', borderRadius: UI2.tile.borderRadius, background: UI2.tile.background, boxShadow: UI2.tile.boxShadow, cursor: 'pointer', textAlign: 'left', fontFamily: F2.body, marginTop: SP2.md },
  pickThumb: { width: SZ2.heroThumb.w, height: SZ2.heroThumb.h, borderRadius: UI2.thumb.borderRadius, objectFit: 'cover', flexShrink: 0, display: 'block' },
  pickName:  { ...UI2.text.titleLg, ...UI2.truncate },
  pickAddr:  { ...UI2.text.meta, ...UI2.truncate, marginTop: SP2.xxs },
  pickChev:  (open) => ({ fontSize: FS2.xl, color: C2.textSecondary, transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'none' }),
  openTitle: { ...T2.pageTitle, margin: 0, marginBottom: SP2.xs },
  list:      { marginTop: SP2.xs },
  listEmpty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: SP2.xl },
  pagerWrap: { ...UI2.pager.foot, justifyContent: 'flex-end', marginTop: SP2.md },
  pageBtn:   (enabled) => ({ ...UI2.pager.btn, cursor: enabled ? 'pointer' : 'not-allowed' }),
  pageNum:   { ...UI2.pager.btn, fontSize: FS2.sm, cursor: 'pointer' },
  pageDots:  { ...T2.caption, width: SZ2.control.sm, textAlign: 'center' },

  insightTop:{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: SP2.md, flexWrap: 'wrap', paddingTop: SP2.md },
  insightSub:{ ...T2.label, marginTop: SP2.xs },
  deltaCol:  { ...UI2.stack(SP2.xs), alignItems: 'flex-end' },
  chartWrap: { position: 'relative', height: SZ2.chart, marginTop: SP2.lg },
  sampleNote:{ ...UI2.row(SP2.xs), ...T2.caption, marginTop: SP2.sm, paddingBottom: SP2.md },
};

// Page numbers with ellipses (same logic as v1)
function pageList(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (current > 3) pages.push('...');
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

export default function PMPortfolioPage() {
  const navigate                            = useNavigate();
  const { can }                             = useAuth();
  const canAdd                              = can('PROPERTIES', 'add');
  const [search, setSearch]                 = useState('');
  const [searchOpen, setSearchOpen]         = useState(false);
  const [activeFilter, setActiveFilter]     = useState('ALL');
  const { propertyType }                    = useParams();
  const [allProperties, setAllProperties]   = useState([]);
  const [activeType, setActiveType]         = useState(propertyType || '');
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState(null);
  const [availableTypes, setAvailableTypes] = useState([]);
  const [currentPage, setCurrentPage]       = useState(1);
  const [selectedPropId, setSelectedPropId] = useState(null);
  const [units, setUnits]                   = useState([]);
  const [unitsLoading, setUnitsLoading]     = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) { navigate('/login'); return; }
    fetch(`${API_BASE}/api/properties/`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) throw new Error(`${r.status} ${r.statusText}`); return r.json(); })
      .then(data => {
        const props = Array.isArray(data) ? data : [];
        setAllProperties(props);
        const types = [...new Set(props.map(p => p.property_type).filter(Boolean))];
        setAvailableTypes(types);
        setActiveType(t => (types.length > 0 && !types.includes(t) ? types[0] : t));
        setLoading(false);
      })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [navigate]);

  useEffect(() => {
    if (propertyType) { setActiveType(propertyType); setCurrentPage(1); setSelectedPropId(null); }
  }, [propertyType]);

  // This category's properties (hero stats, picker) → then the My Properties tab + search (list)
  const filteredProperties = allProperties.filter(p => p.property_type === activeType);
  const listProperties = filteredProperties.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = search === '' ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q) ||
      (p.city || '').toLowerCase().includes(q);
    const matchFilter =
      activeFilter === 'ACTIVE'   ? p.status === 'ACTIVE' :
      activeFilter === 'OCCUPIED' ? occOf(p) >= 80 :
      activeFilter === 'ALERT'    ? (p.maint_open || 0) > 0 : true;
    return matchSearch && matchFilter;
  });
  const totalPages = Math.ceil(listProperties.length / PROPERTIES_PER_PAGE);
  const pagedProperties = listProperties.slice((currentPage - 1) * PROPERTIES_PER_PAGE, currentPage * PROPERTIES_PER_PAGE);
  const typeOptions = availableTypes.map(t => ({ value: t, label: typeCfg(t).label, icon: typeCfg(t).icon }));
  const onFilterChange = id => { setActiveFilter(id); setCurrentPage(1); };
  const onSearch = v => { setSearch(v); setCurrentPage(1); };
  const toAdd = () => canAdd && navigate('/pm-portal/properties/add');

  function handleTabChange(type) {
    setActiveType(type);
    setCurrentPage(1);
    setSelectedPropId(null);
    navigate(`/pm-portal/properties/portfolio/${type}`);
  }

  // ── Selected property (first on the page by default) → Property Insight + Unit Activities ──
  const photos = uniquePropertyPhotos(filteredProperties);   // one picture per property, no repeats down the list
  const imgOf = p => photos[p.id] || p.main_image_url || p.primary_image || SAMPLE_PROPERTY_PHOTOS[0];
  const insightProp = filteredProperties.find(p => p.id === selectedPropId) || pagedProperties[0] || null;
  const insightOptions = filteredProperties.map(p => ({ value: p.id, label: p.name || `Property #${p.id}` }));

  useEffect(() => {
    const id = insightProp?.id;
    const token = localStorage.getItem('access_token');
    if (id == null || !token) { setUnits([]); return; }
    let live = true;
    setUnitsLoading(true);
    fetch(`${API_BASE}/api/properties/${id}/units/`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : []))
      .then(d => { if (live) { setUnits(Array.isArray(d) ? d : []); setUnitsLoading(false); } })
      .catch(() => { if (live) { setUnits([]); setUnitsLoading(false); } });
    return () => { live = false; };
  }, [insightProp?.id]);

  // ── Hero stats (this property type) ──
  const num = v => (loading ? '—' : <CountUp value={Number(v) || 0} />);
  const totalUnits = filteredProperties.reduce((s, p) => s + (Number(unitsOf(p)) || 0), 0);
  const avgOcc = filteredProperties.length ? filteredProperties.reduce((s, p) => s + Number(occOf(p)), 0) / filteredProperties.length : 0;
  const rentThisMonth = filteredProperties.reduce((s, p) => s + Number(p.rent_this_month ?? SAMPLE_RENT[5]), 0);
  const STATS = [
    { icon: 'ti-building',   label: 'Properties',      value: num(filteredProperties.length), tone: TONES2.primary },
    { icon: 'ti-stack-2',    label: 'Units',           value: num(totalUnits), tone: TONES2.success },
    { icon: 'ti-percentage', label: 'Avg Occupancy',   value: loading ? '—' : <CountUp value={avgOcc} format={v => `${Math.round(v)}%`} />, tone: TONES2.primary },
    { icon: 'ti-wallet',     label: 'Rent This Month', value: loading ? '—' : <CountUp value={rentThisMonth} format={fmtCurrency} />, tone: accentTone(ACCENT2.violet) },
  ];

  // ── Property insight: this month = the selected property's unit rents (API), earlier months sample ──
  const unitRent = units.reduce((s, u) => s + (Number(u.rent_amount) || 0), 0);
  const insightRent = Number(insightProp?.rent_this_month ?? unitRent) || 0;
  const months = lastSixMonths();
  const series = [...SAMPLE_RENT.slice(0, 5), insightRent || SAMPLE_RENT[5]];
  const current = series[series.length - 1];
  const previous = series[series.length - 2];
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : null;

  // ── Unit activities: the selected property's units (status + rent), sample rows when it has none ──
  const activities = units.slice(0, 4).map(u => {
    const st = UNIT_STATUS[u.status] || { label: u.status || 'Unknown', tone: TONES2.neutral, icon: 'ti-door' };
    return {
      key: `u-${u.id}`, unit: u, tone: st.tone, icon: st.icon,
      title: `${insightProp?.name || 'Property'} — Unit ${u.unit_number}`,
      meta: `${st.label}${u.rent_amount ? ` · $${Number(u.rent_amount).toLocaleString()} /mo` : ''}`,
    };
  });
  const sampleActivities = insightProp ? SAMPLE_ACTIVITY.map((a, i) => ({
    ...a, key: `sample-${insightProp.id}-${i}`, sample: true,
    title: a.title.replace('{p}', insightProp.name), meta: a.meta.replace('{p}', insightProp.name),
  })) : [];
  const busy = loading || unitsLoading;
  const shownActivities = !busy && activities.length === 0 ? sampleActivities : activities;

  const toProperty = id => navigate(`/pm-portal/properties/${id}`);
  const toUnit = (propId, u) => navigate(`/pm-portal/properties/${propId}/units/${u.id}`);
  const isEmpty = !loading && listProperties.length === 0;
  const addBtn = (label, short) => (
    <button type="button" className="un2-btn" style={canAdd ? UI2.btn.brand : { ...UI2.btn.brand, ...S.addOff }} onClick={toAdd}
      title={canAdd ? undefined : 'You do not have permission to add properties'}>
      <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" />
      {short ? <span className="un2-hide-narrow">{label}</span> : ` ${label}`}
    </button>
  );

  return (
    <PMPageShell activeId="all-props" animate searchPlaceholder="Search properties, units, tenants…">

      {/* ── HERO ── */}
      <WaveHero
        eyebrow="Portfolio Overview"
        title="Property List"
        subtitle="Explore and manage all your properties in one place."
        image={heroImage}
        imagePosition="right 30%"
        imageSize="auto 125%"
        stats={STATS}
      />

      {error && (
        <div style={UI2.errorBanner}>
          <i className="ti ti-alert-circle" aria-hidden="true" /> Could not load properties — {error}
        </div>
      )}

      <Grid layout="mainSide">
        {/* My Properties — open section */}
        <section className="un2-cq" style={S.open}>
          {/* heading + property-category picker (PM only): My Properties · [Apartment ▾] */}
          <div style={{ ...S.openHead, ...S.headRow }}>
            <h2 style={S.openTitle}>My Properties</h2>
            {!loading && availableTypes.length > 0 && (
              <>
                <div style={S.catWrap}>
                <FilterMenu
                  title="Property category" ariaLabel="Choose a property category" itemIcon="ti-building"
                  options={typeOptions} value={activeType} showAll={false}
                  onChange={v => v != null && v !== activeType && handleTabChange(v)}
                  triggerStyle={S.catBtn}
                  trigger={open => (
                    <>
                      <i className={`ti ${typeCfg(activeType).icon}`} style={UI2.btnIcon} aria-hidden="true" />
                      {typeCfg(activeType).label}
                      <i className="ti ti-chevron-down" style={S.catChev(open)} aria-hidden="true" />
                    </>
                  )}
                />
                </div>
              </>
            )}
          </div>
          {/* same as Landlord: filter tabs left · search · type filter · Add Property right */}
          <div style={S.toolbar}>
            <div style={S.tabsWrap}>
              <TabBar variant="underline" ariaLabel="Property filters" value={activeFilter} onChange={onFilterChange} tabs={FILTERS} />
            </div>
            <div style={S.tools}>
              <button type="button" className="un2-raise" style={S.toolBtn(searchOpen || !!search)} aria-label="Search properties" aria-pressed={searchOpen}
                onClick={() => setSearchOpen(o => !o)}>
                <i className="ti ti-search" aria-hidden="true" />
              </button>
              <FilterMenu
                title="Filter by type" ariaLabel="Filter properties by type"
                options={typeOptions} value={activeType} showAll={false}
                onChange={v => v != null && v !== activeType && handleTabChange(v)}
              />
              {addBtn('Add Property', true)}
            </div>
          </div>

          {(searchOpen || search) && (
            <label className="un2-focus-ring" style={S.search}>
              <i className="ti ti-search" style={{ fontSize: FS2.lg, color: C2.textSecondary }} aria-hidden="true" />
              <input
                autoFocus
                style={S.input}
                type="search"
                placeholder="Search name, city, address…"
                value={search}
                onChange={e => onSearch(e.target.value)}
                aria-label="Search properties"
              />
            </label>
          )}

          <div style={isEmpty ? S.listEmpty : S.list} role={isEmpty || loading ? undefined : 'listbox'} aria-label="Properties — choose one to see its overview">
            {loading ? (
              [0, 1].map(i => <PropertyRow key={i} loading first={i === 0} />)
            ) : isEmpty ? (
              <EmptyState
                icon="ti-building-off"
                title="No properties found"
                text={search || activeFilter !== 'ALL' ? 'Try adjusting your search or filter.' : 'No properties found for this category.'}
              >
                {addBtn('Add property', false)}
              </EmptyState>
            ) : (
              pagedProperties.map((prop, i) => {
                const toUnits = () => toProperty(prop.id);
                const u = unitsOf(prop);
                return (
                  <PropertyRow
                    key={prop.id}
                    first={i === 0}
                    selected={insightProp?.id === prop.id}
                    onSelect={() => setSelectedPropId(prop.id)}
                    image={imgOf(prop)}
                    fallbackImage={propertyPlaceholder}
                    name={prop.name}
                    status={PROP_STATUS[prop.status] || null}
                    address={addrOf(prop)}
                    typeLabel={typeCfg(prop.property_type).label}
                    share={prop.ownerships?.[0]?.share_pct ?? 100}
                    stats={[
                      { icon: 'ti-buildings',      value: u,                 label: u === 1 ? 'Unit' : 'Units' },
                      { icon: 'ti-percentage',     value: `${occOf(prop)}%`, label: 'Occupancy' },
                      { icon: 'ti-calendar-check', value: upOf(prop),        label: 'Upcoming' },
                    ]}
                    primaryAction={{ label: 'View Property', onClick: () => toProperty(prop.id) }}
                    secondaryAction={{ label: 'Units', onClick: toUnits }}
                    menu={[
                      { icon: 'ti-eye',     label: 'View property', onClick: () => toProperty(prop.id) },
                      { icon: 'ti-stack-2', label: 'View units',    onClick: toUnits },
                      { icon: 'ti-plus',    label: 'Add unit',      onClick: () => navigate(`/pm-portal/properties/${prop.id}/add-unit`) },
                    ]}
                  />
                );
              })
            )}
          </div>

          {/* Pagination (v1: 5 per page) */}
          {!loading && totalPages > 1 && (
            <div style={S.pagerWrap}>
              <div style={UI2.pager.row}>
                <button type="button" style={S.pageBtn(currentPage > 1)} aria-label="Previous page"
                  onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}>
                  <i className="ti ti-chevron-left" aria-hidden="true" />
                </button>
                {pageList(currentPage, totalPages).map((p, i) => (
                  p === '...' ? <span key={`dots-${i}`} style={S.pageDots}>…</span>
                  : p === currentPage ? <span key={p} style={UI2.pager.current} aria-current="page">{p}</span>
                  : <button key={p} type="button" style={S.pageNum} onClick={() => setCurrentPage(p)}>{p}</button>
                ))}
                <button type="button" style={S.pageBtn(currentPage < totalPages)} aria-label="Next page"
                  onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}>
                  <i className="ti ti-chevron-right" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>

        <div style={S.side}>
          {/* Property Insight */}
          <SectionCard icon="ti-chart-line" title="Property Insight">
            {insightProp && (
              <FilterMenu
                title="Choose a property" ariaLabel="Choose a property for the insight" itemIcon="ti-building"
                options={insightOptions} value={insightProp.id} onChange={v => v != null && setSelectedPropId(v)}
                showAll={false} matchWidth triggerStyle={S.picker}
                trigger={open => (
                  <>
                    <img src={imgOf(insightProp) || propertyPlaceholder} alt="" style={S.pickThumb}
                      onError={e => { e.currentTarget.src = propertyPlaceholder; }} />
                    <span style={{ ...UI2.minWidth0, flex: 1 }}>
                      <span style={{ ...S.pickName, display: 'block' }}>{insightProp.name}</span>
                      <span style={{ ...S.pickAddr, display: 'block' }}>{addrOf(insightProp)}</span>
                    </span>
                    <i className="ti ti-chevron-down" style={S.pickChev(open)} aria-hidden="true" />
                  </>
                )}
              />
            )}
            <div key={insightProp?.id ?? 'none'} className="un2-swap">
              <div style={S.insightTop}>
                <div>
                  <div style={T2.figure}>{busy ? '—' : <CountUp value={current} format={fmtCurrency} />}</div>
                  <div style={S.insightSub}>{monthYear(months[months.length - 1])}</div>
                </div>
                {delta != null && !busy && (
                  <div style={S.deltaCol}>
                    <span style={UI2.pill(delta >= 0 ? TONES2.success : TONES2.error)}>
                      <i className={`ti ${delta >= 0 ? 'ti-arrow-up' : 'ti-arrow-down'}`} aria-hidden="true" />
                      {delta >= 0 ? '+' : ''}{delta.toFixed(0)}%
                    </span>
                    <span style={T2.caption}>vs. previous period</span>
                  </div>
                )}
              </div>
              <div style={S.chartWrap}>
                <LineChart
                  labels={months.map(monthShort)}
                  values={series}
                  formatValue={fmtCurrency}
                  formatTick={fmtK}
                  tooltipLabel={lbl => {
                    const d = months.find(m => monthShort(m) === lbl);
                    return d ? monthYear(d) : lbl;
                  }}
                  ariaLabel="Monthly rent, last six months"
                />
              </div>
              <div style={S.sampleNote}>
                <i className="ti ti-info-circle" aria-hidden="true" /> Earlier months are sample data until the monthly rent API is connected
              </div>
            </div>
          </SectionCard>

          {/* Unit Activities */}
          <SectionCard
            icon="ti-activity-heartbeat" title="Unit Activities"
            action={insightProp && <TextLink onClick={() => toProperty(insightProp.id)}><span className="un2-hide-narrow">View all units</span></TextLink>}
            centerBody={shownActivities.length === 0}
          >
            {shownActivities.length === 0 ? (
              <EmptyState icon="ti-home-search" text={busy ? 'Loading unit activity…' : `No unit activity for ${insightProp?.name || 'this property'} yet.`} />
            ) : (
              <div key={insightProp?.id ?? 'none'} className="un2-swap">
                {shownActivities.map(a => (
                  <ListRow
                    key={a.key}
                    variant="hover"
                    onClick={a.sample ? undefined : () => toUnit(insightProp.id, a.unit)}
                    leading={<div style={UI2.iconBox(SZ2.icon.md, a.tone, { round: true })}><i className={`ti ${a.icon}`} aria-hidden="true" /></div>}
                    title={a.title}
                    meta={a.meta}
                    trailing={a.sample ? <span style={T2.caption}>{a.time}</span> : null}
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </Grid>

      <PageFooter />
    </PMPageShell>
  );
}
