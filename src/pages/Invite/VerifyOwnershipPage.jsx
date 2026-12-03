// ─────────────────────────────────────────────
// UrbanNest — Verify Ownership Page
// Route: /verify-ownership?token=XXX
// Public — no auth required
//
// Scenario A (NEW_USER):          Registration + OTP + Done
// Scenario B (EXISTING_USER):     Registration (no password) + Done
// Scenario C (PENDING_LANDLORD):  Docs only (all fields locked) + Done
// Scenario D (EXISTING_LANDLORD): Registration (pre-filled, editable) + Done
//
// Design System v2 (2026-12-03). Same frame as v1 — one card, 75% of the window (max 1000 wide, max 90% high,
// SZ2.inviteCard) — dressed like the app itself:
//   left  = the app sidebar (G2.sidebar · UI2.sidebarBrand · invite tile · trust rows · UI2.sidebarPromo building photo
//           + frosted panel holding the intro text and copyright)
//   right = the app's page / form look: Stepper bar on top, then a scrolling page — page heading (T2.heroHeading /
//           T2.lead) and white SectionCards holding the standard v2 form (FormField · IconField · ReadField ·
//           SelectField 36px · FileRow document rows · PasswordMeter · OtpInput), main button bottom-right.
// Link problems + loading = v1's small centred card (SZ2.modal.sm). Invite check, validation, submit, OTP and resend
// logic are unchanged. Test mode (no invite link needed): testVariables.js → BYPASS_VERIFY_OWNERSHIP.
// ─────────────────────────────────────────────

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Grid, ImageBackdrop, AUTH } from '../../components/layout';
import { SectionCard, FormField, IconField, ReadField, SelectField, FIELD2, ListRow, Stepper, TextLink, PasswordMeter, OtpInput } from '../../components/ui';
import { FileRow } from '../OrgPMSOnboarding/onboardingFields';   // shared v2 file row (picked document)
import { C2, G2, TONES2, ACCENT2, accentTone, F2, FS2, FW2, R2, SP2, SZ2, T2, UI2, LAYOUT2, pad } from '../../constants';
import { bypass, testValue } from '../../testVariables';
import brandLogo from '../../assets/brand/urban-nest-logo.png';
import backdropArt from '../../assets/landlord/wizard-backdrop.jpg';   // same soft waves as the in-app wizard pages
import sidebarBuilding from '../../assets/landlord/sidebar-building.jpg';   // the app sidebar's building photo

const API = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';
const TEAL   = accentTone(ACCENT2.teal);     // v2 accents (never yellow / amber)
const VIOLET = accentTone(ACCENT2.violet);

// ─── Test mode (testVariables.js → BYPASS_VERIFY_OWNERSHIP) ──
// Sample invite shown instead of the real invite-link check. Dev only.
function testInvite(scenario) {
  const hasProfile = scenario !== 'NEW_USER';
  return {
    scenario,
    property_name:    'Maple Heights Residences',
    property_address: '1200 Maple Avenue, Austin, TX 78701',
    unit_number:      '4B',
    ownership_role:   'CO_OWNER',
    equity_pct:       50,
    owner_email:      'jordan.lee@example.com',
    first_name:       'Jordan',
    last_name:        'Lee',
    phone:            '+1 512 555 0142',
    expires_at:       '2026-11-30T00:00:00Z',
    existing_user: hasProfile ? {
      first_name: 'Jordan', last_name: 'Lee', phone: '+1 512 555 0142',
      occupation: 'Architect',
      street1: '88 Riverside Drive', street2: 'Apt 12', city: 'Austin',
      state: 'TX', zip_code: '78704', country: 'US',
    } : null,
  };
}

const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'AU', name: 'Australia' },
  { code: 'CA', name: 'Canada' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'SG', name: 'Singapore' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'ZA', name: 'South Africa' },
  { code: 'NG', name: 'Nigeria' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'IE', name: 'Ireland' },
  { code: 'PH', name: 'Philippines' },
  { code: 'PK', name: 'Pakistan' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'MX', name: 'Mexico' },
  { code: 'BR', name: 'Brazil' },
];
const COUNTRY_OPTIONS = COUNTRIES.map(c => ({ value: c.code, label: c.name }));

const DOCS = [
  { id: 1, name: 'Government ID / Driving License', is_required: true },
  { id: 2, name: 'Passport',                        is_required: false },
  { id: 3, name: 'Property Ownership Proof',        is_required: true },
];

// Side column — trust points (same as v1's badges)
const TRUST = [
  { icon: 'ti-shield-lock', label: 'Secure',   sub: 'Military-grade encryption' },
  { icon: 'ti-database',    label: 'Vault',    sub: 'Data safely stored' },
  { icon: 'ti-certificate', label: 'Verified', sub: 'Audited processes' },
];

// ─── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  page:     { position: 'relative', zIndex: 0, minHeight: '100vh', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: LAYOUT2.pageX, background: C2.pageBg, fontFamily: F2.body },
  card:     { ...UI2.card, padding: 0, display: 'flex', width: SZ2.inviteCard.w, maxWidth: SZ2.inviteCard.max, maxHeight: SZ2.inviteCard.maxH, overflow: 'hidden' },
  strong:   { ...UI2.strong },

  // ── side column = the app's navy sidebar ──
  side:     { width: SZ2.inviteCard.side, flexShrink: 0, display: 'flex', flexDirection: 'column', background: G2.sidebar, color: C2.white, minHeight: 0, overflow: 'hidden' },   // never scrolls: the building photo takes only the room left
  brand:    { ...UI2.sidebarBrand.logo, cursor: 'default' },
  // position + zIndex keep the invite / trust rows above the promo photo, which bleeds up behind them (as in the sidebar)
  sideBody: { ...UI2.stack(SP2.lg), position: 'relative', zIndex: 1, padding: pad(0, SP2.lg) },
  // promo fills the rest of the column; the photo shrinks / grows with it (cover, building kept in view) instead of
  // its fixed sidebar ratio, so the column always fits the card without scrolling
  promo:    { ...UI2.sidebarPromo.wrap, flex: 1, minHeight: 0, flexShrink: 1 },
  // bottom = the building (the top of the photo is sky). The sidebar's navy fade (G2.sidebarFadeTop) covers the part of the
  // photo that runs up behind the trust rows (2 × promoBleed), so their text always sits on navy, not on the bright building.
  promoImg: {
    ...UI2.sidebarPromo.photo(sidebarBuilding), aspectRatio: 'auto', flex: 1, minHeight: 0,
    backgroundImage: `${G2.sidebarFadeTop}, ${G2.sidebarPromoPhotoScrim}, url(${sidebarBuilding})`,
    backgroundSize: `100% ${SZ2.promoBleed * 2}px, cover, cover`, backgroundPosition: 'center top, center bottom, center bottom',
  },
  promoCopy:{ ...UI2.sidebarPromo.copy, flexShrink: 0 },
  invite:   { ...UI2.stack(SP2.sm), padding: SP2.md, borderRadius: R2.lg, background: C2.sidebarHover },
  invEye:   { ...UI2.sidebarBrand.sub, marginTop: 0 },
  invName:  { ...UI2.text.titleLg, color: C2.white },
  invMeta:  { ...T2.caption, color: C2.sidebarText },
  invText:  { ...UI2.stack(SP2.xxs) },
  invTags:  { ...UI2.row(SP2.xs), flexWrap: 'wrap' },
  invTag:   { ...UI2.photoTagGlass, textTransform: 'capitalize' },   // small glass tag (not a button-like chip)
  trust:    { ...UI2.stack(SP2.sm) },   // rows = the Sign Up perk rows (AUTH.perk · AUTH.perkIcon on-dark icon box)
  trustText:{ ...UI2.stack(SP2.xxs), minWidth: 0 },
  trustName:{ ...UI2.text.rowTitle, color: C2.white },
  trustSub: { ...T2.caption, color: C2.sidebarTextMuted },
  promoText:{ ...UI2.sidebarPromo.text, margin: pad(SP2.xs, 0, SP2.md) },
  copy:     { ...T2.caption, position: 'relative', margin: 0, color: C2.sidebarTextMuted },   // copyright under the promo text — one line

  // ── main side = the app's page + form look ──
  main:     { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: C2.pageBg },
  stepBar:  { display: 'flex', justifyContent: 'center', flexShrink: 0, padding: pad(SP2.lg, SP2.xl), background: C2.white, borderBottom: `${SZ2.hairline}px solid ${C2.border}` },
  scroll:   { ...UI2.stack(SP2.lg), flex: 1, minHeight: 0, overflowY: 'auto', padding: SP2.xl },
  head:     { ...UI2.stack(SP2.xs), alignItems: 'flex-start' },
  badge:    (tone) => ({ ...UI2.pill(tone), marginBottom: SP2.xs }),
  title:    { ...T2.heroHeading, margin: 0 },
  lead:     { ...T2.lead, margin: 0 },
  grid:     { columnGap: SP2.lg, rowGap: SP2.lg },
  field:    { ...UI2.stack(SP2.xs) },              // field + its hint / error / meter
  hint:     { ...UI2.text.meta },
  note:     { ...UI2.stepForm.note(VIOLET), alignItems: 'flex-start' },
  noteIcon: { ...UI2.stepForm.noteIcon },
  noteHead: { display: 'block', fontWeight: FW2.semibold },
  docs:     { ...UI2.stack(SP2.sm) },
  docBtns:  { ...UI2.row(SP2.xs), flexShrink: 0 },
  docBtn:   { ...UI2.btn.soft, ...UI2.btnXs },
  foot:     { ...UI2.row(SP2.sm), justifyContent: 'flex-end' },
  footSplit:{ ...UI2.row(SP2.sm), justifyContent: 'space-between' },
  busy:     { cursor: 'wait' },
  off:      { cursor: 'not-allowed' },
  // OTP card body
  otp:      { ...UI2.stack(SP2.lg), alignItems: 'center' },
  resend:   { ...UI2.row(SP2.xs), ...T2.label },
  rows:     { display: 'flex', flexDirection: 'column' },
  nextIcon: (tone) => ({ ...UI2.iconBox(SZ2.icon.md, tone) }),
  apps:     { ...UI2.row(SP2.md), flexWrap: 'wrap' },
  // small centred card — loading + link problems (v1's 440 card)
  small:    { ...UI2.card, ...UI2.stack(SP2.lg), alignItems: 'center', textAlign: 'center', width: SZ2.modal.sm, maxWidth: '100%', boxSizing: 'border-box', padding: SP2.xxxl },
  smallBrand: { ...UI2.row(SP2.sm) },
  smallName:  { ...UI2.sidebarBrand.name, color: C2.navy },
  status:   (tone) => ({ ...UI2.iconBox(SZ2.icon.lg, tone, { round: true }), fontSize: FS2.xxl }),
  loading:  { ...UI2.row(SP2.sm), ...T2.label },
};

// ─── Scenario config ──────────────────────────
// Central place defining behaviour per scenario
const SCENARIO_CONFIG = {
  NEW_USER: {
    badgeLabel: 'New registration',
    badgeTone: TONES2.primary,
    title: 'Create your account',
    subtitle: (propName) => <>Register to claim your ownership of <strong style={S.strong}>{propName}</strong>.</>,
    phoneLocked: true,
    showPassword: true,
    addrEditable: true,
    occupationLocked: false,
    allFieldsLocked: false,
    requiresOtp: true,
    ctaLabel: 'Continue to verification',
    stepperSteps: ['Registration', 'OTP', 'Done'],
  },
  EXISTING_USER: {
    badgeLabel: 'Existing account',
    badgeTone: TEAL,
    title: 'Verify your ownership',
    subtitle: (propName) => <>Complete your landlord profile and upload ownership documents for <strong style={S.strong}>{propName}</strong>.</>,
    phoneLocked: true,
    showPassword: false,
    addrEditable: true,
    occupationLocked: false,
    allFieldsLocked: false,
    requiresOtp: false,
    ctaLabel: 'Verify & Submit',
    stepperSteps: ['Registration', 'Done'],
  },
  PENDING_LANDLORD: {
    badgeLabel: 'Pending approval',
    badgeTone: VIOLET,
    title: 'Submit ownership documents',
    subtitle: (propName) => <>Upload your ownership documents for <strong style={S.strong}>{propName}</strong>. Your profile details are locked while your landlord application is under review.</>,
    phoneLocked: true,
    showPassword: false,
    addrEditable: false,
    occupationLocked: true,
    allFieldsLocked: true,   // all personal + address fields locked
    requiresOtp: false,
    ctaLabel: 'Submit documents',
    stepperSteps: ['Registration', 'Done'],
  },
  EXISTING_LANDLORD: {
    badgeLabel: 'Existing landlord',
    badgeTone: VIOLET,
    title: 'Add property ownership',
    subtitle: (propName) => <>Upload your ownership documents for <strong style={S.strong}>{propName}</strong>. Your details are pre-filled from your existing profile.</>,
    phoneLocked: true,
    showPassword: false,
    addrEditable: true,
    occupationLocked: false,
    allFieldsLocked: false,
    requiresOtp: false,
    ctaLabel: 'Verify & Submit',
    stepperSteps: ['Registration', 'Done'],
  },
};

// ─── Small centred card (loading · link problems) ──
function SmallCard({ children }) {
  return (
    <div style={S.page}>
      <ImageBackdrop image={backdropArt} />
      <div style={S.small}>
        <div style={S.smallBrand}>
          <img src={brandLogo} alt="" style={UI2.sidebarBrand.mark} />
          <span style={S.smallName}>UrbanNest</span>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Invite link problems (invalid · expired · already used) ──
const LINK_SCREENS = {
  TOKEN_INVALID: {
    icon: 'ti-link-off', tone: TONES2.error,
    title: 'Invalid invite link',
    message: () => "This invite link doesn't exist or has been removed. Please contact your property manager for a new invite.",
  },
  TOKEN_EXPIRED: {
    icon: 'ti-clock-x', tone: TONES2.error,
    title: 'Invite link expired',
    message: (invite) => `This invite link has expired${invite?.expires_at ? ` on ${new Date(invite.expires_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}. Please ask your property manager to send a new invite.`,
  },
  TOKEN_ALREADY_USED: {
    icon: 'ti-check', tone: TONES2.success,
    title: 'Already submitted',
    message: () => "This invite has already been submitted and is under review. You'll receive an email once your PM approves your application.",
    cta: true,
  },
};

function ErrorScreen({ type, invite }) {
  const cfg = LINK_SCREENS[type] || LINK_SCREENS.TOKEN_INVALID;
  return (
    <SmallCard>
      <span style={S.status(cfg.tone)} aria-hidden="true"><i className={`ti ${cfg.icon}`} /></span>
      <div style={S.head}>
        <h2 style={{ ...S.title, width: '100%' }}>{cfg.title}</h2>
        <p style={S.lead}>{cfg.message(invite)}</p>
      </div>
      {cfg.cta && (
        <a href="/login" className="un2-btn" style={{ ...UI2.btn.brand, textDecoration: 'none' }}>
          Log in to UrbanNest
        </a>
      )}
    </SmallCard>
  );
}

function FieldError({ children }) {
  return children ? <span style={FIELD2.error} role="alert">{children}</span> : null;
}

// label ……… value rows (summary cards)
function KvRows({ rows }) {
  return (
    <div style={S.rows}>
      {rows.map(({ label, value }, i) => (
        <div key={label} style={UI2.kvRow(i === 0)}><span>{label}</span><span style={UI2.kvVal}>{value}</span></div>
      ))}
    </div>
  );
}

// ─── Document upload row ──────────────────────
// Empty: name + "Required · PDF, JPG, PNG" + Device / Camera buttons. Picked: ✓ file row with a remove button.
function DocRow({ doc, file, onUpload, onRemove }) {
  const deviceRef = useRef();
  const cameraRef = useRef();
  const uploaded  = Boolean(file);
  return (
    <>
      <FileRow
        icon={uploaded ? 'ti-file-check' : undefined}
        title={doc.name}
        sub={uploaded ? file.name : `${doc.is_required ? 'Required' : 'Optional'} · PDF, JPG, PNG · Max 10MB`}
        onRemove={uploaded ? onRemove : undefined}
        action={uploaded ? null : (
          <span style={S.docBtns}>
            <button type="button" className="un2-btn" style={S.docBtn} onClick={() => deviceRef.current?.click()}>
              <i className="ti ti-device-laptop" style={UI2.btnXsIcon} aria-hidden="true" /> Device
            </button>
            <button type="button" className="un2-btn" style={S.docBtn} onClick={() => cameraRef.current?.click()}>
              <i className="ti ti-camera" style={UI2.btnXsIcon} aria-hidden="true" /> Camera
            </button>
          </span>
        )}
      />
      <input ref={deviceRef} type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={e => e.target.files[0] && onUpload(e.target.files[0])} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={e => e.target.files[0] && onUpload(e.target.files[0])} />
    </>
  );
}

// ─── Done — under review ──────────────────────
function Step3UnderReview({ invite, userName, scenario }) {
  const isPending  = scenario === 'PENDING_LANDLORD';
  const isLandlord = scenario === 'EXISTING_LANDLORD';
  const next = [
    { icon: 'ti-clock',    tone: TONES2.primary, tag: 'Pending PM review',  text: 'Your PM will verify your documents and approve your ownership application.' },
    { icon: 'ti-mail',     tone: TEAL,           tag: 'Email notification', text: "You'll receive an email once your application is approved or if more info is needed." },
    { icon: 'ti-building', tone: VIOLET,         tag: 'After approval',
      text: (isPending || isLandlord)
        ? 'The property will be added to your Owner Portal portfolio.'
        : 'Your Owner Portal will unlock — view property details, income reports, and set up your bank account.'
    },
  ];
  return (
    <>
      <header style={S.head}>
        <span style={S.badge(TONES2.success)}>Submitted</span>
        <h1 style={S.title}>{isPending ? 'Documents submitted!' : 'Details submitted!'}</h1>
        <p style={S.lead}>
          {isPending
            ? <>Hi {userName}, your ownership documents for <strong style={S.strong}>{invite?.property_name}</strong> have been submitted. Your PM will review and verify the ownership.</>
            : isLandlord
              ? <>Hi {userName}, your ownership application for <strong style={S.strong}>{invite?.property_name}</strong> has been submitted. Your PM will review the documents.</>
              : <>Hi {userName}, your ownership details for <strong style={S.strong}>{invite?.property_name}</strong> have been submitted. Your property manager will review and verify your application.</>
          }
        </p>
      </header>

      <SectionCard title="Ownership summary" subtitle="The ownership you applied for" pattern={false}>
        <KvRows rows={[
          { label: 'Property', value: invite?.property_name },
          { label: 'Address',  value: invite?.property_address },
          invite?.unit_number && { label: 'Unit', value: `Unit ${invite.unit_number}` },
          { label: 'Role',     value: invite?.ownership_role?.replace(/_/g, ' ') },
          { label: 'Equity',   value: invite?.equity_pct ? `${invite.equity_pct}%` : '—' },
          { label: 'Status',   value: <span style={UI2.statusPill(TONES2.primary)}><span style={UI2.statusDot(TONES2.primary)} />Under Review</span> },
        ].filter(Boolean)} />
      </SectionCard>

      <SectionCard title="What's next" subtitle="What happens after you submit" pattern={false}>
        <div style={S.rows}>
          {next.map(({ icon, tone, tag, text }) => (
            <ListRow key={tag} wrap title={tag} meta={text}
              leading={<span style={S.nextIcon(tone)} aria-hidden="true"><i className={`ti ${icon}`} /></span>} />
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Get the app" subtitle="Download UrbanNest to track your application status" pattern={false}>
        <div style={S.apps}>
          {[
            { label: 'App Store',   icon: 'ti-brand-apple' },
            { label: 'Google Play', icon: 'ti-brand-google-play' },
          ].map(({ label, icon }) => (
            <button key={label} type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...S.off }} title="Coming soon">
              <i className={`ti ${icon}`} style={UI2.btnIcon} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </SectionCard>
    </>
  );
}

// ─── MAIN COMPONENT ───────────────────────────
export default function VerifyOwnershipPage() {
  const [searchParams] = useSearchParams();
  const token          = searchParams.get('token');

  const [loadingInvite, setLoadingInvite] = useState(true);
  const [errorType, setErrorType]         = useState(null);
  const [invite, setInvite]               = useState(null);
  const [scenario, setScenario]           = useState(null);
  const [existingUser, setExistingUser]   = useState(null);
  const [step, setStep]                   = useState(1);

  const [form, setForm] = useState({
    firstName: '', lastName: '', phone: '', occupation: '',
    password: '', confirmPassword: '',
    street1: '', street2: '', city: '', state: '', zipCode: '', country: 'US',
  });
  const [showPw, setShowPw]         = useState(false);
  const [showCPw, setShowCPw]       = useState(false);
  const [docFiles, setDocFiles]     = useState({});
  const [errors, setErrors]         = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError]     = useState('');
  const [otp, setOtp]               = useState('');
  const [otpError, setOtpError]     = useState('');
  const [resending, setResending]   = useState(false);
  const [verifying, setVerifying]   = useState(false);
  const [userName, setUserName]     = useState('');

  useEffect(() => {
    // Test mode: skip the invite-link check and load sample data (testVariables.js)
    if (bypass('BYPASS_VERIFY_OWNERSHIP')) {
      const scenarioT = testValue('VERIFY_OWNERSHIP_TEST_SCENARIO') || 'NEW_USER';
      const screen    = testValue('VERIFY_OWNERSHIP_TEST_SCREEN') || 'FORM';
      const data      = testInvite(scenarioT);
      if (screen === 'LOADING') return;            // stay on the spinner screen
      if (screen.startsWith('TOKEN_')) { setErrorType(screen); setInvite(data); setLoadingInvite(false); return; }
      applyInvite(data);
      if (screen === 'OTP' && scenarioT === 'NEW_USER') setStep(2);
      if (screen === 'DONE') {
        setUserName(data.first_name);
        setStep((SCENARIO_CONFIG[scenarioT] || SCENARIO_CONFIG.NEW_USER).stepperSteps.length);
      }
      setLoadingInvite(false);
      return;
    }
    if (!token) { setErrorType('TOKEN_INVALID'); setLoadingInvite(false); return; }
    fetch(`${API}/invites/verify/?token=${token}`)
      .then(r => r.json().then(d => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (!ok) { setErrorType(data.error || 'TOKEN_INVALID'); setInvite(data); }
        else applyInvite(data);
      })
      .catch(() => setErrorType('TOKEN_INVALID'))
      .finally(() => setLoadingInvite(false));

    function applyInvite(data) {
      setInvite(data);
      setScenario(data.scenario);

      // Pre-fill first/last from ownership record for ALL scenarios
      setForm(prev => ({
        ...prev,
        firstName: data.first_name || '',
        lastName:  data.last_name  || '',
        phone:     data.phone      || '',
      }));
      const eu = data.existing_user;
      if (eu) {
        setForm(prev => ({
          ...prev,
          firstName:  eu.first_name  || '',
          lastName:   eu.last_name   || '',
          phone:      eu.phone       || '',
          occupation: eu.occupation  || '',
          street1:    eu.street1     || '',
          street2:    eu.street2     || '',
          city:       eu.city        || '',
          state:      eu.state       || '',
          zipCode:    eu.zip_code    || '',
          country:    eu.country     || 'US',
        }));
        setExistingUser(eu);
      }
    }
  }, [token]);


  if (loadingInvite) {
    return (
      <SmallCard>
        <div style={S.loading} role="status">
          <i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" /> Verifying your invite link…
        </div>
      </SmallCard>
    );
  }

  if (errorType) return <ErrorScreen type={errorType} invite={invite} />;

  const cfg        = SCENARIO_CONFIG[scenario] || SCENARIO_CONFIG.NEW_USER;
  const isNew      = scenario === 'NEW_USER';
  const isPending  = scenario === 'PENDING_LANDLORD';
  const doneStep   = cfg.stepperSteps.length; // last step index

  async function handleStep1Submit() {
    // Test mode: no validation, nothing sent — go straight to the next screen
    if (bypass('BYPASS_VERIFY_OWNERSHIP')) {
      setUserName(form.firstName.trim() || existingUser?.first_name || '');
      setStep(cfg.requiresOtp ? 2 : doneStep);
      return;
    }
    const e = {};
    if (!form.firstName.trim()) e.firstName = 'Required';
    if (!form.lastName.trim())  e.lastName  = 'Required';
    if (!form.phone.trim())     e.phone     = 'Required';
    if (isNew) {
      if (!form.password)                    e.password        = 'Required';
      else if (form.password.length < 8)     e.password        = 'Min 8 characters';
      if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';
    }
    // Required ownership-verification documents must actually be attached
    // before submitting. Previously `is_required` only changed the label
    // text ("Required" vs "Optional") and never blocked submission, and
    // the selected files were never even sent to the backend (see the
    // FormData switch below) — so this step was effectively a no-op.
    // Doc ids 1 (Government ID) and 3 (Property Ownership Proof) are the
    // two is_required:true rows defined below; doc 2 (Passport) stays
    // optional.
    if (!docFiles[1]) e.doc1 = 'Required';
    if (!docFiles[3]) e.doc3 = 'Required';
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setSubmitting(true);
    setApiError('');

    try {
      // Switched from a JSON body to multipart FormData so the documents
      // selected via DocRow (previously captured into docFiles state but
      // never actually sent anywhere — Session 52 investigation) are
      // included in the request the backend can now save. Text fields
      // work the same way through FormData; the browser sets the correct
      // multipart Content-Type/boundary itself, so the old explicit JSON
      // header is removed.
      const body = new FormData();
      body.append('token', token);
      // Only send editable fields — locked fields come from existing user on backend
      if (isNew) {
        body.append('first_name', form.firstName.trim());
        body.append('last_name',  form.lastName.trim());
        body.append('phone',      form.phone.trim());
        body.append('password',   form.password);
      }
      if (!isPending) {
        // PENDING_LANDLORD — don't send any profile fields, docs only
        body.append('occupation', form.occupation.trim());
        body.append('street1',    form.street1.trim());
        body.append('street2',    form.street2.trim());
        body.append('city',       form.city.trim());
        body.append('state',      form.state.trim());
        body.append('zip_code',   form.zipCode.trim());
        body.append('country',   form.country.trim());
      }
      if (docFiles[1]) body.append('id_document_1', docFiles[1]);
      if (docFiles[2]) body.append('id_document_2', docFiles[2]);
      if (docFiles[3]) body.append('id_document_3', docFiles[3]);

      const res  = await fetch(`${API}/invites/accept/`, {
        method: 'POST',
        body,
      });
      const data = await res.json();
      if (!res.ok) { setApiError(data.message || 'Something went wrong. Please try again.'); return; }

      setUserName(form.firstName.trim() || existingUser?.first_name || '');

      if (data.requires_otp) {
        setStep(2);
      } else {
        // Fix: this page previously wrote the invite recipient's JWT into
        // the SAME localStorage keys ('access_token'/'refresh_token') the
        // main app's AuthContext reads from. localStorage is shared across
        // every tab on the same origin, so completing this public,
        // unauthenticated flow in one tab silently hijacked whatever
        // session was logged in on every OTHER open tab (e.g. a PM mid-
        // session got silently switched to the invited owner's account —
        // reported and confirmed, Session 52). This page never actually
        // uses those tokens for anything afterward — Step3UnderReview below
        // just renders a static confirmation from data it already has —
        // so they were serving no purpose here and are no longer stored.
        setStep(doneStep);
      }
    } catch {
      setApiError('Unable to connect. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOtpSubmit() {
    if (bypass('BYPASS_VERIFY_OWNERSHIP')) { setStep(doneStep); return; }   // test mode: no code needed, nothing sent
    if (otp.length < 6) { setOtpError('Please enter the full 6-digit code.'); return; }
    setOtpError('');
    setVerifying(true);
    try {
      const res  = await fetch(`${API}/auth/verify-otp/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: invite.owner_email, code: otp, otp_type: 'EMAIL' }),
      });
      const data = await res.json();
      if (!res.ok) { setOtpError(data.detail || data.message || 'Incorrect code. Please try again.'); return; }
      // Fix: same cross-tab session-hijack issue as handleStep1Submit above —
      // writing these tokens into the shared localStorage keys silently
      // logged every other open tab in as this invite recipient. Not needed:
      // this page only shows a static confirmation after this point.
      setStep(doneStep);
    } catch {
      setOtpError('Unable to connect. Please try again.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (bypass('BYPASS_VERIFY_OWNERSHIP')) { setOtp(''); setOtpError(''); return; }   // test mode: nothing sent
    setResending(true);
    try {
      await fetch(`${API}/invites/accept/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, first_name: form.firstName, last_name: form.lastName, phone: form.phone, password: form.password }),
      });
    } finally { setResending(false); setOtp(''); setOtpError(''); }
  }

  const set = field => e => {
    setForm(p => ({ ...p, [field]: e.target.value }));
    if (errors[field]) setErrors(p => ({ ...p, [field]: '' }));
  };

  const invalid  = (field) => (errors[field] ? FIELD2.invalid : undefined);
  const eye      = (shown, toggle) => ({ icon: shown ? 'ti-eye-off' : 'ti-eye', label: shown ? 'Hide password' : 'Show password', onClick: toggle });
  const optional = (label) => `${label} (optional)`;
  const otpShort = otp.length < 6 && !bypass('BYPASS_VERIFY_OWNERSHIP');   // test mode: button always usable

  return (
    <div style={S.page}>
      <ImageBackdrop image={backdropArt} />
      <div style={S.card}>

        {/* ── SIDE COLUMN — the app's navy sidebar ── */}
        <aside style={S.side} className="un2-hide-md">
          <div style={S.brand}>
            <img src={brandLogo} alt="" aria-hidden="true" style={UI2.sidebarBrand.mark} />
            <div>
              <div style={UI2.sidebarBrand.name}>UrbanNest</div>
              <div style={UI2.sidebarBrand.sub}>Platform</div>
            </div>
          </div>

          <div style={S.sideBody}>
            {/* Invite card */}
            {invite && (
              <div style={S.invite}>
                <span style={S.invEye}>Your invite</span>
                <div style={S.invText}>
                  <span style={S.invName}>{invite.property_name}</span>
                  {invite.unit_number && <span style={S.invMeta}>Unit {invite.unit_number}</span>}
                  <span style={S.invMeta}>{invite.property_address}</span>
                </div>
                <div style={S.invTags}>
                  {[invite.ownership_role?.replace(/_/g, ' ').toLowerCase(), invite.equity_pct ? `${invite.equity_pct}% equity` : null].filter(Boolean).map(tag => (
                    <span key={tag} style={S.invTag}>{tag}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Trust points */}
            <div style={S.trust}>
              {TRUST.map(({ icon, label, sub }) => (
                <div key={label} style={AUTH.perk}>
                  <span style={AUTH.perkIcon}><i className={`ti ${icon}`} aria-hidden="true" /></span>
                  <span style={S.trustText}>
                    <span style={S.trustName}>{label}</span>
                    <span style={S.trustSub}>{sub}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Promo — the sidebar's building photo + frosted panel (UI2.sidebarPromo), holding the intro text */}
          <div style={S.promo}>
            <div style={S.promoImg} aria-hidden="true" />
            <div style={S.promoCopy}>
              <div style={UI2.sidebarPromo.glass} aria-hidden="true" />
              <h2 style={{ ...UI2.sidebarPromo.title, margin: 0 }}>Verify your ownership</h2>
              <p style={S.promoText}>Complete your registration to claim your ownership stake and access your Owner Portal once approved.</p>
              <p style={S.copy}>© 2026 UrbanNest. All rights reserved.</p>
            </div>
          </div>
        </aside>

        {/* ── MAIN — step bar + the app's page / form look ── */}
        <main style={S.main}>
          <div style={S.stepBar}>
            <Stepper current={step} steps={cfg.stepperSteps.map((label, i) => ({ n: i + 1, label }))} />
          </div>

          <div style={S.scroll} className="un2-scroll-thin">

            {/* ══ STEP 1 — Registration ══ */}
            {step === 1 && (
              <>
                <header style={S.head}>
                  <span style={S.badge(cfg.badgeTone)}>{cfg.badgeLabel}</span>
                  <h1 style={S.title}>{cfg.title}</h1>
                  <p style={S.lead}>{cfg.subtitle(invite?.property_name)}</p>
                </header>

                {/* PENDING_LANDLORD info banner */}
                {isPending && (
                  <div style={S.note}>
                    <i className="ti ti-hourglass" style={S.noteIcon} aria-hidden="true" />
                    <span>
                      <span style={S.noteHead}>Landlord application under review</span>
                      Your profile details are locked while your application is pending PM approval. You can still upload ownership documents for this property.
                    </span>
                  </div>
                )}

                {apiError && (
                  <div style={UI2.errorBanner} role="alert">
                    <i className="ti ti-alert-circle" aria-hidden="true" /> {apiError}
                  </div>
                )}

                {/* ── Personal details ── */}
                <SectionCard title="Personal details" subtitle="Your name and contact details" pattern={false}>
                  <Grid layout="two" as="div" style={S.grid}>
                    <FormField label="First name"><ReadField value={form.firstName} /></FormField>
                    <FormField label="Last name"><ReadField value={form.lastName} /></FormField>

                    <FormField label="Email address" full>
                      <div style={S.field}>
                        <ReadField value={invite?.owner_email} icon="ti-lock" />
                        <span style={S.hint}>Pre-filled from your invite — cannot be changed</span>
                      </div>
                    </FormField>

                    <FormField label="Phone number *">
                      <div style={S.field}>
                        {cfg.phoneLocked
                          ? <ReadField value={form.phone} icon="ti-lock" />
                          : <IconField icon="ti-phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" aria-label="Phone number" style={invalid('phone')} />}
                        {errors.phone
                          ? <FieldError>{errors.phone}</FieldError>
                          : isNew && <span style={S.hint}>Include country code — used for OTP</span>}
                      </div>
                    </FormField>

                    <FormField label={optional('Occupation')}>
                      {cfg.occupationLocked
                        ? <ReadField value={form.occupation} icon="ti-lock" />
                        : <IconField icon="ti-briefcase" value={form.occupation} onChange={set('occupation')} placeholder="e.g. Architect, Developer, Investor" aria-label="Occupation" />}
                    </FormField>

                    {/* Password — NEW_USER only */}
                    {cfg.showPassword && (
                      <>
                        <FormField label="Password *">
                          <div style={S.field}>
                            <IconField icon="ti-lock" type={showPw ? 'text' : 'password'} value={form.password} onChange={set('password')} placeholder="Min 8 characters" autoComplete="new-password" aria-label="Password"
                              trailing={eye(showPw, () => setShowPw(p => !p))} style={invalid('password')} />
                            <PasswordMeter password={form.password} />
                            <FieldError>{errors.password}</FieldError>
                          </div>
                        </FormField>
                        <FormField label="Confirm password *">
                          <div style={S.field}>
                            <IconField icon="ti-lock" type={showCPw ? 'text' : 'password'} value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="Re-enter password" autoComplete="new-password" aria-label="Confirm password"
                              trailing={eye(showCPw, () => setShowCPw(p => !p))} style={invalid('confirmPassword')} />
                            <FieldError>{errors.confirmPassword}</FieldError>
                          </div>
                        </FormField>
                      </>
                    )}
                  </Grid>
                </SectionCard>

                {/* ── Residential address ── */}
                <SectionCard title="Residential address" subtitle={isPending ? 'Locked while your application is under review' : 'Where you currently live'} pattern={false}>
                  {isPending ? (
                    // PENDING_LANDLORD — all address fields locked
                    <Grid layout="two" as="div" style={S.grid}>
                      <FormField label="Street address 01" full><ReadField value={form.street1} /></FormField>
                      {form.street2 && <FormField label="Street address 02" full><ReadField value={form.street2} /></FormField>}
                      <FormField label="City"><ReadField value={form.city} /></FormField>
                      <FormField label="State"><ReadField value={form.state} /></FormField>
                      <FormField label="Zip code"><ReadField value={form.zipCode} /></FormField>
                      <FormField label="Country"><ReadField value={COUNTRIES.find(c => c.code === form.country)?.name || form.country} /></FormField>
                    </Grid>
                  ) : (
                    // All other scenarios — editable address
                    <Grid layout="two" as="div" style={S.grid}>
                      <FormField label="Street address 01 *" full>
                        <IconField icon="ti-map-pin" value={form.street1} onChange={set('street1')} placeholder="Property number, street name" aria-label="Street address 01" style={invalid('street1')} />
                      </FormField>
                      <FormField label={optional('Street address 02')} full>
                        <IconField value={form.street2} onChange={set('street2')} placeholder="Suite, floor, or apartment" aria-label="Street address 02" />
                      </FormField>
                      <FormField label="City *">
                        <IconField value={form.city} onChange={set('city')} placeholder="City" aria-label="City" style={invalid('city')} />
                      </FormField>
                      <FormField label="State *">
                        <IconField value={form.state} onChange={set('state')} placeholder="State" aria-label="State" style={invalid('state')} />
                      </FormField>
                      <FormField label="Zip code *">
                        <IconField value={form.zipCode} onChange={set('zipCode')} placeholder="000000" aria-label="Zip code" style={invalid('zipCode')} />
                      </FormField>
                      <FormField label="Country">
                        <SelectField label="Country" value={form.country} options={COUNTRY_OPTIONS}
                          onChange={v => setForm(p => ({ ...p, country: v }))} />
                      </FormField>
                    </Grid>
                  )}
                </SectionCard>

                {/* ── Ownership documents ── */}
                <SectionCard title="Ownership documents" pattern={false}
                  subtitle={isPending
                    ? 'Upload documents to verify your ownership of this specific property. Your existing profile will be used for this application.'
                    : 'Upload documents required by your property manager. Accepted: PDF, JPG, PNG · Max 10MB each.'}>
                  <div style={S.docs}>
                    {DOCS.map(doc => (
                      <DocRow
                        key={doc.id}
                        doc={doc}
                        file={docFiles[doc.id]}
                        onUpload={file => {
                          setDocFiles(p => ({ ...p, [doc.id]: file }));
                          const errKey = `doc${doc.id}`;
                          if (errors[errKey]) setErrors(p => ({ ...p, [errKey]: '' }));
                        }}
                        onRemove={() => setDocFiles(p => { const n = { ...p }; delete n[doc.id]; return n; })}
                      />
                    ))}

                    {(errors.doc1 || errors.doc3) && (
                      <div style={UI2.errorBanner} role="alert">
                        <i className="ti ti-alert-circle" aria-hidden="true" />
                        Government ID / Driving License and Property Ownership Proof are required to submit.
                      </div>
                    )}
                  </div>
                </SectionCard>

                {/* CTA */}
                <div style={S.foot}>
                  <button type="button" onClick={handleStep1Submit} disabled={submitting} className="un2-btn"
                    style={{ ...UI2.btn.brand, ...(submitting ? S.busy : {}) }}>
                    {submitting
                      ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" /> Submitting…</>
                      : <>{cfg.ctaLabel} <i className="ti ti-arrow-right" style={UI2.btnIcon} aria-hidden="true" /></>}
                  </button>
                </div>
              </>
            )}

            {/* ══ STEP 2 — OTP (NEW_USER only) ══ */}
            {step === 2 && isNew && (
              <>
                <header style={S.head}>
                  <h1 style={S.title}>Check your email</h1>
                  <p style={S.lead}>We sent a 6-digit verification code to <strong style={S.strong}>{invite?.owner_email}</strong></p>
                </header>

                <SectionCard title="Verification code" subtitle="Enter the 6-digit code from the email" pattern={false}>
                  <div style={S.otp}>
                    <OtpInput value={otp} onChange={v => { setOtp(v); if (otpError) setOtpError(''); }} invalid={!!otpError} />

                    {otpError && (
                      <div style={UI2.errorBanner} role="alert">
                        <i className="ti ti-alert-circle" aria-hidden="true" /> {otpError}
                      </div>
                    )}

                    <button type="button" onClick={handleOtpSubmit} disabled={verifying || otpShort} className="un2-btn"
                      title={otpShort ? 'Enter the full 6-digit code' : undefined}
                      style={{ ...UI2.btn.brand, ...(verifying ? S.busy : otpShort ? S.off : {}) }}>
                      {verifying
                        ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" /> Verifying…</>
                        : <><i className="ti ti-check" style={UI2.btnIcon} aria-hidden="true" /> Verify &amp; complete registration</>}
                    </button>

                    <div style={S.resend}>
                      Didn't receive it?
                      <TextLink arrow={false} onClick={resending ? undefined : handleResend}>{resending ? 'Sending…' : 'Resend code'}</TextLink>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard title="Registration summary" subtitle="What you're submitting" pattern={false}>
                  <KvRows rows={[
                    { label: 'Name',     value: `${form.firstName} ${form.lastName}` },
                    { label: 'Email',    value: invite?.owner_email },
                    { label: 'Property', value: invite?.property_name },
                    { label: 'Docs',     value: `${Object.keys(docFiles).length} uploaded` },
                  ]} />
                </SectionCard>

                <div style={S.footSplit}>
                  <button type="button" onClick={() => setStep(1)} className="un2-btn" style={UI2.btn.soft}>
                    <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back to registration
                  </button>
                </div>
              </>
            )}

            {/* ══ DONE SCREEN ══ */}
            {step === doneStep && <Step3UnderReview invite={invite} userName={userName} scenario={scenario} />}
          </div>
        </main>
      </div>
    </div>
  );
}
