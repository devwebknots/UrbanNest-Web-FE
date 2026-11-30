// OrgPMS_Step1_CompanyPortfolio.jsx — Org PMS onboarding, step 1 (Design System v2)
// Route: /org-onboarding/step-1 · same UI as PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Fields, validation, pre-fill and API calls are unchanged from the v1 page — only the presentation is v2.

import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { FormField, SelectField, FIELD2, RadioPill, ModalSection } from '../../components/ui';
import { C2, TONES2, ACCENT2, accentTone, FW2, SP2, SZ2, UI2 } from '../../constants';
import { WZ } from '../Landlord/Listing/listingWizardV2';   // shared v2 form-layout styles (radios)
import { TextField, Hint, UploadTile, FileRow } from './onboardingFields';
import OrgOnboardingShell from './OrgOnboardingShell';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  fields:   FIELD2.grid,
  cityRow:  { ...FIELD2.grid, gridTemplateColumns: `minmax(0, 1fr) minmax(0, 1fr) ${SZ2.btnSm.w * 2}px`, gridColumn: '1 / -1' },   // city · state · short zip
  optional: { fontWeight: FW2.regular, color: C2.textMuted },
  group:    UI2.stack(SP2.sm),
  subhead:  { ...UI2.capsLabel, display: 'block' },
  datePh:   { color: C2.textMuted },
  // scenario note sits beside the units field, on the field's own line (label line 28 + gap 8)
  scenario: (tone) => ({ ...UI2.stepForm.note(tone), alignItems: 'flex-start', alignSelf: 'start', marginTop: SZ2.control.sm + SP2.sm }),
  scTitle:  { display: 'block', fontWeight: FW2.semibold },
};

// ─── Scenario detection ────────────────────────────────────────────────────────
function detectScenario(hasExistingPms, unitCount) {
  const n = parseInt(unitCount, 10);
  if (hasExistingPms === null || hasExistingPms === undefined) return null;
  if (!hasExistingPms) return 'A';
  if (isNaN(n) || n === 0) return null;
  if (n <= 500) return 'B';
  return 'C';
}

const SCENARIO_LABELS = {
  A: { label:'New Setup',      tone: TONES2.success,             desc:'Manual entry, CSV import, or API integration — ideal for organizations starting fresh on UrbanNest.' },
  B: { label:'Data Migration', tone: accentTone(ACCENT2.violet), desc:'Full data migration from your existing PMS — we move all your properties, units, tenants and leases.' },
  C: { label:'Parallel Sync',  tone: TONES2.primary,             desc:'Run UrbanNest alongside your current system simultaneously — for large-scale enterprise transitions.' },
};

// ─── State lists ───────────────────────────────────────────────────────────────
const STATES_BY_COUNTRY = {
  US: ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'],
  IN: ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Delhi','Jammu & Kashmir','Ladakh','Puducherry'],
  AE: ['Abu Dhabi','Dubai','Sharjah','Ajman','Umm Al Quwain','Ras Al Khaimah','Fujairah'],
  GB: ['England','Scotland','Wales','Northern Ireland'],
  AU: ['New South Wales','Victoria','Queensland','Western Australia','South Australia','Tasmania','Australian Capital Territory','Northern Territory'],
  CA: ['Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador','Northwest Territories','Nova Scotia','Nunavut','Ontario','Prince Edward Island','Quebec','Saskatchewan','Yukon'],
  SG: ['Central Region','East Region','North Region','North-East Region','West Region'],
};

function decodeJWT(token) {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); }
  catch { return null; }
}

// ─── Logo upload — dashed slot · picked / saved logo row ──────────────────────
function LogoUploadZone({ file, preview, onFile, onRemove }) {
  if (file || preview) {
    return (
      <FileRow image={preview} title={file ? file.name : 'Existing logo'}
        sub={file ? `${(file.size / 1024).toFixed(1)} KB` : 'Upload a new file to replace it'}
        onRemove={onRemove} removeLabel="Remove logo" />
    );
  }
  return (
    <UploadTile icon="ti-photo-up" title="Upload brand logo" hint="SVG or transparent PNG preferred — max 5MB"
      accept=".svg,.png,.jpg,.jpeg" onFiles={([f]) => onFile(f)} />
  );
}

export default function OrgPMS_Step1_CompanyPortfolio() {
  const navigate = useNavigate();

  const [userName,        setUserName]        = useState('');
  const [userRole,        setUserRole]        = useState('Org PMS Admin');
  const [companyName,     setCompanyName]     = useState('');
  const [tradingName,     setTradingName]     = useState('');
  const [regNumber,       setRegNumber]       = useState('');
  const [incorporatedAt,  setIncorporatedAt]  = useState('');
  const [companyType,     setCompanyType]     = useState('');
  const [country,         setCountry]         = useState('US');
  const [state,           setState]           = useState('');
  const [city,            setCity]            = useState('');
  const [zipCode,         setZipCode]         = useState('');
  const [streetAddress1,  setStreetAddress1]  = useState('');
  const [streetAddress2,  setStreetAddress2]  = useState('');
  const [website,         setWebsite]         = useState('');
  const [unitCount,       setUnitCount]       = useState('');
  const [hasExistingPms,  setHasExistingPms]  = useState(null);
  const [scenario,        setScenario]        = useState(null);
  const [liaisonName,     setLiaisonName]     = useState('');
  const [liaisonEmail,    setLiaisonEmail]    = useState('');
  const [liaisonDept,     setLiaisonDept]     = useState('');
  const [logoFile,        setLogoFile]        = useState(null);
  const [logoPreview,     setLogoPreview]     = useState(null);
  const [saving,          setSaving]          = useState(false);
  const [errors,          setErrors]          = useState({});

  // Prevents /auth/me/ from overwriting liaison fields already loaded from the org record.
  const orgLoaded = useRef(false);

  // ── useEffect 1: Pre-populate all fields from existing org record ──────────
  // Fires on every mount. If org_pms_id exists in localStorage (i.e. user has
  // navigated Back from step 2+), fetch the saved record and fill every field.
  useEffect(() => {
    const orgId = localStorage.getItem('org_pms_id');
    if (!orgId) return; // First visit — nothing to pre-populate

    const token = localStorage.getItem('access_token');
    if (!token) return;

    fetch(`${API_BASE}/api/admin/org-pms/${orgId}/`, {
      headers: { Authorization: 'Bearer ' + token },
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;

        // Serializer returns all fields at the top level — direct 1-to-1 mapping.
        setCompanyName(    data.company_name        || '');
        setTradingName(    data.trading_name        || '');
        setRegNumber(      data.company_reg_number  || '');
        // incorporated_at is "YYYY-MM-DD" from Django — correct format for <input type="date">
        setIncorporatedAt( data.incorporated_at     || '');
        setCompanyType(    data.company_type        || '');
        setWebsite(        data.website             || '');
        setStreetAddress1( data.street_address_1    || '');
        setStreetAddress2( data.street_address_2    || '');
        setCity(           data.city                || '');
        // Set country BEFORE state so the state dropdown list is correct
        setCountry(        data.country             || 'US');
        setState(          data.state               || '');
        setZipCode(        data.zip_code            || '');
        setUnitCount(      data.unit_count != null  ? String(data.unit_count) : '');
        setHasExistingPms( data.has_existing_pms != null ? data.has_existing_pms : null);
        // Re-derive scenario badge immediately from loaded values
        setScenario(detectScenario(data.has_existing_pms, data.unit_count));
        setLiaisonName(    data.liaison_name        || '');
        setLiaisonEmail(   data.liaison_email       || '');
        setLiaisonDept(    data.liaison_department  || '');
        // Show saved logo (URL string, no File object)
        if (data.brand_logo_url) setLogoPreview(data.brand_logo_url);

        orgLoaded.current = true;
      })
      .catch(() => {
        // Non-fatal — user can still edit the form manually
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── useEffect 2: Pre-fill user name + liaison defaults from /auth/me/ ─────
  // Only sets liaison name/email when the org record hasn't already provided them.
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetch(`${API_BASE}/api/auth/me/`, { headers: { Authorization: 'Bearer ' + token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) {
          const d = decodeJWT(token);
          if (d) setUserName(((d.first_name||'')+' '+(d.last_name||'')).trim()||d.email||'User');
          return;
        }
        const full = ((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User';
        setUserName(full);
        // Only fill liaison fields on first visit (no org record loaded yet)
        if (!orgLoaded.current) {
          setLiaisonName(full);
          setLiaisonEmail(data.email || '');
        }
      })
      .catch(() => {});
  }, []);

  // Reset state when country changes
  const handleCountryChange = (val) => {
    setCountry(val);
    setState('');
  };

  const handleExistingPmsChange = (val) => {
    setHasExistingPms(val);
    setScenario(detectScenario(val, unitCount));
    setErrors(p => ({ ...p, hasExistingPms:'' }));
  };

  const handleUnitCountChange = (val) => {
    setUnitCount(val);
    setScenario(detectScenario(hasExistingPms, val));
    setErrors(p => ({ ...p, unitCount:'' }));
  };

  const handleLogoFile = f => { setLogoFile(f); setLogoPreview(URL.createObjectURL(f)); };

  const normalizeUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return 'https://' + url;
  };

  const validate = () => {
    const e = {};
    if (!companyName.trim())                        e.companyName    = 'Required';
    if (!regNumber.trim())                          e.regNumber      = 'Required';
    if (!incorporatedAt)                            e.incorporatedAt = 'Required';
    if (!companyType)                               e.companyType    = 'Required';
    if (!streetAddress1.trim())                     e.streetAddress1 = 'Required';
    if (!state)                                     e.state          = 'Required';
    if (!city.trim())                               e.city           = 'Required';
    if (!zipCode.trim())                            e.zipCode        = 'Required';
    if (!unitCount || parseInt(unitCount,10) < 1)   e.unitCount      = 'Enter a valid unit count';
    if (hasExistingPms === null)                    e.hasExistingPms = 'Please select Yes or No';
    if (!liaisonName.trim())                        e.liaisonName    = 'Required';
    if (!liaisonEmail.trim())                       e.liaisonEmail   = 'Required';
    if (liaisonEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(liaisonEmail)) e.liaisonEmail = 'Enter a valid email';
    return e;
  };

  const handleContinue = async () => {
    if (bypass('BYPASS_ORG_STEP_1_COMPANY')) { navigate('/org-onboarding/step-2'); return; }
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);

    try {
      const token = localStorage.getItem('access_token');
      const orgId = localStorage.getItem('org_pms_id');
      const formData = new FormData();

      formData.append('company_name',       companyName);
      formData.append('trading_name',       tradingName);
      formData.append('company_reg_number', regNumber);
      formData.append('company_type',       companyType);
      formData.append('incorporated_at',    incorporatedAt);
      formData.append('website',            normalizeUrl(website));
      formData.append('street_address_1',   streetAddress1);
      if (streetAddress2) formData.append('street_address_2', streetAddress2);
      formData.append('city',               city);
      formData.append('state',              state);
      formData.append('zip_code',           zipCode);
      formData.append('country',            country);
      formData.append('unit_count',         parseInt(unitCount, 10));
      formData.append('has_existing_pms',   hasExistingPms);
      formData.append('scenario',           scenario || 'A');
      formData.append('liaison_name',       liaisonName);
      formData.append('liaison_email',      liaisonEmail);
      formData.append('liaison_department', liaisonDept);
      // Only attach logo if a new file was selected this session —
      // omitting it on PATCH leaves the existing logo intact server-side.
      if (logoFile) formData.append('brand_logo', logoFile);

      // PATCH if record already exists (Back navigation), POST on first visit
      const isUpdate = Boolean(orgId);
      const url      = isUpdate
        ? `${API_BASE}/api/admin/org-pms/${orgId}/`
        : `${API_BASE}/api/admin/org-pms/`;
      const method   = isUpdate ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: 'Bearer ' + token },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.detail || Object.values(data)[0]?.[0] || 'Could not save. Please try again.';
        setErrors(p => ({ ...p, api: msg }));
        setSaving(false);
        return;
      }

      // First-time POST: persist the new id
      if (!isUpdate) {
        localStorage.setItem('org_pms_id', data.id);
      }
      localStorage.setItem('org_pms_scenario',   scenario || 'A');
      localStorage.setItem('org_pms_country',    country);
      localStorage.setItem('org_pms_unit_count', unitCount);
      navigate('/org-onboarding/step-2');
    } catch {
      setErrors(p => ({ ...p, api: 'Connection error. Please check your connection.' }));
      setSaving(false);
    }
  };

  const COMPANY_TYPE_OPTIONS = [
    { value:'LLC',  label:'LLC' },
    { value:'CORP', label:'Corporation' },  { value:'SOLE', label:'Sole Proprietorship' },
    { value:'PART', label:'Partnership' },  { value:'OTHER',label:'Other' },
  ];
  const COUNTRY_OPTIONS = [
    { value:'US', label:'United States' }, { value:'IN', label:'India' },
    { value:'AE', label:'UAE' },           { value:'GB', label:'United Kingdom' },
    { value:'AU', label:'Australia' },     { value:'CA', label:'Canada' },
    { value:'SG', label:'Singapore' },
  ];
  const DEPT_OPTIONS = [
    { value:'',           label:'Select department…' },
    { value:'Operations', label:'Operations' }, { value:'Finance',    label:'Finance' },
    { value:'Technology', label:'Technology' }, { value:'Legal',      label:'Legal' },
    { value:'HR',         label:'HR' },         { value:'Other',      label:'Other' },
  ];

  const stateList = STATES_BY_COUNTRY[country] || [];
  const STATE_OPTIONS = stateList.map(s => ({ value:s, label:s }));
  const sc = scenario ? SCENARIO_LABELS[scenario] : null;

  const clearErr = k => setErrors(p => ({ ...p, [k]: '' }));

  return (
    <OrgOnboardingShell current={1} userName={userName} userRole={userRole}>
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Organizational PMS registration</h2>
          <p style={UI2.stepForm.sub}>Pre-filled from your account — read-only fields are locked</p>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        <div style={S.sections}>
          {/* ── Company Information ── */}
          <ModalSection icon="ti-building" title="Company Information">
            <div style={S.fields}>
              <FormField label="Company / Legal Name *">
                <TextField placeholder="e.g. Silicon Property Management Inc." value={companyName} invalid={!!errors.companyName}
                  onChange={e => { setCompanyName(e.target.value); clearErr('companyName'); }} />
                <Hint error={errors.companyName} />
              </FormField>
              <FormField label="Trading Name">
                <TextField placeholder="e.g. Silicon PMS" value={tradingName} onChange={e => setTradingName(e.target.value)} />
                <Hint>If different from legal name</Hint>
              </FormField>
              <FormField label="Business Registration No. *">
                <TextField placeholder="EIN / Company No." value={regNumber} invalid={!!errors.regNumber}
                  onChange={e => { setRegNumber(e.target.value); clearErr('regNumber'); }} />
                <Hint error={errors.regNumber} />
              </FormField>
              <FormField label="Date of Incorporation *">
                <TextField type="date" value={incorporatedAt} invalid={!!errors.incorporatedAt} style={incorporatedAt ? undefined : S.datePh}
                  onChange={e => { setIncorporatedAt(e.target.value); clearErr('incorporatedAt'); }} />
                <Hint error={errors.incorporatedAt} />
              </FormField>
              <FormField label="Company Type *">
                <SelectField label="Company type" options={COMPANY_TYPE_OPTIONS} value={companyType} placeholder="Select type…"
                  onChange={v => { setCompanyType(v || ''); clearErr('companyType'); }} />
                <Hint error={errors.companyType} />
              </FormField>
              <FormField label="Website">
                <TextField placeholder="e.g. www.yourcompany.com" value={website} onChange={e => setWebsite(e.target.value)} />
                <Hint>https:// will be added automatically if missing</Hint>
              </FormField>
            </div>
          </ModalSection>

          {/* ── Company Address ── */}
          <ModalSection icon="ti-map-pin" title="Company Address">
            <div style={S.fields}>
              <FormField label="Country *">
                <SelectField label="Country" options={COUNTRY_OPTIONS} value={country} placeholder="Select country…"
                  onChange={v => handleCountryChange(v || country)} />
              </FormField>
              <FormField full label="Street Address 1 *">
                <TextField placeholder="e.g. 123 Main Street" value={streetAddress1} invalid={!!errors.streetAddress1}
                  onChange={e => { setStreetAddress1(e.target.value); clearErr('streetAddress1'); }} />
                <Hint error={errors.streetAddress1} />
              </FormField>
              <FormField full label="Street Address 2">
                <TextField placeholder="Suite, floor, building (optional)" value={streetAddress2} onChange={e => setStreetAddress2(e.target.value)} />
              </FormField>
              <div style={S.cityRow}>
                <FormField label="City *">
                  <TextField placeholder="e.g. San Francisco" value={city} invalid={!!errors.city}
                    onChange={e => { setCity(e.target.value); clearErr('city'); }} />
                  <Hint error={errors.city} />
                </FormField>
                <FormField label="State / Region *">
                  <SelectField label="State / Region" options={STATE_OPTIONS} value={state} placeholder="Select…"
                    onChange={v => { setState(v || ''); clearErr('state'); }} />
                  <Hint error={errors.state} />
                </FormField>
                <FormField label="Zip / Post Code *">
                  <TextField placeholder="00000" value={zipCode} invalid={!!errors.zipCode}
                    onChange={e => { setZipCode(e.target.value); clearErr('zipCode'); }} />
                  <Hint error={errors.zipCode} />
                </FormField>
              </div>
            </div>
          </ModalSection>

          {/* ── Liaison Information ── */}
          <ModalSection icon="ti-user-shield" title="Liaison Information" hint="The primary contact who will be the Super Admin for this account.">
            <div style={S.fields}>
              <FormField label="Primary Contact Name *">
                <TextField placeholder="Full name" value={liaisonName} invalid={!!errors.liaisonName}
                  onChange={e => { setLiaisonName(e.target.value); clearErr('liaisonName'); }} />
                <Hint error={errors.liaisonName} />
              </FormField>
              <FormField label="Department">
                <SelectField label="Department" options={DEPT_OPTIONS} value={liaisonDept} placeholder="Select department…" onChange={v => setLiaisonDept(v || '')} />
              </FormField>
              <FormField label="Super Admin Email *">
                <TextField placeholder="admin@yourcompany.com" value={liaisonEmail} invalid={!!errors.liaisonEmail}
                  onChange={e => { setLiaisonEmail(e.target.value); clearErr('liaisonEmail'); }} />
                <Hint error={errors.liaisonEmail}>This email will be used to log in and manage the account</Hint>
              </FormField>
            </div>
          </ModalSection>

          {/* ── Brand Assets ── */}
          <ModalSection icon="ti-photo" title={<>Brand Assets <span style={S.optional}>(Optional)</span></>}
            hint="Your logo will appear on reports, invoices, and tenant-facing communications.">
            <LogoUploadZone file={logoFile} preview={logoPreview}
              onFile={handleLogoFile} onRemove={() => { setLogoFile(null); setLogoPreview(null); }} />
          </ModalSection>

          {/* ── Portfolio Size & Setup ── */}
          <ModalSection icon="ti-stack-2" title="Portfolio Size & Setup"
            hint="This helps us detect the right integration scenario and suggest the best plan for you.">
            <div style={S.group}>
              <span style={S.subhead}>Do you currently use a Property Management System? *</span>
              <div style={WZ.radios} role="radiogroup" aria-label="Do you currently use a Property Management System?">
                <RadioPill label="On" on={hasExistingPms === true} onClick={() => handleExistingPmsChange(true)} />
                <RadioPill label="Off" on={hasExistingPms === false} onClick={() => handleExistingPmsChange(false)} />
              </div>
              <Hint error={errors.hasExistingPms} />
              {hasExistingPms === true  && <Hint>e.g. Yardi, AppFolio, Buildium, MRI, RealPage, custom system</Hint>}
              {hasExistingPms === false && <Hint>You'll start fresh — we'll help you set up your portfolio from scratch</Hint>}
            </div>

            <div style={S.fields}>
              <FormField label="Total Units Under Management *">
                <TextField type="number" min="1" placeholder="e.g. 120" value={unitCount} invalid={!!errors.unitCount}
                  onChange={e => handleUnitCountChange(e.target.value)} />
                <Hint error={errors.unitCount}>Approximate count is fine</Hint>
              </FormField>
              {sc && (
                <div style={S.scenario(sc.tone)}>
                  <i className="ti ti-info-circle" style={UI2.stepForm.noteIcon} aria-hidden="true" />
                  <span><span style={S.scTitle}>Scenario {scenario} — {sc.label}</span>{sc.desc}</span>
                </div>
              )}
            </div>
          </ModalSection>
        </div>

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <span style={UI2.stepForm.footNote}><i className="ti ti-device-floppy" style={UI2.btnIcon} aria-hidden="true" />Progress auto-saved</span>
          <div style={UI2.stepForm.footActs}>
            <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(saving ? UI2.btnOff : {}) }} onClick={handleContinue} disabled={saving}>
              {saving
                ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" />Saving…</>
                : <>Continue <i className="ti ti-arrow-right" style={UI2.btnIcon} aria-hidden="true" /></>}
            </button>
          </div>
        </div>
      </div>
    </OrgOnboardingShell>
  );
}
