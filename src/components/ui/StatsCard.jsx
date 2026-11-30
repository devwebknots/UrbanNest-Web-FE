import React from 'react';
import { C2, TONES2, FS2, FW2, LH2, R2, SP2, SZ2, T2, UI2, pad } from '../../constants';

// ─── StatsCard (Design System v2) ────────────────────────────────────────────
// Page-header stats in ONE white card (design Downloads/6075650184646956507.jpg): white → lightest-blue wash + one smooth
// light-blue swoosh rising into the bottom-right corner · equal columns split by hairlines · rounded-SQUARE tinted icon
// box · sentence-case label (12 Medium grey) · value (20 · 400, T2.kpiValue) · optional grey note line.
// Single source for PM Services and PM Transactions — never copy its styles. (HeroStats = the open, boxless stats row.)
//
//   <StatsCard ariaLabel="Services summary" stats={[{ icon: 'ti-stack-2', tone: TONES2.primary, label: 'In Plan', value: 3 }]} />
//
// Props: stats [{ icon, tone (TONES2 / accentTone), label, value (node), note (node, optional), action (node beside the value, optional) }] ·
//        ariaLabel · fit (card only as wide as its stats — use it for 3 or fewer; default = full width, equal columns)

const S = {
  card:  { ...UI2.card, background: `linear-gradient(90deg, ${C2.white} 0%, ${C2.primaryWash} 55%, ${C2.primaryTint} 100%)`,
           borderRadius: R2.panel,   // 10 (user 2026-11-27)
           position: 'relative', overflow: 'hidden', padding: pad(SP2.lg, SP2.xl) },
  swoosh:{ position: 'absolute', right: 0, bottom: 0, width: '45%', height: '100%', pointerEvents: 'none' },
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
  const id = React.useId().replace(/:/g, '');
  if (!stats.length) return null;
  return (
    <div style={fit ? { ...S.card, ...S.fitCard } : S.card} aria-label={ariaLabel}>
      {/* the design's corner swoosh: one smooth curve from the bottom edge up to ~60% on the right edge */}
      <svg style={S.swoosh} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`un2-swoosh-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={C2.chipBlue} stopOpacity="0" />
            <stop offset="100%" stopColor={C2.chipBlue} stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d="M0,100 C45,92 75,70 100,40 L100,100 Z" fill={`url(#un2-swoosh-${id})`} />
      </svg>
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
