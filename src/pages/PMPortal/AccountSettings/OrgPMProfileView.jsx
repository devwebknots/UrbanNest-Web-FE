// OrgPMProfileView.jsx — PM Portal → Account Settings → My Profile for an
// Organizational PM (Phase 3 Stage 3.5 addition, Joe 2026-11-28).
//
// Same shell and visual language as the Independent PM's PMProfileView
// (NavB + header + title block + Account Settings tab strip + left stepper +
// form card, View / Edit toggle with the pencil icon). Data: the
// organisation's company profile from GET /api/pm/org-profile/.
//
// Rules (backend-enforced; the screen only mirrors them):
//   * Owner: can edit trading name, website, address, unit count, liaison and
//     brand logo. Legal identity (company name, registration number, company
//     type, incorporation date, country, onboarding choices) is locked.
//   * Org staff with view access: read only.
//   * Choice labels (company type, integration method, document type) come
//     from the server, never from this file.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import NavB from '../../../components/layout/NavB';
import AccountSettingsSubnav from './AccountSettingsSubnav';
import { orgProfileApi } from './orgAccountSettings';

// ─── Design tokens (same values as PMProfileView.jsx) ─────────────────────────
const C = {
  primary: '#002D5B', primaryHover: '#003d7a', pageBg: '#F8FAFC', border: '#E2E8F0',
  borderMedium: '#CBD5E1', textPrimary: '#0F172A', textSecondary: '#64748B', textTertiary: '#94A3B8',
  white: '#FFFFFF', neutral: '#F8FAFC', danger: '#E53E3E', green: '#16A34A',
  contextBg: '#EEF2FF', contextBorder: '#C7D2FE', amberBg: '#FEF3C7', amberBorder: '#FCD34D',
  amberText: '#92400E', successBg: '#ECFDF5', successBorder: '#6EE7B7', successText: '#065F46',
  infoBg: '#EFF6FF', infoBorder: '#BFDBFE',
};
const F = { headline: "'Noto Serif', serif", body: "'Nunito Sans', sans-serif" };

const FL = {
  display: 'block', fontFamily: F.body, fontSize: '10px', fontWeight: 700,
  color: C.textSecondary, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px',
};
const inputS = (disabled = false, error = false) => ({
  width: '100%', height: '40px', boxSizing: 'border-box',
  background: disabled ? C.neutral : C.white,
  border: '1px solid ' + (error ? C.danger : disabled ? C.border : C.borderMedium),
  borderRadius: '8px', padding: '0 12px', fontFamily: F.body, fontSize: '13px',
  color: disabled ? C.textTertiary : C.textPrimary, cursor: disabled ? 'not-allowed' : 'text', outline: 'none',
});
const hintS = (error = false) => ({ fontFamily: F.body, fontSize: '11px', color: error ? C.danger : C.textTertiary, marginTop: '4px' });
const dividerS = { borderTop: '1px solid ' + C.border, margin: '20px 0' };
const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' };

const STEPS = [
  { n: 1, label: 'Company Details',      sub: 'Your organisation as registered with UrbanNest' },
  { n: 2, label: 'Address & Portfolio',  sub: 'Where you operate and how many units you manage' },
  { n: 3, label: 'Liaison & Documents',  sub: 'Your UrbanNest contact and verification documents' },
];

// Field keys per step (only the editable ones are ever sent).
const STEP_FIELDS = {
  1: ['trading_name', 'website'],
  2: ['street_address_1', 'street_address_2', 'city', 'state', 'zip_code', 'unit_count'],
  3: ['liaison_name', 'liaison_email', 'liaison_department'],
};

// ─── Header (same as PMProfileView) ───────────────────────────────────────────
function Header({ userName, userRole }) {
  return (
    <div style={{ height: '60px', flexShrink: 0, background: C.white, borderBottom: '1px solid ' + C.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 clamp(20px,3vw,36px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: C.neutral, borderRadius: '8px', padding: '0 14px', height: '36px', width: '280px' }}>
        <i className="ti ti-search" style={{ fontSize: '14px', color: C.textTertiary }} />
        <input type="text" placeholder="Search portfolios, settings, or help…" style={{ background: 'none', border: 'none', outline: 'none', fontFamily: F.body, fontSize: '12px', color: C.textSecondary, width: '100%' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <i className="ti ti-bell" style={{ fontSize: '18px', color: C.textSecondary, cursor: 'pointer' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '12px', borderLeft: '1px solid ' + C.border }}>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, fontFamily: F.body, fontSize: '13px', fontWeight: 600, color: C.textPrimary }}>{userName}</p>
            <p style={{ margin: 0, fontFamily: F.body, fontSize: '9px', color: C.textTertiary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{userRole}</p>
          </div>
          <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: C.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className="ti ti-user" style={{ fontSize: '16px', color: C.white }} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Vertical stepper (same look as PMProfileView; steps are clickable) ───────
function VerticalStepper({ current, onSelect }) {
  return (
    <div style={{ width: '200px', minWidth: '200px', flexShrink: 0, background: C.pageBg, borderRight: '1px solid ' + C.border, padding: 'clamp(16px,2vw,24px) 16px 24px clamp(20px,3vw,48px)', display: 'flex', flexDirection: 'column', overflowY: 'hidden' }}>
      {STEPS.map((step, idx) => {
        const done = step.n < current, active = step.n === current;
        return (
          <div key={step.n} style={{ display: 'flex', gap: '12px', cursor: 'pointer' }} onClick={() => onSelect(step.n)}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '50%', marginTop: '3px', flexShrink: 0, background: active || done ? C.primary : 'transparent', border: '2px solid ' + (active || done ? C.primary : C.borderMedium) }} />
              {idx < STEPS.length - 1 && <div style={{ width: '1.5px', flex: 1, minHeight: '44px', background: done ? C.primary : C.borderMedium, margin: '4px 0', opacity: done ? 1 : 0.35 }} />}
            </div>
            <div style={{ paddingBottom: idx < STEPS.length - 1 ? '16px' : 0 }}>
              <p style={{ margin: '0 0 3px', fontFamily: F.headline, fontSize: '13px', fontWeight: active ? 700 : 500, color: active ? C.textPrimary : done ? C.textSecondary : C.textTertiary, lineHeight: 1.3 }}>{step.label}</p>
              <p style={{ margin: 0, fontFamily: F.body, fontSize: '11px', color: active ? C.textSecondary : C.textTertiary, lineHeight: 1.45 }}>{step.sub}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Small building blocks ────────────────────────────────────────────────────
function LockedField({ label, value }) {
  return (
    <div>
      <span style={FL}>{label} <span style={{ textTransform: 'none', fontWeight: 400, letterSpacing: 0 }}>(Locked)</span></span>
      <input style={inputS(true)} value={value || '—'} readOnly />
    </div>
  );
}

function TextField({ label, value, onChange, readOnly, placeholder, type = 'text', error }) {
  return (
    <div>
      <span style={FL}>{label}</span>
      <input style={inputS(readOnly, !!error)} type={type} value={value ?? ''} readOnly={readOnly}
        placeholder={readOnly ? '' : placeholder} onChange={e => onChange(e.target.value)} />
      {error && <p style={hintS(true)}>{error}</p>}
    </div>
  );
}

function LogoUpload({ preview, onChange, disabled }) {
  const ref = useRef();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
      <div style={{ width: '52px', height: '52px', borderRadius: '10px', flexShrink: 0, background: C.neutral, border: '1.5px solid ' + C.borderMedium, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {preview ? <img src={preview} alt="Brand logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <i className="ti ti-building" style={{ fontSize: '20px', color: C.textTertiary }} />}
      </div>
      <div>
        <input ref={ref} type="file" accept="image/jpeg,image/png" style={{ display: 'none' }} onChange={onChange} disabled={disabled} />
        <button type="button" onClick={() => !disabled && ref.current?.click()}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '34px', padding: '0 14px', background: C.white, border: '1.5px solid ' + C.borderMedium, borderRadius: '7px', fontFamily: F.body, fontSize: '12px', fontWeight: 600, color: disabled ? C.textTertiary : C.textPrimary, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
          <i className="ti ti-upload" style={{ fontSize: '12px' }} />
          {disabled ? (preview ? 'Logo on file' : 'No logo') : 'Upload logo'}
        </button>
        <p style={{ ...hintS(), margin: '5px 0 0' }}>JPG or PNG. Optional.</p>
      </div>
    </div>
  );
}

function SectionLabel({ children }) {
  return <p style={{ margin: '0 0 12px', fontFamily: F.body, fontSize: '10px', fontWeight: 700, color: C.textSecondary, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{children}</p>;
}

function Banner({ kind, children }) {
  const tone = kind === 'error'
    ? { bg: '#FEF2F2', bd: '#FECACA', fg: '#DC2626', icon: 'ti-alert-circle' }
    : kind === 'success'
      ? { bg: C.successBg, bd: C.successBorder, fg: C.successText, icon: 'ti-circle-check' }
      : { bg: C.infoBg, bd: C.infoBorder, fg: C.primary, icon: 'ti-info-circle' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: tone.bg, border: '1px solid ' + tone.bd, borderRadius: '8px', padding: '10px 14px', marginTop: '12px' }}>
      <i className={`ti ${tone.icon}`} style={{ fontSize: '15px', color: tone.fg, flexShrink: 0 }} />
      <span style={{ fontFamily: F.body, fontSize: '12px', color: tone.fg }}>{children}</span>
    </div>
  );
}

const btnPrimary = (disabled) => ({ display: 'flex', alignItems: 'center', gap: '8px', height: '44px', padding: '0 28px', background: disabled ? C.borderMedium : C.primary, color: C.white, border: 'none', borderRadius: '9px', fontFamily: F.body, fontSize: '13px', fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer' });
const btnSecondary = { display: 'flex', alignItems: 'center', gap: '7px', height: '44px', padding: '0 22px', background: C.white, color: C.textPrimary, border: '1.5px solid ' + C.borderMedium, borderRadius: '9px', fontFamily: F.body, fontSize: '13px', fontWeight: 600, cursor: 'pointer' };

function fieldsFrom(profile) {
  const out = {};
  Object.values(STEP_FIELDS).flat().forEach(k => { out[k] = profile[k] ?? ''; });
  out.unit_count = profile.unit_count === null || profile.unit_count === undefined ? '' : String(profile.unit_count);
  return out;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function OrgPMProfileView({ user }) {
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const userName = user ? (`${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email || 'User') : '';
  const userRole = user ? (user.active_persona || '') : '';

  const load = useCallback(() => {
    setLoadError(null);
    return orgProfileApi.get()
      .then(p => { setProfile(p); setForm(fieldsFrom(p)); setLogoPreview(p.brand_logo_url || null); setLogoFile(null); })
      .catch(e => setLoadError(e.message || 'Could not load your company profile.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const canEdit = !!(profile && profile.can_edit);
  const V = !editMode;
  const set = (key) => (value) => { setForm(p => ({ ...p, [key]: value })); setFieldErrors(p => ({ ...p, [key]: '' })); };

  const toggleEdit = () => {
    if (!canEdit) return;
    if (editMode) { setForm(fieldsFrom(profile)); setLogoFile(null); setLogoPreview(profile.brand_logo_url || null); setFieldErrors({}); }
    setNotice(null);
    setEditMode(m => !m);
  };

  const onLogo = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setLogoFile(f);
    setLogoPreview(URL.createObjectURL(f));
  };

  const save = async () => {
    // Only changed, editable fields are sent; the backend refuses anything else.
    const editable = new Set(profile.editable_fields || []);
    const original = fieldsFrom(profile);
    const changes = {};
    Object.keys(form).forEach(k => {
      if (editable.has(k) && form[k] !== original[k]) {
        changes[k] = k === 'unit_count' ? (form[k] === '' ? null : Number(form[k])) : form[k];
      }
    });
    if (!Object.keys(changes).length && !logoFile) { setNotice({ kind: 'info', text: 'No changes to save.' }); return; }
    setSaving(true); setNotice(null); setFieldErrors({});
    try {
      const p = await orgProfileApi.update(changes, logoFile);
      setProfile(p); setForm(fieldsFrom(p)); setLogoFile(null); setLogoPreview(p.brand_logo_url || null);
      setEditMode(false);
      setNotice({ kind: 'success', text: 'Company profile saved.' });
    } catch (e) {
      const body = (e && e.body) || {};
      const perField = {};
      Object.entries(body).forEach(([k, v]) => { if (k in form) perField[k] = Array.isArray(v) ? v.join(' ') : String(v); });
      setFieldErrors(perField);
      setNotice({ kind: 'error', text: e.message || 'Could not save your changes.' });
    } finally {
      setSaving(false);
    }
  };

  // ── Step content ────────────────────────────────────────────────────────
  const renderStep = () => {
    const p = profile;
    if (currentStep === 1) return (
      <>
        <div style={dividerS} />
        <div style={grid2}>
          <LockedField label="Company name" value={p.company_name} />
          <TextField label="Trading name" value={form.trading_name} onChange={set('trading_name')} readOnly={V} placeholder="Name your customers know you by" error={fieldErrors.trading_name} />
        </div>
        <div style={grid2}>
          <LockedField label="Registration number" value={p.company_reg_number} />
          <LockedField label="Company type" value={p.company_type_display} />
        </div>
        <div style={grid2}>
          <LockedField label="Incorporated on" value={p.incorporated_at} />
          <TextField label="Website" value={form.website} onChange={set('website')} readOnly={V} placeholder="https://" error={fieldErrors.website} />
        </div>
        <div style={dividerS} />
        <span style={FL}>Brand logo</span>
        <LogoUpload preview={logoPreview} onChange={onLogo} disabled={V} />
        {fieldErrors.brand_logo && <p style={hintS(true)}>{fieldErrors.brand_logo}</p>}
      </>
    );
    if (currentStep === 2) return (
      <>
        <div style={dividerS} />
        <SectionLabel>Registered address</SectionLabel>
        <div style={{ marginBottom: '16px' }}>
          <TextField label="Street address" value={form.street_address_1} onChange={set('street_address_1')} readOnly={V} placeholder="Street and number" error={fieldErrors.street_address_1} />
        </div>
        <div style={{ marginBottom: '16px' }}>
          <TextField label="Address line 2" value={form.street_address_2} onChange={set('street_address_2')} readOnly={V} placeholder="Suite, floor (optional)" error={fieldErrors.street_address_2} />
        </div>
        <div style={grid2}>
          <TextField label="City" value={form.city} onChange={set('city')} readOnly={V} error={fieldErrors.city} />
          <TextField label="State / region" value={form.state} onChange={set('state')} readOnly={V} error={fieldErrors.state} />
        </div>
        <div style={grid2}>
          <TextField label="ZIP / postal code" value={form.zip_code} onChange={set('zip_code')} readOnly={V} error={fieldErrors.zip_code} />
          <LockedField label="Country" value={p.country} />
        </div>
        <div style={dividerS} />
        <SectionLabel>Portfolio</SectionLabel>
        <div style={grid2}>
          <TextField label="Units managed" type="number" value={form.unit_count} onChange={set('unit_count')} readOnly={V} placeholder="e.g. 250" error={fieldErrors.unit_count} />
          <LockedField label="Integration method" value={p.integration_method_display} />
        </div>
      </>
    );
    return (
      <>
        <div style={dividerS} />
        <SectionLabel>UrbanNest liaison</SectionLabel>
        <div style={grid2}>
          <TextField label="Liaison name" value={form.liaison_name} onChange={set('liaison_name')} readOnly={V} error={fieldErrors.liaison_name} />
          <TextField label="Liaison email" type="email" value={form.liaison_email} onChange={set('liaison_email')} readOnly={V} error={fieldErrors.liaison_email} />
        </div>
        <div style={{ ...grid2, gridTemplateColumns: '1fr 1fr' }}>
          <TextField label="Department" value={form.liaison_department} onChange={set('liaison_department')} readOnly={V} error={fieldErrors.liaison_department} />
          <div />
        </div>
        <div style={dividerS} />
        <SectionLabel>Verification documents</SectionLabel>
        {(p.documents || []).length === 0 && <p style={{ ...hintS(), marginTop: 0 }}>No documents on file.</p>}
        {(p.documents || []).map(d => (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid ' + C.border, borderRadius: '8px', padding: '10px 14px', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <i className="ti ti-file-text" style={{ fontSize: '16px', color: C.primary }} />
              <span style={{ fontFamily: F.body, fontSize: '13px', color: C.textPrimary }}>{d.doc_type_display || d.doc_type}</span>
              {d.verified && <span style={{ fontFamily: F.body, fontSize: '10px', fontWeight: 700, color: C.successText, background: C.successBg, border: '1px solid ' + C.successBorder, borderRadius: '4px', padding: '2px 6px' }}>VERIFIED</span>}
            </div>
            {d.file_url && <a href={d.file_url} target="_blank" rel="noreferrer" style={{ fontFamily: F.body, fontSize: '12px', fontWeight: 600, color: C.primary }}>View</a>}
          </div>
        ))}
        <p style={{ ...hintS(), marginTop: '6px' }}>Documents were reviewed during onboarding. Contact UrbanNest support to replace one.</p>
      </>
    );
  };

  const renderFooter = () => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <i className={`ti ${V ? 'ti-eye' : 'ti-device-floppy'}`} style={{ fontSize: '13px', color: C.textTertiary }} />
        <span style={{ fontFamily: F.body, fontSize: '11px', color: C.textTertiary }}>
          {V ? (canEdit ? 'View only — click the pencil icon to edit' : 'View only') : 'Changes on every step are saved together'}
        </span>
      </div>
      <div style={{ display: 'flex', gap: '10px' }}>
        {currentStep > 1 && (
          <button style={btnSecondary} onClick={() => setCurrentStep(s => s - 1)}>
            <i className="ti ti-arrow-left" style={{ fontSize: '14px' }} /> Back
          </button>
        )}
        {currentStep < 3 && (
          <button style={btnPrimary(false)} onClick={() => setCurrentStep(s => s + 1)}>
            Next <i className="ti ti-arrow-right" style={{ fontSize: '14px' }} />
          </button>
        )}
        {!V && (
          <button style={btnPrimary(saving)} disabled={saving} onClick={save}>
            {saving
              ? <><div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: C.white, animation: 'spin 0.7s linear infinite' }} />Saving…</>
              : <><i className="ti ti-device-floppy" style={{ fontSize: '14px' }} />Save changes</>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        html, body, #root { height: 100%; overflow: hidden; margin: 0; padding: 0; }
        @keyframes fadein { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
        @keyframes spin    { to   { transform: rotate(360deg); } }
        .pm-form-scroll::-webkit-scrollbar { width: 5px; }
        .pm-form-scroll::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 99px; }
      `}</style>

      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: C.pageBg, fontFamily: F.body }}>
        <NavB activeId="account-profile" />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          <Header userName={userName} userRole={userRole} />

          <div style={{ flexShrink: 0, padding: 'clamp(20px,2.5vw,32px) clamp(20px,3vw,48px) 0', background: C.pageBg }}>
            <h1 style={{ margin: '0 0 4px', fontFamily: F.headline, fontSize: 'clamp(22px,2.2vw,28px)', fontWeight: 700, color: C.textPrimary, lineHeight: 1.2 }}>
              Organizational Property Manager
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <p style={{ margin: 0, fontFamily: F.headline, fontSize: 'clamp(13px,1.2vw,15px)', fontWeight: 600, color: C.green }}>
                Company Profile
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontFamily: F.body, fontSize: '9px', fontWeight: 700, letterSpacing: '0.08em', borderRadius: '4px', padding: '3px 8px', background: editMode ? C.amberBg : C.contextBg, color: editMode ? C.amberText : C.primary, border: '1px solid ' + (editMode ? C.amberBorder : C.contextBorder) }}>
                  {editMode ? 'EDIT MODE' : 'VIEW MODE'}
                </span>
                {canEdit && (
                  <div onClick={toggleEdit} title={editMode ? 'Exit edit mode' : 'Edit profile'}
                    style={{ width: '32px', height: '32px', borderRadius: '7px', border: '1px solid ' + (editMode ? C.primary : C.contextBorder), background: editMode ? C.primary : C.contextBg, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.15s' }}>
                    <i className="ti ti-pencil" style={{ fontSize: '15px', color: editMode ? C.white : C.primary }} />
                  </div>
                )}
              </div>
            </div>
            <p style={{ margin: 0, fontFamily: F.body, fontSize: '13px', color: C.textSecondary, lineHeight: 1.6, maxWidth: '620px' }}>
              {editMode
                ? 'Edit your company details below. Legal details reviewed during onboarding are locked.'
                : canEdit
                  ? 'Your organisation as registered with UrbanNest. Click the pencil icon to edit.'
                  : 'Your organisation as registered with UrbanNest. Only the account owner can make changes.'}
            </p>
          </div>

          <div style={{ flexShrink: 0, padding: '0 clamp(20px,3vw,48px)', background: C.pageBg }}>
            <AccountSettingsSubnav activeTab="profile" />
          </div>

          <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
            <VerticalStepper current={currentStep} onSelect={setCurrentStep} />

            <div className="pm-form-scroll" style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px,2vw,24px) clamp(20px,3vw,48px) clamp(20px,2.5vw,36px)', minWidth: 0 }}>
              <div style={{ background: C.white, border: '1px solid ' + C.border, borderRadius: '12px', padding: 'clamp(20px,2.5vw,32px) clamp(20px,3vw,40px)', maxWidth: '780px', width: '100%', animation: 'fadein 0.3s ease both' }}>
                <h2 style={{ margin: '0 0 4px', fontFamily: F.headline, fontSize: '18px', fontWeight: 700, color: C.textPrimary }}>
                  {profile ? (profile.trading_name || profile.company_name) : 'Company profile'}
                </h2>
                <p style={{ margin: '0 0 4px', fontFamily: F.body, fontSize: '12px', color: C.textTertiary }}>
                  {profile && profile.account_info ? `Account ${profile.account_info.account_number || ''}` : ''}
                </p>

                {loadError && (
                  <>
                    <Banner kind="error">{loadError}</Banner>
                    <button style={{ ...btnSecondary, marginTop: '14px' }} onClick={load}>Retry</button>
                  </>
                )}
                {!loadError && !profile && <p style={{ ...hintS(), marginTop: '16px' }}>Loading your company profile…</p>}
                {notice && <Banner kind={notice.kind}>{notice.text}</Banner>}

                {profile && (
                  <>
                    {renderStep()}
                    <div style={dividerS} />
                    {renderFooter()}
                  </>
                )}
              </div>
              <p style={{ textAlign: 'center', fontFamily: F.body, fontSize: '10px', color: C.textTertiary, margin: '24px 0 16px', letterSpacing: '0.04em' }}>
                © 2024 URBANNEST EDITORIAL SYSTEMS. ALL RIGHTS RESERVED.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
