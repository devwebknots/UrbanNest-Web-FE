import React from 'react';
import { C2, R2, SH2, TONES2, SP2, SZ2, UI2, pad } from '../../constants';

// ─── TicketCard (Design System v2) ───────────────────────────────────────────
// ★ THE STANDARD "already owned" ticket (user 2026-12-04): something the user has already paid for / holds and can
// use here — paid plan, credit, voucher, entitlement. icon · title · sub │ dashed tear line │ action.
// The WHOLE ticket is the button. Never hand-build a tinted "already paid" row.
//
//   <TicketCard title="Premium Plan" sub="Already paid · valid through Apr 4, 2027" selected={on} onClick={pick} />
//
// Props: icon (default 'ti-ticket') · title · sub · selected · onClick · actionLabel ('Use this') ·
//        selectedLabel ('Selected') · hint (hover tooltip). Several tickets: stack them with UI2.stack(SP2.sm).

const S = {
  ticket: { display: 'flex', alignItems: 'stretch', width: '100%', padding: 0, border: 'none', borderRadius: R2.xl, background: C2.white, boxShadow: SH2.tile, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' },
  main:   { ...UI2.row(SP2.md), flex: 1, minWidth: 0, padding: SP2.lg },
  icon:   UI2.iconBox(SZ2.icon.lg, TONES2.primary),
  text:   { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  title:  { ...UI2.text.titleLg, ...UI2.truncate },
  sub:    { ...UI2.text.meta },
  end:    { ...UI2.center, flexShrink: 0, padding: pad(SP2.md, SP2.lg), borderLeft: `${SZ2.dashed}px dashed ${C2.cardBorder}` },
  action: (on) => ({ ...(on ? UI2.btn.brand : UI2.btn.soft), ...UI2.btnSm, width: 'auto', marginTop: 0 }),
};

export default function TicketCard({ icon = 'ti-ticket', title, sub, selected, onClick, actionLabel = 'Use this', selectedLabel = 'Selected', hint }) {
  return (
    <button type="button" className="un2-raise" style={S.ticket} onClick={onClick} aria-pressed={!!selected} title={hint}>
      <span style={S.main}>
        <span style={S.icon}><i className={`ti ${icon}`} aria-hidden="true" /></span>
        <span style={S.text}>
          <span style={S.title}>{title}</span>
          {sub && <span style={S.sub}>{sub}</span>}
        </span>
      </span>
      <span style={S.end}>
        <span style={S.action(selected)}>
          {selected && <i className="ti ti-check" style={UI2.btnIcon} aria-hidden="true" />}{selected ? selectedLabel : actionLabel}
        </span>
      </span>
    </button>
  );
}
