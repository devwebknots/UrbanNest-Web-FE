import React from 'react';
import { C2, UI2 } from '../../constants';

// ─── StatsSwoosh (Design System v2) ──────────────────────────────────────────
// The light-blue corner curve of the stats cards: one smooth curve from the bottom edge up to ~60% on the right edge.
// Single source for StatsCard and StatsLine. Parent = UI2.statsWash; content above it needs position: relative.

export default function StatsSwoosh() {
  const id = React.useId().replace(/:/g, '');
  return (
    <svg style={UI2.statsSwoosh} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`un2-swoosh-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={C2.chipBlue} stopOpacity="0" />
          <stop offset="100%" stopColor={C2.chipBlue} stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <path d="M0,100 C45,92 75,70 100,40 L100,100 Z" fill={`url(#un2-swoosh-${id})`} />
    </svg>
  );
}
