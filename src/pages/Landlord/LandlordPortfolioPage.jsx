import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell, Grid, PageFooter } from '../../components/layout';
import {
  WaveHero, SectionCard, TabBar, PropertyRow, ListRow, FilterMenu,
  EmptyState, LineChart, CountUp, TextLink,
  // ActionTile — used by the Quick Actions card, commented out below
} from '../../components/ui';
import {
  C2, TONES2, ACCENT2, accentTone,
  T2, F2, FS2, SP2, SZ2, LAYOUT2, UI2,
} from '../../constants';
import heroImage from '../../assets/landlord/portfolio-hero-banner.png';   // full banner art (navy → sky, building right) — Downloads/urbannest_banner_transparent 1.png
import propertyPlaceholder from '../../assets/landlord/property-placeholder.jpg';
// one picture per property in the list, no repeats (shared with the PM portfolio page)
import { SAMPLE_PROPERTY_PHOTOS, uniquePropertyPhotos } from './propertyDemoData';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';

// ─── Design System v2 — Landlord Portfolio (Property List) ───────────────────
// Visual layer only. Data comes from GET /landlord/portfolio/ exactly as before:
//   summary · properties · recent_units
// Layout (design: Downloads/image 64.png):
//   WaveHero (light, looks like the dashboard hero, building photo right; its own component) — "Portfolio Overview" pill ·
//     Property List · subtitle + stats 2 × 2: Total Properties · Total Units · Avg Occupancy · Rent This Month
//   <Grid layout="mainSide">
//     My Properties (title · TabBar underline filters │ search · type filter · Add Property, PropertyRow list)
//     │ Property Insight (property picker · figure + delta + LineChart) · Recent Unit Activities
//       (Quick Actions card commented out)
//   PageFooter
// No page-level spacing, sizes, fonts or colours — everything comes from constants.

// ─── Property type label map ──────────────────────────────────────────────────
const PROP_TYPE_LABEL = {
  APARTMENT_COMPLEX:  'Apartment',
  INDIVIDUAL_HOUSE:   'House',
  MULTI_FAMILY:       'Multi-Family',
  CONDOMINIUM:        'Condominium',
  TOWNHOME:           'Townhome',
  STUDENT_HOUSING:    'Student Housing',
  VILLA:              'Villa',
  SERVICED_APARTMENT: 'Serviced Apt',
  COMMERCIAL:         'Commercial',
  MIXED_USE:          'Mixed Use',
};

// Dropdown icon per property type (Filter by type menu)
const PROP_TYPE_ICON = {
  APARTMENT_COMPLEX: 'ti-building', INDIVIDUAL_HOUSE: 'ti-home', MULTI_FAMILY: 'ti-building-community',
  CONDOMINIUM: 'ti-building-skyscraper', TOWNHOME: 'ti-buildings', STUDENT_HOUSING: 'ti-school', VILLA: 'ti-home',
  SERVICED_APARTMENT: 'ti-building-cottage', COMMERCIAL: 'ti-building-store', MIXED_USE: 'ti-building-estate',
};

const PROP_STATUS = {
  ACTIVE:   { tone: TONES2.success, label: 'Active' },
  INACTIVE: { tone: TONES2.neutral, label: 'Inactive' },
  DRAFT:    { tone: TONES2.neutral, label: 'Draft' },
};

const FILTERS = [
  { id: 'ALL',      label: 'All Properties' },
  { id: 'ACTIVE',   label: 'Active' },
  { id: 'OCCUPIED', label: 'High Occupancy' },
  { id: 'ALERT',    label: 'Needs Attention' },
];

// Recent unit activity icons (no yellow: maintenance = rose, pending = violet)
const ACT = {
  paid:    { tone: TONES2.success,               icon: 'ti-circle-check' },
  pending: { tone: accentTone(ACCENT2.violet),   icon: 'ti-clock' },
  overdue: { tone: TONES2.error,                 icon: 'ti-alert-circle' },
  maint:   { tone: accentTone(ACCENT2.rose),     icon: 'ti-tool' },
};

// Recent Unit Activities — sample rows shown when the selected property has no real activity yet
// ({p} = the selected property's name). Same look as real rows; `time` sits on the right.
const SAMPLE_ACTIVITY = [
  { ...ACT.paid,    title: '{p} — Unit 101',    meta: 'Lease marked as Paid',  time: '2h ago' },
  { ...ACT.maint,   title: 'Maintenance request', meta: 'Unit 101 — AC service', time: '5h ago' },
  { tone: accentTone(ACCENT2.violet), icon: 'ti-calendar-event', title: 'Lease updated', meta: '{p} — Unit 101', time: '1d ago' },
];

const fmtCurrency = n =>
  '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const initials = name =>
  (name || '').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';

// ─── Portfolio Insights chart ─────────────────────────────────────────────────
// The portfolio API has no monthly rent series yet, so the chart shows sample figures for the
// five months before this one (this month = the real rent_this_month) until that endpoint exists.
const SAMPLE_RENT = [2400, 3400, 4100, 4250, 4000, 6200];
const lastSixMonths = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
};
const monthShort = d => d.toLocaleString('en-US', { month: 'short' });
const monthYear  = d => d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
const fmtK = v => (v === 0 ? '$0' : `$${Math.round(v / 1000)}k`);

// ─── Page-specific layout (tokens only) ──────────────────────────────────────
const S = {
  side:      UI2.stack(LAYOUT2.gridGap),
  tools:     { ...UI2.row(LAYOUT2.inlineGap) },
  toolBtn:   (on) => ({ ...UI2.btn.iconOutline(SZ2.control.md), ...(on ? { color: C2.primary, borderColor: C2.primary } : {}) }),
  search:    { ...UI2.toolbar.search, marginTop: LAYOUT2.cardHeaderGap },
  input:     UI2.searchInput,
  // My Properties: open section (column so an empty state can fill + centre in the remaining height)
  open:      { display: 'flex', flexDirection: 'column', minWidth: 0 },
  openHead:  { marginBottom: LAYOUT2.cardHeaderGap },
  // Tabs left · search / filter / Add Property right, on one line (wraps under on narrow widths)
  toolbar:   { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: SP2.md, flexWrap: 'wrap' },
  tabsWrap:  { flex: '1 1 auto', minWidth: 0 },
  // Property Insight — property picker (photo · name · address · chevron) opening a FilterMenu list
  picker:    { ...UI2.row(SP2.md), width: '100%', padding: SP2.sm, border: 'none', borderRadius: UI2.tile.borderRadius, background: UI2.tile.background, boxShadow: UI2.tile.boxShadow, cursor: 'pointer', textAlign: 'left', fontFamily: F2.body, marginTop: SP2.md },
  pickThumb: { width: SZ2.heroThumb.w, height: SZ2.heroThumb.h, borderRadius: UI2.thumb.borderRadius, objectFit: 'cover', flexShrink: 0, display: 'block' },
  pickName:  { ...UI2.text.titleLg, ...UI2.truncate },
  pickAddr:  { ...UI2.text.meta, ...UI2.truncate, marginTop: SP2.xxs },
  pickChev:  (open) => ({ fontSize: FS2.xl, color: C2.textSecondary, transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'none' }),
  // Playfair's lowercase sits low in its line box (Inter on the buttons sits centred), so a box-centred
  // title reads ~2px low. The bottom margin lifts it by half its size (SP2.xs → 2px) in the flex-centred
  // row, putting the title's optical centre level with the buttons.
  openTitle: { ...T2.pageTitle, margin: 0, marginBottom: SP2.xs },
  list:      { marginTop: SP2.xs },   // rows carry their own vertical padding
  // empty / no-match: fills the rest of the card and centres the EmptyState both ways
  listEmpty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: SP2.xl },

  insightTop:{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: SP2.md, flexWrap: 'wrap', paddingTop: SP2.md },   // same start under the header line as the list cards
  insightSub:{ ...T2.label, marginTop: SP2.xs },
  deltaCol:  { ...UI2.stack(SP2.xs), alignItems: 'flex-end' },
  chartWrap: { position: 'relative', height: SZ2.chart, marginTop: SP2.lg },
  sampleNote:{ ...UI2.row(SP2.xs), ...T2.caption, marginTop: SP2.sm, paddingBottom: SP2.md },   // same bottom room as the list cards
};

// ─── Main component ───────────────────────────────────────────────────────────
export default function LandlordPortfolioPage() {
  const navigate = useNavigate();
  const [data,         setData]         = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);
  const [search,       setSearch]       = useState('');
  const [searchOpen,   setSearchOpen]   = useState(false);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [typeFilter,   setTypeFilter]   = useState(null);   // My Properties filter icon: property type (null = all)
  const [selectedPropId, setSelectedPropId] = useState(null); // selected property — drives the row highlight + the right-side overview (null = first)
  const listRef = useRef(null);            // My Properties list / empty state
  const filterChanged = useRef(false);     // set by a tab click → scroll the empty state into view

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    fetch(`${API_BASE}/landlord/portfolio/`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })
      .then(r => { if (!r.ok) throw new Error(`${r.status} ${r.statusText}`); return r.json(); })
      .then(j => { setData(j); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  const summary     = data?.summary      || {};
  const allProps    = data?.properties   || [];
  const recentUnits = data?.recent_units || [];

  const landlordName = summary.landlord_name || '';
  const avatarText   = landlordName ? initials(landlordName) : 'L';
  const num = v => (loading ? '—' : <CountUp value={Number(v) || 0} />);

  // ── Filter + search ─────────────────────────────────────────────────────────
  const filteredProps = allProps.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = search === '' ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q) ||
      (p.city || '').toLowerCase().includes(q);

    const matchFilter =
      activeFilter === 'ALL'      ? true :
      activeFilter === 'ACTIVE'   ? p.status === 'ACTIVE' :
      activeFilter === 'OCCUPIED' ? p.occupancy_pct >= 80 :
      activeFilter === 'ALERT'    ? p.maint_open > 0 : true;
    const matchType = typeFilter == null || p.property_type === typeFilter;

    return matchSearch && matchFilter && matchType;
  });
  // Filter icon options = the property types this landlord actually has
  const typeOptions = [...new Set(allProps.map(p => p.property_type).filter(Boolean))]
    .map(t => ({ value: t, label: PROP_TYPE_LABEL[t] || t, icon: PROP_TYPE_ICON[t] || 'ti-building' }));

  // Tab switched to a filter with no properties → bring the empty state into view (centred).
  // Only on a tab change (not while typing a search), and never on the first load.
  const isEmpty = !loading && filteredProps.length === 0;
  useEffect(() => {
    if (!filterChanged.current) return;
    filterChanged.current = false;
    if (isEmpty && listRef.current) listRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeFilter, isEmpty]);
  const onFilterChange = id => { filterChanged.current = id !== activeFilter; setActiveFilter(id); };

  // ── Summary stats ───────────────────────────────────────────────────────────
  const rentThisMonth = Number(summary.rent_this_month ?? 0);
  const STATS = [
    { icon: 'ti-building',   label: 'Properties', value: num(summary.total_properties ?? 0), tone: TONES2.primary },
    { icon: 'ti-stack-2',    label: 'Units',      value: num(summary.total_units ?? 0), tone: TONES2.success },
    { icon: 'ti-percentage', label: 'Avg Occupancy',    value: loading ? '—' : <CountUp value={Number(summary.avg_occupancy) || 0} format={v => `${Math.round(v)}%`} />, tone: TONES2.primary },
    { icon: 'ti-wallet',     label: 'Rent This Month',  value: loading ? '—' : <CountUp value={rentThisMonth} format={fmtCurrency} />,
      tone: accentTone(ACCENT2.violet) },
  ];

  // ── Property insight ───────────────────────────────────────────────────────
  // Picker = the landlord's properties (same selection as the list). This month = the property's own rent when
  // the API sends it, else the portfolio's; earlier months stay sample data (no monthly rent API yet).
  // ONE selected property: the first one on load; a row click or the picker changes it, and the right-side
  // overview (Property Insight + Recent Unit Activities) always shows that property.
  const photos = uniquePropertyPhotos(allProps);   // one picture per property, no repeats down the list
  const imgOf = p => photos[p.id] || p.main_image_url || SAMPLE_PROPERTY_PHOTOS[0];
  const insightProp = filteredProps.find(p => p.id === selectedPropId) || allProps.find(p => p.id === selectedPropId) || filteredProps[0] || allProps[0] || null;
  const insightRent = Number(insightProp?.rent_this_month ?? insightProp?.monthly_rent ?? rentThisMonth) || 0;
  const insightOptions = allProps.map(p => ({ value: p.id, label: p.name || `Property #${p.id}` }));
  const months = lastSixMonths();
  const series = [...SAMPLE_RENT.slice(0, 5), insightRent || SAMPLE_RENT[5]];
  const current = series[series.length - 1];
  const previous = series[series.length - 2];
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : null;

  // ── Recent unit activities (rent status + open maintenance per unit) ──────
  // "Property — Unit": one separator (— , same as the API's unit names); unit_name often already
  // starts with the property name ("Two Towers — Unit 05B"), so never repeat it.
  const unitTitle = u => {
    const unit = u.unit_name || `Unit #${u.id}`;
    if (!u.property_name || unit.toLowerCase().startsWith(u.property_name.toLowerCase())) return unit;
    return `${u.property_name} — ${unit}`;
  };
  // Only the selected property's units (the overview follows the selection)
  const selectedUnits = insightProp ? recentUnits.filter(u => String(u.property_id) === String(insightProp.id)) : recentUnits;
  const activities = selectedUnits.flatMap(u => {
    const rent = u.rent_status === 'OVERDUE' ? { ...ACT.overdue, meta: 'Rent overdue' }
      : u.rent_status === 'PENDING' ? { ...ACT.pending, meta: 'Rent pending' }
      : { ...ACT.paid, meta: 'Rent marked as Paid' };
    const items = [{ key: `${u.id}-rent`, unit: u, title: unitTitle(u), ...rent }];
    if (u.maint_status && u.maint_status !== 'Clear') {
      items.push({ key: `${u.id}-maint`, unit: u, title: 'Maintenance request', meta: `${unitTitle(u)} — ${u.maint_status}`, ...ACT.maint });
    }
    return items;
  }).slice(0, 4);
  // No real activity for the selected property → sample rows (display only, not clickable, "Sample" pill)
  const sampleActivities = insightProp ? SAMPLE_ACTIVITY.map((a, i) => ({
    ...a, key: `sample-${insightProp.id}-${i}`, sample: true,
    title: a.title.replace('{p}', insightProp.name), meta: a.meta.replace('{p}', insightProp.name),
  })) : [];
  const shownActivities = !loading && activities.length === 0 ? sampleActivities : activities;
  // const activitiesAreSample = shownActivities.length > 0 && shownActivities[0].sample;   // for the "Sample" pill (commented out)

  const toUnit = u => navigate(`/landlord-portal/property/${u.property_id}/unit/${u.id}`);
  // const firstUnit = recentUnits[0];   // used by the Quick Actions card (commented out below)

  return (
    <PageShell
      animate
      activePage="properties"
      title="UrbanNest Landlord"
      searchPlaceholder="Search properties, units, tenants…"
      avatarText={avatarText}
      avatarLabel={`Profile: ${landlordName || 'Landlord'}`}
    >

      {/* ── HERO: WaveHero — light hero like the dashboard, building photo right · Portfolio Overview · Property List · 4 stats ── */}
      <WaveHero
        eyebrow="Portfolio Overview"
        title="Property List"
        subtitle="Explore and manage all your properties in one place."
        image={heroImage}
        imagePosition="right 30%"      // building sits at the art's right end — keep it in view, the navy left part falls outside the photo area
        imageSize="auto 125%"          // zoomed in so the building fills the photo area like the dashboard building
        stats={STATS}
      />

      {error && (
        <div style={UI2.errorBanner}>
          <i className="ti ti-alert-circle" aria-hidden="true" /> Could not load portfolio — {error}
        </div>
      )}

      {/* ── MY PROPERTIES │ INSIGHTS · ACTIVITY · QUICK ACTIONS ── */}
      <Grid layout="mainSide">
        {/* My Properties — OPEN section (no card: no background, border or shadow), sits on the page */}
        <section className="un2-cq" style={S.open}>
          <div style={S.openHead}>
            <h2 style={S.openTitle}>My Properties</h2>
          </div>
          {/* tabs left · search · type filter · Add Property right — one line */}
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
                title="Filter by type" allLabel="All types" allIcon="ti-building" ariaLabel="Filter properties by type"
                options={typeOptions} value={typeFilter} onChange={setTypeFilter}
              />
              <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => navigate('/landlord-portal/add-property')}>
                <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" />
                <span className="un2-hide-narrow">Add Property</span>
              </button>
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
                onChange={e => setSearch(e.target.value)}
                aria-label="Search properties"
              />
            </label>
          )}

          <div ref={listRef} style={isEmpty ? S.listEmpty : S.list} role={isEmpty || loading ? undefined : "listbox"} aria-label="Properties — choose one to see its overview">
            {loading ? (
              [0, 1].map(i => <PropertyRow key={i} loading first={i === 0} />)
            ) : filteredProps.length === 0 ? (
              <EmptyState
                icon="ti-building"
                title="No properties found"
                text={search || activeFilter !== 'ALL' || typeFilter != null
                  ? 'Try adjusting your search or filter.'
                  : 'Add your first property to get started.'}
              >
                <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => navigate('/landlord-portal/add-property')}>
                  <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" /> Add property
                </button>
              </EmptyState>
            ) : (
              filteredProps.map((prop, i) => {
                const toProperty = () => navigate(`/landlord-portal/property/${prop.id}`);
                const toUnits    = () => navigate(`/landlord-portal/property/${prop.id}/units`);
                const share = prop.ownerships?.[0]?.share_pct ?? 100;
                return (
                  <PropertyRow
                    key={prop.id}
                    first={i === 0}
                    selected={insightProp?.id === prop.id}
                    onSelect={() => setSelectedPropId(prop.id)}
                    image={imgOf(prop)}
                    fallbackImage={propertyPlaceholder}
                    name={prop.name}
                    status={PROP_STATUS[prop.status] || (prop.status ? { tone: TONES2.neutral, label: prop.status } : null)}
                    address={prop.address || prop.city}
                    typeLabel={PROP_TYPE_LABEL[prop.property_type] || prop.property_type}
                    share={share}
                    stats={[
                      { icon: 'ti-buildings',      value: prop.total_units ?? 0,       label: prop.total_units === 1 ? 'Unit' : 'Units' },
                      { icon: 'ti-percentage',     value: `${prop.occupancy_pct ?? 0}%`, label: 'Occupancy' },
                      { icon: 'ti-calendar-check', value: prop.renewals_30d ?? 0,       label: 'Upcoming' },
                    ]}
                    primaryAction={{ label: 'View Property', onClick: toProperty }}
                    secondaryAction={{ label: 'Units', onClick: toUnits }}
                    menu={[
                      { icon: 'ti-eye',     label: 'View property', onClick: toProperty },
                      { icon: 'ti-stack-2', label: 'View units',    onClick: toUnits },
                      { icon: 'ti-plus',    label: 'Add unit',      onClick: () => navigate(`/landlord-portal/property/${prop.id}/add-unit`) },
                    ]}
                  />
                );
              })
            )}
          </div>
        </section>

        <div style={S.side}>
          {/* Property Insight — property picker, then this month's figure + delta + 6-month chart */}
          <SectionCard icon="ti-chart-line" title="Property Insight">
            {insightProp && (
              <FilterMenu
                title="Choose a property" ariaLabel="Choose a property for the insight" itemIcon="ti-building"
                options={insightOptions} value={insightProp.id} onChange={v => v != null && setSelectedPropId(v)}
                showAll={false} matchWidth triggerStyle={S.picker}
                trigger={open => (
                  <>
                    <img src={imgOf(insightProp)} alt="" style={S.pickThumb}
                      onError={e => { e.currentTarget.src = propertyPlaceholder; }} />
                    <span style={{ ...UI2.minWidth0, flex: 1 }}>
                      <span style={{ ...S.pickName, display: 'block' }}>{insightProp.name}</span>
                      <span style={{ ...S.pickAddr, display: 'block' }}>{insightProp.address || insightProp.city || '—'}</span>
                    </span>
                    <i className="ti ti-chevron-down" style={S.pickChev(open)} aria-hidden="true" />
                  </>
                )}
              />
            )}
            {/* re-keyed by the selected property → the overview glides in each time the selection changes */}
            <div key={insightProp?.id ?? 'none'} className="un2-swap">
            <div style={S.insightTop}>
              <div>
                <div style={T2.figure}>{loading ? '—' : <CountUp value={current} format={fmtCurrency} />}</div>
                <div style={S.insightSub}>{monthYear(months[months.length - 1])}</div>
              </div>
              {delta != null && (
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
                ariaLabel="Monthly rent collected, last six months"
              />
            </div>
            <div style={S.sampleNote}>
              <i className="ti ti-info-circle" aria-hidden="true" /> Earlier months are sample data until the monthly rent API is connected
            </div>
            </div>
          </SectionCard>

          {/* Recent Unit Activities */}
          <SectionCard
            icon="ti-activity-heartbeat" title="Unit Activities"
            action={insightProp && <TextLink onClick={() => navigate(`/landlord-portal/property/${insightProp.id}/units`)}><span className="un2-hide-narrow">View all units</span></TextLink>}
            // "Sample" pill hidden for now:
            // badge={activitiesAreSample && <span style={UI2.pill()} title="Sample data until this property has unit activity">Sample</span>}
            centerBody={shownActivities.length === 0}
          >
            {shownActivities.length === 0 ? (
              <EmptyState icon="ti-home-search" text={loading ? 'Loading unit activity…' : `No unit activity for ${insightProp?.name || 'this property'} yet.`} />
            ) : (
              <div key={insightProp?.id ?? 'none'} className="un2-swap">
                {shownActivities.map(a => (
                  <ListRow
                    key={a.key}
                    variant="hover"
                    onClick={a.sample ? undefined : () => toUnit(a.unit)}
                    leading={<div style={UI2.iconBox(SZ2.icon.md, a.tone, { round: true })}><i className={`ti ${a.icon}`} aria-hidden="true" /></div>}
                    title={a.title}
                    meta={a.meta}
                    trailing={a.sample
                      ? <span style={T2.caption}>{a.time}</span>
                      : a.unit.lease_end && <span style={T2.caption}>Ends {a.unit.lease_end}</span>}
                  />
                ))}
              </div>
            )}
          </SectionCard>

          {/* Quick Actions — hidden for now (to bring back: uncomment + re-add ActionTile to the import)
          <SectionCard icon="ti-bolt" title="Quick Actions">
            <div style={UI2.quickActions}>
              <ActionTile plain tone={TONES2.primary}             icon="ti-file-text"  title="Lease Details" onClick={() => (firstUnit ? toUnit(firstUnit) : navigate('/landlord-portal/leases'))} />
              <ActionTile plain tone={accentTone(ACCENT2.rose)}   icon="ti-tool"       title="Maintenance"   onClick={() => navigate('/landlord-portal/maintenance')} />
              <ActionTile plain tone={accentTone(ACCENT2.violet)} icon="ti-chart-bar"  title="Financials"    onClick={() => navigate('/landlord-portal/finances')} />
              <ActionTile plain tone={TONES2.success}             icon="ti-chart-pie"  title="Analytics" />
            </div>
          </SectionCard>
          */}
        </div>
      </Grid>

      <PageFooter />

    </PageShell>
  );
}
