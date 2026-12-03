import React, { useRef } from 'react';
import { FIELD2 } from './FormField';
import { C2, SP2, SZ2, T2 } from '../../constants';

// ─── OtpInput (Design System v2) ─────────────────────────────────────────────
// 6-digit verification code: one standard field box (FIELD2.input) per digit, SZ2.otpCell big, digits in the
// standard figure style (T2.kpiValue). Empty boxes are tinted C2.primaryWash (visible on a white card); filled = white + primary border. Typing moves to the next box, Backspace on an empty box goes back,
// pasting a code fills every box.
//
//   <OtpInput value={otp} onChange={setOtp} />
// Props: value (string of digits) · onChange(nextValue) · length (default 6) · invalid (red borders)

const S = {
  row:  { display: 'flex', justifyContent: 'center', gap: SP2.md },
  // empty box = the soft blue tint used for boxes inside a card (C2.primaryWash — upload tiles, file rows), so the
  // six slots stand out on a white card; a filled box turns white with the primary border
  cell: { ...FIELD2.input, ...T2.kpiValue, width: SZ2.otpCell.w, height: SZ2.otpCell.h, padding: 0, textAlign: 'center', background: C2.primaryWash },
  on:   { borderColor: C2.primary, background: C2.white },
};

export default function OtpInput({ value, onChange, length = 6, invalid = false }) {
  const inputs = useRef([]);
  const digits = value.split('');
  const last = length - 1;

  function handleKey(i, e) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
  }
  function handleChange(i, e) {
    const v = e.target.value.replace(/\D/g, '').slice(-1);
    const next = [...digits]; next[i] = v;
    const joined = next.join('').slice(0, length);
    onChange(joined);
    if (v && i < last) inputs.current[i + 1]?.focus();
  }
  function handlePaste(e) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (pasted) { onChange(pasted); inputs.current[Math.min(pasted.length, last)]?.focus(); }
    e.preventDefault();
  }

  return (
    <div style={S.row}>
      {Array.from({ length }, (_, i) => (
        <input key={i} ref={el => { inputs.current[i] = el; }}
          type="text" inputMode="numeric" maxLength={1} autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          className="un2-focus-ring"
          value={digits[i] || ''}
          onChange={e => handleChange(i, e)}
          onKeyDown={e => handleKey(i, e)}
          onPaste={handlePaste}
          style={{ ...S.cell, ...(digits[i] ? S.on : {}), ...(invalid ? FIELD2.invalid : {}) }}
        />
      ))}
    </div>
  );
}
