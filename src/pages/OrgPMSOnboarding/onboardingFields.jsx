// onboardingFields.jsx — small v2 field pieces shared by the Org PMS onboarding steps (single source, never copy per step)
//
//   <TextField invalid={!!errors.x} value onChange … />        standard field (FIELD2.input)
//   <Hint error={errors.x}>help text</Hint>                    red message, else the grey hint
//   <UploadTile icon title hint accept multiple error onFiles />  dashed upload slot (UI2.addTile)
//   <FileRow icon|image title sub status action onRemove />    picked / saved file row (UI2.tintRow)
//   <OptionRow icon label desc selected onSelect />            one choice of a list (mark · icon box · title · text)
//                                                             multi → checkbox instead of radio · aside → node on the right (price)

import React, { useRef } from 'react';
import { FIELD2, RadioMark, CheckMark } from '../../components/ui';
import { C2, G2, TONES2, F2, FS2, SP2, SZ2, UI2, pad } from '../../constants';
import { WZ } from '../Landlord/Listing/listingWizardV2';   // shared v2 hint style

const S = {
  tile:     { ...UI2.addTile(false), height: 'auto', minHeight: SZ2.thumbXl.h, padding: SP2.md, textAlign: 'center' },
  tileErr:  { border: `${SZ2.dashed}px dashed ${C2.errorDark}` },
  row:      UI2.tintRow,
  icon:     { fontSize: FS2.xl, color: C2.successStrong, flexShrink: 0 },
  img:      { height: SZ2.icon.lg, maxWidth: SZ2.thumbXl.w, objectFit: 'contain' },
  text:     { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  title:    { ...UI2.text.rowTitle, ...UI2.truncate },
  // option row — no border: grouping by tint only, selected = the dropdown's selected-row light blue (G2.menuSelected)
  option:   (on) => ({ ...UI2.tintRow, alignItems: 'flex-start', width: '100%', padding: pad(SP2.lg, SP2.lg), border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: F2.body, background: on ? G2.menuSelected : C2.background }),
  optMark:  { ...UI2.center, height: SZ2.icon.lg, flexShrink: 0 },   // radio centred on the 40px icon box
  optIcon:  (on) => ({ ...UI2.iconBox(SZ2.icon.lg, on ? TONES2.primary : TONES2.neutral), fontSize: FS2.xl, ...(on ? { background: C2.white } : {}) }),
  optText:  { flex: 1, minWidth: 0 },
  optTitle: { ...UI2.text.titleLg, display: 'block' },
  optDesc:  { ...UI2.text.label, display: 'block', marginTop: SP2.xs },
};

export function TextField({ invalid, style, ...rest }) {
  return <input className="un2-focus-ring" type="text" style={{ ...FIELD2.input, ...style, ...(invalid ? FIELD2.invalid : {}) }} {...rest} />;
}

export function Hint({ error, children }) {
  return error ? <span style={FIELD2.error}>{error}</span> : children ? <span style={WZ.hint}>{children}</span> : null;
}

export function UploadTile({ icon = 'ti-cloud-upload', title, hint, accept, multiple = false, error, onFiles }) {
  const ref = useRef();
  return (
    <>
      <input ref={ref} type="file" accept={accept} multiple={multiple} hidden
        onChange={e => { const list = Array.from(e.target.files); if (list.length) onFiles(list); e.target.value = ''; }} />
      <button type="button" className="un2-raise" style={{ ...S.tile, ...(error ? S.tileErr : {}) }} onClick={() => ref.current?.click()}>
        <i className={`ti ${icon}`} style={UI2.addTileIcon} aria-hidden="true" />
        {title}
        {hint && <span style={WZ.hint}>{hint}</span>}
      </button>
    </>
  );
}

export function FileRow({ icon, image, title, sub, status, action, onRemove, removeLabel = 'Remove file' }) {
  return (
    <div style={S.row}>
      {image && <img src={image} alt="" style={S.img} />}
      {icon && <i className={`ti ${icon}`} style={S.icon} aria-hidden="true" />}
      <div style={S.text}>
        <span style={S.title} title={title}>{title}</span>
        {sub && <span style={UI2.text.meta}>{sub}</span>}
      </div>
      {status}
      {action}
      {onRemove && (
        <button type="button" style={UI2.btn.rowIcon(TONES2.neutral)} onClick={onRemove} aria-label={removeLabel} title={removeLabel}>
          <i className="ti ti-x" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function OptionRow({ icon, label, desc, selected, onSelect, multi = false, aside }) {
  return (
    <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={!!selected} className="un2-focus-soft" style={S.option(selected)} onClick={onSelect}>
      <span style={S.optMark}>{multi ? <CheckMark on={selected} /> : <RadioMark on={selected} />}</span>
      <span style={S.optIcon(selected)} aria-hidden="true"><i className={`ti ${icon}`} /></span>
      <span style={S.optText}>
        <span style={S.optTitle}>{label}</span>
        {desc && <span style={S.optDesc}>{desc}</span>}
      </span>
      {aside}
    </button>
  );
}
