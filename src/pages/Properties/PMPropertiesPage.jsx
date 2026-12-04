/**
 * PMPropertiesPage.jsx — Design System v2
 * Route: /pm-portal/properties
 *
 *   Open heading (UI2.pageHead, = PM Listings): All Properties + description ········ Add Property  (as v1)
 *   Residential │ Commercial tabs
 *   <Grid layout="three"> one CategoryTile per category (photo-led) → /pm-portal/properties/portfolio/:type
 *   PageFooter
 * Data: GET /api/properties/ (unchanged).
 */

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PMPageShell, Grid, PageFooter, PageWave } from '../../components/layout';
import { TabBar, CategoryTile, EmptyState, CountUp } from '../../components/ui';
import { TONES2, ACCENT2, accentTone, LAYOUT2, SZ2, UI2 } from '../../constants';
import propertyPlaceholder from '../../assets/landlord/property-placeholder.jpg';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

const PROPERTY_TYPE_CONFIG = {
  APARTMENT_COMPLEX: {
    label: 'Apartment',
    image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600&q=80',
    description: 'Modern multi-unit residential buildings located in prime metropolitan areas with shared amenities.',
    tab: 'residential',
  },
  MULTI_FAMILY: {
    label: 'Multi Family',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80',
    description: 'Duplexes, triplexes, and small-scale apartment complexes designed for suburban living.',
    tab: 'residential',
  },
  TOWNHOME: {
    label: 'Town House',
    image: 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=600&q=80',
    description: 'Row-style housing units offering multiple floors and private entrances in urban clusters.',
    tab: 'residential',
  },
  CONDOMINIUM: {
    label: 'Condominiums',
    image: 'https://images.unsplash.com/photo-1486325212027-8081e485255e?w=600&q=80',
    description: 'High-rise luxury units with premium finishes and comprehensive building management services.',
    tab: 'residential',
  },
  STUDENT_HOUSING: {
    label: 'Student Housing',
    image: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&q=80',
    description: 'Specialized residential assets located near major universities with shared common spaces.',
    tab: 'residential',
  },
  INDIVIDUAL_HOUSE: {
    label: 'Individual House',
    image: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=600&q=80',
    description: 'Single-family detached dwellings managed as high-end rental assets in premium suburbs.',
    tab: 'residential',
  },
  VILLA: {
    label: 'Villa',
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=600&q=80',
    description: 'Premium standalone villas with private outdoor spaces and luxury finishes.',
    tab: 'residential',
  },
  SERVICED_APARTMENT: {
    label: 'Serviced Apartment',
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600&q=80',
    description: 'Hotel-style units with professional management and full amenity packages.',
    tab: 'residential',
  },
  COMMERCIAL: {
    label: 'Commercial',
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&q=80',
    description: 'Non-residential units for retail, office, or mixed commercial use in key locations.',
    tab: 'commercial',
  },
  MIXED_USE: {
    label: 'Mixed Use',
    image: 'https://images.unsplash.com/photo-1486325212027-8081e485255e?w=600&q=80',
    description: 'Combined residential and commercial spaces in a single strategically located property.',
    tab: 'commercial',
  },
};

const TABS = [
  { id: 'residential', label: 'Residential' },
  { id: 'commercial',  label: 'Commercial'  },
];

// share of active properties → bar colour (green · violet · red — no yellow)
const activeTone = pct => (pct >= 90 ? TONES2.success : pct >= 70 ? accentTone(ACCENT2.violet) : TONES2.error);

const S = {
  list:    UI2.stack(LAYOUT2.gridGap),
  empty:   { ...UI2.center, width: '100%', minHeight: SZ2.emptyPage },   // empty state centred across + down the page
  addOff:  { cursor: 'not-allowed' },   // no permission: full look, no fade
  // heading: copy takes the row, description kept to a readable width → the button never drops under it
  copy:    { ...UI2.pageHead.copy, flex: '1 1 0' },
  sub:     { ...UI2.pageHead.sub, maxWidth: SZ2.heroContentMax },
  head:    { ...UI2.pageHead.row, alignItems: 'flex-end', flexWrap: 'nowrap' },
};

// category → tile props
function categoryTile(type, list) {
  const cfg = PROPERTY_TYPE_CONFIG[type] || {
    label: type.replace(/_/g, ' '),
    image: PROPERTY_TYPE_CONFIG.APARTMENT_COMPLEX.image,
    description: 'Properties in this category.',
  };
  const totalUnits = list.reduce((s, p) => s + (p.unit_count || 0), 0);
  const total = list.length;
  const active = list.filter(p => p.status === 'ACTIVE').length;
  const pct = total > 0 ? Math.round((active / total) * 100) : 0;
  const unitLabel = type === 'STUDENT_HOUSING' ? 'Beds' : type === 'INDIVIDUAL_HOUSE' ? 'Homes' : 'Units';
  return {
    image: cfg.image,
    tag: cfg.tab === 'commercial' ? 'Commercial' : 'Residential',
    count: `${total} ${total === 1 ? 'Property' : 'Properties'}`,
    title: cfg.label,
    description: cfg.description,
    stats: [
      { value: <CountUp value={totalUnits} />, label: unitLabel },
      { value: <CountUp value={active} />, label: 'Active' },
    ],
    bar: { label: 'Active properties', value: `${pct}%`, pct, tone: activeTone(pct) },
  };
}

export default function PMPropertiesPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [activeTab, setActiveTab]   = useState('residential');

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) { navigate('/login'); return; }

    fetch(`${API_BASE}/api/properties/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => { if (!r.ok) throw new Error('Failed'); return r.json(); })
      .then(data => { setProperties(data); setLoading(false); })
      .catch(() => { setError('Could not load properties.'); setLoading(false); });
  }, [navigate]);

  const grouped = properties.reduce((acc, prop) => {
    const type = prop.property_type || 'UNKNOWN';
    if (!acc[type]) acc[type] = [];
    acc[type].push(prop);
    return acc;
  }, {});

  const filteredGroups = Object.entries(grouped).filter(([type]) => PROPERTY_TYPE_CONFIG[type]?.tab === activeTab);

  const canAdd = can('PROPERTIES', 'add');
  const addBtn = (
    <button type="button" className="un2-btn" style={canAdd ? UI2.btn.brand : { ...UI2.btn.brand, ...S.addOff }}
      onClick={() => canAdd && navigate('/pm-portal/properties/add')}
      title={canAdd ? undefined : 'You do not have permission to add properties'}>
      <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" /> Add Property
    </button>
  );
  const noneAtAll = !loading && !error && properties.length === 0;
  const noneInTab = !loading && !error && properties.length > 0 && filteredGroups.length === 0;

  return (
    <PMPageShell activeId="all-props" animate backdrop={<PageWave />} searchPlaceholder="Search properties, units, tenants…">

      <section style={UI2.pageHead.block}>
        <div style={S.head}>
          <div style={S.copy}>
            <h1 style={UI2.pageHead.title}>All Properties</h1>
            <p style={S.sub}>Manage and monitor your entire real estate portfolio across residential and commercial sectors. View occupancy rates, unit breakdowns, and asset performance.</p>
          </div>
          {addBtn}
        </div>
        {/* the standard v2 page tabs (= PM Approvals): underline, count in the label */}
        <div style={UI2.pageHead.next}>
          <TabBar variant="underline" ariaLabel="Property sector" value={activeTab} onChange={setActiveTab}
            tabs={TABS.map(t => ({ id: t.id, label: `${t.label} (${loading ? 0 : properties.filter(p => PROPERTY_TYPE_CONFIG[p.property_type]?.tab === t.id).length})` }))} />
        </div>
      </section>

      {error && (
        <div style={UI2.errorBanner}>
          <i className="ti ti-alert-circle" aria-hidden="true" /> {error}
        </div>
      )}

      <section className="un2-cq" style={S.list}>
        {loading && (
          <Grid layout="three">{[0, 1, 2].map(i => <CategoryTile key={i} loading />)}</Grid>
        )}

        {noneAtAll && (
          <div style={S.empty}><EmptyState icon="ti-building-estate" title="No properties yet" text="Add your first property to start building your portfolio.">
            {addBtn}
          </EmptyState></div>
        )}

        {noneInTab && (
          <div style={S.empty}><EmptyState icon="ti-building-off" text={`No ${activeTab} properties in your portfolio yet.`}>
            {addBtn}
          </EmptyState></div>
        )}

        {!loading && !error && filteredGroups.length > 0 && (
          <div key={activeTab} className="un2-swap">
            <Grid layout="three">
              {filteredGroups.map(([type, list]) => (
                <CategoryTile
                  key={type}
                  {...categoryTile(type, list)}
                  fallbackImage={propertyPlaceholder}
                  onClick={() => navigate(`/pm-portal/properties/portfolio/${type}`)}
                />
              ))}
            </Grid>
          </div>
        )}
      </section>

      <PageFooter />

    </PMPageShell>
  );
}
