// StepBarPatterns.jsx — DEV PREVIEW ONLY (/preview/step-bars): different horizontal progress-bar patterns, all in the
// StepList colours (/org-onboarding/step-1), so the user can pick one. Delete this file + its App.js route afterwards.

import React, { useState } from 'react';
import { StepBar, SectionCard } from '../../components/ui';
import { C2, G2, R2, SH2, F2, FS2, FW2, LH2, SP2, SZ2, T2, UI2, pad } from '../../constants';

const STEPS = [
  { n: 1, label: 'Property', sub: 'Pick the property' },
  { n: 2, label: 'Unit', sub: 'Unit details' },
  { n: 3, label: 'Promote', sub: 'Boost your listing' },
  { n: 4, label: 'Publish', sub: 'Review & go live' },
];
const CAPTION = { done: 'Completed', current: 'In progress', todo: 'Up next' };
const stateOf = (n, cur) => (n < cur ? 'done' : n === cur ? 'current' : 'todo');

// StepList circle colours
const dot = (state, size = SZ2.icon.sm) => ({
  ...UI2.center, width: size, height: size, flexShrink: 0, borderRadius: R2.round, boxSizing: 'border-box',
  fontSize: FS2.sm, fontWeight: FW2.semibold, lineHeight: LH2.none, position: 'relative', zIndex: 1,
  ...(state === 'current' && { background: G2.primaryButton, color: C2.white, boxShadow: SH2.stepCurrent }),
  ...(state === 'done'    && { background: C2.chipBlue, color: C2.navy }),
  ...(state === 'todo'    && { background: C2.white, color: C2.navy, border: `${SZ2.hairline}px solid ${C2.cardBorder}`, boxShadow: SH2.stepTodo }),
});
const Dot = ({ state, n, size }) => <span style={dot(state, size)}>{state === 'done' ? <i className="ti ti-check" /> : n}</span>;
const lineBg = (done) => (done ? C2.primaryLight : C2.border);
const label = (state) => ({ ...UI2.text.titleLg, color: state === 'todo' ? C2.textSecondary : C2.navyDeep, whiteSpace: 'nowrap' });
const sub = { ...T2.label, whiteSpace: 'nowrap' };

// B — labels under the circles, line runs between circle centres
function Centered({ cur, captions }) {
  return (
    <div style={{ display: 'flex' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <div key={s.n} style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: SP2.sm, textAlign: 'center' }}>
            {i < STEPS.length - 1 && <span style={{ position: 'absolute', top: SZ2.icon.sm / 2 - 1, left: '50%', width: '100%', height: 2, background: lineBg(st === 'done') }} />}
            <Dot state={st} n={s.n} />
            <div><div style={label(st)}>{s.label}</div><div style={sub}>{captions ? CAPTION[st] : s.sub}</div></div>
          </div>
        );
      })}
    </div>
  );
}

// D — segmented bar: one rounded segment per step, labels under
function Segments({ cur }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, 1fr)`, gap: SP2.sm }}>
      {STEPS.map(s => {
        const st = stateOf(s.n, cur);
        return (
          <div key={s.n} style={UI2.stack(SP2.sm)}>
            <span style={{ height: 6, borderRadius: R2.pill, background: st === 'current' ? G2.primaryButton : st === 'done' ? C2.primaryLight : C2.border }} />
            <div style={{ ...UI2.row(SP2.sm) }}>
              <Dot state={st} n={s.n} size={SZ2.icon.xs} />
              <div><div style={label(st)}>{s.label}</div><div style={sub}>{CAPTION[st]}</div></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// E — chips: each step a soft pill, current = tint, joined by short lines
function Chips({ cur }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', overflowX: 'auto' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <React.Fragment key={s.n}>
            <div style={{ ...UI2.row(SP2.sm), flexShrink: 0, padding: pad(SP2.xs, SP2.md, SP2.xs, SP2.xs), borderRadius: R2.pill,
              background: st === 'current' ? C2.primaryTint : st === 'done' ? C2.surfaceMuted : C2.white, border: `${SZ2.hairline}px solid ${st === 'todo' ? C2.cardBorder : 'transparent'}` }}>
              <Dot state={st} n={s.n} />
              <span style={label(st)}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <span style={{ flex: 1, minWidth: SP2.xl, height: 2, margin: pad(0, SP2.sm), borderRadius: R2.pill, background: lineBg(st === 'done') }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// F — rail: one continuous track with circles sitting on it, progress fill up to the current step
function Rail({ cur }) {
  const pct = ((cur - 1) / (STEPS.length - 1)) * 100;
  return (
    <div style={{ position: 'relative', padding: pad(0, SP2.lg) }}>
      <div style={{ position: 'relative', height: SZ2.icon.sm, display: 'flex', alignItems: 'center' }}>
        <span style={{ position: 'absolute', left: 0, right: 0, height: 4, borderRadius: R2.pill, background: C2.border }} />
        <span style={{ position: 'absolute', left: 0, width: `${pct}%`, height: 4, borderRadius: R2.pill, background: C2.primaryLight }} />
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          {STEPS.map(s => <Dot key={s.n} state={stateOf(s.n, cur)} n={s.n} />)}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: SP2.sm, margin: pad(SP2.sm, -SP2.lg, 0) }}>
        {STEPS.map(s => { const st = stateOf(s.n, cur); return <div key={s.n} style={{ width: 120, textAlign: 'center' }}><div style={label(st)}>{s.label}</div><div style={sub}>{CAPTION[st]}</div></div>; })}
      </div>
    </div>
  );
}

// G — cards: each step its own soft tile with a top progress line
function Tiles({ cur }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, 1fr)`, gap: SP2.md }}>
      {STEPS.map(s => {
        const st = stateOf(s.n, cur);
        return (
          <div key={s.n} style={{ ...UI2.row(SP2.md), padding: SP2.md, borderRadius: R2.lg, overflow: 'hidden', position: 'relative',
            background: st === 'current' ? C2.primaryTint : C2.surfaceMuted }}>
            <span style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: st === 'todo' ? 'transparent' : st === 'current' ? G2.primaryButton : C2.primaryLight }} />
            <Dot state={st} n={s.n} />
            <div style={{ minWidth: 0 }}><div style={label(st)}>{s.label}</div><div style={sub}>{s.sub}</div></div>
          </div>
        );
      })}
    </div>
  );
}

// H — minimal: "Step 2 of 4" + current name, a thin bar, little dots
function Minimal({ cur }) {
  const s = STEPS[cur - 1];
  return (
    <div style={UI2.stack(SP2.sm)}>
      <div style={UI2.rowBetween(SP2.md)}>
        <div><div style={sub}>Step {cur} of {STEPS.length}</div><div style={label('current')}>{s.label}</div></div>
        <div style={UI2.row(SP2.xs)}>{STEPS.map(x => { const st = stateOf(x.n, cur); return <span key={x.n} style={{ width: st === 'current' ? 24 : 8, height: 8, borderRadius: R2.pill, background: st === 'current' ? G2.primaryButton : st === 'done' ? C2.primaryLight : C2.border }} />; })}</div>
      </div>
      <span style={{ height: 6, borderRadius: R2.pill, background: C2.border, overflow: 'hidden', display: 'block' }}>
        <span style={{ display: 'block', height: '100%', width: `${(cur / STEPS.length) * 100}%`, borderRadius: R2.pill, background: G2.primaryButton }} />
      </span>
    </div>
  );
}

// I — numbers only: circles + lines, label only under the current step
function Compact({ cur }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <React.Fragment key={s.n}>
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Dot state={st} n={s.n} size={SZ2.icon.md} />
              <span style={{ ...label(st), position: 'absolute', top: SZ2.icon.md + SP2.sm, visibility: st === 'current' ? 'visible' : 'hidden' }}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <span style={{ flex: 1, height: 2, marginTop: SZ2.icon.md / 2 - 1, borderRadius: R2.pill, background: lineBg(st === 'done') }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ── premium set ──────────────────────────────────────────────────────────────
const ICONS = ['ti-building', 'ti-home', 'ti-speakerphone', 'ti-rocket'];
const glow = { boxShadow: `0 0 0 6px ${C2.primaryTint}, 0 8px 20px rgba(37, 99, 235, 0.35)` };

// J — navy glass band: white text, glowing current circle, gradient line
function NavyBand({ cur }) {
  return (
    <div style={{ background: G2.darkCard, borderRadius: R2.xl, padding: pad(SP2.xl, SP2.xxl), boxShadow: SH2.card, display: 'flex', alignItems: 'center' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <React.Fragment key={s.n}>
            <div style={{ ...UI2.row(SP2.md), flexShrink: 0 }}>
              <span style={{ ...dot(st, SZ2.icon.md), ...(st === 'current' ? { boxShadow: '0 0 0 6px rgba(96, 165, 250, 0.25), 0 0 24px rgba(96, 165, 250, 0.6)' } : {}),
                ...(st === 'todo' ? { background: 'rgba(255,255,255,0.08)', color: C2.white, border: '1px solid rgba(255,255,255,0.25)', boxShadow: 'none' } : {}) }}>
                {st === 'done' ? <i className="ti ti-check" /> : s.n}
              </span>
              <div>
                <div style={{ ...UI2.text.titleLg, color: st === 'todo' ? 'rgba(255,255,255,0.6)' : C2.white }}>{s.label}</div>
                <div style={{ ...T2.label, color: st === 'current' ? C2.skyOnDark : 'rgba(255,255,255,0.55)' }}>{CAPTION[st]}</div>
              </div>
            </div>
            {i < STEPS.length - 1 && <span style={{ flex: 1, minWidth: SP2.xl, height: 2, margin: pad(0, SP2.lg), borderRadius: R2.pill,
              background: st === 'done' ? `linear-gradient(90deg, ${C2.primaryLight}, ${C2.skyOnDark})` : 'rgba(255,255,255,0.15)' }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// K — icon timeline: each step its own icon in a soft square, done = ✓, current lifts with a glow
function IconSteps({ cur }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <React.Fragment key={s.n}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: SP2.sm, width: 120, textAlign: 'center' }}>
              <span style={{ ...UI2.center, width: 52, height: 52, borderRadius: R2.lg, fontSize: FS2.xl,
                ...(st === 'current' ? { background: G2.primaryButton, color: C2.white, ...glow, transform: 'translateY(-2px)' }
                  : st === 'done' ? { background: C2.chipBlue, color: C2.navy } : { background: C2.white, color: C2.textMuted, border: `1px solid ${C2.cardBorder}` }) }}>
                <i className={`ti ${st === 'done' ? 'ti-check' : ICONS[i]}`} />
              </span>
              <div><div style={label(st)}>{s.label}</div><div style={sub}>{CAPTION[st]}</div></div>
            </div>
            {i < STEPS.length - 1 && <span style={{ flex: 1, height: 2, marginTop: 25, borderRadius: R2.pill,
              background: st === 'done' ? C2.primaryLight : `repeating-linear-gradient(90deg, ${C2.border} 0 6px, transparent 6px 12px)` }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// L — ring + list: big progress ring with % on the left, the step names as a row on the right
function RingSummary({ cur }) {
  const pct = Math.round(((cur - 1) / STEPS.length) * 100);
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div style={{ ...UI2.row(SP2.xxl) }}>
      <div style={{ position: 'relative', width: 84, height: 84, flexShrink: 0 }}>
        <svg width="84" height="84" viewBox="0 0 84 84" style={{ transform: 'rotate(-90deg)' }}>
          <defs><linearGradient id="sbRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C2.primaryLight} /><stop offset="1" stopColor={C2.primary} /></linearGradient></defs>
          <circle cx="42" cy="42" r={r} fill="none" stroke={C2.chipBlue} strokeWidth="8" />
          <circle cx="42" cy="42" r={r} fill="none" stroke="url(#sbRing)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: 'stroke-dashoffset .5s ease' }} />
        </svg>
        <div style={{ ...UI2.center, position: 'absolute', inset: 0, flexDirection: 'column' }}>
          <span style={{ fontSize: FS2.lg, fontWeight: FW2.semibold, color: C2.navyDeep, lineHeight: LH2.none }}>{pct}%</span>
        </div>
      </div>
      <div style={{ flex: 1, ...UI2.stack(SP2.md) }}>
        <div><div style={sub}>Step {cur} of {STEPS.length}</div><div style={{ ...T2.sectionTitle, margin: 0 }}>{STEPS[cur - 1].label} — {STEPS[cur - 1].sub}</div></div>
        <div style={{ display: 'flex', gap: SP2.sm, flexWrap: 'wrap' }}>
          {STEPS.map(s => { const st = stateOf(s.n, cur); return (
            <span key={s.n} style={{ ...UI2.row(SP2.xs), padding: pad(SP2.xxs, SP2.md, SP2.xxs, SP2.xxs), borderRadius: R2.pill,
              background: st === 'current' ? C2.primaryTint : st === 'done' ? C2.surfaceMuted : 'transparent', border: `1px solid ${st === 'todo' ? C2.cardBorder : 'transparent'}` }}>
              <Dot state={st} n={s.n} size={SZ2.icon.xs} /><span style={{ ...label(st), fontSize: FS2.sm }}>{s.label}</span>
            </span>); })}
        </div>
      </div>
    </div>
  );
}

// M — ribbon: chevron segments that point forward, current in brand gradient
function Ribbon({ cur }) {
  const A = 14;
  return (
    <div style={{ display: 'flex', filter: 'drop-shadow(0 2px 6px rgba(15, 23, 42, 0.06))' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        const first = i === 0, last = i === STEPS.length - 1;
        const clip = `polygon(0 0, calc(100% - ${last ? 0 : A}px) 0, 100% 50%, calc(100% - ${last ? 0 : A}px) 100%, 0 100%, ${first ? 0 : A}px 50%)`;
        return (
          <div key={s.n} style={{ flex: 1, ...UI2.row(SP2.sm), justifyContent: 'center', height: 56, marginLeft: first ? 0 : -A + 4, clipPath: clip,
            borderRadius: first ? `${R2.lg}px 0 0 ${R2.lg}px` : last ? `0 ${R2.lg}px ${R2.lg}px 0` : 0,
            background: st === 'current' ? G2.primaryButton : st === 'done' ? C2.chipBlue : C2.white }}>
            <span style={{ ...dot(st), ...(st === 'current' ? { background: C2.white, color: C2.primary, boxShadow: 'none' } : st === 'done' ? { background: C2.white } : {}) }}>
              {st === 'done' ? <i className="ti ti-check" /> : s.n}
            </span>
            <span style={{ ...label(st), color: st === 'current' ? C2.white : label(st).color }}>{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// N — editorial: big 01 / 02 numbers, an underline that fills, thin captions
function Editorial({ cur }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, 1fr)`, gap: SP2.xl }}>
      {STEPS.map(s => {
        const st = stateOf(s.n, cur);
        return (
          <div key={s.n} style={UI2.stack(SP2.sm)}>
            <div style={{ ...UI2.row(SP2.sm), alignItems: 'baseline' }}>
              <span style={{ fontFamily: F2.heading, fontSize: 34, fontWeight: FW2.semibold, lineHeight: LH2.none,
                ...(st === 'current' ? { background: G2.primaryButton, WebkitBackgroundClip: 'text', color: 'transparent' } : { color: st === 'done' ? C2.primaryLight : C2.border }) }}>
                {String(s.n).padStart(2, '0')}
              </span>
              {st === 'done' && <i className="ti ti-circle-check-filled" style={{ color: C2.primaryLight, fontSize: FS2.lg }} />}
            </div>
            <span style={{ height: 3, borderRadius: R2.pill, background: st === 'current' ? G2.primaryButton : st === 'done' ? C2.primaryLight : C2.border }} />
            <div><div style={label(st)}>{s.label}</div><div style={sub}>{s.sub}</div></div>
          </div>
        );
      })}
    </div>
  );
}

// O — morphing pill: circles only, the current one opens into a pill with its name
function Morph({ cur }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        const on = st === 'current';
        return (
          <React.Fragment key={s.n}>
            <span style={{ ...UI2.row(SP2.sm), flexShrink: 0, height: 40, padding: on ? pad(0, SP2.lg, 0, SP2.xs) : 0, borderRadius: R2.pill, transition: 'all .35s ease',
              ...(on ? { background: G2.primaryButton, boxShadow: SH2.stepCurrent } : {}) }}>
              <span style={{ ...dot(st, 32), ...(on ? { background: C2.white, color: C2.primary, boxShadow: 'none' } : {}) }}>{st === 'done' ? <i className="ti ti-check" /> : s.n}</span>
              {on && <span style={{ ...UI2.text.titleLg, color: C2.white, whiteSpace: 'nowrap' }}>{s.label}</span>}
            </span>
            {i < STEPS.length - 1 && <span style={{ flex: 1, minWidth: SP2.xl, height: 2, margin: pad(0, SP2.sm), borderRadius: R2.pill, background: lineBg(st === 'done') }} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// P — floating card: raised white card, step names on top, gradient bar with a glowing head + %
function FloatingBar({ cur }) {
  const pct = ((cur - 0.5) / STEPS.length) * 100;
  return (
    <div style={{ background: C2.white, borderRadius: R2.xl, padding: SP2.xl, boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, 1fr)`, marginBottom: SP2.md }}>
        {STEPS.map(s => { const st = stateOf(s.n, cur); return (
          <div key={s.n} style={{ ...UI2.row(SP2.xs), justifyContent: 'center' }}>
            {st === 'done' && <i className="ti ti-check" style={{ color: C2.primary }} />}
            <span style={{ ...label(st), color: st === 'current' ? C2.primary : label(st).color }}>{s.label}</span>
          </div>); })}
      </div>
      <div style={{ position: 'relative', height: 10, borderRadius: R2.pill, background: C2.chipBlue }}>
        <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, borderRadius: R2.pill, background: G2.primaryButton, transition: 'width .5s ease' }} />
        <span style={{ position: 'absolute', top: '50%', left: `${pct}%`, width: 22, height: 22, transform: 'translate(-50%, -50%)', borderRadius: R2.round, background: C2.white, border: `4px solid ${C2.primary}`, ...glow, transition: 'left .5s ease' }} />
      </div>
      <div style={{ ...UI2.rowBetween(SP2.md), marginTop: SP2.md }}>
        <span style={sub}>{STEPS[cur - 1].sub}</span>
        <span style={{ ...UI2.text.title, color: C2.primary }}>{Math.round(((cur - 1) / STEPS.length) * 100)}% complete</span>
      </div>
    </div>
  );
}

// Q — animated: StepList circles with the breathing pulse on the current one and lines that fill in turn
function Animated({ cur }) {
  return (
    <div key={cur} style={{ display: 'flex', alignItems: 'center' }}>
      {STEPS.map((s, i) => {
        const st = stateOf(s.n, cur);
        return (
          <React.Fragment key={s.n}>
            <div style={{ ...UI2.row(SP2.md), flexShrink: 0 }}>
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                {st === 'current' && <span className="un2-step-pulse" style={{ position: 'absolute', inset: 0, borderRadius: R2.round, boxShadow: SH2.stepPulse }} />}
                <span style={dot(st, SZ2.stepBadge)}>{st === 'done' ? <i className="ti ti-check un2-step-check" style={{ '--k': i }} /> : s.n}</span>
              </span>
              <div><div style={label(st)}>{s.label}</div><div style={sub}>{CAPTION[st]}</div></div>
            </div>
            {i < STEPS.length - 1 && (
              <span style={{ position: 'relative', flex: 1, minWidth: SP2.xl, height: 3, margin: pad(0, SP2.lg), borderRadius: R2.pill, background: C2.border, overflow: 'hidden' }}>
                {st === 'done' && <span className="un2-step-fill" style={{ position: 'absolute', inset: 0, borderRadius: R2.pill, background: G2.primaryBar, '--k': i }} />}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// R — vertical-card row: StepList look turned sideways — each step a column card, current on the tint with a top accent
function SideCards({ cur }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, 1fr)`, gap: SP2.md, position: 'relative' }}>
      {STEPS.map(s => {
        const st = stateOf(s.n, cur);
        return (
          <div key={s.n} style={{ ...UI2.stack(SP2.md), padding: SP2.lg, borderRadius: R2.xl, background: st === 'current' ? C2.white : 'transparent',
            boxShadow: st === 'current' ? '0 10px 28px rgba(37, 99, 235, 0.14)' : 'none', border: `1px solid ${st === 'current' ? 'transparent' : C2.border}` }}>
            <div style={UI2.rowBetween(SP2.sm)}>
              <Dot state={st} n={s.n} size={SZ2.icon.md} />
              <span style={{ ...T2.eyebrow, color: st === 'current' ? C2.primary : C2.textMuted }}>{CAPTION[st]}</span>
            </div>
            <div><div style={label(st)}>{s.label}</div><div style={sub}>{s.sub}</div></div>
          </div>
        );
      })}
    </div>
  );
}

const PATTERNS = [
  ['A', 'Current StepBar (in the app now)', cur => <StepBar steps={STEPS} current={cur} />],
  ['B', 'Labels under the circles', cur => <Centered cur={cur} captions />],
  ['C', 'Labels under + step description (StepList text)', cur => <Centered cur={cur} />],
  ['D', 'Segmented bar', cur => <Segments cur={cur} />],
  ['E', 'Pill chips', cur => <Chips cur={cur} />],
  ['F', 'One rail with circles on it', cur => <Rail cur={cur} />],
  ['G', 'Step tiles', cur => <Tiles cur={cur} />],
  ['H', 'Minimal — step X of Y', cur => <Minimal cur={cur} />],
  ['I', 'Numbers only, current name under', cur => <Compact cur={cur} />],
  ['J', 'Premium · navy glass band, glowing current', cur => <NavyBand cur={cur} />],
  ['K', 'Premium · icon timeline', cur => <IconSteps cur={cur} />],
  ['L', 'Premium · progress ring + step pills', cur => <RingSummary cur={cur} />],
  ['M', 'Premium · ribbon (forward chevrons)', cur => <Ribbon cur={cur} />],
  ['N', 'Premium · editorial big numbers', cur => <Editorial cur={cur} />],
  ['O', 'Premium · current step opens into a pill', cur => <Morph cur={cur} />],
  ['P', 'Premium · floating card, glowing slider bar', cur => <FloatingBar cur={cur} />],
  ['Q', 'Premium · animated pulse + filling lines', cur => <Animated cur={cur} />],
  ['R', 'Premium · step cards, current raised', cur => <SideCards cur={cur} />],
];

export default function StepBarPatterns() {
  const [cur, setCur] = useState(3);
  return (
    <div style={{ height: '100vh', overflowY: 'auto', boxSizing: 'border-box', background: C2.pageBg, fontFamily: F2.body, padding: SP2.xxl }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', ...UI2.stack(SP2.xl) }}>
        <div style={UI2.rowBetween(SP2.md)}>
          <div>
            <h1 style={{ ...T2.heroHeading, margin: 0 }}>Progress bar patterns</h1>
            <p style={{ ...T2.lead, margin: 0 }}>All in the StepList colours — pick a letter</p>
          </div>
          <div style={UI2.row(SP2.sm)}>
            <span style={sub}>Current step</span>
            {STEPS.map(s => (
              <button key={s.n} type="button" onClick={() => setCur(s.n)}
                style={{ ...dot(s.n === cur ? 'current' : 'todo'), cursor: 'pointer', fontFamily: F2.body }}>{s.n}</button>
            ))}
          </div>
        </div>
        {PATTERNS.map(([k, name, render]) => (
          <SectionCard key={k} title={`${k} · ${name}`}>
            <div style={{ paddingTop: SP2.lg }}>{render(cur)}</div>
          </SectionCard>
        ))}
      </div>
    </div>
  );
}
