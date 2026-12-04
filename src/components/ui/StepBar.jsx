import React from 'react';
import { C2, G2, R2, SH2, F2, FS2, FW2, LH2, SP2, SZ2, T2, UI2 } from '../../constants';

// ─── StepBar (Design System v2) ──────────────────────────────────────────────
// ★ THE STANDARD horizontal progress bar of the VERSION 2 wizards (user 2026-12-04). Exactly the earlier Stepper
// (sizes, text, captions, pulse, ✓ pop-in, track fill) — ONLY the colours are the StepList ones (/org-onboarding/step-1):
//
//   done    = light blue circle (C2.chipBlue) + navy ✓
//   current = brand-blue circle (G2.primaryButton), white number, soft halo (SH2.stepCurrent)
//   to-do   = white circle with a ring (C2.cardBorder), navy number
//   track   = C2.border, filled brand blue (C2.primaryLight) once that step is done
//
//   <StepBar current={1} steps={[{ n: 1, label: 'Property' }, …]} />
// Stepper.jsx is kept for reference only. Scrolls sideways on very narrow screens.

const CAPTION = { done: 'Completed', current: 'In progress', todo: 'Up next' };

const S = {
  bar:   { display: 'flex', alignItems: 'center', overflowX: 'auto', fontFamily: F2.body, padding: `${SP2.md}px ${SP2.md}px`, margin: `-${SP2.sm}px -${SP2.md}px` },
  step:  { ...UI2.row(SP2.md), flexShrink: 0 },
  badge: { position: 'relative', display: 'inline-flex', flexShrink: 0 },
  pulse: { position: 'absolute', inset: 0, borderRadius: R2.round, boxShadow: SH2.stepPulse, pointerEvents: 'none' },
  dot:   (state) => ({
    ...UI2.center, position: 'relative', width: SZ2.icon.sm, height: SZ2.icon.sm, borderRadius: R2.round, boxSizing: 'border-box',   // circle size = StepList (28)
    fontSize: FS2.sm, fontWeight: FW2.semibold, lineHeight: LH2.none,
    ...(state === 'done'    && { background: C2.chipBlue, color: C2.navy }),
    ...(state === 'current' && { background: G2.primaryButton, color: C2.white, boxShadow: SH2.stepCurrent }),
    ...(state === 'todo'    && { background: C2.white, color: C2.navy, border: `${SZ2.hairline}px solid ${C2.cardBorder}`, boxShadow: SH2.stepTodo }),
  }),
  text:    { display: 'flex', flexDirection: 'column', gap: SP2.xxs, minWidth: 0 },
  label:   (state) => ({ ...T2.headingMedium, whiteSpace: 'nowrap', color: state === 'todo' ? C2.textSecondary : C2.navyDeep }),   // = StepList label
  caption: { ...T2.caption, whiteSpace: 'nowrap' },   // 11px shared caption style
  track: { position: 'relative', width: SZ2.stepTrack.w, height: SZ2.hairline * 2,   /* line thickness = StepList (2px) */ flexShrink: 0, margin: `0 ${SP2.lg}px`, borderRadius: R2.pill, background: C2.border, overflow: 'hidden' },
  fill:  { position: 'absolute', top: 0, bottom: 0, left: 0, width: '100%', borderRadius: R2.pill, background: C2.primaryLight },
};

export default function StepBar({ steps = [], current = 1 }) {
  return (
    <nav aria-label="Progress" style={S.bar}>
      {steps.map((st, i) => {
        const state = st.n < current ? 'done' : st.n === current ? 'current' : 'todo';
        return (
          <React.Fragment key={st.n}>
            <div style={S.step} aria-current={state === 'current' ? 'step' : undefined}>
              <span style={S.badge}>
                {state === 'current' && <span className="un2-step-pulse" style={S.pulse} aria-hidden="true" />}
                <span style={S.dot(state)}>
                  {state === 'done'
                    ? <i className="ti ti-check un2-step-check" style={{ '--k': i }} aria-hidden="true" />
                    : st.n}
                </span>
              </span>
              <span style={S.text}>
                <span style={S.label(state)}>{st.label}</span>
                <span style={S.caption}>{CAPTION[state]}</span>
              </span>
            </div>
            {i < steps.length - 1 && (
              <span style={S.track} aria-hidden="true">
                {state === 'done' && <span className="un2-step-fill" style={{ ...S.fill, '--k': i }} />}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
