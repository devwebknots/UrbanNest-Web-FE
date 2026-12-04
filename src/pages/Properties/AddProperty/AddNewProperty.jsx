/**
 * AddNewProperty.jsx — Session 20 FINAL + Session 39 landlord-mode changes
 * Source: document index 5 (latest authoritative file)
 * Applied on top:
 *   - Banner replaced with per-tab page header (module title + green page title + subtitle)
 *   - Gallery already removed from PROP_SUBTABS in source
 *   - Session 39: landlord self-registration branch — simplified tabs
 *     (no Ownership/Bank Account), no PM invite loops, Ownership
 *     Declaration modal gates Submit, NavF/inline topbar shell swap.
 *     Every landlord-specific line is marked "Session 39" in a comment.
 *
 * ⚠️ UNVERIFIED ASSUMPTION (flagged, not silently applied):
 * isLandlord below is derived from the `persona` prop, matching this
 * file's existing pattern for INDEPENDENT_PM/ORGANIZATIONAL_PM/LANDLORD.
 * This assumes /landlord-portal/add-property renders
 * <AddNewProperty persona="LANDLORD" />. Not confirmed against the
 * actual route file — confirm before relying on this in production.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import NavB from '../../../components/layout/NavB';
import NavF from '../../../components/layout/NavF'; // Session 39
import Header from '../../../components/layout/Header';
import { CustomDropdown } from '../../../components/ui';
import UnitTabContent, { UnitSwitcher, emptyUnit } from './UnitTabs';
import UnitTabContentV2 from './UnitTabsV2';   // PM look (v2); Landlord keeps UnitTabContent
import OwnershipDeclarationModal from '../../../components/common/OwnershipDeclarationModal'; // Session 39
import { C as LC, F as LF } from '../../Landlord/landlordTokens'; // Session 39 — aliased, this file has its own C/F below
// Design System v2 look (PM personas only — the Landlord route keeps the v1 look below). Rendering only:
// every state, validation, API call and navigation stays in this file.
import { PMPageShell, PageShell, ImageBackdrop } from '../../../components/layout';
import { AddPropertyHeader, PrimaryInfoV2, AmenitiesV2, OwnershipV2, BankAccountV2, SavePropertyV2, FOOT, useGeocode, makePreviewUrl } from './AddPropertyV2';
import { preview } from '../../../testVariables';
import backdropArt from '../../../assets/landlord/wizard-backdrop.jpg';   // soft blue wave lines (same art as the other PM v2 headers)


const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// Phase 1A — organisation node selector (Org PM super admin only).
// Persona code and node status below are the existing backend vocabularies
// (core.PersonaType.ORGANIZATIONAL_PM, UNAccountNode.STATUS_CHOICES); they are
// named here once rather than repeated inline. The backend re-validates the
// node on every create (rbac/property_access.resolve_creation_node), so this
// selector is a convenience, never the authority. PM staff never see it —
// their node always comes from their own membership.
const ORG_PM_PERSONA = 'ORGANIZATIONAL_PM';
const NODE_ACTIVE_STATUS = 'ACTIVE';
if (typeof document !== 'undefined' && !document.getElementById('tabler-icons-cdn')) {
  const l = document.createElement('link');
  l.id = 'tabler-icons-cdn'; l.rel = 'stylesheet';
  l.href = 'https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css';
  document.head.appendChild(l);
}

const C = {
  primary:     '#002D5B',
  primaryBlue: '#0659b2',
  primaryLight:'#EFF6FF',
  bannerFrom:  '#0c2340',
  bannerTo:    '#163d6e',
  white:       '#FFFFFF',
  pageBg:      '#F1F5F9',
  cardBg:      '#FFFFFF',
  border:      '#E2E8F0',
  borderMed:   '#CBD5E1',
  inputBg:     '#F8F9FA',
  inputBorder: '#E8ECF0',
  inputFocus:  '#002D5B',
  textPrimary: '#0F172A',
  textSec:     '#64748B',
  textTert:    '#94A3B8',
  labelColor:  '#64748B',
  danger:      '#E53E3E',
  success:     '#16A34A',
  successLight:'#F0FDF4',
};

const F = {
  headline: "'Noto Serif', serif",
  body:     "'Nunito Sans', sans-serif",
};

const PAGE_PX = 24;

const PROPERTY_TYPE_OPTIONS = [
  'Apartment Complex','Individual House','Multi-Family','Condominium',
  'Townhome','Student Housing','Villa','Serviced Apartment','Commercial','Mixed Use',
].map(v => ({ value: v, label: v }));

const OWNERSHIP_TYPE_OPTIONS = [
  'Self-Owned','Co-Owned','Corporate / LLC','Leasehold',
].map(v => ({ value: v, label: v }));

const COUNTRY_OPTIONS = [
  { value: 'US', label: 'United States' },
  { value: 'IN', label: 'India' },
  { value: 'AE', label: 'United Arab Emirates' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'AU', label: 'Australia' },
  { value: 'CA', label: 'Canada' },
  { value: 'SG', label: 'Singapore' },
];

const STATES = {
  US: ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'],
  IN: ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Delhi'],
  AE: ['Abu Dhabi','Dubai','Sharjah','Ajman','Umm Al Quwain','Ras Al Khaimah','Fujairah'],
  GB: ['England','Scotland','Wales','Northern Ireland'],
  AU: ['New South Wales','Victoria','Queensland','Western Australia','South Australia','Tasmania','Australian Capital Territory','Northern Territory'],
  CA: ['Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador','Nova Scotia','Ontario','Prince Edward Island','Quebec','Saskatchewan'],
  SG: ['Central Region','East Region','North Region','North-East Region','West Region'],
};

const PROP_SUBTABS = ['Primary Info', 'Amenities', 'Ownership', 'Bank Account'];
const UNIT_SUBTABS = ['Unit/Home Info', 'Amenities', 'Gallery', 'Ownership', 'Bank Account'];
// Session 39 — landlord self-registration never shows Ownership or Bank
// Account tabs (landlord IS the verified owner, no invite needed; bank
// accounts are configured later via Add Service, never at creation time)
const PROP_SUBTABS_LANDLORD = ['Primary Info', 'Amenities'];
const UNIT_SUBTABS_LANDLORD = ['Unit/Home Info', 'Amenities', 'Gallery'];

const OWNERSHIP_ROLE_OPTIONS = [
  { value: 'individual_owner', label: 'Individual Owner' },
  { value: 'co_owner',         label: 'Co-Owner' },
  { value: 'corporate',        label: 'Corporate / LLC' },
  { value: 'trust',            label: 'Trust' },
];

// ─── Per-tab page header config ────────────────────────────────────────────────
const PAGE_META = {
  'Primary Info':   { title: 'Property Basic Information',  sub: 'Enter the foundational details, property type, value and address for your new real estate asset.' },
  'Amenities':      { title: 'Property Amenities',          sub: 'Select and configure the amenities available across this property for tenants and units.' },
  'Ownership':      { title: 'Property Ownership',          sub: 'Add all legal owners and distribute equity. Ownership must total 100% before publishing.' },
  'Bank Account':   { title: 'Bank Account Configuration',  sub: 'Configure bank accounts for property operations and fund management. Assign existing accounts or create new ones for each category.' },
  'Unit/Home Info': { title: 'Unit / Home Information',     sub: 'Enter the unit-level details including type, size, rent and configuration.' },
  'Gallery':        { title: 'Property Gallery',            sub: 'Upload and manage photos and videos for the listing portfolio.' },
};

// ─── Shared field components ───────────────────────────────────────────────────
function FieldLabel({ children, required }) {
  return (
    <div style={{ fontSize: 10.5, fontWeight: 700, color: C.labelColor, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5, fontFamily: F.body }}>
      {children}
      {required && <span style={{ color: C.danger, marginLeft: 2 }}>*</span>}
    </div>
  );
}

function ErrMsg({ msg }) {
  return msg ? <div style={{ fontSize: 11, color: C.danger, marginTop: 3, fontFamily: F.body }}>{msg}</div> : null;
}

function TInput({ value, onChange, placeholder, prefix, type = 'text', error, disabled = false }) {
  const [f, sf] = useState(false);
  return (
    <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${error ? C.danger : f ? C.inputFocus : C.inputBorder}`, borderRadius: 6, background: C.inputBg, overflow: 'hidden', boxShadow: f ? `0 0 0 2px ${error ? '#fde8e8' : '#dbeafe'}` : 'none', transition: 'all 0.15s', height: 38, opacity: disabled ? 0.6 : 1 }}>
      {prefix && (
        <span style={{ padding: '0 10px', fontSize: 13, color: C.textSec, borderRight: `1px solid ${C.inputBorder}`, background: '#f1f5f9', alignSelf: 'stretch', display: 'flex', alignItems: 'center', fontFamily: F.body, flexShrink: 0 }}>{prefix}</span>
      )}
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled}
        onFocus={() => sf(true)} onBlur={() => sf(false)}
        style={{ flex: 1, padding: '0 11px', fontSize: 13, border: 'none', outline: 'none', background: 'transparent', color: C.textPrimary, fontFamily: F.body, height: '100%' }} />
    </div>
  );
}

function TArea({ value, onChange, placeholder, rows = 3 }) {
  const [f, sf] = useState(false);
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows}
      onFocus={() => sf(true)} onBlur={() => sf(false)}
      style={{ width: '100%', padding: '8px 11px', fontSize: 13, border: `1px solid ${f ? C.inputFocus : C.inputBorder}`, borderRadius: 6, outline: 'none', resize: 'vertical', color: C.textPrimary, background: C.inputBg, fontFamily: F.body, lineHeight: 1.6, transition: 'all 0.15s', boxShadow: f ? '0 0 0 2px #dbeafe' : 'none', boxSizing: 'border-box' }} />
  );
}

function SecHead({ type, title }) {
  const cfg = {
    info: { bg: '#DBEAFE', color: '#1D4ED8', icon: 'ti-info-circle' },
    pin:  { bg: '#D1FAE5', color: '#065F46', icon: 'ti-map-pin' },
  }[type] || { bg: '#DBEAFE', color: '#1D4ED8', icon: 'ti-info-circle' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
      <div style={{ width: 28, height: 28, borderRadius: '50%', background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <i className={`ti ${cfg.icon}`} style={{ fontSize: 13, color: cfg.color }} />
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline }}>{title}</span>
    </div>
  );
}

function UploadZone({ onFile, onRemove, preview, height = 150, isVideo = false, isThumb = false }) {
  const ref = useRef();
  const [drag, setDrag] = useState(false);
  const [hover, setHover] = useState(false);
  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div onClick={() => !preview && ref.current.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{ width: '100%', height, border: `1.5px dashed ${drag ? C.primary : preview ? 'transparent' : C.borderMed}`, borderRadius: 8, background: drag ? '#eef4ff' : C.inputBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: preview ? 'default' : 'pointer', overflow: 'hidden', position: 'relative', transition: 'all 0.15s' }}>
        <input ref={ref} type="file" accept={isVideo ? 'video/mp4,video/quicktime' : 'image/jpeg,image/png'} style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) onFile(e.target.files[0]); }} />
        {preview ? (
          isVideo ? (
            <div style={{ width: '100%', height: '100%', background: '#0f172a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <i className="ti ti-player-play" style={{ fontSize: 22, color: '#fff' }} />
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', padding: '0 8px', textAlign: 'center', fontFamily: F.body }}>{preview}</div>
            </div>
          ) : (
            <>
              <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              {hover && (
                <div onClick={() => ref.current.click()} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.38)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.92)', borderRadius: 6, padding: '5px 11px', fontSize: 11, fontWeight: 600, color: C.textPrimary, fontFamily: F.body }}>
                    <i className="ti ti-refresh" style={{ fontSize: 12 }} /> Replace
                  </div>
                </div>
              )}
            </>
          )
        ) : isThumb ? (
          <i className="ti ti-photo" style={{ fontSize: 18, color: C.borderMed }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <i className={`ti ${isVideo ? 'ti-video' : 'ti-file-upload'}`} style={{ fontSize: 28, color: C.textTert }} />
            <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryBlue, fontFamily: F.body, textAlign: 'center' }}>{isVideo ? 'Upload Property Video' : 'Upload Main Image'}</div>
            <div style={{ fontSize: 11, color: C.textTert, fontFamily: F.body, textAlign: 'center' }}>{isVideo ? 'Support: MP4, MOV (Max 50MB)' : 'Support: JPG, PNG (Max 5MB)'}</div>
          </div>
        )}
      </div>
      {preview && onRemove && (
        <button onClick={e => { e.stopPropagation(); onRemove(); }} title="Remove"
          style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '1.5px solid rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, transition: 'background 0.15s', padding: 0 }}
          onMouseEnter={e => e.currentTarget.style.background = C.danger}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.55)'}>
          <i className="ti ti-x" style={{ fontSize: 10, color: '#fff', lineHeight: 1 }} />
        </button>
      )}
    </div>
  );
}

function LiveMap({ address }) {
  // address → coordinates lookup lives in AddPropertyV2 (useGeocode) — one copy shared by the v1 and v2 looks
  const { coords, loading, src } = useGeocode(address);
  return (
    <div style={{ background: C.cardBg, borderRadius: 10, border: `1px solid ${C.border}`, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
      <div style={{ padding: '10px 14px', fontWeight: 700, fontSize: 13, color: C.textPrimary, borderBottom: `1px solid ${C.border}`, fontFamily: F.body }}>Location Preview</div>
      <div style={{ height: 180, position: 'relative', background: '#e8ecf0' }}>
        {loading && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.pageBg, zIndex: 2 }}><span style={{ fontSize: 12, color: C.textSec, fontFamily: F.body }}>Finding location...</span></div>}
        {!loading && src && <iframe title="map" src={src} width="100%" height="180" style={{ border: 'none', display: 'block' }} loading="lazy" />}
        {!loading && !src && (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <i className="ti ti-map-pin" style={{ fontSize: 30, color: C.borderMed }} />
            <div style={{ fontSize: 11, color: C.textTert, textAlign: 'center', padding: '0 20px', lineHeight: 1.5, fontFamily: F.body }}>Fill in address details to preview location</div>
          </div>
        )}
      </div>
      {coords && (
        <div style={{ padding: '8px 12px', background: C.primary, display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <i className="ti ti-gps" style={{ fontSize: 12, color: '#fff' }} />
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)', marginBottom: 1, fontFamily: F.body }}>GPS Coordinates</div>
            <div style={{ fontSize: 11, color: '#fff', fontWeight: 600, fontFamily: F.body }}>{coords.lat.toFixed(4)}° N, {Math.abs(coords.lon).toFixed(4)}° W</div>
          </div>
        </div>
      )}
    </div>
  );
}

function AmenityTile({ amenity, selected, onToggle }) {
  const [hover, setHover] = useState(false);
  return (
    <div role="checkbox" aria-checked={selected} aria-label={amenity.label} onClick={() => onToggle(amenity.id)}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ border: `1.5px solid ${selected ? C.primary : hover ? C.borderMed : C.inputBorder}`, borderRadius: 8, padding: '16px 10px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: selected ? C.primaryLight : hover ? '#f8faff' : C.cardBg, transition: 'all 0.15s', position: 'relative', userSelect: 'none' }}>
      <div style={{ position: 'absolute', top: 7, right: 7, width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${selected ? C.primary : C.borderMed}`, background: selected ? C.primary : C.cardBg, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
        {selected && <i className="ti ti-check" style={{ fontSize: 10, color: '#fff', lineHeight: 1 }} />}
      </div>
      <i className={`ti ${amenity.icon}`} style={{ fontSize: 22, color: selected ? C.primary : C.textPrimary, transition: 'color 0.15s' }} />
      <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: selected ? C.primary : C.textSec, textAlign: 'center', lineHeight: 1.3, fontFamily: F.body, transition: 'color 0.15s' }}>{amenity.label}</div>
    </div>
  );
}

function AccessCard({ amenity, checked, onToggle }) {
  return (
    <div onClick={() => onToggle(amenity.id)}
      style={{ border: `1.5px solid ${checked ? C.primary : C.inputBorder}`, borderRadius: 8, padding: '14px 10px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, position: 'relative', background: checked ? C.primaryLight : C.inputBg, cursor: 'pointer', transition: 'all 0.15s', userSelect: 'none' }}>
      <div style={{ position: 'absolute', top: 7, right: 7, width: 16, height: 16, borderRadius: 3, border: `1.5px solid ${checked ? C.primary : C.borderMed}`, background: checked ? C.primary : C.cardBg, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
        {checked && <i className="ti ti-check" style={{ fontSize: 10, color: '#fff', lineHeight: 1 }} />}
      </div>
      <i className={`ti ${amenity.icon}`} style={{ fontSize: 20, color: checked ? C.primary : C.textPrimary, transition: 'color 0.15s' }} />
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: checked ? C.primary : C.textSec, textAlign: 'center', lineHeight: 1.3, fontFamily: F.body, transition: 'color 0.15s' }}>{amenity.label}</div>
    </div>
  );
}

function AmenitiesTab({ selectedAmenities, setSelectedAmenities, propertyAmenities  }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [generated, setGenerated]     = useState(false);
  const [accessMode, setAccessMode]   = useState('all');
  const [accessChecked, setAccessChecked] = useState(new Set());

  const filtered = searchQuery.trim()
  ? propertyAmenities.filter(a => a.label.toLowerCase().includes(searchQuery.toLowerCase()))
  : propertyAmenities;
  const selectedList = propertyAmenities.filter(a => selectedAmenities.has(a.id));
  const selectedCount = selectedList.length;

  function toggleAmenity(id) {
    setSelectedAmenities(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); setAccessChecked(ac => { const n = new Set(ac); n.delete(id); return n; }); }
      else next.add(id);
      return next;
    });
    setGenerated(false);
  }

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0, background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ fontFamily: F.body }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: C.textPrimary }}>Amenities </span>
            <span style={{ fontSize: 13, color: C.textSec }}>(Select all that apply)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.inputBg, border: `1px solid ${C.inputBorder}`, borderRadius: 6, padding: '0 11px', height: 36, width: 220 }}>
            <i className="ti ti-search" style={{ fontSize: 14, color: C.textTert, flexShrink: 0 }} />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search..." aria-label="Search amenities"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 13, color: C.textPrimary, fontFamily: F.body, width: '100%' }} />
            {searchQuery && <button onClick={() => setSearchQuery('')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}><i className="ti ti-x" style={{ fontSize: 12, color: C.textTert }} /></button>}
          </div>
        </div>
        {filtered.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {filtered.map(a => <AmenityTile key={a.id} amenity={a} selected={selectedAmenities.has(a.id)} onToggle={toggleAmenity} />)}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: C.textTert, fontFamily: F.body, fontSize: 13 }}>
            <i className="ti ti-search-off" style={{ fontSize: 30, display: 'block', marginBottom: 8 }} />
            No amenities match "{searchQuery}"
          </div>
        )}
      </div>
      <div style={{ width: 320, flexShrink: 0 }}>
        <div style={{ background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ background: C.primary, padding: '13px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: F.body }}>
              <i className="ti ti-circle-check" style={{ fontSize: 16 }} /> Amenities Access
            </div>
            <span style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 10, fontFamily: F.body }}>{selectedCount} {selectedCount === 1 ? 'Item' : 'Items'}</span>
          </div>
          <div style={{ padding: 14 }}>
            {selectedCount > 0 ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                  {selectedList.map(a => <AccessCard key={a.id} amenity={a} checked={accessChecked.has(a.id)} onToggle={generated ? id => setAccessChecked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; }) : () => {}} />)}
                </div>
                <button onClick={() => { setAccessChecked(new Set(selectedAmenities)); setGenerated(true); }}
                  style={{ width: '100%', height: 38, background: generated ? C.success : C.primary, border: 'none', borderRadius: 6, fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: F.body, marginBottom: 12 }}>
                  <i className={`ti ${generated ? 'ti-circle-check' : 'ti-bolt'}`} style={{ fontSize: 15 }} />
                  {generated ? 'ACCESS GENERATED' : 'GENERATE ACCESS'}
                </button>
                {generated && (
                  <>
                    <div style={{ background: C.successLight, border: '1px solid #bbf7d0', borderRadius: 6, padding: '8px 12px', marginBottom: 12, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <i className="ti ti-info-circle" style={{ fontSize: 13, color: C.success, flexShrink: 0, marginTop: 1 }} />
                      <div style={{ fontSize: 11, color: '#166534', lineHeight: 1.5, fontFamily: F.body }}>Access generated for <strong>All Units</strong> by default.</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: `1px solid ${C.border}` }}>
                      <span style={{ fontSize: 11.5, color: C.textSec, fontFamily: F.body }}>Access mode</span>
                      <div style={{ display: 'flex', border: `1px solid ${C.inputBorder}`, borderRadius: 5, overflow: 'hidden' }}>
                        {[{ id: 'all', label: 'All Units' }, { id: 'specific', label: 'Specific Units' }].map(m => (
                          <button key={m.id} onClick={() => setAccessMode(m.id)}
                            style={{ padding: '4px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer', border: 'none', fontFamily: F.body, background: accessMode === m.id ? C.primary : 'transparent', color: accessMode === m.id ? '#fff' : C.textSec }}>
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div style={{ border: `1.5px dashed ${C.borderMed}`, borderRadius: 8, padding: '28px 16px', textAlign: 'center' }}>
                <i className="ti ti-sparkles" style={{ fontSize: 26, color: C.textTert, display: 'block', marginBottom: 8 }} />
                <div style={{ fontSize: 12, color: C.textTert, lineHeight: 1.6, fontFamily: F.body }}>Select amenities from the left to add them here.</div>
              </div>
            )}
          </div>
        </div>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'flex-start', gap: 7, padding: '0 2px' }}>
          <i className="ti ti-info-circle" style={{ fontSize: 13, color: C.textTert, flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 11, color: C.textTert, lineHeight: 1.5, fontFamily: F.body }}>Property amenities apply building-wide. Unit-level amenities are configured in the Unit tab.</div>
        </div>
      </div>
    </div>
  );
}

const MAX_IMAGES = 8;
const MAX_VIDEOS = 2;

function GalleryImageCard({ img, onRemove, onOpen }) {
  const [hover, setHover] = useState(false);
  return (
    <div onClick={onOpen} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', aspectRatio: '4 / 3', background: C.border, cursor: 'pointer' }}>
      <img src={img.url} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {hover && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><i className="ti ti-zoom-in" style={{ fontSize: 28, color: '#fff' }} /></div>}
      <button onClick={e => { e.stopPropagation(); onRemove(); }} style={{ position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: '50%', background: C.danger, border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, zIndex: 2 }}>
        <i className="ti ti-x" style={{ fontSize: 11, color: '#fff', lineHeight: 1 }} />
      </button>
    </div>
  );
}

function GalleryVideoCard({ video, onRemove, onOpen }) {
  return (
    <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', aspectRatio: '4 / 3', background: '#0f172a' }}>
      <video src={video.url} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: 0.7 }} muted preload="metadata" />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.1) 50%, transparent 100%)' }} />
      <div onClick={onOpen} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 46, height: 46, borderRadius: '50%', background: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
        <i className="ti ti-player-play" style={{ fontSize: 18, color: C.textPrimary, marginLeft: 2 }} />
      </div>
      <div style={{ position: 'absolute', bottom: 10, left: 12, right: 40 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#fff', fontFamily: F.body, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{video.name.replace(/\.[^.]+$/, '') || 'Video'}</div>
        <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', fontFamily: F.body }}>{video.size}</div>
      </div>
      <button onClick={e => { e.stopPropagation(); onRemove(); }} style={{ position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: '50%', background: C.danger, border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, zIndex: 2 }}>
        <i className="ti ti-x" style={{ fontSize: 11, color: '#fff', lineHeight: 1 }} />
      </button>
    </div>
  );
}

function GalleryTab({ images, setImages, videos, setVideos }) {
  const imageInputRef = useRef();
  const videoInputRef = useRef();
  const [lightbox, setLightbox] = useState(null);

  function handleImageFiles(files) {
    const accepted = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, MAX_IMAGES - images.length);
    // `file: f` added (Session 52 fix) — previously only the blob preview
    // URL was kept and the actual File was discarded, so nothing here was
    // ever uploadable. Kept alongside `url` rather than replacing it, since
    // `url` still drives the preview/lightbox rendering below.
    setImages(prev => [...prev, ...accepted.map(f => ({ id: Math.random().toString(36).slice(2), url: URL.createObjectURL(f), name: f.name, file: f }))].slice(0, MAX_IMAGES));
  }
  function handleVideoFile(file) {
    if (!file || !file.type.startsWith('video/') || videos.length >= MAX_VIDEOS) return;
    setVideos(prev => [...prev, { id: Math.random().toString(36).slice(2), url: URL.createObjectURL(file), name: file.name, size: (file.size / (1024 * 1024)).toFixed(1) + ' MB', file }]);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline, marginBottom: 4 }}>Photo Gallery</div>
            <div style={{ fontSize: 13, color: C.textSec, fontFamily: F.body }}>Select and manage property images for the listing portfolio.</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {images.map((img, idx) => <GalleryImageCard key={img.id} img={img} onRemove={() => setImages(prev => prev.filter(i => i.id !== img.id))} onOpen={() => setLightbox({ type: 'image', index: idx })} />)}
          {images.length < MAX_IMAGES && (
            <div onClick={() => imageInputRef.current.click()}
              onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.background = '#f8faff'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderMed; e.currentTarget.style.background = C.cardBg; }}
              style={{ border: `1.5px dashed ${C.borderMed}`, borderRadius: 10, aspectRatio: '4 / 3', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', background: C.cardBg, transition: 'border-color 0.15s, background 0.15s' }}>
              <input ref={imageInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={e => { handleImageFiles(e.target.files); e.target.value = ''; }} />
              <i className="ti ti-camera-plus" style={{ fontSize: 28, color: C.textTert }} />
              <div style={{ fontSize: 12, color: C.textTert, fontFamily: F.body }}>Upload Images</div>
            </div>
          )}
        </div>
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline, marginBottom: 20 }}>Video(s)</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {videos.map((v, idx) => <GalleryVideoCard key={v.id} video={v} onRemove={() => setVideos(prev => prev.filter(x => x.id !== v.id))} onOpen={() => setLightbox({ type: 'video', index: idx })} />)}
          {videos.length < MAX_VIDEOS && (
            <div onClick={() => videoInputRef.current.click()}
              onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.background = '#f8faff'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderMed; e.currentTarget.style.background = C.cardBg; }}
              style={{ border: `1.5px dashed ${C.borderMed}`, borderRadius: 10, aspectRatio: '4 / 3', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', background: C.cardBg, transition: 'border-color 0.15s, background 0.15s' }}>
              <input ref={videoInputRef} type="file" accept="video/mp4,video/quicktime,video/webm" style={{ display: 'none' }} onChange={e => { handleVideoFile(e.target.files[0]); e.target.value = ''; }} />
              <i className="ti ti-video-plus" style={{ fontSize: 28, color: C.textTert }} />
              <div style={{ fontSize: 12, color: C.textTert, fontFamily: F.body }}>Upload Video</div>
            </div>
          )}
        </div>
      </div>
      {lightbox && (
        <div onClick={() => setLightbox(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <button onClick={() => setLightbox(null)} style={{ position: 'absolute', top: 20, right: 20, width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 1000 }}>
            <i className="ti ti-x" style={{ fontSize: 18, color: '#fff' }} />
          </button>
          {lightbox.type === 'image' && (
            <>
              <img src={images[lightbox.index].url} alt="" onClick={e => e.stopPropagation()} style={{ maxWidth: '90vw', maxHeight: '88vh', borderRadius: 10, objectFit: 'contain', display: 'block' }} />
              {images.length > 1 && (
                <>
                  <button onClick={e => { e.stopPropagation(); setLightbox(l => ({ ...l, index: (l.index - 1 + images.length) % images.length })); }} style={{ position: 'absolute', left: 20, top: '50%', transform: 'translateY(-50%)', width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    <i className="ti ti-chevron-left" style={{ fontSize: 20, color: '#fff' }} />
                  </button>
                  <button onClick={e => { e.stopPropagation(); setLightbox(l => ({ ...l, index: (l.index + 1) % images.length })); }} style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    <i className="ti ti-chevron-right" style={{ fontSize: 20, color: '#fff' }} />
                  </button>
                  <div style={{ position: 'absolute', bottom: 20, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.7)', fontSize: 13, fontFamily: F.body }}>{lightbox.index + 1} / {images.length}</div>
                </>
              )}
            </>
          )}
          {lightbox.type === 'video' && <video src={videos[lightbox.index].url} controls autoPlay onClick={e => e.stopPropagation()} style={{ maxWidth: '90vw', maxHeight: '88vh', borderRadius: 10, outline: 'none', display: 'block' }} />}
        </div>
      )}
    </div>
  );
}

// ─── Ownership components ──────────────────────────────────────────────────────

function EquityDonut({ pct }) {
  const r = 54, stroke = 10, cx = 70, cy = 70;
  const circ = 2 * Math.PI * r;
  const filled = Math.min(pct, 100);
  const dash = (filled / 100) * circ;
  const color = pct >= 100 ? '#16A34A' : pct > 0 ? '#F59E0B' : '#E2E8F0';
  return (
    <svg width="140" height="140" style={{ display: 'block', margin: '0 auto' }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E2E8F0" strokeWidth={stroke} />
      {pct > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={circ / 4} strokeLinecap="round" style={{ transition: 'stroke-dasharray 0.5s ease, stroke 0.3s' }} />}
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="20" fontWeight="700" fill="#0F172A" fontFamily="'Nunito Sans',sans-serif">{pct}%</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill="#94A3B8" fontFamily="'Nunito Sans',sans-serif" letterSpacing="0.08em">ALLOCATED</text>
    </svg>
  );
}

function OwnerRadio({ value, onChange, options, disabled = false }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 6 }}>
      {options.map(opt => (
        <div key={opt.value} onClick={() => !disabled && onChange(opt.value)}
          style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: disabled ? 'default' : 'pointer', userSelect: 'none' }}>
          <div style={{ width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${value === opt.value ? C.primary : C.borderMed}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {value === opt.value && <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.primary }} />}
          </div>
          <span style={{ fontSize: 13, color: value === opt.value ? C.primary : C.textSec, fontWeight: value === opt.value ? 600 : 400, fontFamily: F.body }}>{opt.label}</span>
        </div>
      ))}
    </div>
  );
}

function CheckItem({ checked, onChange, label, disabled = false }) {
  return (
    <div onClick={() => !disabled && onChange(!checked)}
      style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: disabled ? 'default' : 'pointer', userSelect: 'none', opacity: disabled ? 0.5 : 1 }}>
      <div style={{ width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${checked ? C.primary : C.borderMed}`, background: checked ? C.primary : C.cardBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s' }}>
        {checked && <i className="ti ti-check" style={{ fontSize: 10, color: '#fff', lineHeight: 1 }} />}
      </div>
      <span style={{ fontSize: 13, color: C.textPrimary, fontFamily: F.body }}>{label}</span>
    </div>
  );
}

function NewStakeholderForm({ onAdd, onCancel }) {
  const [form, setForm] = useState({
    search: '', firstName: '', lastName: '', email: '', phone: '',
    ownershipRole: '', ownershipPct: '',
    involvement: 'active',
    involvementType: { leaseSig: false, maintenance: true, infoOnly: false },
    maintenanceThreshold: '500',
  });
  const upd = patch => setForm(f => ({ ...f, ...patch }));

  function handleInvolvementChange(v) {
    if (v === 'passive') upd({ involvement: v, involvementType: { leaseSig: false, maintenance: false, infoOnly: true } });
    else upd({ involvement: v, involvementType: { leaseSig: false, maintenance: true, infoOnly: false } });
  }

  const isPassive = form.involvement === 'passive';

  return (
    <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: '18px 20px', background: C.cardBg, marginTop: 10 }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline, marginBottom: 16 }}>New Stakeholder</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38, border: `1px solid ${C.inputBorder}`, borderRadius: 6, background: C.inputBg, padding: '0 11px', marginBottom: 14 }}>
        <i className="ti ti-search" style={{ fontSize: 15, color: C.textTert, flexShrink: 0 }} />
        <input value={form.search} onChange={e => upd({ search: e.target.value })} placeholder="Search by name, email or phone"
          style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 13, color: C.textPrimary, fontFamily: F.body, width: '100%' }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 12 }}>
        <div><FieldLabel>First Name</FieldLabel><TInput value={form.firstName} onChange={v => upd({ firstName: v })} placeholder="" /></div>
        <div><FieldLabel>Last Name</FieldLabel><TInput value={form.lastName} onChange={v => upd({ lastName: v })} placeholder="" /></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 12 }}>
        <div><FieldLabel>Email</FieldLabel><TInput value={form.email} onChange={v => upd({ email: v })} placeholder="" /></div>
        <div><FieldLabel>Phone Number</FieldLabel><TInput value={form.phone} onChange={v => upd({ phone: v })} placeholder="" /></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 14 }}>
        <div>
          <FieldLabel>Ownership Role</FieldLabel>
          <CustomDropdown options={OWNERSHIP_ROLE_OPTIONS} value={form.ownershipRole} onChange={v => upd({ ownershipRole: v })} placeholder="Select Role" />
        </div>
        <div>
          <FieldLabel>Ownership %</FieldLabel>
          <TInput value={form.ownershipPct} onChange={v => upd({ ownershipPct: v })} placeholder="0.00" type="number" />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 14 }}>
        <div>
          <FieldLabel>Involvement</FieldLabel>
          <OwnerRadio value={form.involvement} onChange={handleInvolvementChange} options={[{ value: 'active', label: 'Active' }, { value: 'passive', label: 'Passive' }]} />
        </div>
        <div>
          <FieldLabel>Involvement Type</FieldLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 6 }}>
            <CheckItem checked={form.involvementType.leaseSig}   onChange={v => upd({ involvementType: { ...form.involvementType, leaseSig: v } })}   label="Lease Signatory"  disabled={isPassive} />
            <CheckItem checked={form.involvementType.maintenance} onChange={v => upd({ involvementType: { ...form.involvementType, maintenance: v } })} label="Maintenance"       disabled={isPassive} />
            <CheckItem checked={form.involvementType.infoOnly}    onChange={v => upd({ involvementType: { ...form.involvementType, infoOnly: v } })}    label="Information Only" disabled={isPassive} />
          </div>
        </div>
      </div>
      <div style={{ marginBottom: 20 }}>
        <FieldLabel>Maintenance Threshold</FieldLabel>
        <TInput value={form.maintenanceThreshold} onChange={v => upd({ maintenanceThreshold: v })} placeholder="500" type="number" />
        <div style={{ fontSize: 11, color: C.textTert, marginTop: 4, fontFamily: F.body }}>Approval required for expenses exceeding this amount.</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button onClick={onCancel} style={{ height: 38, padding: '0 20px', border: `1px solid ${C.borderMed}`, borderRadius: 7, background: C.cardBg, fontSize: 13, fontWeight: 600, color: C.textSec, cursor: 'pointer', fontFamily: F.body }}>Cancel</button>
        <button onClick={() => { if (!form.firstName || !form.email) return; onAdd({ ...form, inUN: false, status: 'pending', id: Math.random().toString(36).slice(2) }); }}
          style={{ height: 38, padding: '0 20px', background: C.primary, border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', fontFamily: F.body }}>
          Add Owner
        </button>
      </div>
    </div>
  );
}

function StakeholderCard({ owner, onUpdate, onRemove, isSelf = false, isSaved = false }) {
  const [open, setOpen]         = useState(!isSaved);
  const [editMode, setEditMode] = useState(!isSaved);

  const displayName = owner.firstName && owner.lastName ? `${owner.firstName} ${owner.lastName}` : owner.firstName || 'Owner';
  const subInfo = `${isSelf ? 'Internal Account' : (owner.inUN ? 'UrbanNest Account' : 'External')}${owner.ownershipPct ? ` · ${owner.ownershipPct}% stake` : ''}`;

  const statusCfg = {
    verified: { bg: '#F0FDF4', color: '#166534', border: '#BBF7D0', icon: 'ti-circle-check', label: 'Verified' },
    pending:  { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', icon: 'ti-clock',        label: 'Pending'  },
    expired:  { bg: '#FEF2F2', color: '#991B1B', border: '#FECACA', icon: 'ti-clock-x',      label: 'Expired'  },
  }[owner.status] || { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', icon: 'ti-clock', label: 'Pending' };

  const isPassive = (owner.involvement || 'active') === 'passive';

  function handleInvolvementChange(v) {
    if (v === 'passive') onUpdate({ involvement: v, involvementType: { leaseSig: false, maintenance: false, infoOnly: true } });
    else onUpdate({ involvement: v, involvementType: { leaseSig: true, maintenance: true, infoOnly: false } });
  }

  return (
    <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, marginBottom: 8, overflow: 'hidden', background: C.cardBg }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px' }}>
        <div style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0, background: isSelf ? '#DCFCE7' : '#DBEAFE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: isSelf ? '#166634' : '#1D4ED8' }}>
          {(displayName[0] || 'O').toUpperCase() + (owner.lastName?.[0] || '').toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary, fontFamily: F.body }}>{displayName}</span>
            {isSelf && <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '1px 6px', borderRadius: 4, background: '#DCFCE7', color: '#166534', fontFamily: F.body }}>YOU</span>}
          </div>
          <div style={{ fontSize: 11, color: C.textSec, marginTop: 1, fontFamily: F.body }}>{subInfo}</div>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 500, padding: '3px 10px', borderRadius: 20, background: statusCfg.bg, color: statusCfg.color, border: `1px solid ${statusCfg.border}`, whiteSpace: 'nowrap', fontFamily: F.body }}>
          <i className={`ti ${statusCfg.icon}`} style={{ fontSize: 12 }} />{statusCfg.label}
        </div>

        <div onClick={() => setOpen(o => !o)} style={{ cursor: 'pointer', padding: '2px 4px' }}>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} style={{ fontSize: 14, color: C.textTert }} />
        </div>
      </div>
      {open && (
        <div style={{ borderTop: `1px solid ${C.border}`, padding: '16px 14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 14 }}>
            <div>
              <FieldLabel>Ownership %</FieldLabel>
              <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${C.inputBorder}`, borderRadius: 6, background: C.inputBg, height: 38, overflow: 'hidden' }}>
                <input value={owner.ownershipPct} onChange={e => onUpdate({ ownershipPct: e.target.value })} disabled={!editMode}
                  style={{ flex: 1, padding: '0 10px', fontSize: 13, border: 'none', outline: 'none', background: 'transparent', color: C.textPrimary, fontFamily: F.body }} />
                <span style={{ padding: '0 10px', fontSize: 13, color: C.textSec, borderLeft: `1px solid ${C.inputBorder}`, background: '#f1f5f9', alignSelf: 'stretch', display: 'flex', alignItems: 'center', fontFamily: F.body }}>%</span>
              </div>
            </div>
            <div>
              <FieldLabel>Ownership Role</FieldLabel>
              <CustomDropdown options={OWNERSHIP_ROLE_OPTIONS} value={owner.ownershipRole || 'individual_owner'} onChange={v => onUpdate({ ownershipRole: v })} placeholder="Individual Owner" disabled={!editMode} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 14 }}>
            <div>
              <FieldLabel>Involvement</FieldLabel>
              <OwnerRadio value={owner.involvement || 'active'} onChange={v => editMode && handleInvolvementChange(v)}
                options={[{ value: 'active', label: 'Active' }, { value: 'passive', label: 'Passive' }]} disabled={!editMode} />
            </div>
            <div>
              <FieldLabel>Involvement Type</FieldLabel>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 6 }}>
                <CheckItem checked={owner.involvementType?.leaseSig   ?? false} onChange={v => editMode && onUpdate({ involvementType: { ...owner.involvementType, leaseSig: v } })}   label="Lease Signatory"  disabled={isPassive || !editMode} />
                <CheckItem checked={owner.involvementType?.maintenance ?? true}  onChange={v => editMode && onUpdate({ involvementType: { ...owner.involvementType, maintenance: v } })} label="Maintenance"       disabled={isPassive || !editMode} />
                <CheckItem checked={owner.involvementType?.infoOnly   ?? false} onChange={v => editMode && onUpdate({ involvementType: { ...owner.involvementType, infoOnly: v } })}   label="Information Only" disabled={isPassive || !editMode} />
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 16 }}>
            <div>
              <FieldLabel>Maintenance Threshold</FieldLabel>
              <TInput value={owner.maintenanceThreshold || ''} onChange={v => onUpdate({ maintenanceThreshold: v })} placeholder="5,000" prefix="$" type="number" disabled={!editMode} />
              <div style={{ fontSize: 11, color: C.textTert, marginTop: 4, fontFamily: F.body }}>Approval required for expenses exceeding this amount.</div>
            </div>
          </div>
          {isSaved ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
              <button onClick={onRemove} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: C.danger, fontFamily: F.body, padding: 0 }}>
                <i className="ti ti-trash" style={{ fontSize: 14 }} /> Delete
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setOpen(false)} style={{ height: 36, padding: '0 18px', border: `1px solid ${C.borderMed}`, borderRadius: 7, background: C.cardBg, fontSize: 13, fontWeight: 600, color: C.textSec, cursor: 'pointer', fontFamily: F.body }}>View</button>
                <button onClick={() => { if (editMode) { setEditMode(false); setOpen(false); } else setEditMode(true); }}
                  style={{ height: 36, padding: '0 18px', background: C.primary, border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', fontFamily: F.body }}>
                  {editMode ? 'Save Owner' : 'Edit Owner'}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
              <button onClick={onRemove} style={{ height: 38, padding: '0 20px', border: `1px solid ${C.borderMed}`, borderRadius: 7, background: C.cardBg, fontSize: 13, fontWeight: 600, color: C.textSec, cursor: 'pointer', fontFamily: F.body }}>Cancel</button>
              <button onClick={() => { setEditMode(false); setOpen(false); }}
                style={{ height: 38, padding: '0 20px', background: C.primary, border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', fontFamily: F.body }}>
                Add Owner
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SelfCard({ selfOwner, setSelfOwner, selfUser }) {
  function toggle() {
    if (selfOwner) { setSelfOwner(null); }
    else {
      setSelfOwner({ firstName: selfUser.firstName, lastName: selfUser.lastName, email: selfUser.email, inUN: true, status: 'verified', ownershipPct: '', ownershipRole: 'individual_owner', involvement: 'active', involvementType: { leaseSig: true, maintenance: true, infoOnly: false }, maintenanceThreshold: '5000', id: 'self' });
    }
  }
  return (
    <>
      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.09em', color: C.textSec, marginBottom: 8, fontFamily: F.body }}>
        Step 1 — Do you own this property?
      </div>
      <div onClick={toggle}
        style={{ border: `1px solid ${selfOwner ? '#16A34A' : C.border}`, borderRadius: 8, padding: '12px 14px', background: selfOwner ? '#F0FDF4' : C.cardBg, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', transition: 'all 0.15s', marginBottom: 16 }}>
        <div style={{ width: 32, height: 32, borderRadius: '50%', background: selfOwner ? '#DCFCE7' : C.inputBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <i className="ti ti-user-check" style={{ fontSize: 15, color: selfOwner ? '#16A34A' : C.textTert }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: selfOwner ? '#166534' : C.textPrimary, fontFamily: F.body }}>I own this property</div>
          <div style={{ fontSize: 12, color: selfOwner ? '#166534' : C.textTert, fontFamily: F.body, marginTop: 1, opacity: 0.8 }}>
            {selfOwner ? 'Click to remove yourself as owner' : 'Click to select yourself as owner'}
          </div>
        </div>
        {selfOwner && (
          <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className="ti ti-check" style={{ fontSize: 13, color: '#fff' }} />
          </div>
        )}
      </div>
    </>
  );
}

function OwnershipTab({ selfUser, owners, setOwners, selfOwner, setSelfOwner }) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [expiryDays, setExpiryDays]   = useState('7');
  const [savedIds, setSavedIds]       = useState(new Set());
  const [selfSaved, setSelfSaved]     = useState(false);

  const totalPct = owners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0) + (selfOwner ? parseFloat(selfOwner.ownershipPct) || 0 : 0);
  const pctOk    = totalPct === 100;
  const ownerCount = owners.length + (selfOwner ? 1 : 0);
  const pctColor = pctOk ? '#16A34A' : '#F59E0B';

  function addOwner(data) { const newId = Math.random().toString(36).slice(2); setOwners(prev => [...prev, { ...data, id: newId }]); setSavedIds(prev => new Set([...prev, newId])); setShowNewForm(false); }
  function updateOwner(id, patch) { setOwners(prev => prev.map(o => o.id === id ? { ...o, ...patch } : o)); }
  function removeOwner(id) { setOwners(prev => prev.filter(o => o.id !== id)); setSavedIds(prev => { const n = new Set(prev); n.delete(id); return n; }); }

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ width: 800, flexShrink: 0 }}>
        <div style={{ background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, color: '#D97706' }}>🔑</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline }}>Property Ownership</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.textSec, fontFamily: F.body }}>
              <span>Invite expiry</span>
              <input value={expiryDays} onChange={e => setExpiryDays(e.target.value)} type="number" min="1" max="30"
                style={{ width: 48, height: 30, border: `1px solid ${C.inputBorder}`, borderRadius: 5, background: C.inputBg, textAlign: 'center', fontSize: 13, fontWeight: 600, color: C.textPrimary, outline: 'none', fontFamily: F.body }} />
              <span>days</span>
            </div>
          </div>
          <div style={{ fontSize: 12, color: C.textSec, marginBottom: 18, fontFamily: F.body }}>Add all owners to distribute legal equity.</div>

          <SelfCard selfOwner={selfOwner} setSelfOwner={v => { setSelfOwner(v); if (!v) setSelfSaved(false); }} selfUser={selfUser} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.textPrimary, fontFamily: F.body }}>
              Stakeholder List <span style={{ fontSize: 13, fontWeight: 400, color: C.textSec }}>({ownerCount} added)</span>
            </div>
            {ownerCount > 0 && !showNewForm && (
              <button onClick={() => setShowNewForm(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'transparent', border: `none`, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: C.primary, fontFamily: F.body, padding: '5px 14px' }}>
                + Add Stakeholder
              </button>
            )}
          </div>

          {selfOwner && (
            <StakeholderCard owner={selfOwner} onUpdate={patch => setSelfOwner(o => ({ ...o, ...patch }))} onRemove={() => { setSelfOwner(null); setSelfSaved(false); }} isSelf isSaved={selfSaved} />
          )}

          {owners.map(o => (
            <StakeholderCard key={o.id} owner={o} onUpdate={patch => updateOwner(o.id, patch)} onRemove={() => removeOwner(o.id)} isSaved={savedIds.has(o.id)} />
          ))}

          {ownerCount === 0 && !showNewForm && (
            <div onClick={() => setShowNewForm(true)}
              style={{ border: `1.5px dashed ${C.borderMed}`, borderRadius: 10, padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', background: C.cardBg }}
              onMouseEnter={e => e.currentTarget.style.borderColor = C.primary}
              onMouseLeave={e => e.currentTarget.style.borderColor = C.borderMed}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', border: `1.5px solid ${C.borderMed}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="ti ti-plus" style={{ fontSize: 18, color: C.textTert }} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.textSec, fontFamily: F.body }}>Add Stakeholder</div>
              <div style={{ fontSize: 12, color: C.textTert, fontFamily: F.body }}>Invite partners or entities to share property equity</div>
            </div>
          )}

          {showNewForm && <NewStakeholderForm onAdd={addOwner} onCancel={() => setShowNewForm(false)} />}

        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <i className="ti ti-chart-pie" style={{ fontSize: 16, color: C.textPrimary }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline }}>Equity Summary</span>
          </div>
          <div style={{ marginBottom: 16 }}><EquityDonut pct={Math.round(Math.min(totalPct, 100))} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: C.textSec, fontFamily: F.body }}>Requirement</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, fontFamily: F.body }}>100%</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: C.textSec, fontFamily: F.body }}>Remaining</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: pctColor, fontFamily: F.body }}>{Math.max(0, 100 - totalPct)}%</span>
            </div>
          </div>
          {!pctOk && (
            <div style={{ marginTop: 12, background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 6, padding: '8px 10px' }}>
              <div style={{ fontSize: 11.5, color: '#92400E', fontFamily: F.body, textAlign: 'center', lineHeight: 1.5 }}>Ownership must equal 100% before the property can be published.</div>
            </div>
          )}
          {pctOk && (
            <div style={{ marginTop: 12, background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 6, padding: '8px 10px' }}>
              <div style={{ fontSize: 11.5, color: '#166534', fontFamily: F.body, textAlign: 'center', lineHeight: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                <i className="ti ti-circle-check" style={{ fontSize: 13 }} /> Ownership fully allocated
              </div>
            </div>
          )}
        </div>

        <div style={{ background: '#E8F5F0', border: '1px solid #A8D5C2', borderRadius: 12, padding: 18, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#C8E6DC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="ti ti-info-circle" style={{ fontSize: 16, color: '#1B5E42' }} />
            </div>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#0D3D2B', fontFamily: F.body }}>Ownership Guide</span>
          </div>
          <div style={{ fontSize: 13, color: '#2A6648', marginBottom: 14, lineHeight: 1.6, fontFamily: F.body }}>Add all legal entities who have a stake in this property.</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <i className="ti ti-circle-check" style={{ fontSize: 15, color: '#1B5E42', flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#0D3D2B', lineHeight: 1.5, fontFamily: F.body }}>Active owners sign leases and approve expenses above threshold.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <i className="ti ti-eye" style={{ fontSize: 15, color: '#1B5E42', flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#0D3D2B', lineHeight: 1.5, fontFamily: F.body }}>Passive owners receive financial reports only.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <i className="ti ti-mail" style={{ fontSize: 15, color: '#2A6648', flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, fontWeight: 400, color: '#2A6648', lineHeight: 1.5, fontFamily: F.body }}>Invited owners have 7 days to verify their identity.</span>
            </div>
          </div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #A8D5C2' }}>
            <a href="#" style={{ fontSize: 13, fontWeight: 700, color: '#0D5E3A', textDecoration: 'none', fontFamily: F.body, display: 'flex', alignItems: 'center', gap: 5 }}>
              Full Documentation <i className="ti ti-external-link" style={{ fontSize: 13 }} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BANK ACCOUNT TAB — drop this entire block into AddNewProperty.jsx
// Place it after the OwnershipTab component and before the main export
// ─────────────────────────────────────────────────────────────────────────────

// ── Constants ─────────────────────────────────────────────────────────────────

const ACCOUNT_CATEGORIES = [
  {
    section: 'PROPERTY BANK ACCOUNTS',
    items: [
      { id: 'prop_operating', label: 'Property Operating Account', sub: 'Day-to-day operations',    icon: 'ti-building-bank' },
      { id: 'prop_reserve',   label: 'Property Reserve Account',   sub: 'CapEx and rainy day funds', icon: 'ti-safe'          },
    ],
  },
  {
    section: 'PMS ACCOUNTS',
    items: [
      { id: 'pm_operating', label: 'PM Operating Account',       sub: 'Management fees & admin',   icon: 'ti-briefcase'     },
      { id: 'pm_trust',     label: 'PM Trust Account',           sub: 'Client funds management',   icon: 'ti-shield-lock'   },
      { id: 'rent',         label: 'Rent Collection Account',    sub: 'Tenant payment routing',    icon: 'ti-home-dollar'   },
      { id: 'security',     label: 'Security Deposit Account',   sub: 'Escrow holding account',    icon: 'ti-lock-dollar'   },
    ],
  },
  {
    section: 'OWNER ACCOUNTS',
    items: [
      { id: 'owner_settlement', label: 'Owner Settlement Account', sub: 'Property owner disbursement (optional)', icon: 'ti-user-dollar' },
    ],
  },
];

const ACCOUNT_DESCRIPTIONS = {
  prop_operating: 'Primary account used for day-to-day property expenses and receiving operational income. Ensures transparency in daily financial activities.',
  prop_reserve:   'Dedicated fund for capital expenditures, major repairs, and emergency reserves. Keeps long-term property finances separate from operations.',
  pm_operating:   'Account for collecting and disbursing property management fees, administrative costs, and vendor payments.',
  pm_trust:       'Segregated trust account holding client funds in compliance with property management regulations. Must remain separate from PM operating funds.',
  rent:           'Dedicated account where tenants route rent payments. Provides clean reconciliation between collected rent and owner disbursements.',
  security:       'Escrow account holding tenant security deposits. Regulated in most jurisdictions — funds must be kept separate and accounted for individually.',
  owner_settlement: 'Account where collected rent is disbursed to the property owner after deducting management fees. The owner provides this via the Landlord Portal after accepting their ownership invite.',
};

// Mock existing accounts — replace with API fetch when Financials is built
const MOCK_EXISTING_ACCOUNTS = [
  { value: 'acc_001', label: 'Chase Main — ••••8829',       bank: 'Chase Manhattan', nickname: 'Main Op - 5th Ave',  number: '••••••••••8829', routing: '021000021', type: 'checking', owner: 'Tate Real Estate Holdings LLC' },
  { value: 'acc_002', label: 'Wells Fargo Reserve — ••••4412', bank: 'Wells Fargo',  nickname: 'Reserve Fund A',     number: '••••••••••4412', routing: '121000248', type: 'savings',  owner: 'Tate Real Estate Holdings LLC' },
  { value: 'acc_003', label: 'BofA Operations — ••••7731',  bank: 'Bank of America', nickname: 'BofA Ops Account',   number: '••••••••••7731', routing: '026009593', type: 'checking', owner: 'Metro Holdings Inc.' },
];

const ACCOUNT_TYPE_OPTIONS = [
  { value: '',         label: 'Select type…' },
  { value: 'checking', label: 'Checking'     },
  { value: 'savings',  label: 'Savings'      },
];

function emptyAccountState() {
  return {
    mode: 'existing',          // 'existing' | 'new'
    existingId: '',
    saved: false,
    bankName: '', nickname: '', accountNumber: '', routing: '',
    accountType: '', owner: '', voidedCheck: null, voidedCheckName: '',
  };
}

function emptyReserveExtras() {
  return {
    minThreshold: '',
    topUp: 'manual',           // 'manual' | 'auto'
    topUpMode: 'existing',     // 'existing' | 'new'
    topUpExistingId: '',
    topUpBankName: '', topUpNickname: '', topUpAccountNumber: '',
    topUpRouting: '', topUpAccountType: '', topUpOwner: '',
    topUpVoidedCheck: null, topUpVoidedCheckName: '',
  };
}

// ── Shared sub-components ──────────────────────────────────────────────────────

function BankFieldLabel({ children, required }) {
  return (
    <div style={{ fontSize: 10.5, fontWeight: 700, color: C.labelColor, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5, fontFamily: F.body }}>
      {children}{required && <span style={{ color: C.danger, marginLeft: 2 }}>*</span>}
    </div>
  );
}

function BankInput({ value, onChange, placeholder, prefix, type = 'text', disabled = false, error = false }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <div style={{
      display: 'flex', alignItems: 'center', height: 38,
      border: `1px solid ${error ? C.danger : focused ? C.inputFocus : C.inputBorder}`,
      borderRadius: 6, background: disabled ? '#f1f5f9' : C.inputBg,
      boxShadow: focused && !disabled ? `0 0 0 2px ${error ? '#fde8e8' : '#dbeafe'}` : 'none',
      overflow: 'hidden', transition: 'all 0.15s', opacity: disabled ? 0.7 : 1,
    }}>
      {prefix && (
        <span style={{ padding: '0 10px', fontSize: 13, color: C.textSec, borderRight: `1px solid ${C.inputBorder}`, background: '#f1f5f9', alignSelf: 'stretch', display: 'flex', alignItems: 'center', fontFamily: F.body, flexShrink: 0 }}>{prefix}</span>
      )}
      <input
        type={type} value={value} placeholder={placeholder} disabled={disabled}
        onChange={e => onChange && onChange(e.target.value)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{ flex: 1, padding: '0 11px', fontSize: 13, border: 'none', outline: 'none', background: 'transparent', color: C.textPrimary, fontFamily: F.body, cursor: disabled ? 'default' : 'text' }}
      />
    </div>
  );
}

function ModeToggle({ mode, onChange }) {
  return (
    <div style={{ display: 'flex', border: `1px solid ${C.borderMed}`, borderRadius: 7, overflow: 'hidden', width: 'fit-content', marginBottom: 20 }}>
      {[['existing', 'Select Existing'], ['new', 'Add New Account']].map(([val, label]) => (
        <button key={val} onClick={() => onChange(val)}
          style={{
            padding: '8px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            border: 'none', fontFamily: F.body,
            background: mode === val ? C.primary : C.cardBg,
            color: mode === val ? '#fff' : C.textSec,
            transition: 'all 0.15s',
          }}>
          {label}
        </button>
      ))}
    </div>
  );
}

function VoidedCheckUpload({ fileName, onFile, onRemove }) {
  const ref = React.useRef();
  return (
    <div>
      {fileName ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: C.successLight, border: `1px solid #bbf7d0`, borderRadius: 6, padding: '8px 12px' }}>
          <i className="ti ti-file-check" style={{ fontSize: 16, color: C.success, flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: 12, color: '#166534', fontFamily: F.body, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fileName}</span>
          <button onClick={onRemove} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
            <i className="ti ti-x" style={{ fontSize: 13, color: C.textSec }} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => ref.current.click()}
          style={{ display: 'flex', alignItems: 'center', gap: 10, border: `1.5px dashed ${C.borderMed}`, borderRadius: 6, padding: '9px 14px', cursor: 'pointer', background: C.inputBg, transition: 'border-color 0.15s' , width: '100%', boxSizing: 'border-box'}}
          onMouseEnter={e => e.currentTarget.style.borderColor = C.primary}
          onMouseLeave={e => e.currentTarget.style.borderColor = C.borderMed}>
          <input ref={ref} type="file" accept="image/jpeg,image/png,application/pdf" style={{ display: 'none' }}
            onChange={e => { if (e.target.files[0]) { onFile(e.target.files[0]); e.target.value = ''; } }} />
          <i className="ti ti-upload" style={{ fontSize: 15, color: C.textTert, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryBlue, fontFamily: F.body }}>Upload Voided Check</div>
            <div style={{ fontSize: 11, color: C.textTert, fontFamily: F.body }}>JPG, PNG or PDF — Max 5MB</div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExistingAccountForm({ existingId, onChange }) {
  const selected = MOCK_EXISTING_ACCOUNTS.find(a => a.value === existingId);
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <BankFieldLabel required>Existing Account</BankFieldLabel>
        <CustomDropdown
          options={[{ value: '', label: 'Select an account…' }, ...MOCK_EXISTING_ACCOUNTS]}
          value={existingId}
          onChange={onChange}
          placeholder="Select an account…"
        />
      </div>
      {selected && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginTop: 4 }}>
          <div><BankFieldLabel>Bank Name</BankFieldLabel><BankInput value={selected.bank} disabled /></div>
          <div><BankFieldLabel>Account Nickname</BankFieldLabel><BankInput value={selected.nickname} disabled /></div>
          <div><BankFieldLabel>Account Number</BankFieldLabel><BankInput value={selected.number} disabled /></div>
          <div><BankFieldLabel>Routing / IFSC</BankFieldLabel><BankInput value={selected.routing} disabled /></div>
          <div>
            <BankFieldLabel>Account Type</BankFieldLabel>
            <BankInput value={selected.type.charAt(0).toUpperCase() + selected.type.slice(1)} disabled />
          </div>
          <div><BankFieldLabel>Legal Owner Name</BankFieldLabel><BankInput value={selected.owner} disabled /></div>
        </div>
      )}
    </div>
  );
}

function NewAccountForm({ data, onChange }) {
  const upd = patch => onChange({ ...data, ...patch });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 12 }}>
        <div>
          <BankFieldLabel required>Bank Name</BankFieldLabel>
          <BankInput value={data.bankName} onChange={v => upd({ bankName: v })} placeholder="e.g. Chase Manhattan" />
        </div>
        <div>
          <BankFieldLabel required>Account Nickname</BankFieldLabel>
          <BankInput value={data.nickname} onChange={v => upd({ nickname: v })} placeholder="e.g. Main Op Account" />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 12 }}>
        <div>
          <BankFieldLabel required>Account Number</BankFieldLabel>
          <BankInput value={data.accountNumber} onChange={v => upd({ accountNumber: v })} placeholder="Enter account number" type="password" />
        </div>
        <div>
          <BankFieldLabel required>Routing / IFSC Number</BankFieldLabel>
          <BankInput value={data.routing} onChange={v => upd({ routing: v })} placeholder="e.g. 021000021" />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 12 }}>
        <div>
          <BankFieldLabel>Account Type</BankFieldLabel>
          <CustomDropdown options={ACCOUNT_TYPE_OPTIONS} value={data.accountType} onChange={v => upd({ accountType: v })} placeholder="Select type…" />
        </div>
        <div>
          <BankFieldLabel>Owner</BankFieldLabel>
          <BankInput value={data.owner} onChange={v => upd({ owner: v })} placeholder="Legal owner name" />
        </div>
      </div>
      <div style={{ width: '100%' }}>
        <BankFieldLabel>Voided Check</BankFieldLabel>
        <VoidedCheckUpload
          fileName={data.voidedCheckName}
          onFile={f => upd({ voidedCheck: f, voidedCheckName: f.name })}
          onRemove={() => upd({ voidedCheck: null, voidedCheckName: '' })}
        />
      </div>
    </div>
  );
}

// ── Reserve Account extras (threshold + top-up) ────────────────────────────────
function ReserveExtras({ extras, onChange }) {
  const upd = patch => onChange({ ...extras, ...patch });

  const topUpNewData = {
    bankName: extras.topUpBankName, nickname: extras.topUpNickname,
    accountNumber: extras.topUpAccountNumber, routing: extras.topUpRouting,
    accountType: extras.topUpAccountType, owner: extras.topUpOwner,
    voidedCheck: extras.topUpVoidedCheck, voidedCheckName: extras.topUpVoidedCheckName,
  };
  const updateTopUpNew = patch => upd({
    topUpBankName: patch.bankName ?? extras.topUpBankName,
    topUpNickname: patch.nickname ?? extras.topUpNickname,
    topUpAccountNumber: patch.accountNumber ?? extras.topUpAccountNumber,
    topUpRouting: patch.routing ?? extras.topUpRouting,
    topUpAccountType: patch.accountType ?? extras.topUpAccountType,
    topUpOwner: patch.owner ?? extras.topUpOwner,
    topUpVoidedCheck: patch.voidedCheck ?? extras.topUpVoidedCheck,
    topUpVoidedCheckName: patch.voidedCheckName ?? extras.topUpVoidedCheckName,
  });

  return (
    <div style={{ marginTop: 20, paddingTop: 20, borderTop: `1px solid ${C.border}` }}>
      {/* Minimum Threshold */}
      <div style={{ marginBottom: 16, maxWidth: 260 }}>
        <BankFieldLabel>Minimum Threshold Amount</BankFieldLabel>
        <BankInput value={extras.minThreshold} onChange={v => upd({ minThreshold: v })} placeholder="0.00" prefix="$" type="number" />
        <div style={{ fontSize: 11, color: C.textTert, marginTop: 4, fontFamily: F.body }}>Auto-refill triggers when balance falls below this amount.</div>
      </div>

      {/* Top Up radio */}
      <div style={{ marginBottom: extras.topUp === 'auto' ? 16 : 0 }}>
        <BankFieldLabel>Top Up</BankFieldLabel>
        <div style={{ display: 'flex', gap: 20, marginTop: 6 }}>
          {[['manual', 'Manual'], ['auto', 'Auto']].map(([val, label]) => (
            <div key={val} onClick={() => upd({ topUp: val })}
              style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', userSelect: 'none' }}>
              <div style={{ width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${extras.topUp === val ? C.primary : C.borderMed}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {extras.topUp === val && <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.primary }} />}
              </div>
              <span style={{ fontSize: 13, color: extras.topUp === val ? C.primary : C.textSec, fontWeight: extras.topUp === val ? 600 : 400, fontFamily: F.body }}>{label}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: C.textTert, marginTop: 4, fontFamily: F.body }}>
          {extras.topUp === 'auto' ? 'Funds will be automatically transferred from the source account.' : 'You will manually transfer funds when the balance runs low.'}
        </div>
      </div>

      {/* Auto top-up source account */}
      {extras.topUp === 'auto' && (
        <div style={{ marginTop: 16, background: C.inputBg, border: `1px solid ${C.border}`, borderRadius: 8, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, fontFamily: F.body, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 7 }}>
            <i className="ti ti-arrows-exchange" style={{ fontSize: 14, color: C.primaryBlue }} />
            Top Up From Account
          </div>
          <ModeToggle mode={extras.topUpMode} onChange={v => upd({ topUpMode: v })} />
          {extras.topUpMode === 'existing'
            ? <ExistingAccountForm existingId={extras.topUpExistingId} onChange={v => upd({ topUpExistingId: v })} />
            : <NewAccountForm data={topUpNewData} onChange={updateTopUpNew} />
          }
        </div>
      )}
    </div>
  );
}

// ── AccountCard — right panel ─────────────────────────────────────────────────
function AccountCard({ categoryId, accountData, onChange, onSaved, reserveExtras, onReserveExtrasChange }) {
  const isReserve = categoryId === 'prop_reserve';
  const isOptional  = categoryId === 'prop_reserve' || categoryId === 'owner_settlement';
  const desc = ACCOUNT_DESCRIPTIONS[categoryId] || '';

  // Find category meta
  const allItems = ACCOUNT_CATEGORIES.flatMap(s => s.items);
  const meta = allItems.find(i => i.id === categoryId) || { label: '', icon: 'ti-building-bank' };

  const canSave = accountData.mode === 'existing'
    ? Boolean(accountData.existingId)
    : Boolean(
        (accountData.bankName || '').trim() &&
        (accountData.accountNumber || '').trim() &&
        (accountData.routing || '').trim()
    );
       

  function handleSave() {
    if (!canSave) return;
    onChange({ ...accountData, saved: true });
    if (onSaved) onSaved();
  }

  function handleCancel() {
    onChange({ ...accountData, saved: false });
  }

  return (
    <div style={{ background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
      {/* Card header */}
      <div style={{ padding: '18px 20px 16px', borderBottom: `1px solid ${C.border}` }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
            <i className={`ti ${meta.icon}`} style={{ fontSize: 17, color: C.primaryBlue }} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.textPrimary, fontFamily: F.headline, marginBottom: 4 }}>{meta.label}</div>
            <div style={{ fontSize: 12, color: C.textSec, fontFamily: F.body, lineHeight: 1.55, maxWidth: 520 }}>{desc}</div>
          </div>
          {accountData.saved && (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5, background: C.successLight, border: '1px solid #bbf7d0', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700, color: C.success, fontFamily: F.body, whiteSpace: 'nowrap', flexShrink: 0 }}>
              <i className="ti ti-circle-check" style={{ fontSize: 12 }} /> Saved
            </div>
          )}
        </div>
      </div>

      {/* Card body — hidden when skipped */}
      {!accountData.skipped && <div style={{ padding: '20px 20px 0' }}>  
        <ModeToggle mode={accountData.mode} onChange={v => onChange({ ...accountData, mode: v, saved: false })} />

        {accountData.mode === 'existing'
          ? <ExistingAccountForm existingId={accountData.existingId} onChange={v => onChange({ ...accountData, existingId: v })} />
          : <NewAccountForm data={accountData} onChange={d => onChange({ ...accountData, ...d })} />
        }

        {/* Reserve extras */}
        {isReserve && (
          <ReserveExtras extras={reserveExtras} onChange={onReserveExtrasChange} />
        )}
      </div>}

        {/* Skip banner for optional accounts (owner_settlement) */}
        {isOptional && !accountData.saved && !accountData.skipped && (
          <div style={{ margin: '16px 20px 0', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
               <i className="ti ti-info-circle" style={{ fontSize: 14, color: '#D97706', flexShrink: 0, marginTop: 1 }} />
               <div style={{ fontSize: 12, color: '#92400E', fontFamily: F.body, lineHeight: 1.5 }}>
                 {categoryId === 'owner_settlement'
                    ? 'This account is optional. The property owner will provide it after accepting their ownership invite via the Landlord Portal.'
                    : 'This account is optional. You can skip it and manage reserves at the property level instead.'
                 }
              </div>
            </div>
            <button onClick={() => { onChange({ ...accountData, skipped: true }); if (onSaved) onSaved(); }}
              style={{ height: 32, padding: '0 14px', border: '1px solid #FDE68A', borderRadius: 6, background: '#FEF3C7', fontSize: 12, fontWeight: 600, color: '#92400E', cursor: 'pointer', fontFamily: F.body, whiteSpace: 'nowrap', flexShrink: 0 }}>
              Skip this account
            </button>
          </div>
        )}

        {/* Skipped state */}
        {accountData.skipped && (
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <i className="ti ti-circle-dashed" style={{ fontSize: 32, color: '#CBD5E1' }} />
                <div style={{ fontSize: 13, color: '#64748B', fontFamily: F.body }}>This account has been skipped.</div>
                <button onClick={() => onChange({ ...accountData, skipped: false })}
                    style={{ height: 34, padding: '0 16px', border: '1px solid #CBD5E1', borderRadius: 6, background: '#fff', fontSize: 12, fontWeight: 600, color: '#64748B', cursor: 'pointer', fontFamily: F.body }}>
                    Set up this account
                </button>
            </div>
        )}

      {/* Card footer */}
      {!accountData.skipped && <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '16px 20px', marginTop: 16, borderTop: `1px solid ${C.border}`, background: '#fafbfc' }}>
        <button onClick={handleCancel}
          style={{ height: 36, padding: '0 20px', border: `1px solid ${C.borderMed}`, borderRadius: 7, background: C.cardBg, fontSize: 13, fontWeight: 600, color: C.textSec, cursor: 'pointer', fontFamily: F.body }}>
          Cancel
        </button>
        <button onClick={handleSave} disabled={!canSave}
          style={{ height: 36, padding: '0 20px', background: canSave ? C.primary : C.borderMed, border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, color: '#fff', cursor: canSave ? 'pointer' : 'not-allowed', fontFamily: F.body, transition: 'background 0.15s' }}>
          Save Changes
        </button>
      </div>}
    </div>
  );
}

// ── BankAccountTab — top-level ────────────────────────────────────────────────
function BankAccountTab({ accounts, setAccounts, reserveExtras, setReserveExtras, activeId, setActiveId }) {
  const allIds = ACCOUNT_CATEGORIES.flatMap(s => s.items.map(i => i.id));

  const savedCount = Object.values(accounts).filter(a => a.saved).length;
  const totalCount = allIds.length;

  function updateAccount(id, data) {
    setAccounts(prev => ({ ...prev, [id]: data }));
  }

  function advanceToNext(currentId) {
    const idx = allIds.indexOf(currentId);
    if (idx < allIds.length - 1) setActiveId(allIds[idx + 1]);
  }

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>

      {/* ── Left category nav ── */}
      <div style={{ width: 260, flexShrink: 0, background: C.cardBg, border: `1px solid ${C.border}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        {ACCOUNT_CATEGORIES.map((section, si) => (
          <div key={section.section}>
            {/* Section label */}
            <div style={{ padding: si === 0 ? '16px 16px 8px' : '12px 16px 8px', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.09em', color: C.textTert, fontFamily: F.body, borderTop: si > 0 ? `1px solid ${C.border}` : 'none' }}>
              {section.section}
            </div>
            {/* Items */}
            {section.items.map(item => {
              const isActive = activeId === item.id;
              const isSaved  = accounts[item.id]?.saved;
              return (
                <div key={item.id} onClick={() => setActiveId(item.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', cursor: 'pointer', background: isActive ? C.primaryLight : 'transparent', borderLeft: `3px solid ${isActive ? C.primary : 'transparent'}`, transition: 'all 0.12s' }}
                  onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = '#f8faff'; }}
                  onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}>
                  {/* Status dot */}
                  <div style={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, background: isSaved ? C.success : accounts[item.id]?.skipped ? '#F59E0B' : isActive ? C.primary : C.borderMed, border: `2px solid ${isSaved ? C.success : accounts[item.id]?.skipped ? '#F59E0B' : isActive ? C.primary : C.borderMed}`, transition: 'all 0.15s' }} />                 
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: isActive ? 700 : 500, color: isActive ? C.primary : C.textPrimary, fontFamily: F.body, lineHeight: 1.3 }}>{item.label}</div>
                    <div style={{ fontSize: 11, color: C.textTert, fontFamily: F.body, marginTop: 1 }}>{item.sub}</div>
                  </div>
                  {isSaved && <i className="ti ti-circle-check" style={{ fontSize: 13, color: C.success, flexShrink: 0 }} />}
                </div>
              );
            })}
          </div>
        ))}

        {/* Progress footer */}
        <div style={{ padding: '12px 16px', borderTop: `1px solid ${C.border}`, background: C.inputBg }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, color: C.textSec, fontFamily: F.body }}>{savedCount} of {totalCount} configured</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: savedCount === totalCount ? C.success : C.textTert, fontFamily: F.body }}>{Math.round((savedCount / totalCount) * 100)}%</span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: C.border, overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 2, background: savedCount === totalCount ? C.success : C.primaryBlue, width: `${(savedCount / totalCount) * 100}%`, transition: 'width 0.4s ease' }} />
          </div>
        </div>
      </div>

      {/* ── Right account card ── */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <AccountCard
          key={activeId}
          categoryId={activeId}
          accountData={accounts[activeId]}
          onChange={data => updateAccount(activeId, data)}
          onSaved={() => advanceToNext(activeId)}
          reserveExtras={reserveExtras}
          onReserveExtrasChange={setReserveExtras}
        />

        {/* Info note */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginTop: 12, padding: '0 2px' }}>
          <i className="ti ti-lock" style={{ fontSize: 13, color: C.textTert, flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 11, color: C.textTert, lineHeight: 1.5, fontFamily: F.body }}>
            Account details are encrypted at rest. Banking credentials are never stored in plain text.
          </div>
        </div>
      </div>
    </div>
  );
}

// Session 39 — SavePropertyModal now accepts isLandlord and branches copy
function SavePropertyModal({ propName, onAddUnit, onNoUnits, isLandlord }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 32, width: 440, boxShadow: '0 24px 60px rgba(0,0,0,0.2)', fontFamily: "'Nunito Sans', sans-serif" }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#F0FDF4', border: '2px solid #BBF7D0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <i className="ti ti-circle-check" style={{ fontSize: 24, color: '#16A34A' }} />
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#0F172A', marginBottom: 6, fontFamily: "'Noto Serif', serif" }}>
          Property Saved Successfully
        </div>
        <div style={{ fontSize: 13, color: '#64748B', marginBottom: 8, lineHeight: 1.6 }}>
          <strong style={{ color: '#0F172A' }}>{propName || 'Your property'}</strong>{' '}
          {isLandlord
            ? 'is now live on UrbanNest.'
            : 'has been registered. An ownership verification email has been sent to the property owner.'}
        </div>
        <div style={{ fontSize: 13, color: '#0F172A', fontWeight: 600, marginBottom: 20 }}>
          Would you like to add units now?
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onAddUnit}
            style={{ flex: 1, height: 40, background: '#002D5B', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <i className="ti ti-plus" style={{ fontSize: 14 }} /> Add Unit
          </button>
          <button
            onClick={onNoUnits}
            style={{ flex: 1, height: 40, background: 'transparent', border: '1.5px solid #CBD5E1', borderRadius: 8, fontSize: 13, fontWeight: 600, color: '#64748B', cursor: 'pointer' }}>
            No Units Yet
          </button>
        </div>
      </div>
    </div>
  );
}
// ─── Main component ────────────────────────────────────────────────────────────
export default function AddNewProperty({ persona = 'INDEPENDENT_PM',initialPropertyId }) {
  const navigate = useNavigate();

  // Session 39 — derived directly from the persona prop, matching this
  // file's existing pattern for INDEPENDENT_PM/ORGANIZATIONAL_PM/LANDLORD
  // (see the roleMap inside the useEffect below). Assumes the route that
  // mounts this component for landlords passes persona="LANDLORD" —
  // NOT verified against the actual route file, flagged per our
  // conversation rather than silently assumed as fact.
  const isLandlord = persona === 'LANDLORD';

  const [userName, setUserName]     = useState('');
  const [userRole, setUserRole]     = useState('Independent PM');
  const [mainTab, setMainTab]       = useState('property');
  const [subTab, setSubTab]         = useState('Primary Info');
  const [unitLocked, setUnitLocked] = useState(true);
  const [showMore, setShowMore]     = useState(false);
  const [userEmail, setUserEmail]         = useState('');
  const [userId, setUserId] = useState(null);
  const [mePersona, setMePersona] = useState(null); // Phase 1A
  const [orgNodes, setOrgNodes]   = useState([]);   // Phase 1A — active nodes of the caller's org
  const [nodeId, setNodeId]       = useState('');   // Phase 1A — selected organisation node
  const [showSaveModal, setShowSaveModal] = useState(preview('SHOW_PROPERTY_SAVED_MODAL'));   // UI preview switch (testVariables.js)
  const [showDeclaration, setShowDeclaration] = useState(false); // Session 39
  const [pendingDeclarationTarget, setPendingDeclarationTarget] = useState(null); // Session 39 — 'property' | 'unit'
  const [propId, setPropId]     = useState(null);
  const [saving, setSaving]     = useState(false);  
  const [unitCount, setUnitCount]   = useState(0);
  const [unitSaved, setUnitSaved] = useState(false);
  const [pendingNewUnit, setPendingNewUnit] = useState(null);
  const firstUnit                      = React.useMemo(() => emptyUnit(''), []);
  const [units, setUnits]              = useState([firstUnit]);
  const [activeUnitId, setActiveUnitId] = useState(firstUnit.id);  
  const [bankAccounts, setBankAccounts]         = useState(() => Object.fromEntries(['prop_operating','prop_reserve','pm_operating','pm_trust','rent','security','owner_settlement'].map(id => [id, emptyAccountState()])));
  const [bankReserveExtras, setBankReserveExtras] = useState(() => emptyReserveExtras());
  const [bankActiveId, setBankActiveId]           = useState('prop_operating');

  const activeUnit = units.find(u => u.id === activeUnitId) || units[0];
  // Session 39 — landlord has nothing to configure here, gate defaults true
  const propBankComplete = isLandlord
    ? true
    : Object.values(bankAccounts).every(a => a.saved  || a.skipped);
  const unitBankComplete = isLandlord
    ? true
    : (activeUnit
        ? Object.values(activeUnit.unitBankAccounts || {}).every(a => a.saved || a.skipped)
        : false);

  const [propName, setPropName]     = useState('');
  const [propType, setPropType]     = useState('');
  const [propValue, setPropValue]   = useState('');
  const [buildYear, setBuildYear]   = useState('');
  const [ownerType, setOwnerType]   = useState('');
  const [desc, setDesc]             = useState('');
  const [country, setCountry]       = useState('US');
  const [street1, setStreet1]       = useState('');
  const [street2, setStreet2]       = useState('');
  const [landmark, setLandmark]     = useState('');
  const [city, setCity]             = useState('');
  const [state, setState]           = useState('');
  const [zip, setZip]               = useState('');
  const [mainPrev, setMainPrev]     = useState(null);
  const [thumbPrevs, setThumbPrevs] = useState([null, null, null]);
  const [videoPrev, setVideoPrev]   = useState(null);
  // Session 52 fix — mainPrev/thumbPrevs/videoPrev above only ever held a
  // local blob preview (or, for video, just the filename string); the
  // actual File selected was discarded immediately, so there was nothing
  // left to upload by the time handleSaveProperty ran. These hold the real
  // File objects alongside the existing preview state, which still drives
  // the UploadZone thumbnails unchanged.
  const [mainFile, setMainFile]     = useState(null);
  const [thumbFiles, setThumbFiles] = useState([null, null, null]);
  const [videoFile, setVideoFile]   = useState(null);
  const [errors, setErrors]         = useState({});

  const [selectedAmenities, setSelectedAmenities] = useState(new Set());
  const [propertyAmenities, setPropertyAmenities] = useState([]);
  const [unitAmenities, setUnitAmenities]         = useState([]);
  const [galleryImages, setGalleryImages]         = useState([]);
  const [galleryVideos, setGalleryVideos]         = useState([]);
  const [owners, setOwners]                       = useState([]);
  const [selfOwner, setSelfOwner]                 = useState(null);

  const selfUser = { firstName: userName.split(' ')[0] || 'User', lastName: userName.split(' ').slice(1).join(' ') || '', email: userEmail };
  // Session 39 — landlord uses the simplified tab lists
  const currentTabs = mainTab === 'property'
    ? (isLandlord ? PROP_SUBTABS_LANDLORD : PROP_SUBTABS)
    : (isLandlord ? UNIT_SUBTABS_LANDLORD : UNIT_SUBTABS);
  const stateOptions = (STATES[country] || []).map(s => ({ value: s, label: s }));

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) { navigate('/login'); return; }
    fetch(`${API_BASE}/api/auth/me/`, { headers: { Authorization: 'Bearer ' + token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setUserName(((data.first_name || '') + ' ' + (data.last_name || '')).trim() || data.email || 'User');
          setUserEmail(data.email || '');
          setUserId(data.id || null);
          setMePersona(data.active_persona || null); // Phase 1A
          const roleMap = { INDEPENDENT_PM: 'Independent PM', ORGANIZATIONAL_PM: 'Org PMS Admin', LANDLORD: 'Landlord', RENTER: 'Renter' };
          setUserRole(roleMap[persona || data.active_persona] || 'Independent PM');
        }
        }).catch(() => {});
        if (initialPropertyId) {
        setPropId(Number(initialPropertyId));
        setUnitLocked(false);
        setMainTab('unit');
        setSubTab('Unit/Home Info');

        // Fetch existing property owners so unit ownership "same as property" works
        fetch(`${API_BASE}/api/properties/${initialPropertyId}/`, {
          headers: { Authorization: 'Bearer ' + token }
        })
          .then(r => r.ok ? r.json() : null)
          .then(propData => {
            if (!propData) return;

            // Session 40 — pre-fill fix. This handler previously only set
            // propName + propType (and propType itself was broken — see
            // below). Every other Property field the backend already
            // returns (value, build_year, ownership_type, description,
            // full address, country) was never read into state at all, so
            // returning later to add a unit showed a mostly-blank Property
            // tab even though the data existed server-side.
            setPropName(propData.property_name || propData.name || '');

            // property_type / ownership_type bug: PROPERTY_TYPE_OPTIONS and
            // OWNERSHIP_TYPE_OPTIONS (used by the CustomDropdowns below) are
            // keyed by human-readable label ('Apartment Complex'), not the
            // backend enum ('APARTMENT_COMPLEX') — see handleSaveProperty's
            // own LABEL → ENUM map further down this file. propData.* comes
            // back as the enum, so setting it directly never matched any
            // dropdown option and rendered blank. Reversing that same map
            // fixes it without changing the enum's on-the-wire format.
            const PROPERTY_TYPE_ENUM_TO_LABEL = {
              APARTMENT_COMPLEX:  'Apartment Complex',
              INDIVIDUAL_HOUSE:   'Individual House',
              MULTI_FAMILY:       'Multi-Family',
              CONDOMINIUM:        'Condominium',
              TOWNHOME:           'Townhome',
              STUDENT_HOUSING:    'Student Housing',
              VILLA:              'Villa',
              SERVICED_APARTMENT: 'Serviced Apartment',
              COMMERCIAL:         'Commercial',
              MIXED_USE:          'Mixed Use',
            };
            const OWNERSHIP_TYPE_ENUM_TO_LABEL = {
              SELF_OWNED: 'Self-Owned',
              CO_OWNED:   'Co-Owned',
              CORPORATE:  'Corporate / LLC',
              LEASEHOLD:  'Leasehold',
            };
            setPropType(PROPERTY_TYPE_ENUM_TO_LABEL[propData.property_type] || propData.property_type || '');
            setOwnerType(OWNERSHIP_TYPE_ENUM_TO_LABEL[propData.ownership_type] || propData.ownership_type || '');

            // Previously-missing fields — all returned by
            // PropertyDetailSerializer, just never wired up here.
            setDesc(propData.description || '');
            setPropValue(propData.value ?? '');
            setBuildYear(propData.build_year ?? '');
            setCountry(propData.country || 'US');
            setStreet1(propData.street_address || ''); // serializer aliases street1 -> street_address
            setStreet2(propData.street2 || '');
            setLandmark(propData.landmark || '');
            setCity(propData.city || '');
            setState(propData.state || '');
            setZip(propData.zip_code || '');

            if (Array.isArray(propData.ownerships)) {
              const mapped = propData.ownerships.map(o => ({
                id:                   o.id,
                firstName:            o.first_name || '',
                lastName:             o.last_name  || '',
                email:                o.email      || '',
                phone:                o.phone      || '',
                ownershipRole:        (o.ownership_role || 'individual_owner').toLowerCase(),
                ownershipPct:         o.ownership_pct   || '',
                involvement:          (o.involvement || 'active').toLowerCase(),
                involvementType: {
                  leaseSig:    o.is_lease_signatory ?? false,
                  maintenance: o.is_maintenance     ?? true,
                  infoOnly:    o.is_info_only       ?? false,
                },
                maintenanceThreshold: o.maintenance_threshold || '',
                inUN:   false,
                status: (o.status || 'pending').toLowerCase(),
              }));
              setOwners(mapped);
            }
          })
          .catch(() => {});
      }
  }, [navigate, persona]);
  
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    Promise.all([
    fetch(`${API_BASE}/api/admin/amenities/?category=PROPERTY`, { headers: { Authorization: 'Bearer ' + token } }).then(r => r.json()),
    fetch(`${API_BASE}/api/admin/amenities/?category=UNIT`,     { headers: { Authorization: 'Bearer ' + token } }).then(r => r.json()),
     ]).then(([prop, unit]) => {
    setPropertyAmenities((prop || []).map(a => ({ id: a.id, icon: a.icon, label: a.name })));
    setUnitAmenities((unit || []).map(a => ({ id: a.id, icon: a.icon, label: a.name })));
     }).catch(() => {});
  }, []);

  // ── PM v2 image slots (main = slot 0, thumb 1–3 = slots 1–3) ────────────────────────────────────────────────
  // Same files and order as before (mainFile / thumbFiles = the originals that get uploaded). Optimisation only:
  //   · the page shows a lighter display copy of each photo (makePreviewUrl) instead of the full camera file
  //   · a slot's old preview is released (revokeObjectURL) when it is replaced / removed, and all of them on leaving
  //   · the actions never change identity → the memo'd image / video cards don't redraw while you type
  const slotFilesRef = useRef([null, null, null, null]);   // file each slot holds right now (late previews check it)
  const slotUrlsRef  = useRef([null, null, null, null]);   // preview URL this page created for each slot
  const imageActions = useMemo(() => {
    const IMAGE_TYPES = ['image/jpeg', 'image/png'];
    const setSlotFile = (slot, file) => {
      slotFilesRef.current[slot] = file;
      if (slot === 0) setMainFile(file);
      else setThumbFiles(p => { const n = [...p]; n[slot - 1] = file; return n; });
    };
    const setSlotPreview = (slot, url) => {
      const old = slotUrlsRef.current[slot];
      if (old) URL.revokeObjectURL(old);
      slotUrlsRef.current[slot] = url;
      if (slot === 0) setMainPrev(url);
      else setThumbPrevs(p => { const n = [...p]; n[slot - 1] = url; return n; });
    };
    return {
      // several images at once: the clicked slot first, then the empty slots in order (main, thumb 1–3); extras are ignored
      onImageFiles: (start, files) => {
        const held = slotFilesRef.current;
        const order = [start, ...[0, 1, 2, 3].filter(i => i !== start && !held[i])];
        files.filter(file => IMAGE_TYPES.includes(file.type)).slice(0, order.length).forEach((file, k) => {
          const slot = order[k];
          setSlotFile(slot, file);
          makePreviewUrl(file).then(url => {
            if (slotFilesRef.current[slot] === file) setSlotPreview(slot, url);
            else URL.revokeObjectURL(url);   // slot changed meanwhile (removed / replaced)
          });
        });
      },
      onImageRemove: slot => { setSlotFile(slot, null); setSlotPreview(slot, null); },
      onVideoFile:   file => { setVideoPrev(file.name); setVideoFile(file); },
      onVideoRemove: () => { setVideoPrev(null); setVideoFile(null); },
    };
  }, []);
  useEffect(() => () => { slotUrlsRef.current.forEach(u => u && URL.revokeObjectURL(u)); }, []);

  // A country change clears State (as before) — unless an address suggestion just set both: then its State is kept.
  const pendingStateRef = useRef('');
  useEffect(() => { setState(pendingStateRef.current); pendingStateRef.current = ''; }, [country]);

  // Street Address suggestion picked (PM v2 look — AddPropertyV2 AddressSuggestField, free OpenStreetMap search for the
  // demo): fills Street Address 01, City, Zipcode, Country (when it's one of COUNTRY_OPTIONS) and State (when it's in that
  // country's STATES list). Street Address 02 + Landmark are left to the user.
  function handleAddressPick(s) {
    const nextCountry = COUNTRY_OPTIONS.some(c => c.value === s.countryCode) ? s.countryCode : country;
    const stateMatch = (STATES[nextCountry] || []).find(n => n.toLowerCase() === (s.state || '').toLowerCase()) || '';
    setStreet1(s.street1);
    if (s.city) setCity(s.city);
    if (s.zip) setZip(s.zip);
    if (nextCountry !== country) { pendingStateRef.current = stateMatch; setCountry(nextCountry); }
    else if (stateMatch) setState(stateMatch);
  }

  // Phase 1A — Org PM super admins choose the organisation node a new
  // property belongs to. One active root: preselected. Several roots:
  // required. Node is create-only, so the selector is hidden once saved.
  const isOrgAdmin = !isLandlord && (persona === ORG_PM_PERSONA || mePersona === ORG_PM_PERSONA);
  const activeRoots = orgNodes.filter(n => n.parent == null);
  const nodeRequired = isOrgAdmin && activeRoots.length > 1;
  const showNodeSelector = isOrgAdmin && !propId && !initialPropertyId;
  const nodeOptions = orgNodes.map(n => ({
    value: String(n.id),
    label: `${'\u00A0\u00A0'.repeat(Math.max(0, n.level || 0))}${n.node_name}${n.layer_name ? ` (${n.layer_name})` : ''}`,
  }));

  useEffect(() => {
    if (!isOrgAdmin || initialPropertyId) return;
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetch(`${API_BASE}/api/pm/rbac/nodes/`, { headers: { Authorization: 'Bearer ' + token } })
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        const active = (Array.isArray(data) ? data : []).filter(n => n.status === NODE_ACTIVE_STATUS);
        setOrgNodes(active);
        const roots = active.filter(n => n.parent == null);
        if (roots.length === 1) setNodeId(prev => prev || String(roots[0].id));
      })
      .catch(() => {});
  }, [isOrgAdmin, initialPropertyId]);

  const fullAddr = [street1, city, state, COUNTRY_OPTIONS.find(c => c.value === country)?.label].filter(Boolean).join(', ');

  function validate() {
    const e = {};
    if (!propName.trim()) e.propName = 'Property name is required';
    if (!propType)        e.propType = 'Select a property type';
    if (!ownerType)       e.ownerType = 'Select an ownership type';
    if (!street1.trim())  e.street1 = 'Street address is required';
    if (!city.trim())     e.city = 'City is required';
    if (!state)           e.state = 'Select a state';
    if (!zip.trim())      e.zip = 'Zip code is required';
    if (buildYear && (isNaN(buildYear) || +buildYear < 1800 || +buildYear > 2099)) e.buildYear = 'Enter a valid year';
    if (showNodeSelector && isOrgAdmin && activeRoots.length === 0) e.node = 'Set up your organisation structure before adding properties.';
    else if (showNodeSelector && nodeRequired && !nodeId) e.node = 'Select the organisation node for this property.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleNext() {
    if (mainTab === 'property' && subTab === 'Primary Info') { if (!validate()) return; setUnitLocked(false); }
    const idx = currentTabs.indexOf(subTab);
    if (idx < currentTabs.length - 1) setSubTab(currentTabs[idx + 1]);
  }

  const isLastTab = currentTabs.indexOf(subTab) === currentTabs.length - 1;
  const meta = PAGE_META[subTab] || { title: subTab, sub: '' };

  function updateActiveUnit(data) {
  setUnits(prev => prev.map(u => u.id === activeUnitId ? data : u));
  }

  function handleAddUnit() {
  const newUnit = emptyUnit('');
  setUnits(prev => [...prev, newUnit]);
  setActiveUnitId(newUnit.id);
  setSubTab('Unit/Home Info');
  setUnitSaved(false);
  setPendingNewUnit(newUnit.id);
  }

  async function handleSaveProperty() {
  if (!propBankComplete || saving) return;
  // Session 52 fix: defense-in-depth — block here too, not just at the
  // button, so this function can never persist an under-allocated property.
  const _ownerTotalPct = owners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0) + (selfOwner ? parseFloat(selfOwner.ownershipPct) || 0 : 0);
  if (Math.round(_ownerTotalPct) !== 100) {
    alert(`Total ownership must equal 100% before the property can be saved (currently ${Math.round(_ownerTotalPct)}%). Go to the Ownership tab to fix this.`);
    return;
  }
  setSaving(true);
  try {
    const token = localStorage.getItem('access_token');

     // ← ADD HERE, before the fetch
    console.log('Sending:', {
      name:           propName,
      property_type:  propType.toUpperCase().replace(/ /g, '_'),
      ownership_type: ownerType.toUpperCase().replace(/ /g, '_'),
    });

    // Step 1 — Create property
    const createRes = await fetch(`${API_BASE}/api/properties/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        name:           propName,
        property_type: {
            'Apartment Complex':  'APARTMENT_COMPLEX',
            'Individual House':   'INDIVIDUAL_HOUSE',
            'Multi-Family':       'MULTI_FAMILY',
            'Condominium':        'CONDOMINIUM',
            'Townhome':           'TOWNHOME',
            'Student Housing':    'STUDENT_HOUSING',
            'Villa':              'VILLA',
            'Serviced Apartment': 'SERVICED_APARTMENT',
            'Commercial':         'COMMERCIAL',
            'Mixed Use':          'MIXED_USE',
        }[propType] || propType.toUpperCase().replace(/ /g, '_'),
        ownership_type: {
        'Self-Owned':     'SELF_OWNED',
        'Co-Owned':       'CO_OWNED',
        'Corporate / LLC':'CORPORATE',
        'Leasehold':      'LEASEHOLD',
        }[ownerType] || ownerType.toUpperCase().replace(/ /g, '_'),
        description:    desc,
        country,
        street1,
        street2,
        landmark,
        city,
        state,
        zip_code:       zip,
        value:          propValue || null,
        build_year:     buildYear || null,
        // Phase 1A — only an Org PM super admin sends a node; the backend
        // derives it for staff and rejects it for Landlord / Independent PM.
        ...(isOrgAdmin && nodeId ? { node: Number(nodeId) } : {}),
      }),
    });

    if (!createRes.ok) {
      const err = await createRes.json();
      console.error('Create property failed:', err);
      // Phase 1A — surface organisation-node errors (e.g. node required,
      // organisation structure not set up) instead of failing silently.
      if (err && err.node) {
        const msg = Array.isArray(err.node) ? err.node.join(' ') : String(err.node);
        setErrors(prev => ({ ...prev, node: msg }));
        alert(msg);
      }
      setSaving(false);
      return;
    }

    const created = await createRes.json();
    const newPropId = created.id;
    setPropId(newPropId);

    // Step 1b — Upload property media (Session 52 fix). Previously nothing
    // here ever sent the actual files anywhere — mainPrev/thumbPrevs/
    // videoPrev only ever held a local browser preview. mainFile/thumbFiles/
    // videoFile (set alongside those previews above) hold the real File
    // objects. Only sent when something was actually selected, via a
    // multipart PATCH to the property just created — PropertyWriteSerializer
    // already lists these fields, and the backend's main_image_url/
    // thumb1_url/thumb2_url/thumb3_url/video_url are now real file fields.
    if (mainFile || thumbFiles.some(Boolean) || videoFile) {
      const mediaForm = new FormData();
      if (mainFile) mediaForm.append('main_image_url', mainFile);
      if (thumbFiles[0]) mediaForm.append('thumb1_url', thumbFiles[0]);
      if (thumbFiles[1]) mediaForm.append('thumb2_url', thumbFiles[1]);
      if (thumbFiles[2]) mediaForm.append('thumb3_url', thumbFiles[2]);
      if (videoFile) mediaForm.append('video_url', videoFile);
      const mediaRes = await fetch(`${API_BASE}/api/properties/${newPropId}/`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` },
        body: mediaForm,
      });
      if (!mediaRes.ok) { const e = await mediaRes.json(); console.error('Property media upload failed:', e); }
      else console.log('Property media uploaded');
    }

    // Step 1c — Save gallery images/videos (Session 52 fix). Same story —
    // galleryImages/galleryVideos previously only held local blob previews;
    // each item's `.file` (added above) is the real File to send. This
    // endpoint (POST /api/properties/<id>/gallery/) didn't exist at all
    // before this fix.
    for (const img of galleryImages) {
      if (!img.file) continue;
      const galForm = new FormData();
      galForm.append('file_url', img.file);
      galForm.append('file_type', 'IMAGE');
      const galRes = await fetch(`${API_BASE}/api/properties/${newPropId}/gallery/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: galForm,
      });
      if (!galRes.ok) { const e = await galRes.json(); console.error('Gallery image upload failed:', e); }
    }
    for (const vid of galleryVideos) {
      if (!vid.file) continue;
      const galForm = new FormData();
      galForm.append('file_url', vid.file);
      galForm.append('file_type', 'VIDEO');
      const galRes = await fetch(`${API_BASE}/api/properties/${newPropId}/gallery/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: galForm,
      });
      if (!galRes.ok) { const e = await galRes.json(); console.error('Gallery video upload failed:', e); }
    }

// Step 2 — Save ownership records
    const allOwners = [
        ...(selfOwner ? [{
        first_name:            selfOwner.firstName,
        last_name:             selfOwner.lastName,
        email:                 selfOwner.email,
        phone:                 selfOwner.phone || '',
        ownership_role:        (selfOwner.ownershipRole || 'individual_owner').toUpperCase(),
        ownership_pct:         parseFloat(selfOwner.ownershipPct) || 0,
        involvement:           (selfOwner.involvement || 'active').toUpperCase(),
        is_lease_signatory:    selfOwner.involvementType?.leaseSig    ?? false,
        is_maintenance:        selfOwner.involvementType?.maintenance ?? true,
        is_info_only:          selfOwner.involvementType?.infoOnly    ?? false,
        maintenance_threshold: parseFloat(selfOwner.maintenanceThreshold) || 0,
        is_corporate:          false,
        owner: userId,
    }] : []),
    ...owners.map(o => ({
        first_name:            o.firstName,
        last_name:             o.lastName,
        email:                 o.email,
        phone:                 o.phone || '',
        ownership_role:        (o.ownershipRole || 'individual_owner').toUpperCase(),
        ownership_pct:         parseFloat(o.ownershipPct) || 0,
        involvement:           (o.involvement || 'active').toUpperCase(),
        is_lease_signatory:    o.involvementType?.leaseSig    ?? false,
        is_maintenance:        o.involvementType?.maintenance ?? true,
        is_info_only:          o.involvementType?.infoOnly    ?? false,
        maintenance_threshold: parseFloat(o.maintenanceThreshold) || 0,
        is_corporate:          o.ownershipRole === 'corporate',
        company_name:          o.companyName || '',
        company_reg_number:    o.companyRegNumber || '',
    })),
    ];

    for (const ownerPayload of allOwners) {
    const owRes = await fetch(`${API_BASE}/api/properties/${newPropId}/ownerships/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(ownerPayload),
    });
    if (!owRes.ok) { const e = await owRes.json(); console.error('Ownership failed:', e); }
    else console.log('Ownership saved');
    }

    // Step 3 — Save bank account config
    const bankModuleMap = {
    prop_operating:   'OPERATIONAL',
    prop_reserve:     'RESERVE',
    pm_operating:     'PM_OPERATING',
    pm_trust:         'PM_TRUST',
    rent:             'RENT',
    security:         'SECURITY',
    owner_settlement: 'OWNER_SETTLEMENT',
    };

    for (const [moduleKey, moduleVal] of Object.entries(bankModuleMap)) {
    const acct = bankAccounts[moduleKey];
    if (!acct) continue;
    // POST every module — saved ones and skipped ones. Skip only if neither.
    if (!acct.saved && !acct.skipped) continue;

    const owRes = await fetch(`${API_BASE}/api/properties/${newPropId}/bank-accounts/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
            module:        moduleVal,
            is_default:    true,
            is_skipped:    acct.skipped || false,
            min_threshold: parseFloat(bankReserveExtras?.minThreshold) || null,
        }),
    });
    if (!owRes.ok) { const e = await owRes.json(); console.error('Bank Account failed:', e); }
    else console.log('Bank Account saved:', moduleVal, acct.skipped ? '(skipped)' : '(configured)');
    }

    // Step 4 — Save amenity selections
    for (const amenityId of selectedAmenities) {
       const owRes = await fetch(`${API_BASE}/api/properties/${newPropId}/amenities/`, {
       method: 'POST',
       headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ amenity: amenityId, access_type: 'ALL' }),
        });
    if (!owRes.ok) { const e = await owRes.json(); console.error('Property Amentity failed:', e); }
    else console.log('Property Amenity saved');    
    }

    // Step 5 — Submit property (fires ownership invites)
    const submitRes = await fetch(`${API_BASE}/api/properties/${newPropId}/submit/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ invite_expiry_days: 7 }),
    });

    if (!submitRes.ok) {
      console.error('Submit property failed');
      setSaving(false);
      return;
    }

    // Step 3 — Show success modal
    setShowSaveModal(true);

  } catch (err) {
    console.error('Save property error:', err);
  }
  setSaving(false);
}

  // ── Session 39 — landlord save functions (used instead of handleSaveProperty
  // and the inline PM Save Unit handler when isLandlord is true) ─────────────

  async function handleLandlordSaveProperty(declarationText) {
    if (saving) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('access_token');

      const createRes = await fetch(`${API_BASE}/api/properties/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: propName,
          property_type: {
            'Apartment Complex':  'APARTMENT_COMPLEX',
            'Individual House':   'INDIVIDUAL_HOUSE',
            'Multi-Family':       'MULTI_FAMILY',
            'Condominium':        'CONDOMINIUM',
            'Townhome':           'TOWNHOME',
            'Student Housing':    'STUDENT_HOUSING',
            'Villa':              'VILLA',
            'Serviced Apartment': 'SERVICED_APARTMENT',
            'Commercial':         'COMMERCIAL',
            'Mixed Use':          'MIXED_USE',
          }[propType] || propType.toUpperCase().replace(/ /g, '_'),
          ownership_type: {
            'Self-Owned':      'SELF_OWNED',
            'Co-Owned':        'CO_OWNED',
            'Corporate / LLC': 'CORPORATE',
            'Leasehold':       'LEASEHOLD',
          }[ownerType] || (ownerType || 'SELF_OWNED').toUpperCase().replace(/ /g, '_'),
          description: desc,
          country, street1, street2, landmark, city, state,
          zip_code: zip,
          value: propValue || null,
          build_year: buildYear || null,
        }),
      });

      if (!createRes.ok) {
        const err = await createRes.json();
        console.error('Create property failed:', err);
        setSaving(false);
        return;
      }

      const created = await createRes.json();
      const newPropId = created.id;
      setPropId(newPropId);

      // Session 56 fix — the Primary Info tab's "Upload Property Image"
      // box (mainFile/thumbFiles/videoFile, with live previews via
      // mainPrev/thumbPrevs/videoPrev) is visible and fully usable in
      // landlord mode (PROP_SUBTABS_LANDLORD includes 'Primary Info'),
      // but this landlord-only save path never sent those files anywhere
      // — only handleSaveProperty (the PM path, below) had the matching
      // PATCH upload. Confirmed live: LL01 was created with real images
      // selected in that box, previewed fine in the UI, then silently
      // dropped — main_image_url/thumb1-3_url/video_url all came back
      // empty, so the Property/Unit detail pages fell back to their
      // sample-image placeholders. Same multipart PATCH the PM path uses;
      // PropertyWriteSerializer and the backend's main_image_url/
      // thumb1_url/thumb2_url/thumb3_url/video_url fields are shared by
      // both personas, so no backend change is needed here.
      if (mainFile || thumbFiles.some(Boolean) || videoFile) {
        const mediaForm = new FormData();
        if (mainFile) mediaForm.append('main_image_url', mainFile);
        if (thumbFiles[0]) mediaForm.append('thumb1_url', thumbFiles[0]);
        if (thumbFiles[1]) mediaForm.append('thumb2_url', thumbFiles[1]);
        if (thumbFiles[2]) mediaForm.append('thumb3_url', thumbFiles[2]);
        if (videoFile) mediaForm.append('video_url', videoFile);
        const mediaRes = await fetch(`${API_BASE}/api/properties/${newPropId}/`, {
          method: 'PATCH',
          headers: { 'Authorization': `Bearer ${token}` },
          body: mediaForm,
        });
        if (!mediaRes.ok) { const e = await mediaRes.json(); console.error('Landlord property media upload failed:', e); }
      }

      // Amenities only — no ownership loop, no bank-account loop.
      // Landlord self-service: no owners to invite, no accounts to
      // configure at creation time (per Session 39 design).
      for (const amenityId of selectedAmenities) {
        const amRes = await fetch(`${API_BASE}/api/properties/${newPropId}/amenities/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ amenity: amenityId, access_type: 'ALL' }),
        });
        if (!amRes.ok) console.error('Amenity failed:', await amRes.json());
      }

      const submitRes = await fetch(`${API_BASE}/api/properties/${newPropId}/submit/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          ownership_declaration_accepted: true,
          ownership_declaration_text: declarationText,
        }),
      });

      if (!submitRes.ok) {
        const err = await submitRes.json();
        console.error('Submit property failed:', err);
        setSaving(false);
        return;
      }

      setShowSaveModal(true);
    } catch (err) {
      console.error('Landlord save property error:', err);
    }
    setSaving(false);
  }

  async function handleLandlordSaveUnit(declarationText) {
    setSaving(true);
    try {
      const token = localStorage.getItem('access_token');
      if (!propId) {
        setUnitCount(units.length);
        setUnitSaved(true);
        setSubTab('Unit/Home Info');
        setPendingNewUnit(null);
        setSaving(false);
        return;
      }

      const unitRes = await fetch(`${API_BASE}/api/properties/${propId}/units/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          unit_number:      activeUnit.unitNumber,
          tower:             activeUnit.tower || '',
          unit_type:         activeUnit.unitType,
          ownership_type:    activeUnit.ownershipType,
          lease_type:        activeUnit.leaseType || '',
          management_model:  activeUnit.managementModel || '',
          carpet_area:       parseFloat(activeUnit.carpetArea) || null,
          total_area:        parseFloat(activeUnit.totalArea) || null,
          total_rooms:  activeUnit.totalRooms ? Math.max(0, parseInt(activeUnit.totalRooms)) : null,
          floor:        activeUnit.floor ? Math.max(0, parseInt(activeUnit.floor)) : null,
          total_baths:  activeUnit.totalBathrooms ? Math.max(0, parseInt(activeUnit.totalBathrooms)) : null,
          student_housing:   activeUnit.studentHousing || false,
          rent_amount:       parseFloat(activeUnit.rentAmount) || null,
          security_deposit:  parseFloat(activeUnit.securityDeposit) || null,
        }),
      });

      if (!unitRes.ok) {
        console.error('Unit create failed:', await unitRes.json());
        setSaving(false);
        return;
      }
      const createdUnit = await unitRes.json();
      const newUnitId = createdUnit.id;

      // Step — Upload unit media (Session 52 fix). Same story as the
      // property-level fix in handleSaveProperty: floorPlanMain/
      // floorPlanThumbs/galleryImages/galleryVideos on activeUnit previously
      // only ever held local blob previews, nothing was ever sent to the
      // backend. floorPlanMainFile/floorPlanThumbFiles and each gallery
      // item's `.file` (set in UnitTabs.jsx) hold the real File objects.
      if (activeUnit.floorPlanMainFile || (activeUnit.floorPlanThumbFiles || []).some(Boolean)) {
        const fpForm = new FormData();
        if (activeUnit.floorPlanMainFile) fpForm.append('floor_plan_url', activeUnit.floorPlanMainFile);
        (activeUnit.floorPlanThumbFiles || []).forEach((f, i) => { if (f) fpForm.append(`floor_plan_thumb${i + 1}`, f); });
        const fpRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/`, {
          method: 'PATCH',
          headers: { 'Authorization': `Bearer ${token}` },
          body: fpForm,
        });
        if (!fpRes.ok) { const e = await fpRes.json(); console.error('Unit floor plan upload failed:', e); }
      }
      for (const img of (activeUnit.galleryImages || [])) {
        if (!img.file) continue;
        const galForm = new FormData();
        galForm.append('file_url', img.file);
        galForm.append('file_type', 'IMAGE');
        const galRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/gallery/`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: galForm,
        });
        if (!galRes.ok) { const e = await galRes.json(); console.error('Unit gallery image upload failed:', e); }
      }
      for (const vid of (activeUnit.galleryVideos || [])) {
        if (!vid.file) continue;
        const galForm = new FormData();
        galForm.append('file_url', vid.file);
        galForm.append('file_type', 'VIDEO');
        const galRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/gallery/`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: galForm,
        });
        if (!galRes.ok) { const e = await galRes.json(); console.error('Unit gallery video upload failed:', e); }
      }

      // No ownership loop, no bank-account loop — landlord self-service.

      for (const amenityId of (activeUnit.amenities || new Set())) {
        await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/amenities/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ amenity: amenityId }),
        });
      }

      await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/submit/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          ownership_declaration_accepted: true,
          ownership_declaration_text: declarationText,
        }),
      });

      // Rooms + beds (student housing only) — unchanged from PM path,
      // still valid for a landlord's own unit.
      if (activeUnit.studentHousing && (activeUnit.rooms || []).length > 0) {
        for (const room of activeUnit.rooms) {
          const roomRes = await fetch(
            `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({
                room_number:    room.roomNo,
                room_type:      room.roomType      || '',
                bed_count:      parseInt(room.bedCount)      || 0,
                bathroom_count: parseInt(room.bathroomCount) || 0,
                bathroom_type:  room.bathroomType  || '',
                status:         room.status        || 'vacant',
              }),
            }
          );
          if (!roomRes.ok) { console.error('Room save failed:', await roomRes.json()); continue; }
          const savedRoom = await roomRes.json();

          for (const bed of (room.beds || [])) {
            const bedRes = await fetch(
              `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/${savedRoom.id}/beds/`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ bed_number: bed.bedNumber || '', status: bed.status || 'vacant' }),
              }
            );
            if (!bedRes.ok) { console.error('Bed save failed:', await bedRes.json()); continue; }
            const savedBed = await bedRes.json();

            if (parseFloat(bed.rent_amount) > 0 || parseFloat(bed.security_deposit) > 0) {
              await fetch(
                `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/${savedRoom.id}/beds/${savedBed.id}/rent/`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                  body: JSON.stringify({
                    rent_amount:      bed.rent_amount      ? parseFloat(bed.rent_amount)      : null,
                    security_deposit: bed.security_deposit ? parseFloat(bed.security_deposit) : null,
                  }),
                }
              );
            }
          }
        }
      }

      setUnitCount(units.length);
      setUnitSaved(true);
      setSubTab('Unit/Home Info');
      setPendingNewUnit(null);
    } catch (err) {
      console.error('Landlord save unit error:', err);
    }
    setSaving(false);
  }

  function handleSwitchUnit(id) {
  setActiveUnitId(id);
  setSubTab('Unit/Home Info');
  setUnitSaved(false);
  setPendingNewUnit(null);
  }

  // Design System v2 look (design Downloads/image 46.png) — PM AND Landlord routes (user 2026-12-03: Landlord = exactly the PM v2
  // page). Same tabs, components and rules; the Landlord frame = its own v2 PageShell (NavF sidebar), PM = PMPageShell.
  // The v1 branches below are kept unused as the old look.
  const v2 = true;

  const globalStyle = (
    <style>{`
      * { box-sizing: border-box; }
      html, body, #root { height: 100%; overflow: hidden; margin: 0; padding: 0; }
      .anp-scroll::-webkit-scrollbar { width: 5px; }
      .anp-scroll::-webkit-scrollbar-track { background: transparent; }
      .anp-scroll::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 99px; }
    `}</style>
  );

  // Tab content — the same for both looks, except the Basic tab (v2: PrimaryInfoV2)
  const tabContent = (
    <>
              {subTab === 'Primary Info' && (v2 ? (
                <PrimaryInfoV2
                  f={{ propName, setPropName, propType, setPropType, propValue, setPropValue, buildYear, setBuildYear, ownerType, setOwnerType, desc, setDesc, nodeId, setNodeId, country, setCountry, street1, setStreet1, street2, setStreet2, landmark, setLandmark, city, setCity, state, setState, zip, setZip, onAddressPick: handleAddressPick }}
                  o={{ propertyTypes: PROPERTY_TYPE_OPTIONS, ownershipTypes: OWNERSHIP_TYPE_OPTIONS, countries: COUNTRY_OPTIONS, states: stateOptions, nodeOptions, showNodeSelector, nodeRequired }}
                  errors={errors}
                  fullAddr={fullAddr}
                  media={{ mainPrev, thumbPrevs, videoPrev, videoFile, actions: imageActions }}
                />
              ) : (
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                  <div style={{ width: 800, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ background: C.cardBg, borderRadius: 10, border: `1px solid ${C.border}`, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <SecHead type="info" title="Property Basics" />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                        <div><FieldLabel required>Property Name</FieldLabel><TInput value={propName} onChange={setPropName} placeholder="e.g. Skyline Heights Plaza" error={errors.propName} /><ErrMsg msg={errors.propName} /></div>
                        <div><FieldLabel required>Property Type</FieldLabel><CustomDropdown options={PROPERTY_TYPE_OPTIONS} value={propType} onChange={setPropType} placeholder="Select Type" error={!!errors.propType} /><ErrMsg msg={errors.propType} /></div>
                        <div><FieldLabel>Property Value (Est.)</FieldLabel><TInput value={propValue} onChange={setPropValue} placeholder="0.00" prefix="$" type="number" /></div>
                        <div><FieldLabel>Build In Year</FieldLabel><TInput value={buildYear} onChange={setBuildYear} placeholder="YYYY" type="number" error={errors.buildYear} /><ErrMsg msg={errors.buildYear} /></div>
                        <div><FieldLabel required>Ownership Type</FieldLabel><CustomDropdown options={OWNERSHIP_TYPE_OPTIONS} value={ownerType} onChange={setOwnerType} placeholder="Select Ownership Type" error={!!errors.ownerType} /><ErrMsg msg={errors.ownerType} /></div>
                        {showNodeSelector && (
                          <div><FieldLabel required={nodeRequired}>Organisation Node</FieldLabel><CustomDropdown options={nodeOptions} value={nodeId} onChange={setNodeId} placeholder={orgNodes.length ? 'Select Node' : 'No active nodes'} disabled={!orgNodes.length} error={!!errors.node} /><ErrMsg msg={errors.node} /></div>
                        )}
                        <div style={{ gridColumn: '1/-1' }}><FieldLabel>Description</FieldLabel><TArea value={desc} onChange={setDesc} placeholder="Detailed overview of the property's unique value propositions and structural highlights..." rows={3} /></div>
                      </div>
                    </div>
                    <div style={{ background: C.cardBg, borderRadius: 10, border: `1px solid ${C.border}`, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <SecHead type="pin" title="Address Details" />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                        <div><FieldLabel required>Country</FieldLabel><CustomDropdown options={COUNTRY_OPTIONS} value={country} onChange={v => { setCountry(v); setState(''); }} placeholder="Select Country" error={!!errors.country} /><ErrMsg msg={errors.country} /></div>
                        <div />
                        <div><FieldLabel required>Street Address 01</FieldLabel><TInput value={street1} onChange={setStreet1} placeholder="Building No, Street Name" error={errors.street1} /><ErrMsg msg={errors.street1} /></div>
                        <div><FieldLabel>Street Address 02</FieldLabel><TInput value={street2} onChange={setStreet2} placeholder="Suite, Floor (Optional)" /></div>
                        <div><FieldLabel>Landmark</FieldLabel><TInput value={landmark} onChange={setLandmark} placeholder="Near Central Park" /></div>
                        <div><FieldLabel required>City</FieldLabel><TInput value={city} onChange={setCity} placeholder="New York" error={errors.city} /><ErrMsg msg={errors.city} /></div>
                        <div><FieldLabel required>State</FieldLabel><CustomDropdown options={stateOptions} value={state} onChange={setState} placeholder={country ? 'Select State' : 'Select country first'} disabled={!country} error={!!errors.state} /><ErrMsg msg={errors.state} /></div>
                        <div><FieldLabel required>Zipcode</FieldLabel><TInput value={zip} onChange={setZip} placeholder="10001" error={errors.zip} /><ErrMsg msg={errors.zip} /></div>
                      </div>
                    </div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ background: C.cardBg, borderRadius: 10, border: `1px solid ${C.border}`, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, marginBottom: 10, fontFamily: F.body }}>Upload Property Image</div>
                      <UploadZone height={155} onFile={f => { setMainPrev(URL.createObjectURL(f)); setMainFile(f); }} onRemove={() => { setMainPrev(null); setMainFile(null); }} preview={mainPrev} />
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6, marginTop: 8 }}>
                        {[0, 1, 2].map(i => (
                          <UploadZone key={i} isThumb height={56} onFile={f => { const p = [...thumbPrevs]; p[i] = URL.createObjectURL(f); setThumbPrevs(p); const tf = [...thumbFiles]; tf[i] = f; setThumbFiles(tf); }} onRemove={() => { const p = [...thumbPrevs]; p[i] = null; setThumbPrevs(p); const tf = [...thumbFiles]; tf[i] = null; setThumbFiles(tf); }} preview={thumbPrevs[i]} />
                        ))}
                      </div>
                    </div>
                    <div style={{ background: C.cardBg, borderRadius: 10, border: `1px solid ${C.border}`, padding: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, marginBottom: 10, fontFamily: F.body }}>Upload Property Video</div>
                      <UploadZone isVideo height={130} onFile={f => { setVideoPrev(f.name); setVideoFile(f); }} onRemove={() => { setVideoPrev(null); setVideoFile(null); }} preview={videoPrev} />
                    </div>
                    <LiveMap address={fullAddr} />
                  </div>
                </div>
              ))}

              {subTab === 'Amenities' && mainTab === 'property' && (
                v2
                  ? <AmenitiesV2 selectedAmenities={selectedAmenities} setSelectedAmenities={setSelectedAmenities} propertyAmenities={propertyAmenities} />
                  : <AmenitiesTab selectedAmenities={selectedAmenities} setSelectedAmenities={setSelectedAmenities} propertyAmenities={propertyAmenities} />
              )}

              {subTab === 'Ownership' && mainTab === 'property' && (
                v2
                  ? <OwnershipV2 selfUser={selfUser} owners={owners} setOwners={setOwners} selfOwner={selfOwner} setSelfOwner={setSelfOwner} roleOptions={OWNERSHIP_ROLE_OPTIONS} />
                  : <OwnershipTab selfUser={selfUser} owners={owners} setOwners={setOwners} selfOwner={selfOwner} setSelfOwner={setSelfOwner} />
              )}

              {subTab === 'Bank Account' && mainTab === 'property' && (v2 ? (
                <BankAccountV2
                  bank={{ categories: ACCOUNT_CATEGORIES, descriptions: ACCOUNT_DESCRIPTIONS, existing: MOCK_EXISTING_ACCOUNTS, typeOptions: ACCOUNT_TYPE_OPTIONS }}
                  accounts={bankAccounts}
                  setAccounts={setBankAccounts}
                  reserveExtras={bankReserveExtras}
                  setReserveExtras={setBankReserveExtras}
                  activeId={bankActiveId}
                  setActiveId={setBankActiveId}
                />
              ) : (
                <BankAccountTab
                 accounts={bankAccounts}
                 setAccounts={setBankAccounts}
                 reserveExtras={bankReserveExtras}
                 setReserveExtras={setBankReserveExtras}
                 activeId={bankActiveId}
                 setActiveId={setBankActiveId}
                />
              ))}

              {(subTab !== 'Primary Info' && subTab !== 'Amenities' && subTab !== 'Ownership' && subTab !== 'Bank Account' && mainTab === 'property')  && (
                <div style={{ background: C.cardBg, borderRadius: 10, border: `1.5px dashed ${C.border}`, padding: '56px 24px', textAlign: 'center' }}>
                  <i className={`ti ${{ 'Bank Account': 'ti-building-bank' }[subTab] || 'ti-layout'}`} style={{ fontSize: 38, color: C.borderMed, display: 'block', marginBottom: 12 }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary, marginBottom: 5, fontFamily: F.headline }}>{subTab}</div>
                  <div style={{ fontSize: 13, color: C.textSec, fontFamily: F.body }}>This section is being built — coming in the next step.</div>
                </div>
              )}

              {mainTab === 'unit' && activeUnit && React.createElement(v2 ? UnitTabContentV2 : UnitTabContent, {
                  subTab, unit: activeUnit, onChange: updateActiveUnit, propName, propType, units, activeUnitId,
                  onSwitchUnit: handleSwitchUnit, onAddUnit: handleAddUnit, propOwners: owners, propSelfOwner: selfOwner,
                  selfUser, unitAmenities, isLandlord,
                })}  
            
    </>
  );

  // Footer — same buttons + handlers for both looks; v2 = right-aligned soft Cancel + brand main button
  const footer = (
            <div style={v2 ? FOOT.bar : { position: 'sticky', bottom: 0, background: C.cardBg, borderTop: `1px solid ${C.border}`, padding: `13px ${PAGE_PX}px`, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, zIndex: 10, boxShadow: '0 -2px 8px rgba(0,0,0,0.05)', fontFamily: F.body, marginTop: 'auto' }}>
              {subTab === 'Bank Account' && (
                <div style={v2 ? FOOT.note : { marginRight: 'auto', display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: C.textSec }}>
                 <i className="ti ti-lock" style={{ fontSize: 13 }} /> Secure Transaction Encryption
                </div>
              )}
              <button onClick={() => {
                if (mainTab === 'unit' && pendingNewUnit && activeUnitId === pendingNewUnit) {
                    const remaining = units.filter(u => u.id !== pendingNewUnit);
                    setUnits(remaining);
                    setActiveUnitId(remaining[remaining.length - 1].id);
                    setSubTab('Unit/Home Info');
                    setUnitSaved(true);
                    setPendingNewUnit(null);
                } else {
                    navigate(-1);
                }
              }} className={v2 ? 'un2-btn' : undefined} style={v2 ? FOOT.cancel : { padding: '9px 24px', fontSize: 13, fontWeight: 600, background: 'transparent', border: `1.5px solid ${C.borderMed}`, borderRadius: 7, color: C.textSec, cursor: 'pointer', fontFamily: F.body, outline: 'none' }}>Cancel</button>
              
              {isLastTab && mainTab === 'property' ? (() => {
                // Session 52 fix: the Ownership tab shows a "must equal 100%"
                // warning banner, but nothing actually blocked Save Property
                // when the total was under 100 — properties (e.g. Idex02,
                // saved at 95%) could reach the backend under-allocated.
                // This mirrors the same totalPct calc the Ownership tab uses.
                //
                // Session 56 fix — that gate ran unconditionally, including
                // for isLandlord, whose PROP_SUBTABS_LANDLORD never shows an
                // Ownership tab at all (Session 39 — landlord self-
                // registration has no ownership-% concept; the landlord IS
                // the property, implicitly 100%). owners/selfOwner are never
                // populated on that path, so ownerTotalPct was always 0 and
                // Save Property was permanently blocked for every landlord,
                // live-tested and reported ("Save button... remains
                // protected... Total ownership must equal 100% (currently
                // 0%)"). Landlord now skips this check entirely, same as it
                // already skips the ownership/bank-account loops themselves
                // (see handleLandlordSaveProperty below).
                const ownerTotalPct = owners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0) + (selfOwner ? parseFloat(selfOwner.ownershipPct) || 0 : 0);
                const ownershipOk = isLandlord || Math.round(ownerTotalPct) === 100;
                const canSaveProperty = propBankComplete && ownershipOk && !saving;
                return (
                // Session 39 — onClick branches to the declaration modal for landlords
                <button onClick={() => {
                  if (!ownershipOk) { alert(`Total ownership must equal 100% before the property can be saved (currently ${Math.round(ownerTotalPct)}%). Go to the Ownership tab to fix this.`); return; }
                  if (isLandlord) { setPendingDeclarationTarget('property'); setShowDeclaration(true); }
                  else handleSaveProperty();
                }} disabled={!propBankComplete || saving} title={!ownershipOk ? `Ownership totals ${Math.round(ownerTotalPct)}%, not 100%` : undefined} className={v2 ? 'un2-btn' : undefined} style={v2 ? FOOT.main(canSaveProperty) : { padding: '9px 24px', fontSize: 13, fontWeight: 700, background: canSaveProperty ? C.primary : C.borderMed, border: 'none', borderRadius: 7, color: '#fff', cursor: propBankComplete && !saving ? 'pointer' : 'not-allowed', fontFamily: F.body, outline: 'none' }}>
                    {saving ? 'Saving...' : 'Save Property'}
                </button>
                );
              })()
                : mainTab === 'unit' && unitSaved ? (
                    // Session 39 — landlord redirect target
                    <button onClick={() => navigate(isLandlord ? '/landlord-portal/portfolio' : '/pm-portal/properties')} className={v2 ? 'un2-btn' : undefined} style={v2 ? FOOT.done : { padding: '9px 24px', fontSize: 13, fontWeight: 600, background: C.success, border: 'none', borderRadius: 7, color: '#fff', cursor: 'pointer', fontFamily: F.body, outline: 'none' }}>Done</button>
                ) : isLastTab && mainTab === 'unit' && !unitSaved ? (                    
                    <button onClick={async () => {
                    // Session 39 — landlord branches to the declaration modal instead
                    // of running the PM ownership/bank-account/rooms logic below
                    if (isLandlord) { setPendingDeclarationTarget('unit'); setShowDeclaration(true); return; }
                    if (!unitBankComplete) return;
                    const token = localStorage.getItem('access_token');
                    if (!propId) { setUnitCount(units.length); setUnitSaved(true); setSubTab('Unit/Home Info'); setPendingNewUnit(null); return; }

                    const unitRes = await fetch(`${API_BASE}/api/properties/${propId}/units/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({
                        unit_number:      activeUnit.unitNumber,
                        tower:            activeUnit.tower || '',
                        unit_type:        activeUnit.unitType,
                        ownership_type:   activeUnit.ownershipType,
                        lease_type:       activeUnit.leaseType || '',
                        management_model: activeUnit.managementModel || '',
                        carpet_area:      parseFloat(activeUnit.carpetArea) || null,
                        total_area:       parseFloat(activeUnit.totalArea) || null,
                        total_rooms: activeUnit.totalRooms ? Math.max(0, parseInt(activeUnit.totalRooms)) : null,
                        floor:       activeUnit.floor ? Math.max(0, parseInt(activeUnit.floor)) : null,
                        total_baths: activeUnit.totalBathrooms ? Math.max(0, parseInt(activeUnit.totalBathrooms)) : null,
                        student_housing:  activeUnit.studentHousing || false,
                        rent_amount:      parseFloat(activeUnit.rentAmount) || null,
                        security_deposit: parseFloat(activeUnit.securityDeposit) || null,
                        }),
                    });

                    
                    if (!unitRes.ok) {
                    const err = await unitRes.json();
                    console.error('Unit create failed:', err);
                    return;
                    }
                    const createdUnit = await unitRes.json();
                    const newUnitId = createdUnit.id;

                    // Upload unit media (Session 52 fix) — see
                    // handleLandlordSaveUnit's matching block above for the
                    // full explanation; same pattern, PM-flow unit here.
                    if (activeUnit.floorPlanMainFile || (activeUnit.floorPlanThumbFiles || []).some(Boolean)) {
                      const fpForm = new FormData();
                      if (activeUnit.floorPlanMainFile) fpForm.append('floor_plan_url', activeUnit.floorPlanMainFile);
                      (activeUnit.floorPlanThumbFiles || []).forEach((f, i) => { if (f) fpForm.append(`floor_plan_thumb${i + 1}`, f); });
                      const fpRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/`, {
                        method: 'PATCH',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: fpForm,
                      });
                      if (!fpRes.ok) { const e = await fpRes.json(); console.error('Unit floor plan upload failed:', e); }
                    }
                    for (const img of (activeUnit.galleryImages || [])) {
                      if (!img.file) continue;
                      const galForm = new FormData();
                      galForm.append('file_url', img.file);
                      galForm.append('file_type', 'IMAGE');
                      const galRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/gallery/`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: galForm,
                      });
                      if (!galRes.ok) { const e = await galRes.json(); console.error('Unit gallery image upload failed:', e); }
                    }
                    for (const vid of (activeUnit.galleryVideos || [])) {
                      if (!vid.file) continue;
                      const galForm = new FormData();
                      galForm.append('file_url', vid.file);
                      galForm.append('file_type', 'VIDEO');
                      const galRes = await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/gallery/`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` },
                        body: galForm,
                      });
                      if (!galRes.ok) { const e = await galRes.json(); console.error('Unit gallery video upload failed:', e); }
                    }

                    const unitAllOwners = [
                        ...(activeUnit.sameAsProperty
                        ? [...(selfOwner ? [selfOwner] : []), ...owners]
                        : [...(activeUnit.selfOwner ? [activeUnit.selfOwner] : []), ...(activeUnit.owners || [])]
                        ),
                    ];

                    for (const o of unitAllOwners) {
                        await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/ownerships/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({
                            first_name:            o.firstName,
                            last_name:             o.lastName,
                            email:                 o.email,
                            phone:                 o.phone || '',
                            ownership_role: (o.ownershipRole || 'individual_owner').toUpperCase(),
                            ownership_pct:         parseFloat(o.ownershipPct) || 0,
                            involvement: (o.involvement || 'active').toUpperCase(),
                            is_lease_signatory:    o.involvementType?.leaseSig    ?? false,
                            is_maintenance:        o.involvementType?.maintenance ?? true,
                            is_info_only:          o.involvementType?.infoOnly    ?? false,
                            maintenance_threshold: parseFloat(o.maintenanceThreshold) || 0,
                            is_corporate:          o.ownershipRole === 'corporate',
                            copied_from_property:  activeUnit.sameAsProperty || false,
                            owner: activeUnit.sameAsProperty ? userId : (o.id === 'self' ? userId : null),
                        }),
                        });
                    }

                    for (const [moduleKey, moduleVal] of Object.entries({ owner_settlement: 'OWNER_SETTLEMENT', unit_reserve: 'UNIT_RESERVE' })) {
                        const acct = activeUnit.unitBankAccounts?.[moduleKey];
                        if (!acct) continue;
                        await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/bank-accounts/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ module: moduleVal, is_skipped: acct.skipped || false }),
                        });
                    }

                    for (const amenityId of (activeUnit.amenities || new Set())) {
                        await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/amenities/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ amenity: amenityId }),
                        });
                    }

                    await fetch(`${API_BASE}/api/properties/${propId}/units/${newUnitId}/submit/`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ invite_expiry_days: 7 }),
                    });

                    // ── Save rooms + beds (student housing only) ──────────────────────────────────
                    if (activeUnit.studentHousing && (activeUnit.rooms || []).length > 0) {
                        for (const room of activeUnit.rooms) {
                            const roomRes = await fetch(
                                `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/`,
                                {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                    body: JSON.stringify({
                                        room_number:    room.roomNo,
                                        room_type:      room.roomType      || '',
                                        bed_count:      parseInt(room.bedCount)      || 0,
                                        bathroom_count: parseInt(room.bathroomCount) || 0,
                                        bathroom_type:  room.bathroomType  || '',
                                        status:         room.status        || 'vacant',
                                    }),
                                }
                            );
                            if (!roomRes.ok) {
                                console.error('Room save failed:', await roomRes.json());
                                continue;
                            }
                            const savedRoom = await roomRes.json();
                            console.log('Room saved:', room.roomNo);

                            for (const bed of (room.beds || [])) {
                                const bedRes = await fetch(
                                    `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/${savedRoom.id}/beds/`,
                                    {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                        body: JSON.stringify({
                                            bed_number: bed.bedNumber || '',
                                            status:     bed.status    || 'vacant',
                                        }),
                                    }
                                );
                                if (!bedRes.ok) {
                                    console.error('Bed save failed:', await bedRes.json());
                                } else {
                                    const savedBed = await bedRes.json();
                                    console.log('Bed saved:', bed.bedNumber);

                                    // POST bed rent if values provided
                                    if (parseFloat(bed.rent_amount) > 0 || parseFloat(bed.security_deposit) > 0) {
                                        const rentRes = await fetch(
                                            `${API_BASE}/api/properties/${propId}/units/${newUnitId}/rooms/${savedRoom.id}/beds/${savedBed.id}/rent/`,
                                            {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                                body: JSON.stringify({
                                                    rent_amount:      bed.rent_amount      ? parseFloat(bed.rent_amount)      : null,
                                                    security_deposit: bed.security_deposit ? parseFloat(bed.security_deposit) : null,
                                                }),
                                            }
                                        );
                                        if (!rentRes.ok) {
                                            console.error('Bed rent save failed:', await rentRes.json());
                                        } else {
                                            console.log('Bed rent saved for:', bed.bedNumber);
                                        }
                                    }
                                }
                            }
                        }
                    }
                    // ─────────────────────────────────────────────────────────────────────────────

                    setUnitCount(units.length);
                    setUnitSaved(true);
                    setSubTab('Unit/Home Info');
                    setPendingNewUnit(null);
                    }} disabled={!unitBankComplete} className={v2 ? 'un2-btn' : undefined} style={v2 ? FOOT.main(unitBankComplete) : { padding: '9px 24px', fontSize: 13, fontWeight: 700, background: unitBankComplete ? C.primary : C.borderMed, border: 'none', borderRadius: 7, color: '#fff', cursor: unitBankComplete ? 'pointer' : 'not-allowed', fontFamily: F.body, outline: 'none' }}>Save Unit & Send Invite</button>
                ) : (
                 <button onClick={handleNext} className={v2 ? 'un2-btn' : undefined} style={v2 ? FOOT.main() : { padding: '9px 24px', fontSize: 13, fontWeight: 700, background: C.primary, border: 'none', borderRadius: 7, color: '#fff', cursor: 'pointer', fontFamily: F.body, outline: 'none' }}>
                    {subTab === 'Primary Info' ? 'Save & Continue' : 'Next →'}{v2 && subTab === 'Primary Info' && <i className="ti ti-arrow-right" style={FOOT.icon} aria-hidden="true" />}
                 </button>
              )}
            </div>
  );

  const modals = (
    <>
    {showSaveModal && React.createElement(v2 ? SavePropertyV2 : SavePropertyModal, {
        propName, isLandlord,
        onAddUnit: () => {
            setShowSaveModal(false);
            setUnitLocked(false);
            setMainTab('unit');
            setSubTab('Unit/Home Info');
        },
        onNoUnits: () => {
            setShowSaveModal(false);
            navigate(isLandlord ? '/landlord-portal/portfolio' : '/pm-portal/properties');
        },
      })}

    {/* Session 39 — gates every landlord Property/Unit submission */}
    <OwnershipDeclarationModal
      v2={v2}
      open={showDeclaration}
      submitting={saving}
      onCancel={() => setShowDeclaration(false)}
      onAccept={(text) => {
        setShowDeclaration(false);
        if (pendingDeclarationTarget === 'property') handleLandlordSaveProperty(text);
        else if (pendingDeclarationTarget === 'unit') handleLandlordSaveUnit(text);
      }}
    />

      {showMore && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div style={{ background: C.cardBg, borderRadius: 12, padding: 28, width: 420, boxShadow: '0 24px 60px rgba(0,0,0,0.2)', fontFamily: F.body }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: C.textPrimary, marginBottom: 6, fontFamily: F.headline }}>Unit Saved</div>
            <div style={{ fontSize: 13, color: C.textSec, marginBottom: 16, lineHeight: 1.6 }}>Do you want to add another unit to this property?</div>
            <div style={{ padding: '10px 14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, fontSize: 12, color: '#92400e', marginBottom: 20, lineHeight: 1.6 }}>
              <b>Note:</b> You can also add more units later from the property details page.
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => { setShowMore(false); alert('Final Submit'); }} style={{ padding: '9px 20px', fontSize: 13, fontWeight: 600, background: 'transparent', border: `1.5px solid ${C.borderMed}`, borderRadius: 7, color: C.textSec, cursor: 'pointer', outline: 'none' }}>No - Final Submit</button>
              <button onClick={() => { setShowMore(false); handleAddUnit(); setMainTab('unit'); }} style={{ padding: '9px 20px', fontSize: 13, fontWeight: 700, background: C.primary, border: 'none', borderRadius: 7, color: '#fff', cursor: 'pointer', outline: 'none' }}>+ Add Another Unit</button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (v2) {
    // same page inside each portal's own v2 frame: Landlord = PageShell (NavF · Landlord top bar), PM = PMPageShell
    const Shell = isLandlord ? PageShell : PMPageShell;
    const shellProps = isLandlord
      ? { activePage: 'properties', title: 'UrbanNest Landlord', searchPlaceholder: 'Search properties, units, tenants…',
          avatarText: (userName || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2), avatarLabel: `Profile: ${userName || 'Landlord'}` }
      : { activeId: 'add-new', userName, userRole, searchPlaceholder: 'Search properties, units, tenants, work orders…' };
    return (
      <>
        {globalStyle}
        <Shell {...shellProps} animate backdrop={<ImageBackdrop image={backdropArt} />}>
          <AddPropertyHeader
            subtitle={meta.sub}
            mainTab={mainTab}
            onMainTab={id => { const isL = id === 'unit' && unitLocked; if (!isL) { setMainTab(id); setSubTab(id === 'property' ? 'Primary Info' : 'Unit/Home Info'); } }}
            unitLocked={unitLocked}
            unitCount={unitCount}
            tabs={currentTabs}
            subTab={subTab}
            onSubTab={setSubTab}
            subLabel={st => (st === 'Primary Info' ? 'Basic' : st)}
          />
          <div style={FOOT.area}>{tabContent}</div>
          {footer}
        </Shell>
        {modals}
      </>
    );
  }

  return (
    <>
      {globalStyle}

      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: C.pageBg, fontFamily: F.body }}>
        {/* Session 39 — NavF/NavB shell swap */}
        {isLandlord ? <NavF activePage="properties" /> : <NavB activeId="add-new" />}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          {/* Session 39 — inline landlord topbar, matching LandlordDashboard.jsx's pattern */}
          {isLandlord ? (
            <header style={{ background: LC.topbarBg, borderBottom: `1px solid ${LC.topbarBdr}`, padding: '0 24px', height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, fontFamily: LF.sans }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: LC.txtPrimary, letterSpacing: 0.1 }}>UrbanNest Landlord</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: LC.txtSec, cursor: 'pointer', background: 'transparent', border: 'none', fontSize: 16 }} aria-label="Notifications">
                  <i className="ti ti-bell" />
                </button>
                <button style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: LC.txtSec, cursor: 'pointer', background: 'transparent', border: 'none', fontSize: 16 }} aria-label="Help">
                  <i className="ti ti-help-circle" />
                </button>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: LC.navBg, color: '#fff', fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {(userName || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                </div>
              </div>
            </header>
          ) : (
            <Header userName={userName} userRole={userRole} />
          )}
          <div className="anp-scroll" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', minHeight: 0 }}>

            {/* Page header — module title + per-tab page title + subtitle */}
            <div style={{ padding: `${PAGE_PX}px ${PAGE_PX}px 0`, flexShrink: 0 }}>
              <h1 style={{ margin: '0 0 4px', fontFamily: F.headline, fontSize: 'clamp(22px, 2.2vw, 28px)', fontWeight: 700, color: C.textPrimary, lineHeight: 1.2 }}>
                Add New Property
              </h1>
              <p style={{ margin: '0 0 10px', fontFamily: F.headline, fontSize: 'clamp(13px, 1.2vw, 15px)', fontWeight: 600, color: C.success }}>
                {meta.title}
              </p>
              {meta.sub && (
                <p style={{ margin: 0, fontFamily: F.body, fontSize: '13px', color: C.textSec, lineHeight: 1.6, maxWidth: '580px' }}>
                  {meta.sub}
                </p>
              )}
            </div>

            {/* Main tabs */}
            <div style={{ background: C.pageBg, margin: `0 ${PAGE_PX}px`, borderBottom: `1px solid ${C.border}`, borderTop: `1px solid ${C.border}`, borderLeft: `1px solid ${C.border}`, borderRight: `1px solid ${C.border}`, borderRadius: '8px 8px 0 0', display: 'flex', alignItems: 'flex-end', gap: 4, paddingTop: 10, flexShrink: 0 }}>
              {[{ id: 'property', label: 'Property' }, { id: 'unit', label: 'Unit' }].map(tab => {
                const isA = mainTab === tab.id;
                const isL = tab.id === 'unit' && unitLocked;
                return (
                  <button key={tab.id}
                    onClick={() => { if (!isL) { setMainTab(tab.id); setSubTab(tab.id === 'property' ? 'Primary Info' : 'Unit/Home Info'); } }}
                    style={{ padding: '8px 20px', fontSize: 13, fontWeight: 700, borderRadius: '7px 7px 0 0', border: `1.5px solid ${isA ? C.border : 'transparent'}`, borderBottom: isA ? `1.5px solid ${C.cardBg}` : '1.5px solid transparent', background: isA ? C.primary : C.cardBg, color: isA ? '#fff' : isL ? C.textTert : C.textSec, cursor: isL ? 'not-allowed' : 'pointer', marginBottom: -1, fontFamily: F.body, outline: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
                    {tab.label}
                    {isL && <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 3, background: 'rgba(0,0,0,0.06)', color: C.textTert }}>LOCKED</span>}
                    {tab.id === 'unit' && !isL && unitCount > 0 && <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 10, background: 'rgba(255,255,255,0.22)', color: '#fff' }}>{unitCount}</span>}
                  </button>
                );
              })}
            </div>

            {/* Sub-tabs */}

            <div style={{ background: C.cardBg, margin: `0 ${PAGE_PX}px`, borderBottom: `1px solid ${C.border}`, borderLeft: `1px solid ${C.border}`, borderRight: `1px solid ${C.border}`, display: 'flex', flexShrink: 0 }}>
              {currentTabs.map(st => {
                const isA = subTab === st;
                return (
                  <button key={st} onClick={() => setSubTab(st)}
                    style={{ padding: '10px 16px', fontSize: 13, fontWeight: isA ? 700 : 400, color: isA ? C.primary : C.textSec, background: 'transparent', border: 'none', borderBottom: isA ? `2.5px solid ${C.primary}` : '2.5px solid transparent', cursor: 'pointer', transition: 'all 0.15s', marginBottom: -1, fontFamily: F.body, outline: 'none', whiteSpace: 'nowrap' }}>
                    {st === 'Primary Info' ? 'Basic' : st}
                  </button>
                );
              })}
            </div>

            {/* Tab content */}
            <div style={{ padding: `20px ${PAGE_PX}px 90px` }}>
              {tabContent}
            </div>

            {/* Footer */}
            {footer}

          </div>
        </div>
      </div>

      {modals}
    </>
  );
}
