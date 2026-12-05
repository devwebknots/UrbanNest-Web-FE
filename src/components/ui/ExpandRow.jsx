import React, { useState } from 'react';
import { FS2, LH2, SP2, UI2, pad } from '../../constants';

// ─── ExpandRow (Design System v2) ────────────────────────────────────────────
// A list row that opens to show content under it — the expandable twin of ListRow (same row title, meta,
// hairline between rows). First used: Website editor content groups (2026-12-05).
//
//   Featured Available Residences ·········· ● Complete  ⌄     ← title line: title · status · chevron
//   4 of 4 fields filled                                       ← meta (UI2.text.meta)
//   ─────────────────────────────────────────────────────
//   (open) children — flush with the row text, form-standard air before the next row
//
//   <div>
//     <ExpandRow title="Hero" meta="3 of 5 fields filled" status={<span style={UI2.statusPill(TONES2.success)}>…</span>}>
//       …fields…
//     </ExpandRow>
//     …
//   </div>
//
// Props: title (node) · meta (node) · status (node on the title line, before the chevron) · defaultOpen ·
//        open + onToggle (controlled, optional) · children (shown when open)
// Rules: rows sit flush with the heading above them (no side padding); 12px above / below (two-line row,
//        = AssetRow / PropertyRow rhythm); a long title WRAPS (never clipped) and the status + chevron stay on
//        its first line (centred in a box the height of that line). Rows split by the standard hairline (un2-row-divided).

const S = {
  btn:   { ...UI2.listRow, padding: pad(SP2.md, 0), width: '100%', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' },
  text:  { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  head:  { ...UI2.rowBetween(SP2.md), alignItems: 'flex-start', minWidth: 0 },
  // status + chevron: one box exactly the height of the title's first line (rowTitle 13 × 1.25), both centred in it —
  // so they line up with the first line even when the title wraps (baseline put the icon-font chevron too high)
  end:   { ...UI2.row(SP2.md), alignItems: 'center', flexShrink: 0, height: UI2.text.rowTitle.fontSize * LH2.heading },
  title: { ...UI2.text.rowTitle, overflowWrap: 'anywhere', minWidth: 0 },
  meta:  { ...UI2.text.meta, ...UI2.truncate },
  chev:  (open) => ({ ...UI2.chevron, fontSize: FS2.lg, lineHeight: LH2.none, display: 'block', transition: 'transform 0.2s ease', transform: open ? 'rotate(180deg)' : 'none' }),
  body:  { padding: pad(SP2.xs, 0, SP2.xl) },
};

export default function ExpandRow({ title, meta, status, defaultOpen = false, open: openProp, onToggle, children }) {
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp === undefined ? openState : openProp;
  const toggle = () => { if (onToggle) onToggle(!open); if (openProp === undefined) setOpenState(!open); };
  return (
    <div className="un2-row-divided">
      <button type="button" style={S.btn} onClick={toggle} aria-expanded={open}>
        <span style={S.text}>
          <span style={S.head}>
            <span style={S.title}>{title}</span>
            <span style={S.end}>
              {status}
              <i className="ti ti-chevron-down" style={S.chev(open)} aria-hidden="true" />
            </span>
          </span>
          {meta && <span style={S.meta}>{meta}</span>}
        </span>
      </button>
      {open && <div style={S.body}>{children}</div>}
    </div>
  );
}
