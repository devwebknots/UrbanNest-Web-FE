// src/pages/Landlord/Listing/listingMultiV2.js
//
// ONE copy of the "List Multiple Units" Step 2 layout styles (Design System v2 tokens only), used by BOTH portals:
//   Landlord/Listing/ListMultiUnits.jsx · PMPortal/Listing/PMListMultiStep2_Unit.jsx

import { C2, G2, FS2, SP2, SZ2, R2, SH2, LAYOUT2, UI2 } from '../../../constants';
import { FIELD2 } from '../../../components/ui';
import { WZ } from './listingWizardV2';

export const MULTI_S = {
  rail:      { ...UI2.card, ...UI2.stack(SP2.xxs), position: 'sticky', top: 0, alignSelf: 'start', minWidth: 0 },
  railLabel: { ...UI2.capsLabel, display: 'block', margin: `${SP2.sm}px 0 ${SP2.xs}px` },
  railItem:  (on) => ({ ...UI2.row(SP2.sm), width: '100%', minHeight: SZ2.control.lg, boxSizing: 'border-box', padding: `0 ${SP2.sm}px`, border: 'none', borderRadius: R2.lg, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', background: on ? C2.chipBlueHover : 'transparent' }),
  railIcon:  { fontSize: FS2.lg, color: C2.primary, flexShrink: 0 },
  railName:  { ...UI2.text.rowTitle, flex: 1, minWidth: 0, ...UI2.truncate },
  railState: (tone) => ({ ...UI2.statusPill(tone), fontSize: FS2.sm }),
  main:      { ...UI2.stack(LAYOUT2.gridGap), minWidth: 0 },
  anchor:    { scrollMarginTop: SZ2.topbar + SP2.lg },
  actions:   { ...UI2.row(SP2.sm) },
  soft:      { ...UI2.btn.soft, ...UI2.btnSm },
  brand:     { ...UI2.btn.brand, ...UI2.btnSm },
  soon:      { cursor: 'not-allowed' },          // unavailable: full look, tooltip says so
  addPanel:  { ...UI2.inset, ...UI2.stack(SP2.sm), marginBottom: SP2.lg },
  addHead:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP2.md },
  cellInput: { ...FIELD2.inputSm, width: SZ2.thumbLg.w, boxSizing: 'border-box' },
  dateInput: { ...FIELD2.inputSm, width: 'auto', boxSizing: 'border-box' },
  low:       { color: C2.errorDark },
  status:    (tone) => ({ ...UI2.statusPill(tone), fontSize: 'inherit' }),
  iconBtn:   (color) => ({ ...UI2.btn.icon(SZ2.control.sm), color }),
  rowActions: { ...UI2.row(SP2.sm), justifyContent: 'flex-end' },
  rowIcon:   (tone) => UI2.btn.rowIcon(tone),   // = the round tinted row action of the other tables
  tabs:      { marginBottom: SP2.lg },
  gap:       { marginTop: SP2.lg },
  photoWrap: { position: 'relative', minWidth: 0 },
  star:      (on) => ({ ...UI2.btn.icon(SZ2.control.sm), position: 'absolute', left: SP2.sm, bottom: SP2.sm, boxShadow: SH2.control, background: on ? G2.primaryButton : C2.white, color: on ? C2.white : C2.textSecondary }),
  videoTile: { position: 'relative', width: '100%', border: 'none', padding: 0, cursor: 'pointer', overflow: 'hidden' },
  videoEl:   { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  videoPlay: { position: 'relative' },
  previewHead: { ...WZ.title, marginBottom: SP2.md },
  preview:   { ...UI2.card, ...UI2.stack(SP2.sm), padding: SP2.md, minWidth: 0 },
  pvTop:     { ...UI2.stack(SP2.xxs), minWidth: 0 },
  pvName:    { ...UI2.text.rowTitle, ...UI2.truncate },
  pvSpecs:   { ...UI2.text.meta, ...UI2.truncate },
  pvPhoto:   { position: 'relative', height: SZ2.thumbLg.w, borderRadius: R2.md, overflow: 'hidden', background: C2.surfaceMuted },
  pvImg:     { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  pvArrow:   (side) => ({ ...UI2.carouselArrow(false), width: SZ2.control.sm, height: SZ2.control.sm, minWidth: 0, minHeight: 0, padding: 0, fontSize: FS2.md, position: 'absolute', top: '50%', transform: 'translateY(-50%)', [side]: SP2.xs }),
  pvDesc:    { ...UI2.text.meta, margin: 0 },
};
