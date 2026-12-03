// src/pages/PMPortal/Leasing/Applications/Drawer.jsx
//
// Right-side drawer for Leasing → Applications (View Application, Processing
// Details). Same anatomy as the Approvals → Overview detail pop-up (status
// eyebrow · title · subtitle → icon-titled ModalSection blocks → actions in a
// footer), laid out as a panel sliding in from the right: about half the
// screen on desktop, full width on narrow screens.
//
// Rendered in a portal to <body>: inside PMPageShell the scrolling content is
// its own stacking layer and the page top bar would otherwise cover the
// drawer's title and Close button. It sits just under the v2 Modal layer, so
// document previews (Modal) and dropdowns (FilterMenu) open above it. The list
// underneath keeps its state (filters, scroll) — nothing navigates away.

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { C2, G2, SH2, SP2, SZ2, T2, UI2, ZI2, pad } from '../../../../constants';

const S = {
  scrim: { position: 'fixed', inset: 0, background: G2.modalScrim, zIndex: ZI2.modal - 100, display: 'flex', justifyContent: 'flex-end' },
  panel: {
    width: 'min(100%, max(50vw, 560px))', height: '100%', background: C2.white, boxShadow: SH2.lg,
    display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
  },
  head:  { ...UI2.rowBetween(SP2.md), alignItems: 'flex-start', padding: pad(SP2.xl, SP2.xxl, SP2.lg), borderBottom: `${SZ2.hairline}px solid ${C2.divider}` },
  text:  { ...UI2.stack(SP2.xs), minWidth: 0 },
  title: { ...T2.heroHeading, margin: 0 },
  sub:   { ...T2.lead, margin: 0 },
  body:  { flex: 1, overflowY: 'auto', padding: pad(SP2.sm, SP2.xxl, SP2.xxl) },
  foot:  { ...UI2.row(SP2.sm), justifyContent: 'flex-end', flexWrap: 'wrap', padding: pad(SP2.md, SP2.xxl), borderTop: `${SZ2.hairline}px solid ${C2.divider}` },
  close: UI2.btn.iconOutline(),
};

export default function Drawer({ eyebrow, title, subtitle, ariaLabel, onClose, footer, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div style={S.scrim} onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={ariaLabel || title} style={S.panel} onClick={(e) => e.stopPropagation()}>
        <div style={S.head}>
          <div style={S.text}>
            {eyebrow}
            <h2 style={S.title}>{title}</h2>
            {subtitle && <p style={S.sub}>{subtitle}</p>}
          </div>
          <button type="button" style={S.close} onClick={onClose} aria-label="Close"><i className="ti ti-x" aria-hidden="true" /></button>
        </div>
        <div style={S.body}>{children}</div>
        {footer && <div style={S.foot}>{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}

// Shared pieces — same look as the Approvals detail pop-up ───────────────────

// Label · value rows (empty values are left out; a short note when nothing remains).
export function InfoRows({ rows, empty = 'No details yet.' }) {
  const shown = rows.filter(([, v]) => v || v === 0);
  if (shown.length === 0) return <div style={UI2.emptyInline}>{empty}</div>;
  return shown.map(([label, value], i) => (
    <div key={label} style={UI2.kvRow(i === 0)}>
      <span>{label}</span>
      <span style={{ ...UI2.kvVal, textAlign: 'right', wordBreak: 'break-word', maxWidth: '62%' }}>{value}</span>
    </div>
  ));
}

// Status eyebrow above the title (dot + coloured word — the v2 status pill).
export function StatusEyebrow({ tone, children }) {
  return <span style={UI2.statusPill(tone)}><span style={UI2.statusDot(tone)} />{children}</span>;
}

// Loading skeleton (same bars as the Approvals detail pop-up).
export function DrawerSkeleton() {
  return (
    <div style={{ ...UI2.stack(SP2.md), paddingTop: SP2.lg }}>
      {[0, 1, 2, 3, 4].map((i) => <div key={i} className="un2-skel" style={UI2.skeleton('100%', SZ2.field)} />)}
    </div>
  );
}
