// src/pages/Landlord/Listing/listingPublishV2.jsx
//
// VERSION 2 cards of the wizard's "Publish" step (Design System v2) — ONE copy, used by the Landlord Create Listing
// Step 4 and the PM Portal Multi-Unit Step 4. Look only: all data, checks and handlers come from the page.
//
//   EditLink · PreviewCard (marketplace card) · Item (icon · label … value) · DistributionCard ·
//   ComplianceCard (checks: { ok, title, sub, extra?, onFix? }) · TotalDue (footer, left side)

import React from 'react';
import { SectionCard, TextLink } from '../../../components/ui';
import { C2, TONES2, FS2, FW2, SP2, SZ2, R2, SH2, T2, UI2 } from '../../../constants';
import { WZ } from './listingWizardV2';
import photoPlaceholder from '../../../assets/landlord/unit-placeholder.jpg';

export const PUBLISH_S = {
  // multi-unit Step 4 — "Fix now" links for units that are not ready
  fixUnits: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: SP2.lg, rowGap: SP2.sm, marginTop: SP2.sm, paddingBottom: SP2.xxs },
  // "published" pop-up — the listing row inside it
  doneItem:  { ...UI2.tintRow, marginBottom: SP2.sm },
  doneThumb: { width: SZ2.icon.lg + SP2.md, height: SZ2.icon.lg + SP2.md, borderRadius: R2.lg, objectFit: 'cover', flexShrink: 0 },
  doneText:  { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  doneName:  { ...UI2.text.rowTitle, ...UI2.truncate },
  doneSub:   { ...UI2.text.meta, ...UI2.truncate },
  edit:      { ...UI2.btn.link },
  // Listing Preview — preview card │ summary items
  preview:   { alignItems: 'start' },                  // <Grid wideRight>: preview card │ summary items
  pCard:     { overflow: 'hidden', borderRadius: R2.xl, background: C2.white, boxShadow: SH2.card },
  pPhoto:    { position: 'relative', aspectRatio: `${SZ2.thumb.w} / ${SZ2.thumb.h}`, background: C2.surfaceMuted, backgroundSize: 'cover', backgroundPosition: 'center' },
  pBadge:    { ...UI2.pill(TONES2.primary, { solid: true }), position: 'absolute', top: SP2.sm, left: SP2.sm },
  pBody:     { padding: SP2.lg },
  pPrice:    { ...UI2.text.stat },
  pSuffix:   { ...UI2.text.label, marginLeft: SP2.xs },
  pTitle:    { ...UI2.text.titleLg, marginTop: SP2.xs },
  pAddr:     { ...UI2.row(SP2.xs), alignItems: 'flex-start', ...UI2.text.label, marginTop: SP2.sm },
  // bed · bath · sq ft ALWAYS on one row (also on phones), nothing clipped: text + gaps scale with the CARD's width
  // (container query units — the card is a un2-cq container): 13px when there's room, down to 10px on a narrow card
  pMeta:     { ...UI2.row(`clamp(${SP2.xs}px, 3cqi, ${SP2.md}px)`), flexWrap: 'nowrap', minWidth: 0, marginTop: SP2.md, paddingTop: SP2.md, borderTop: `${SZ2.hairline}px solid ${C2.divider}`, fontSize: `clamp(${FS2.xxs}px, 4.6cqi, ${FS2.base}px)`, color: C2.textPrimary },
  pMetaItem: { ...UI2.row(SP2.xs), flexShrink: 0, whiteSpace: 'nowrap' },
  pMetaIcon: { color: C2.textSecondary, fontSize: '1.1em', flexShrink: 0 },   // scales with the row text
  // summary item: icon · label … value
  items:     { columnGap: SP2.xl, rowGap: 0 },
  item:      { ...UI2.row(SP2.sm), justifyContent: 'space-between', padding: `${SP2.md}px 0`, borderBottom: `${SZ2.hairline}px solid ${C2.divider}`, minWidth: 0 },
  itemL:     { ...UI2.row(SP2.sm), ...UI2.text.label, fontSize: FS2.base, minWidth: 0 },
  itemIcon:  { fontSize: FS2.lg, color: C2.textSecondary, flexShrink: 0 },
  itemV:     (muted) => ({ fontSize: FS2.base, fontWeight: muted ? FW2.regular : FW2.medium, color: muted ? C2.textMuted : C2.textPrimary, textAlign: 'right', flexShrink: 0 }),
  // Distribution & Promotion rows
  kv:        (first) => ({ ...UI2.kvRow(first), fontSize: FS2.base }),
  kvVal:     { ...UI2.kvVal, fontSize: FS2.base },
  chips:     { display: 'flex', gap: SP2.xs, flexWrap: 'wrap', justifyContent: 'flex-end' },
  chip:      { ...UI2.pill(TONES2.primary) },
  chipNone:  { ...UI2.pill(TONES2.neutral) },
  // Compliance checks
  check:     (last) => ({ display: 'flex', alignItems: 'flex-start', gap: SP2.md, padding: `${SP2.md}px 0`, ...(last ? {} : { borderBottom: `${SZ2.hairline}px solid ${C2.divider}` }) }),
  // SOFT badge (pale tint + coloured glyph) — deliberately different from the stepper's solid ✓ circles:
  // passed = pale blue + blue ✓ · needs attention = pale red + red !
  checkIcon: (ok) => ({ ...UI2.iconBox(SZ2.icon.sm, ok ? TONES2.primary : TONES2.error, { round: true }), fontSize: FS2.md }),
  checkT:    (ok) => ({ ...UI2.text.title, color: ok ? C2.textPrimary : C2.errorDark }),
  // `tidy` (opt-in) spacing: compact even rows · title centred on its badge · description right under it
  tidyBody:  { paddingTop: SP2.xxs },
  tidyRow:   (last) => ({ padding: `${SP2.sm + SP2.xxs}px 0`, ...(last ? { paddingBottom: 0 } : {}) }),
  tidyHead:  { display: 'flex', alignItems: 'center', minHeight: SZ2.icon.sm },
  tidyDesc:  { marginTop: -SP2.xxs },
  // Footer — total due today
  total:     { ...UI2.row(SP2.lg) },
  totalLbl:  { ...UI2.capsLabel, display: 'block' },
  totalVal:  { ...T2.kpiValue },   // standard value figure — 20px · 400, same as the Step 3 promotion cost
};

const S = PUBLISH_S;

// Summary item — icon · label on the left, value on the right (muted when it's a "not set" placeholder).
// wrap = a long value may run onto more lines; full = span both columns.
export function Item({ icon, label, value, muted = false, wrap = false, full = false }) {
  return (
    <div style={full ? { ...S.item, gridColumn: '1 / -1' } : S.item}>
      <span style={full ? { ...S.itemL, flexShrink: 0 } : S.itemL}><i className={`ti ${icon}`} style={S.itemIcon} aria-hidden="true" /><span style={UI2.truncate}>{label}</span></span>
      <span style={wrap ? { ...S.itemV(muted), flexShrink: 1, minWidth: 0 } : S.itemV(muted)}>{value}</span>
    </div>
  );
}

export function EditLink({ onClick }) {
  return (
    <button type="button" style={S.edit} onClick={onClick}>
      <i className="ti ti-pencil" style={UI2.btnIcon} aria-hidden="true" /> Edit
    </button>
  );
}

// marketplace card: photo · price · title · address · meta row ([{ icon, text }])
export function PreviewCard({ cover, badge, price, suffix, title, addressLines = [], meta = [] }) {
  const lines = addressLines.filter(Boolean);
  return (
    <div className="un2-cq" style={S.pCard}>
      <div style={{ ...S.pPhoto, backgroundImage: `url(${cover || photoPlaceholder})` }}>
        {badge && <span style={S.pBadge}>{badge}</span>}
      </div>
      <div style={S.pBody}>
        <div>
          <span style={S.pPrice}>{price}</span>
          {suffix && <span style={S.pSuffix}>{suffix}</span>}
        </div>
        <div style={S.pTitle}>{title}</div>
        <div style={S.pAddr}>
          <i className="ti ti-map-pin" style={S.pMetaIcon} aria-hidden="true" />
          <span>
            {lines.map(l => <span key={l} style={{ display: 'block' }}>{l}</span>)}
            {lines.length === 0 && '—'}
          </span>
        </div>
        <div style={S.pMeta}>
          {meta.map(m => <span key={m.icon} style={S.pMetaItem}><i className={`ti ${m.icon}`} style={S.pMetaIcon} aria-hidden="true" />{m.text}</span>)}
        </div>
      </div>
    </div>
  );
}

// Published To + label / value rows ([[label, value]]) · `standard` = the untouched detail rows (UI2.kvRow / UI2.kvVal),
// channels as a plain row value (not chips) · `subtitle` = the card's description line
export function DistributionCard({ channels, rows, action, subtitle, icons = false, standard = false }) {
  const row = standard ? UI2.kvRow : S.kv;
  const val = standard ? UI2.kvVal : S.kvVal;
  return (
    <SectionCard icon={icons ? 'ti-speakerphone' : undefined} title="Distribution & Promotion Summary" subtitle={subtitle} action={action} pattern={false}>
      <div style={WZ.body}>
        <div style={row(true)}>
          <span>Published To</span>
          {standard ? (
            <span style={val}>{channels.map(cs => cs.channel_detail?.name).join(', ') || 'None selected'}</span>
          ) : channels.length > 0 ? (
            <span style={S.chips}>
              {channels.map(cs => (
                <span key={cs.id} style={S.chip}><i className="ti ti-check" aria-hidden="true" />{cs.channel_detail?.name}</span>
              ))}
            </span>
          ) : (
            <span style={S.chipNone}>None selected</span>
          )}
        </div>
        {rows.map(([label, value]) => <div key={label} style={row(false)}><span>{label}</span><span style={val}>{value}</span></div>)}
      </div>
    </SectionCard>
  );
}

export function ComplianceCard({ checks, blocked, icons = false, tidy = false }) {
  const only = (style) => (tidy ? style : {});
  return (
    <SectionCard
      icon={icons ? 'ti-shield-check' : undefined}
      tone={blocked ? TONES2.error : TONES2.primary}
      title="Compliance & Validation"
      subtitle="All items must be resolved before this listing can go live"
      pattern={false}
      style={WZ.fill}
    >
      <div style={tidy ? S.tidyBody : WZ.body}>
        {checks.map((c, i) => (
          <div key={i} style={{ ...S.check(i === checks.length - 1), ...only(S.tidyRow(i === checks.length - 1)) }}>
            <span style={S.checkIcon(c.ok)}><i className={`ti ${c.ok ? 'ti-check' : 'ti-exclamation-mark'}`} aria-hidden="true" /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...S.checkT(c.ok), ...only(S.tidyHead) }}>{c.title}</div>
              {c.sub && <div style={{ ...WZ.hint, ...only(S.tidyDesc) }}>{c.sub}</div>}
              {c.extra}
            </div>
            {!c.ok && c.onFix && <span style={only(S.tidyHead)}><TextLink onClick={c.onFix}>Fix now</TextLink></span>}
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export function TotalDue({ value }) {
  return (
    <span style={S.total}>
      <span>
        <span style={S.totalLbl}>Total Due Today</span>
        <span style={S.totalVal}>{value}</span>
      </span>
    </span>
  );
}
