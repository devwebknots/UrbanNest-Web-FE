import React from 'react';
import { C2, R2, SP2, SZ2, UI2 } from '../../constants';
import { FIELD2 } from './FormField';

// ─── ColorField (Design System v2) ───────────────────────────────────────────
// Colour picker in the VERSION 2 FORM STANDARD: a field-height square swatch (opens the system colour
// picker) beside the standard FIELD2.input holding the hex code. First used: Website editor (2026-12-05).
//
//   [■] [#1E3A8A                ]
//
//   <FormField label="Primary colour"><ColorField value={v} onChange={setV} ariaLabel="Primary colour" /></FormField>
//
// Props: value ('#RRGGBB' or '') · onChange(value) — picker values come back upper-case · ariaLabel ·
//        placeholder (default '#RRGGBB') · disabled (also follows a disabled <fieldset>)

const HEX = /^#[0-9A-Fa-f]{6}$/;

const S = {
  row:    UI2.row(SP2.sm),
  swatch: { width: SZ2.field, height: SZ2.field, flexShrink: 0, padding: SP2.xxs, border: `1px solid ${C2.cardBorder}`, borderRadius: R2.md, background: C2.white, cursor: 'pointer' },
};

export default function ColorField({ value, onChange, ariaLabel, placeholder = '#RRGGBB', disabled }) {
  return (
    <div style={S.row}>
      <input type="color" style={S.swatch} value={HEX.test(value || '') ? value : '#000000'} disabled={disabled}
        onChange={e => onChange(e.target.value.toUpperCase())} aria-label={ariaLabel} />
      <input className="un2-focus-ring" style={FIELD2.input} value={value || ''} disabled={disabled}
        onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel ? `${ariaLabel} hex code` : undefined} />
    </div>
  );
}
