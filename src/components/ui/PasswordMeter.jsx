import React from 'react';
import { C2, G2, FS2, FW2, LH2, SP2, UI2 } from '../../constants';

// ─── PasswordMeter (Design System v2) ────────────────────────────────────────
// Password strength under a password field (built on the Sign Up page): 4 segments + a word.
// Score = one point each for 8+ characters · a capital · a number · a symbol.
// Weak = red, otherwise the brand blue — never amber / green.
//
//   <PasswordMeter password={form.password} />      (renders nothing while the field is empty)

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

const S = {
  meter: { ...UI2.row(SP2.sm) },
  segs:  { display: 'flex', gap: SP2.xs, flex: 1 },
  seg:   (on, weak) => ({ ...UI2.progressTrack, flex: 1, background: on ? (weak ? G2.errorBar : G2.primaryBar) : C2.surfaceMuted, transition: 'background 0.2s' }),
  text:  (weak) => ({ fontSize: FS2.xs, fontWeight: FW2.semibold, lineHeight: LH2.body, color: weak ? C2.errorDark : C2.primary }),
};

export default function PasswordMeter({ password }) {
  if (!password) return null;
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const weak = score <= 1;
  return (
    <div style={S.meter}>
      <div style={S.segs}>{[1, 2, 3, 4].map(i => <span key={i} style={S.seg(i <= score, weak)} />)}</div>
      <span style={S.text(weak)}>{LABELS[score]}</span>
    </div>
  );
}
