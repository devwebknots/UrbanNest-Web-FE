import React from 'react';
import { C2, TONES2, FS2, FW2, LH2, R2, SP2, SZ2, T2, UI2, pad } from '../../constants';
import StatsSwoosh from './StatsSwoosh';

// ─── StatsCard (Design System v2) ────────────────────────────────────────────
// Page-header stats in ONE white card (design Downloads/6075650184646956507.jpg): white → lightest-blue wash + one smooth
// light-blue swoosh rising into the bottom-right corner · equal columns split by hairlines · rounded-SQUARE tinted icon
// box · sentence-case label (12 Medium grey) · value (20 · 400, T2.kpiValue) · optional grey note line.
// No page uses it right now (Services · Transactions · Integrations use the slim StatsLine) — never copy its styles. (HeroStats = the open, boxless stats row.)
//
//   <StatsCard ariaLabel="Services summary" stats={[{ icon: 'ti-stack-2', tone: TONES2.primary, label: 'In Plan', value: 3 }]} />
//
// Props: stats [{ icon, tone (TONES2 / accentTone), label, value (node), note (node, optional), action (node beside the value, optional) }] ·
//        ariaLabel · fit (card only as wide as its stats — use it for 3 or fewer; default = full width, equal columns)

const S = {
  card:  { ...UI2.statsWash, borderRadius: R2.panel, padding: pad(SP2.lg, SP2.xl) },   // panel 10 (user 2026-11-27)
  row:   { position: 'relative', display: 'flex', alignItems: 'center' },
  item:  (first) => ({ ...UI2.row(SP2.md), flex: '1 1 0', minWidth: 0, paddingTop: 0, paddingBottom: 0, paddingRight: SP2.xl, paddingLeft: first ? 0 : SP2.xl,
                       ...(first ? {} : { borderLeft: `${SZ2.hairline}px solid ${C2.border}` }) }),
  // fit: card hugs its stats — natural column widths, no spare space after the last one
  fitCard: { width: 'fit-content', maxWidth: '100%' },
  fitItem: (last) => ({ flex: '0 1 auto', ...(last ? { paddingRight: 0 } : {}) }),
  valueRow: { ...UI2.row(SP2.md), alignItems: 'baseline', whiteSpace: 'nowrap' },
  icon:  (tone) => UI2.iconBox(SZ2.icon.lg, tone),   // rounded square (not round)
  body:  { ...UI2.stack(SP2.xxs), minWidth: 0 },
  label: { ...UI2.text.label, fontWeight: FW2.medium, ...UI2.truncate },
  value: T2.kpiValue,   // the standard 20 · 400 figure (user 2026-11-27)
  note:  { fontSize: FS2.xs, lineHeight: LH2.heading, color: C2.textMuted, marginTop: SP2.xxs },   // = HeroStats note
};

export default function StatsCard({ stats = [], ariaLabel, fit = false }) {
  if (!stats.length) return null;
  return (
    <div style={fit ? { ...S.card, ...S.fitCard } : S.card} aria-label={ariaLabel}>
      <StatsSwoosh />
      <div style={S.row}>
        {stats.map((s, i) => (
          <div key={s.label} style={fit ? { ...S.item(i === 0), ...S.fitItem(i === stats.length - 1) } : S.item(i === 0)}>
            <span style={S.icon(s.tone || TONES2.primary)} aria-hidden="true"><i className={`ti ${s.icon}`} /></span>
            <div style={S.body}>
              <span style={S.label}>{s.label}</span>
              {s.action
                ? <span style={S.valueRow}><span style={S.value}>{s.value}</span>{s.action}</span>
                : <span style={S.value}>{s.value}</span>}
              {s.note && <div style={S.note}>{s.note}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
