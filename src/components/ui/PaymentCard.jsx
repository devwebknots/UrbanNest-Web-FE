import React from 'react';
import NavyGlow from './NavyGlow';
import { C2, ACCENT2, SH2, FS2, FW2, LH2, LS2, R2, SP2, SZ2, T2, UI2, pad } from '../../constants';

// ─── PaymentCard (Design System v2) ──────────────────────────────────────────
// Payment card visual: NavyGlow background · EMV chip + contactless · brand (Mastercard mark) · masked number · holder / expiry.
// Display only — shows at most the LAST 4 digits, never a full number or CVV. Single source for: PM Subscription & Billing
// (Active Payment Instrument) and Org PMS onboarding (Payment — live preview while typing).
//
//   <PaymentCard brand="Mastercard" last4="4242" holder="Jane Doe" expiry="08/28" />
//
// Props: brand (name; the mark shows for Mastercard, any other brand shows its name) · last4 · holder · expiry

const ON = C2.onDark;
const S = {
  card:     { borderRadius: R2.xl, boxShadow: SH2.dark, padding: pad(SP2.lg, SP2.xl), color: C2.white, position: 'relative', overflow: 'hidden' },
  body:     { ...UI2.stack(SP2.lg), position: 'relative' },
  top:      { ...UI2.rowBetween(SP2.md), alignItems: 'flex-start' },
  chipRow:  { ...UI2.row(SP2.sm), paddingTop: SP2.xs },
  brand:    { ...UI2.stack(SP2.xxs), alignItems: 'center' },
  brandName:{ fontSize: FS2.xs, fontWeight: FW2.semibold, color: C2.white },
  number:   { ...UI2.row(SP2.md), fontVariantNumeric: 'tabular-nums', lineHeight: LH2.none },
  dots:     { fontSize: FS2.md, letterSpacing: LS2.caps, color: ON.textSoft },
  last4:    { fontSize: FS2.xl, fontWeight: FW2.semibold, letterSpacing: LS2.wide },
  meta:     { ...UI2.rowBetween(SP2.md), alignItems: 'flex-end' },
  label:    { ...T2.eyebrow, color: ON.textMuted },
  value:    { fontSize: FS2.sm, fontWeight: FW2.semibold, marginTop: SP2.xxs, ...UI2.truncate },
};

// ── Payment card marks (pure SVG, C2 colours, no filters) ──
// EMV chip: metallic plate with the contact-pad lines (silver-blue — the app never uses gold / yellow)
function CardChip() {
  const id = React.useId().replace(/:/g, '');
  return (
    <svg width={SZ2.icon.md + SP2.xs} viewBox="0 0 36 28" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`chip-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C2.white} />
          <stop offset="0.5" stopColor={C2.chipBlue} />
          <stop offset="1" stopColor={C2.heroWaveBase} />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="35" height="27" rx="5" fill={`url(#chip-${id})`} />
      <path d="M0.5 9.5H11M0.5 18.5H11M25 9.5H35.5M25 18.5H35.5M11 0.5V27.5M25 0.5V27.5M11 14H25" stroke={C2.primary} strokeOpacity="0.35" strokeWidth="1" fill="none" />
      <rect x="11" y="6" width="14" height="16" rx="3" fill="none" stroke={C2.primary} strokeOpacity="0.35" strokeWidth="1" />
    </svg>
  );
}
// contactless waves
function Contactless() {
  return (
    <svg width={SZ2.icon.xs} viewBox="0 0 20 20" aria-hidden="true" style={{ display: 'block' }} fill="none" stroke={C2.white} strokeWidth="1.6" strokeLinecap="round">
      <path d="M5 6.5c1.6 2.2 1.6 4.8 0 7" opacity="0.6" />
      <path d="M9 4.5c2.6 3.4 2.6 7.6 0 11" opacity="0.8" />
      <path d="M13 2.5c3.6 4.6 3.6 10.4 0 15" />
    </svg>
  );
}
// Mastercard: two overlapping circles, the overlap a blend of both
function MastercardMark() {
  return (
    <svg width={SZ2.icon.lg + SP2.sm} viewBox="0 0 48 30" aria-hidden="true" style={{ display: 'block' }}>
      <circle cx="15" cy="15" r="14" fill={C2.errorDark} />
      <circle cx="33" cy="15" r="14" fill={ACCENT2.rose.fg} />
      <path d="M24 4.3a14 14 0 0 1 0 21.4a14 14 0 0 1 0-21.4z" fill={ACCENT2.rose.fg} opacity="0.55" />
      <path d="M24 4.3a14 14 0 0 1 0 21.4a14 14 0 0 1 0-21.4z" fill={C2.errorDark} opacity="0.45" />
    </svg>
  );
}

export default function PaymentCard({ brand, last4, holder, expiry }) {
  return (
    <div style={S.card}>
      <NavyGlow />
      <div style={S.body}>
        <div style={S.top}>
          <span style={S.chipRow}><CardChip /><Contactless /></span>
          <span style={S.brand}>
            {/^mastercard$/i.test(brand || '') && <MastercardMark />}
            {brand && <span style={S.brandName}>{brand}</span>}
          </span>
        </div>
        <div style={S.number}>
          <span style={S.dots}>••••</span><span style={S.dots}>••••</span><span style={S.dots}>••••</span>
          {last4 ? <span style={S.last4}>{last4}</span> : <span style={S.dots}>••••</span>}
        </div>
        <div style={S.meta}>
          <div style={UI2.minWidth0}><div style={S.label}>Card holder</div><div style={S.value}>{(holder || '—').toUpperCase()}</div></div>
          <div style={{ textAlign: 'right' }}><div style={S.label}>Expires</div><div style={S.value}>{expiry || '—'}</div></div>
        </div>
      </div>
    </div>
  );
}
