import React, { useId } from 'react';
import { C2, SZ2 } from '../../constants';

// ─── BankHeroArt (Design System v2) ──────────────────────────────────────────
// Flat 2D bank building for a page header on the light-blue wave backdrop (PM Bank Accounts — user 2026-12-01: no 3D):
// front view only — blue roof with a white medallion, white beam, columns and steps on a blue wall. No blob, no badge
// (the empty state keeps BankArt). Pure SVG in v2 colours, no filters, so it stays sharp at any size.
//
//   <BankHeroArt />
//
// Props: width (default SZ2.bankArtSm)

const COLS = [46, 89, 132];   // column x positions (each 22 wide), centred on x = 100

export default function BankHeroArt({ width = SZ2.bankArtSm }) {
  const id = useId().replace(/:/g, '');
  const g = name => `${name}-${id}`;
  const url = name => `url(#${g(name)})`;
  return (
    <svg width={width} viewBox="0 0 200 172" aria-hidden="true" shapeRendering="geometricPrecision" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={g('roof')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.primaryLight} />
          <stop offset="1" stopColor={C2.primary} />
        </linearGradient>
        <linearGradient id={g('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.primary} />
          <stop offset="1" stopColor={C2.primaryLight} />
        </linearGradient>
        <linearGradient id={g('light')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.white} />
          <stop offset="1" stopColor={C2.chipBlue} />
        </linearGradient>
      </defs>

      {/* roof + medallion */}
      <path d="M100 8 L180 58 H20 Z" fill={url('roof')} stroke={url('roof')} strokeWidth="8" strokeLinejoin="round" />
      <circle cx="100" cy="40" r="9" fill={C2.white} />

      {/* beam */}
      <rect x="22" y="66" width="156" height="14" rx="3" fill={url('light')} />

      {/* wall + columns (capital · shaft · foot) */}
      <rect x="34" y="80" width="132" height="60" fill={url('wall')} opacity="0.75" />
      {COLS.map(x => (
        <g key={x}>
          <rect x={x} y="84" width="22" height="52" fill={url('light')} />
          <rect x={x - 5} y="80" width="32" height="7" rx="2" fill={C2.white} />
          <rect x={x - 5} y="133" width="32" height="7" rx="2" fill={C2.white} />
        </g>
      ))}

      {/* steps */}
      <rect x="22" y="140" width="156" height="13" rx="3" fill={url('light')} />
      <rect x="10" y="154" width="180" height="14" rx="4" fill={url('roof')} />
    </svg>
  );
}
