import React from 'react';
import { C2, FS2, FW2, R2, SP2, UI2, pad } from '../../constants';
import StatsSwoosh from './StatsSwoosh';

// ─── StatsLine (Design System v2) ────────────────────────────────────────────
// Page-header stats as ONE slim strip on the StatsCard surface (wash + corner curve) (user's pick "D", 2026-11-30): blue icon · label (12 Medium grey) · value
// (14 · 400) side by side, split by hairlines, optional action after them; only as wide as its content. The taller version = StatsCard.
//
//   <StatsLine ariaLabel="Billing summary" action={<TextLink>Manage</TextLink>}
//     stats={[{ icon: 'ti-coins', label: 'Total Paid This Month', value: '$352.00' }]} />
//
// Props: stats [{ icon, label, value (node) }] · action (node, after the last stat) · ariaLabel
// Responsive: dividers + wrapping = the HeroStats row class (un2-phero-stats).

const S = {
  card:  { ...UI2.statsWash, ...UI2.row(SP2.xxl), flexWrap: 'wrap', width: 'fit-content', maxWidth: '100%', boxSizing: 'border-box', borderRadius: R2.lg, padding: pad(SP2.md, SP2.lg) },
  item:  (first, last) => ({ ...UI2.row(SP2.sm), paddingTop: 0, paddingBottom: 0, paddingRight: last ? 0 : SP2.xxl, paddingLeft: first ? 0 : SP2.xxl, flexWrap: 'wrap' }),
  above: { position: 'relative' },   // content over the swoosh
  icon:  { fontSize: FS2.lg, color: C2.primary, flexShrink: 0 },
  label: { ...UI2.text.label, fontWeight: FW2.medium, whiteSpace: 'nowrap' },   // = StatsCard label
  value: { ...UI2.text.rowTitleLg, color: C2.navyDeep, whiteSpace: 'nowrap' },
};

export default function StatsLine({ stats = [], action, ariaLabel }) {
  if (!stats.length) return null;
  return (
    <div style={S.card} aria-label={ariaLabel}>
      <StatsSwoosh />
      <div className="un2-phero-stats" style={S.above}>
        {stats.map((s, i) => (
          <div key={s.label} style={S.item(i === 0, i === stats.length - 1)}>
            <i className={`ti ${s.icon}`} style={S.icon} aria-hidden="true" />
            <span style={S.label}>{s.label}</span>
            <span style={S.value}>{s.value}</span>
          </div>
        ))}
      </div>
      {action && <div style={S.above}>{action}</div>}
    </div>
  );
}
