// src/pages/PMPortal/Leasing/Applications/MultiSelectMenu.jsx
//
// Multi-select toolbar filter — the v2 FilterMenu look (toolbar trigger with
// icon · label · blue dot when active · chevron; white menu panel in a portal
// under the trigger, right-aligned; closes on outside click, Esc, scroll and
// resize), but each row toggles a checkbox instead of picking one value.
// Rows can be grouped under headings (e.g. units under their property).
//
//   <MultiSelectMenu title="Properties" icon="ti-building" allLabel="All properties"
//     options={[{ value: 1, label: 'Regent Plaza' }, …]} value={[1]} onChange={setIds} />
//   options[].group — optional heading the row sits under (rows keep their order).

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { filterTrigger } from '../../../../components/ui';
import { C2, F2, FS2, FW2, G2, R2, SH2, SP2, SZ2, T2, UI2, ZI2, pad } from '../../../../constants';

const S = {
  wrap:  { position: 'relative', display: 'flex' },
  menu:  (pos) => ({
    position: 'fixed', top: pos.top, right: pos.right, zIndex: ZI2.menu, width: SZ2.menu.w, maxHeight: SZ2.menu.maxH, overflowY: 'auto',
    display: 'flex', flexDirection: 'column', gap: SP2.xxs,
    padding: SP2.xs, background: C2.white, borderRadius: R2.lg, boxShadow: SH2.lg, fontFamily: F2.body,
  }),
  head:  { ...UI2.rowBetween(SP2.sm), padding: pad(SP2.xs, SP2.sm) },
  group: { ...T2.eyebrow, padding: pad(SP2.sm, SP2.sm, SP2.xxs) },
  item:  (on) => ({
    ...UI2.row(SP2.sm), flexShrink: 0, width: '100%', minHeight: SZ2.field, padding: pad(SP2.xs, SP2.sm),
    border: 'none', borderRadius: R2.md, cursor: 'pointer', textAlign: 'left',
    background: on ? G2.menuSelected : 'transparent', color: on ? C2.primaryDark : C2.navyDeep,
    fontFamily: F2.body, fontSize: FS2.base, fontWeight: on ? FW2.medium : FW2.regular,
  }),
  box:   (on) => ({ ...UI2.checkBadge, borderRadius: R2.xs, ...(on ? {} : { background: C2.white, border: `1px solid ${C2.cardBorder}`, color: 'transparent' }) }),
  label: { ...UI2.truncate, minWidth: 0, flex: 1 },
  empty: { ...UI2.text.caption, padding: pad(SP2.sm, SP2.sm) },
};

export default function MultiSelectMenu({ title, icon, allLabel, options = [], value = [], onChange, emptyText = 'Nothing to choose from.' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const selected = new Set(value);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + SP2.xs, right: window.innerWidth - r.right });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onDown = (e) => { if (!menuRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') { close(); btnRef.current?.focus(); } };
    const onScroll = (e) => { if (!menuRef.current?.contains(e.target)) close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const toggle = (v) => onChange(selected.has(v) ? value.filter((x) => x !== v) : [...value, v]);
  const label = value.length === 0 ? allLabel
    : value.length === 1 ? (options.find((o) => o.value === value[0])?.label || allLabel)
      : `${title} (${value.length})`;

  let lastGroup = null;
  return (
    <div style={S.wrap}>
      <button ref={btnRef} type="button" className="un2-btn" style={UI2.toolbar.button}
        aria-label={`Filter by ${title.toLowerCase()}`} aria-haspopup="listbox" aria-expanded={open} title={title}
        onClick={() => setOpen((o) => !o)}>
        {filterTrigger(icon, label, value.length > 0)(open)}
      </button>
      {open && createPortal(
        <div ref={menuRef} className="un2-menu" style={S.menu(pos)} role="listbox" aria-multiselectable="true" aria-label={title}>
          <div style={S.head}>
            <span style={T2.label}>{value.length ? `${value.length} selected` : allLabel}</span>
            {value.length > 0 && <button type="button" style={UI2.btn.link} onClick={() => onChange([])}>Clear</button>}
          </div>
          {options.length === 0 && <div style={S.empty}>{emptyText}</div>}
          {options.map((o) => {
            const on = selected.has(o.value);
            const heading = o.group && o.group !== lastGroup ? o.group : null;
            lastGroup = o.group || lastGroup;
            return (
              <React.Fragment key={o.value}>
                {heading && <div style={S.group}>{heading}</div>}
                <button type="button" role="option" aria-selected={on} className="un2-menu-item" style={S.item(on)}
                  onClick={() => toggle(o.value)} title={o.label}>
                  <span style={S.box(on)} aria-hidden="true"><i className="ti ti-check" /></span>
                  <span style={S.label}>{o.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
