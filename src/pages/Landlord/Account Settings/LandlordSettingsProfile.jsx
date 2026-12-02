// LandlordSettingsProfile.jsx — Landlord Settings → My Profile body (Design System v2)
// Same layout + content as the v1 tab (Personal Information · Account Persona · Permanent Address │ Security & Credentials ·
// Preferences), in two rows of <Grid layout="mainSide"> so paired cards share a height. Every card is the standard
// SectionCard (section title · subtitle · hairline · corner pattern); inside: FormField caps labels, ReadField / FIELD2
// boxes, ListRow rows, soft + brand buttons and the PM My Profile photo + form footer. Data + the save call stay in
// LandlordSettingsPage (props only).

import React from 'react';
import { Grid } from '../../../components/layout';
import { SectionCard, FormField, ReadField, ListRow, FIELD2 } from '../../../components/ui';
import { C2, TONES2, SH2, FW2, SP2, SZ2, R2, LAYOUT2, UI2 } from '../../../constants';
import { WZ } from '../Listing/listingWizardV2';   // shared v2 hint style (same as PM My Profile)
// TEMP SAMPLE profile picture (UI preview only) — local placeholder headshot, same set as PM Approvals (assets/avatars).
// The real photo from the API (landlord.profile_photo_url) always wins; remove SAMPLE_PHOTO once real photos are uploaded.
import SAMPLE_PHOTO from '../../../assets/avatars/sample-women-44.jpg';

// Registry verification → status word + dot (no green / no amber in v2: verified = primary blue, pending = violet)
const VERIFY_TONE = { green: TONES2.primary, amber: TONES2.purple, red: TONES2.error, muted: TONES2.neutral };

const S = {
  col:       { ...UI2.stack(LAYOUT2.gridGap), minWidth: 0 },
  // cards = the standard SectionCard (UI2.card · CardHeader: section title · subtitle · hairline · corner CardPattern).
  // Flex column so a card stretched to its row's height hands the extra space to its body (body flex: 1).
  secCard:     { display: 'flex', flexDirection: 'column' },
  secCardFill: { display: 'flex', flexDirection: 'column', flex: 1 },   // last card of a stacked column fills the row height
  body:        { ...UI2.stack(SP2.xl), flex: 1 },
  bodyEven:    { ...UI2.stack(SP2.xl), flex: 1, justifyContent: 'space-between' },   // extra row height split evenly between its blocks
  sample:    UI2.tag(TONES2.neutral),
  verified:  UI2.tag(TONES2.primary),
  btnIcon:   UI2.btnIcon,
  notWired:  { cursor: 'not-allowed' },                                    // full look, tooltip explains (no fade)
  // profile photo — PM My Profile round preview + buttons + hint
  photoRow:  UI2.row(SP2.lg),
  photo:     { ...UI2.avatar(SZ2.profilePhoto, { soft: C2.chipBlue, fg: C2.navy }), boxShadow: SH2.avatarRing, overflow: 'hidden', flexShrink: 0 },
  photoImg:  { width: '100%', height: '100%', objectFit: 'cover' },
  photoActs: { ...UI2.row(SP2.md), flexWrap: 'wrap' },
  removeBtn: { ...UI2.btn.link, color: C2.errorDark, cursor: 'not-allowed' },
  // footer — PM My Profile form footer (hairline · note left · soft + brand right)
  footEnd:   { ...UI2.stepForm.foot, marginTop: 'auto' },                  // paired cards share a row height → footer sits at the card bottom
  footActs:  UI2.stepForm.footActs,
  saveMsg:   ok => ({ ...UI2.stepForm.footNote, color: ok ? C2.primary : C2.errorDark }),
  // account persona tiles (ChoiceTile look: selected = chipBlueHover + navy, others grey tint)
  personas:  { gap: SP2.sm },                                              // <Grid layout="three">, tighter gap
  persona:   on => ({ ...UI2.row(SP2.sm), ...UI2.compact, minWidth: 0, borderRadius: R2.lg, cursor: 'not-allowed',
                      background: on ? C2.chipBlueHover : C2.background, color: on ? C2.navy : C2.textSecondary }),
  personaLbl:{ flex: 1, minWidth: 0, ...UI2.truncate, fontWeight: FW2.medium },
  personaIco:on => ({ ...UI2.compactIcon, color: on ? C2.navy : C2.primary, flexShrink: 0 }),
  active:    { ...UI2.tag(TONES2.primary), flexShrink: 0 },
  // copy button inside the read-only identifier box
  copyBtn:   { ...FIELD2.iconSlot('right'), cursor: 'pointer' },
  statusBox: { display: 'flex', alignItems: 'center', minHeight: SZ2.field },
  // security rows = ListRow · leading = standard square tinted icon box (Dashboard lists) · extra-small soft button
  secRow:    { alignItems: 'flex-start' },                               // icon + button line up with the row title, not the text block's middle
  secIcon:   { ...UI2.iconBox(SZ2.icon.md, TONES2.primary), flexShrink: 0 },
  secBtn:    { ...UI2.btn.soft, ...UI2.btnXs, cursor: 'not-allowed' },   // standard extra-small button (dense rows)
  // sample session — primary tonePanel (tint only); brand button (soft would vanish on the blue tint, white not on light)
  session:   { ...UI2.tonePanel(TONES2.primary), ...UI2.stack(SP2.md) },
  sessTag:   { ...UI2.capsLabel, ...UI2.row(SP2.xs) },
  sessBtn:   { ...UI2.btn.brand, width: '100%', cursor: 'not-allowed' },
};


const SampleTag = () => <span style={S.sample}>Sample</span>;

export default function LandlordSettingsProfile({
  profileSource, profileDraft, setProfileDraft, profileDirty, profileSaving, profileSaveMsg,
  onDiscard, onSave, landlordAddress, verifyMeta,
}) {
  const field = key => ({
    className: 'un2-focus-ring', type: 'text', style: FIELD2.input, value: profileDraft[key],
    onChange: e => setProfileDraft(d => ({ ...d, [key]: e.target.value })),
  });
  const verify = verifyMeta(profileSource.registrationStatus);
  const verifyTone = VERIFY_TONE[verify.tone] || TONES2.neutral;
  const saveOff = !profileDirty || profileSaving;
  const addr = landlordAddress;

  return (
    <div style={S.col}>
    {/* ── Row 1: Personal Information │ Security & Credentials (same height) ── */}
    <Grid layout="mainSide" as="div">
        {/* Personal Information */}
        <SectionCard as="section" title="Personal Information"
            subtitle="Update your primary identity and contact details." style={S.secCard}>
          <div style={S.body}>

          <div style={S.photoRow}>
            <div style={S.photo}>
              {/* real photo from the API, else the temporary sample headshot (initials fallback restored once SAMPLE_PHOTO is removed) */}
              <img src={profileSource.photoUrl || SAMPLE_PHOTO} alt="" style={S.photoImg} />
            </div>
            <div style={UI2.stack(SP2.xs)}>
              <div style={S.photoActs}>
                <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...S.notWired }} disabled title="Avatar upload isn't wired up yet">
                  <i className="ti ti-cloud-upload" style={S.btnIcon} aria-hidden="true" />Change Avatar
                </button>
                <button type="button" style={S.removeBtn} disabled title="Avatar upload isn't wired up yet">Remove photo</button>
              </div>
              <span style={WZ.hint}>Accepted files: PNG, JPG, or WEBP up to 5MB. 400x400px recommended.</span>
            </div>
          </div>

          <div style={UI2.divider} />

          <div style={FIELD2.grid}>
            <FormField label="First Name"><input {...field('firstName')} /></FormField>
            <FormField label="Last Name"><input {...field('lastName')} /></FormField>
            <FormField label="Email Address" action={<span style={S.verified}>✓ Verified Internal</span>}>
              <div title="Sign-in email changes aren't available from this form yet"><ReadField value={profileSource.email} /></div>
            </FormField>
            <FormField label="Phone Number"><input {...field('phone')} /></FormField>
          </div>

          <div style={S.footEnd}>
            {profileSaveMsg ? <span style={S.saveMsg(profileSaveMsg.ok)}>{profileSaveMsg.text}</span> : <span />}
            <div style={S.footActs}>
              <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...(saveOff ? S.notWired : {}) }}
                onClick={onDiscard} disabled={saveOff} title={!profileDirty ? 'No changes to discard' : undefined}>
                Discard
              </button>
              <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(profileSaving ? UI2.btnOff : saveOff ? S.notWired : {}) }}
                onClick={onSave} disabled={saveOff} title={!profileDirty ? 'No changes to save' : undefined}>
                {profileSaving
                  ? <><i className="ti ti-loader-2 un2-spin" style={S.btnIcon} aria-hidden="true" />Saving…</>
                  : <><i className="ti ti-device-floppy" style={S.btnIcon} aria-hidden="true" />Save Changes</>}
              </button>
            </div>
          </div>
          </div>
        </SectionCard>

        {/* Security & Credentials — sample, every action not wired */}
        <SectionCard as="section" title="Security & Credentials"
            subtitle="Authentication standards compliant with Institutional SOC-2 property protocols." action={<SampleTag />} style={S.secCard}>
          <div style={S.bodyEven}>

          {/* standard ListRow rows (icon box · rowTitle + meta · action), hairline between them */}
          <div>
            <ListRow wrap style={S.secRow}
              leading={<span style={S.secIcon} aria-hidden="true"><i className="ti ti-key" /></span>}
              title="Password" meta="Not tracked yet"
              trailing={<button type="button" className="un2-btn" style={S.secBtn} disabled title="Password management isn't wired up yet">Update Password</button>} />
            <ListRow wrap style={S.secRow}
              leading={<span style={S.secIcon} aria-hidden="true"><i className="ti ti-shield-lock" /></span>}
              title="Two-Factor (2FA)" meta="Not available yet"
              trailing={<button type="button" className="un2-btn" style={S.secBtn} disabled title="2FA isn't wired up yet">Manage</button>} />
          </div>

          {/* sample session — light tinted inner panel (boxes inside a card: tint only, no border / shadow) */}
          <div style={S.session}>
            <span style={S.sessTag}><i className="ti ti-device-laptop" aria-hidden="true" />Sample Session</span>
            <div style={UI2.stack(SP2.xxs)}>
              <span style={UI2.text.titleLg}>Chrome on this device</span>
              <span style={UI2.text.meta}>Session/device tracking isn't built yet — this card is illustrative only.</span>
            </div>
            <button type="button" className="un2-btn" style={S.sessBtn} disabled title="Session management isn't wired up yet">Terminate All Other Sessions</button>
          </div>
          </div>
        </SectionCard>
    </Grid>

    {/* ── Row 2: Account Persona + Permanent Address │ Preferences (same height) ── */}
    <Grid layout="mainSide" as="div">
      <div style={S.col}>
        {/* Account Persona */}
        <SectionCard as="section" title="Account Persona"
            subtitle="This portal's persona is fixed — Landlord accounts don't switch between tiers here." style={S.secCard}>
          <div style={S.body}>

          <Grid layout="three" as="div" style={S.personas}>
            <div style={S.persona(true)}>
              <i className="ti ti-home" style={S.personaIco(true)} aria-hidden="true" />
              <span style={S.personaLbl}>Landlord</span>
              <span style={S.active}>Active</span>
            </div>
            <div style={S.persona(false)} title="Not available from the Landlord portal">
              <i className="ti ti-user" style={S.personaIco(false)} aria-hidden="true" />
              <span style={S.personaLbl}>Independent PM</span>
              <i className="ti ti-lock" aria-hidden="true" />
            </div>
            <div style={S.persona(false)} title="Switching portals isn't available from here yet">
              <i className="ti ti-building" style={S.personaIco(false)} aria-hidden="true" />
              <span style={S.personaLbl}>Organizational PM</span>
              <i className="ti ti-external-link" aria-hidden="true" />
            </div>
          </Grid>

          <div style={FIELD2.grid}>
            <FormField label="Account Identifier">
              <div style={FIELD2.iconWrap}>
                <ReadField value={profileSource.accountNumber || '—'} />
                {profileSource.accountNumber && (
                  <button type="button" style={S.copyBtn} title="Copy account identifier" aria-label="Copy account identifier"
                    onClick={() => navigator.clipboard && navigator.clipboard.writeText(profileSource.accountNumber)}>
                    <i className="ti ti-copy" aria-hidden="true" />
                  </button>
                )}
              </div>
            </FormField>
            <FormField label="Registry Verification">
              <div style={S.statusBox}>
                <span style={UI2.statusPill(verifyTone)}>
                  <span style={UI2.statusDot(verifyTone)} aria-hidden="true" />{verify.label}
                </span>
              </div>
            </FormField>
          </div>
          </div>
        </SectionCard>

        {/* Permanent Address — display only */}
        <SectionCard as="section" title="Permanent Address"
            subtitle="Your real, on-file address — the same one used for Commercial Entity Information under Subscription & Billing." style={S.secCardFill}>
          <div style={S.body}>
          {addr ? (
            <div style={FIELD2.grid}>
              <FormField label="Street Address"><ReadField value={[addr.street_address_1, addr.street_address_2].filter(Boolean).join(', ') || '—'} /></FormField>
              <FormField label="Landmark"><ReadField value={addr.landmark || '—'} /></FormField>
              <FormField label="City / State"><ReadField value={[addr.city, addr.state].filter(Boolean).join(', ') || '—'} /></FormField>
              <FormField label="ZIP / Country"><ReadField value={[addr.zip_code, addr.country].filter(Boolean).join(', ') || '—'} /></FormField>
            </div>
          ) : (
            <div style={UI2.emptyInline}>No address on file yet.</div>
          )}
          </div>
        </SectionCard>
      </div>

        {/* Preferences — sample, read-only dropdowns */}
        <SectionCard as="section" title="Preferences"
            subtitle="Display and formatting preferences for this account." action={<SampleTag />} style={S.secCard}>
          <div style={S.body}>
          <div style={UI2.stack(SP2.lg)}>
            <FormField label="Language"><ReadField value="English" icon="ti-chevron-down" /></FormField>
            <FormField label="Time Zone"><ReadField value="America/Chicago" icon="ti-chevron-down" /></FormField>
            <FormField label="Date Format"><ReadField value="MM/DD/YYYY" icon="ti-chevron-down" /></FormField>
            <FormField label="Currency"><ReadField value="USD" icon="ti-chevron-down" /></FormField>
          </div>
          </div>
        </SectionCard>
    </Grid>
    </div>
  );
}
