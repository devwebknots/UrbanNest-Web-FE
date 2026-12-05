import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { C2, R2, SH2, F2, FS2, FW2, LH2, LS2, SP2, SZ2, TONES2, ZI2, BLUR2, G2, T2, UI2, pad } from '../../constants';
import { useModalChrome } from './Modal';
import brandLogo from '../../assets/brand/urban-nest-logo.png';
import servicePanel from '../../assets/brand/panel-service.jpg';
import panelPhoto from '../../assets/brand/panel-building.jpg';
import roundArt from '../../assets/brand/panel-round.webp';
import headerArt from '../../assets/brand/panel-header.webp';
import glassArt from '../../assets/brand/panel-glass.webp';
import nightPhoto from '../../assets/brand/panel-building-night.jpg';

// ─── PanelModal (Design System v2) ───────────────────────────────────────────
// ★ THE STANDARD POP-UP — every NEW pop-up uses this (user 2026-12-01). Never hand-build an overlay, never restyle it per page.
// One component, SIX LAYOUTS (the user's references, Downloads/image 200 – 206). PICK THE ONE THAT FITS — never put the same layout
// on every pop-up (user 2026-12-01):
//
//   layout     reference  look                                                            use for (first user)
//   'panel'    204        the reference's own panel art (glowing document tile · arc · building), title on top │ rounded white sheet,
//                         in the reference's proportions                                   long reading text (service details)
//   'curve'    200        night photo (+ points), blue S-curve ribbon │ form               longer pickers / forms (assign to multiple)
//   'glass'    198        pale glass sweep + building, stacked logo │ title on the white side, no footer line, soft blue corner   add / edit bank account
//   'photo'    201        daytime building + big round white edge, stacked logo │ icon + title on the white side, blue corner   one or two fields (assign account)
//   'light'    206 ↙      pale blue panel with an illustration (art) │ sheet               free
//   'header'   206 ↖      white card, photo across the top-right over a white wave         short purchase / summary (buy add-on)
//   'house'    203        light-to-blue panel, house-shaped photo, title at its foot │ sheet  cart / checkout
//
//   <PanelModal layout="light" title="Assign Bank Account" subtitle="Idex Properties" art={<BankArt plus={false} width={…} />}
//     label="Choose an account" footer={<button style={UI2.btn.brand}>Assign</button>} onClose={close}>
//     <PanelSection>…</PanelSection>
//     <PanelSection title="Payment">…</PanelSection>          ← 20 + hairline + 20 above it
//   </PanelModal>
//
// Behaviour (Esc, click outside, focus, scroll lock) = useModalChrome. ui/Modal is the OLDER template: pop-ups already on it stay until
// they are redesigned; take no styles or spacing from it. Text + spacing of the content = UI2.popup (PanelSection · FormattedText).
// Buttons: main = UI2.btn.brand, others = UI2.btn.soft (a lone Close is brand). Long backend text: <FormattedText text />.
//
// HEIGHT follows the content — everything in one look, up to the screen itself. Only `long` pop-ups (long reading text) stay at ≈ 60%
// of the screen and scroll inside.
//
// Props: layout (above, default 'panel') · title · subtitle · icon · image (own photo) · art (node: 'light' picture) ·
//        points [{ icon, text }] ('curve') · label (heading of the sheet) · badge (pill) · status (left side of the footer) ·
//        note (red error, replaces status) · footer (buttons) · long · centerBody (empty states: content centred in the sheet) · onClose · children
//        centered (opt-in, with compact): success badge (icon on our brand blue) · title · text · small buttons centred · opens with motion
//        (badge pops, then keeps moving: rings pulse, badge breathes, the ✓ keeps drawing itself; title → text → buttons rise in)
//        compact (opt-in, default false — no existing pop-up changes): SMALL success / confirmation pop-up (SZ2.panelModal.compact):
//          the layout's side panel (picture + UrbanNest logo) kept but narrow, no least height; the sheet = the old 440px success
//          card — icon ABOVE the title, footer buttons on the right (give each flex: 1 to share the width) — Add Property "Property Saved"
//        width (opt-in, px): a fixed, narrower card (side panel narrowed to the compact one) for a short pop-up that keeps its layout's look (e.g. SZ2.panelModal.sm.minW);
//          leave it out and every pop-up keeps its layout's size (no existing pop-up changes) — Websites → Create a website
// ≤ 760px: side panels drop (un2-modal-media); their title + subtitle show on the sheet instead (un2-panel-title).

const PM = SZ2.panelModal;
const FIT = `calc(100vh - ${SP2.xxl * 2}px)`;
const LONG = `max(${PM.h}, ${PM.minH}px)`;
const FADE_UP = G2.panelModalMask;

const S = {
  // the dim covers everything; the card is centred in the PAGE AREA beside the sidebar (left = where <main> starts), so it never
  // touches or covers the sidebar (user 2026-12-01)
  scrim: (left) => ({ position: 'fixed', inset: 0, zIndex: ZI2.modal, ...UI2.center, boxSizing: 'border-box', padding: pad(SP2.xxl, SP2.huge, SP2.xxl, SP2.huge + left), background: G2.modalScrim, backdropFilter: BLUR2.sm, WebkitBackdropFilter: BLUR2.sm }),
  card:  (d, long, background, column) => ({
    ...(d.ratio ? { aspectRatio: d.ratio } : {}),
    position: 'relative', display: 'flex', flexDirection: column ? 'column' : 'row', width: `max(${d.w}, ${d.minW}px)`, maxWidth: '100%',
    maxHeight: long && !d.ratio ? LONG : FIT, overflow: 'hidden', outline: 'none', background, borderRadius: R2.xxl, boxShadow: SH2.modal, fontFamily: F2.body,
  }),
  close: { ...UI2.btn.icon(SZ2.control.md), position: 'absolute', top: SP2.lg, right: SP2.lg, zIndex: 3, color: C2.textSecondary, background: C2.white, boxShadow: SH2.control },

  // ── brand + titles
  brand:    { ...UI2.row(SP2.sm) },
  logo:     { height: SZ2.icon.sm, width: 'auto', aspectRatio: SZ2.brandLogoRatio, display: 'block' },
  wordmark: (dark) => ({ fontFamily: F2.heading, fontSize: FS2.lg, fontWeight: FW2.semibold, lineHeight: LH2.tight, letterSpacing: LS2.snug, color: dark ? C2.white : C2.navy }),
  accent:   { color: C2.primary },
  titles:   { ...UI2.stack(SP2.xs), minWidth: 0 },
  title:    (dark) => ({ ...T2.heroTitle, fontSize: FS2.xxl, color: dark ? C2.white : C2.navyDeep, margin: 0 }),
  sub:      (dark) => ({ ...T2.body, color: dark ? C2.onDark.textSoft : C2.textSecondary, margin: 0 }),
  points:   { ...UI2.stack(SP2.md), margin: 0, padding: 0, listStyle: 'none' },
  point:    { ...UI2.row(SP2.sm), ...T2.body, color: C2.onDark.textSoft },
  pointIcon:{ fontSize: FS2.xl, color: C2.white },

  // ── side panels
  side:     (width, minH, background) => ({ position: 'relative', flexShrink: 0, width, minHeight: minH, background, color: C2.white }),
  panelArt: { position: 'absolute', left: 0, top: 0, width: `calc(100% + ${R2.xxl}px)`, height: '100%', objectFit: 'cover', objectPosition: 'left bottom' },   // carries on behind the sheet's rounded corners
  panelCopy:{ position: 'relative', padding: pad(SP2.xxl, SP2.lg, 0, SP2.xxl), display: 'flex', flexDirection: 'column', gap: SP2.xxxl },
  panelTitle:{ ...T2.heroTitle, color: C2.white, margin: 0 },
  sideCopy: { ...UI2.stack(SP2.lg), position: 'relative', padding: pad(SP2.xxl, SP2.xxl, SP2.xl) },
  photo:    (width, height) => ({ position: 'absolute', left: 0, bottom: 0, width, height, objectFit: 'cover', objectPosition: 'center bottom', WebkitMaskImage: FADE_UP, maskImage: FADE_UP }),
  edge:     (w) => ({ position: 'absolute', top: 0, left: -w, width: w + 1, height: '100%', overflow: 'visible', pointerEvents: 'none' }),
  corner:   (small) => ({ position: 'absolute', top: 0, right: 0, width: small ? SZ2.thumbXl.w : '27%', height: small ? SZ2.assetThumbSm.h : SZ2.thumb.w, pointerEvents: 'none' }),   // small = stays inside the heading line
  house:    { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' },
  houseCopy:{ ...UI2.stack(SP2.lg), position: 'relative', height: '100%', boxSizing: 'border-box', justifyContent: 'space-between', padding: pad(SP2.xxl, PM.house.edge, SP2.xxl, SP2.xxl) },
  glassArt: { position: 'absolute', left: 0, bottom: 0, height: '100%', width: 'auto', pointerEvents: 'none' },
  glassSide:{ ...UI2.stack(SP2.sm), alignItems: 'center', position: 'relative', paddingTop: SP2.huge },
  glassLogo:{ height: SZ2.assetThumbSm.h, width: 'auto', aspectRatio: SZ2.brandLogoRatio, display: 'block' },
  roundSide:{ ...UI2.stack(SP2.xs), alignItems: 'center', position: 'relative', width: '58%', paddingTop: SP2.xxl },
  roundHaze:{ position: 'absolute', left: -SP2.xl, right: -SP2.xl, top: 0, bottom: -SP2.xl, background: G2.logoGlow, pointerEvents: 'none' },   // soft white haze so the logo reads over the photo — ONLY with the opt-in width (Websites → Create a website)
  roundBar: { width: SP2.huge, height: SP2.xxs, borderRadius: R2.pill, background: G2.primaryButton, alignSelf: 'flex-start', marginLeft: SP2.xl },
  glassWord:{ fontFamily: F2.heading, fontSize: FS2.xxl, fontWeight: FW2.semibold, lineHeight: LH2.tight, letterSpacing: LS2.snug, color: C2.navyDeep },
  roundLogo:{ height: SZ2.icon.lg, width: 'auto', aspectRatio: SZ2.brandLogoRatio, display: 'block' },
  roundWord:{ fontFamily: F2.heading, fontSize: FS2.lg, fontWeight: FW2.semibold, lineHeight: LH2.tight, letterSpacing: LS2.snug, color: C2.navyDeep },
  glassSheet:{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minWidth: 0, minHeight: 0 },
  glassCorner: { position: 'absolute', top: 0, right: 0, width: '36%', height: SZ2.thumbFeature.h, pointerEvents: 'none' },
  headGlass:{ paddingTop: SP2.huge, paddingLeft: SP2.huge, paddingBottom: SP2.xl },
  footOpen: { borderTop: 'none', paddingTop: SP2.xs, paddingBottom: SP2.xxl },
  lightArt: { ...UI2.center, flex: 1, padding: pad(SP2.sm, 0) },

  // ── top headers
  top:      { position: 'relative', flexShrink: 0, overflow: 'hidden' },
  topCopy:  (narrow) => ({ ...UI2.stack(SP2.md), position: 'relative', padding: pad(SP2.xxl, SP2.xxl, SP2.xl), maxWidth: narrow }),
  topPhoto: { position: 'absolute', top: 0, right: 0, width: '64%', height: 'auto' },   // the reference's own art: sky · building · white wave
  topBadge: { position: 'absolute', right: SP2.xxl, bottom: SP2.xl },

  // ── white sheet
  sheet:    (radius) => ({ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minWidth: 0, minHeight: 0, background: C2.white, borderRadius: radius }),
  head:     { position: 'relative', flexShrink: 0, padding: pad(SP2.xxl, SP2.xxl + SZ2.control.md, UI2.popup.contentGap, SP2.xxl) },
  headWide: { paddingRight: SZ2.thumbXl.w + SP2.xxl },   // 'photo' / 'glass': titles stay clear of the blue corner
  headTop:  { position: 'relative', flexShrink: 0, padding: pad(SP2.xl, SP2.xxl, UI2.popup.contentGap) },
  headIcon: { ...UI2.row(SP2.md), alignItems: 'flex-start' },
  narrow:   { marginBottom: SP2.md },
  labelRow: { ...UI2.row(SP2.md), flexWrap: 'wrap' },
  label:    UI2.popup.heading,
  body:     (top) => ({ position: 'relative', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: pad(top, SP2.xxl, SP2.xl) }),
  bodyCenter: { display: 'flex', flexDirection: 'column', justifyContent: 'center' },
  foot:     { ...UI2.rowBetween(SP2.md), position: 'relative', flexShrink: 0, flexWrap: 'wrap', padding: pad(SP2.lg, SP2.xxl), borderTop: `${SZ2.hairline}px solid ${C2.divider}` },
  acts:     { ...UI2.row(SP2.sm), marginLeft: 'auto' },
  // compact (success) pop-up: icon above the title · buttons share the width
  headCompact:     { position: 'relative', flexShrink: 0, padding: pad(SP2.xxl, SP2.xxl + SZ2.control.md, UI2.popup.contentGap, SP2.xxl) },
  headIconCompact: { ...UI2.stack(SP2.lg), alignItems: 'flex-start' },
  actsFull:        { ...UI2.row(SP2.sm), width: '100%', justifyContent: 'flex-end' },   // buttons on the right; a button with flex: 1 still fills the width
  // compact + `centered` (opt-in): success badge · title · text in one centred column
  headCentered:    { position: 'relative', flexShrink: 0, padding: pad(SP2.xxxl, SP2.xxxl, UI2.popup.contentGap, SP2.xs), ...UI2.stack(SP2.lg), alignItems: 'center', textAlign: 'center' },
  badge:           { ...UI2.center, position: 'absolute', inset: 0, borderRadius: R2.round, background: G2.brandButton, color: C2.white, fontSize: FS2.xxxl, boxShadow: SH2.brandButton },
  badgeWrap:       { position: 'relative', width: SZ2.icon.lg + SP2.lg, height: SZ2.icon.lg + SP2.lg },
  ring:            { position: 'absolute', inset: 0, borderRadius: R2.round, border: `2px solid ${C2.primaryLight}`, opacity: 0, pointerEvents: 'none' },
  tick:            { width: '55%', height: '55%' },
  bodyCentered:    { textAlign: 'center', paddingLeft: SP2.xs, paddingRight: SP2.xxxl },
  actsCentered:    { justifyContent: 'center', gap: SP2.xl },
  footCentered:    { paddingLeft: SP2.xs, paddingRight: SP2.xxxl, paddingBottom: SP2.xxxl },
  note:     { ...UI2.row(SP2.xs), flex: '1 1 0', minWidth: 0, fontSize: FS2.sm, lineHeight: LH2.body, color: C2.errorDark },
  section:  { display: 'flex', flexDirection: 'column', gap: UI2.popup.contentGap },
};

// width / least height per layout (SZ2.panelModal)
const DIM = { panel: { ...PM, ...PM.tall }, curve: PM, glass: PM, photo: { ...PM, ...PM.sm, ...PM.round }, house: { ...PM, ...PM.house }, light: { ...PM, ...PM.sm }, header: { ...PM, ...PM.top } };

// ── Edge artwork (pure SVG, C2 colours) ─────────────────────────────────────
// 'curve': white S-edge with a brand-blue ribbon riding it
function RibbonEdge() {
  const id = useId().replace(/:/g, '');
  return (
    <svg style={S.edge(PM.edge)} viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`rib-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.primaryLight} />
          <stop offset="0.45" stopColor={C2.primary} />
          <stop offset="0.62" stopColor={C2.primary} stopOpacity="0.25" />
          <stop offset="1" stopColor={C2.primaryLight} />
        </linearGradient>
      </defs>
      <path d="M100 0 H48 C 4 48, -8 112, 8 168 C 26 232, 72 258, 66 310 C 62 350, 10 384, -36 400 H100 Z" fill={`url(#rib-${id})`} />
      <path d="M101 0 H88 C 34 52, 14 112, 20 168 C 28 232, 78 258, 74 312 C 70 352, 46 384, 24 400 H101 Z" fill={C2.white} />
    </svg>
  );
}
// 'house': soft wave edge of the sheet · the panel picture = two nested house shapes, the inner one holding the photo
function WaveEdge() {
  return (
    <svg style={S.edge(PM.house.edge)} viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
      <path d="M101 0 C 46 34, 10 82, 6 140 C 4 190, 18 240, 18 296 C 18 350, 52 388, 101 400 Z" fill={C2.white} />
    </svg>
  );
}
// drawn from the bottom up; the roof starts low enough to clear the logo at the shortest pop-up (minH 440)
function HousePicture({ image }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg style={S.house} viewBox="0 0 236 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={`out-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.primaryLight} stopOpacity="0.75" />
          <stop offset="1" stopColor={C2.primary} />
        </linearGradient>
        <linearGradient id={`foot-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C2.primaryDark} stopOpacity="0" />
          <stop offset="0.36" stopColor={C2.primaryDark} stopOpacity="0.72" />
          <stop offset="0.56" stopColor={C2.primaryDark} />
          <stop offset="1" stopColor={C2.navy} />
        </linearGradient>
        <clipPath id={`in-${id}`}><path d="M80 246 Q94 234 108 246 L198 314 Q208 322 208 336 V520 H0 V306 Z" /></clipPath>
      </defs>
      <path d="M76 180 Q94 164 112 180 L236 278 V520 H0 V242 Z" fill={`url(#out-${id})`} />
      <image href={image} x="0" y="232" width="212" height="224" preserveAspectRatio="xMidYMid slice" clipPath={`url(#in-${id})`} />
      <rect x="0" y="330" width="236" height="190" fill={`url(#foot-${id})`} />
    </svg>
  );
}
// 'glass': pale blue facet in the top-right corner, a white edge and a soft glow under it
function GlassCorner() {
  const id = useId().replace(/:/g, '');
  return (
    <svg style={S.glassCorner} viewBox="0 0 330 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`gc-${id}`} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={C2.white} stopOpacity="0.9" />
          <stop offset="0.5" stopColor={C2.primaryLight} stopOpacity="0.42" />
          <stop offset="1" stopColor={C2.chipBlue} stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={`gs-${id}`} gradientUnits="userSpaceOnUse" x1="165" y1="62" x2="150" y2="102">
          <stop offset="0" stopColor={C2.primaryLight} stopOpacity="0.2" />
          <stop offset="1" stopColor={C2.primaryLight} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 0 C 110 40, 220 86, 330 128 C 230 128, 90 84, 0 0 Z" fill={`url(#gs-${id})`} />
      <path d="M0 0 C 110 40, 220 86, 330 128 V0 Z" fill={`url(#gc-${id})`} />
      <path d="M0 0 C 110 40, 220 86, 330 128" fill="none" stroke={C2.white} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
function BlueCorner({ small = false }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg style={S.corner(small)} viewBox="0 0 216 120" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`cor-${id}`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stopColor={C2.primary} />
          <stop offset="1" stopColor={C2.chipBlue} />
        </linearGradient>
      </defs>
      <path d="M0 0 C 84 14, 122 82, 216 120 V0 Z" fill={`url(#cor-${id})`} />
    </svg>
  );
}

// left edge of the page area (<main>), kept up to date on resize; 0 on pages without a sidebar
function usePageLeft() {
  const [left, setLeft] = useState(0);
  useLayoutEffect(() => {
    const read = () => {
      const main = document.querySelector('main');
      setLeft(main ? Math.max(0, main.getBoundingClientRect().left) : 0);
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  return left;
}

function Brand({ dark }) {
  return (
    <div style={S.brand}>
      <img src={brandLogo} alt="" style={S.logo} />
      <span style={S.wordmark(dark)}>Urban<span style={dark ? undefined : S.accent}>Nest</span></span>
    </div>
  );
}

export default function PanelModal({
  layout = 'panel', title, subtitle, icon, image, art, points = [], label, badge, status, note, footer, long = false, centerBody = false, compact = false, centered = false, width, onClose, children,
}) {
  const cardRef = useRef(null);
  const pageLeft = usePageLeft();
  useModalChrome(onClose, cardRef);
  const base = compact ? { ...(DIM[layout] || DIM.panel), ...PM.compact, ...(centered ? PM.centered : {}) } : (DIM[layout] || DIM.panel);
  // opt-in fixed width (max(w, minW) → exactly minW) + the narrow side panel of the compact pop-ups (PM.compact.panel), so the
  // picture's white edge meets the sheet (the full-size panel left a white gap between them on a narrow card)
  const d = width ? { ...base, w: '0px', minW: width, panel: PM.compact.panel } : base;
  const onTop = layout === 'header';
  const glass = layout === 'glass';
  const inSheet = layout === 'photo' || glass;   // title on the white side

  const titles = (dark) => (
    <div style={S.titles}>
      <h2 style={S.title(dark)}>{title}</h2>
      {subtitle && <p style={S.sub(dark)}>{subtitle}</p>}
    </div>
  );
  const labelRow = label && <div style={S.labelRow}><h3 style={S.label}>{label}</h3>{!onTop && badge}</div>;
  const hasHead = !onTop || label;
  const content = (
    <>
      {centered && (
        <div style={S.headCentered}>
          {icon && (
            <div className="un2-success-breathe" style={S.badgeWrap} aria-hidden="true">
              <span className="un2-success-ring is-loop" style={S.ring} />
              <span className="un2-success-ring is-loop is-late" style={S.ring} />
              <span className="un2-success-badge" style={S.badge}>
                {icon === 'ti-check' ? (
                  <svg className="un2-success-tick is-loop" style={S.tick} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
                  </svg>
                ) : <i className={`ti ${icon}`} />}
              </span>
            </div>
          )}
          <div className="un2-success-rise" style={{ '--k': 1 }}>{titles(false)}</div>
        </div>
      )}
      {hasHead && !centered && (
        <div style={onTop ? S.headTop : compact ? S.headCompact : glass ? { ...S.head, ...S.headWide, ...S.headGlass } : inSheet ? { ...S.head, ...S.headWide } : S.head}>
          {!onTop && !inSheet && <div className="un2-panel-title" style={S.narrow}>{titles(false)}</div>}
          {inSheet && (
            <div style={compact ? S.headIconCompact : S.headIcon}>
              {icon && <span style={UI2.iconBox(SZ2.icon.lg, TONES2.primary)} aria-hidden="true"><i className={`ti ${icon}`} /></span>}
              {titles(false)}
            </div>
          )}
          {labelRow}
        </div>
      )}
      <div className={centered ? 'un2-success-rise' : undefined} style={{ ...S.body(hasHead ? 0 : SP2.xl), ...(centerBody ? S.bodyCenter : {}), ...(centered ? { ...S.bodyCentered, '--k': 3 } : {}) }}>{children}</div>
      {(status || note || footer) && (
        <div className={centered ? 'un2-success-rise' : undefined} style={{ ...S.foot, ...(inSheet ? S.footOpen : {}), ...(centered ? { ...S.footCentered, '--k': 5 } : {}) }}>
          {note ? <span style={S.note} role="alert"><i className="ti ti-alert-circle" aria-hidden="true" />{note}</span> : status}
          {footer && <div style={compact ? { ...S.actsFull, ...(centered ? S.actsCentered : {}) } : S.acts}>{footer}</div>}
        </div>
      )}
    </>
  );

  const LAYOUTS = {
    panel: () => (
      <>
        <div className="un2-modal-media" style={S.side(d.panel, d.minH)}>
          <img src={image || servicePanel} alt="" style={S.panelArt} />
          <div style={S.panelCopy}>
            <Brand dark />
            <div style={S.titles}>
              <h2 style={S.panelTitle}>{title}</h2>
              {subtitle && <p style={S.sub(true)}>{subtitle}</p>}
            </div>
          </div>
        </div>
        <div style={S.sheet(R2.xxl)}>{content}</div>
      </>
    ),
    curve: () => (
      <>
        <div className="un2-modal-media" style={S.side(d.panel + PM.edge, d.minH)}>
          <img src={image || nightPhoto} alt="" className="un2-modal-media-img" style={S.photo('100%', '54%')} />
          <div style={{ ...S.sideCopy, paddingRight: PM.edge }}>
            <Brand dark />
            {titles(true)}
            {points.length > 0 && (
              <ul style={S.points}>
                {points.map(p => <li key={p.text} style={S.point}><i className={`ti ${p.icon}`} style={S.pointIcon} aria-hidden="true" />{p.text}</li>)}
              </ul>
            )}
          </div>
        </div>
        <div style={S.sheet(0)}><span className="un2-modal-media" aria-hidden="true"><RibbonEdge /></span>{content}</div>
      </>
    ),
    glass: () => (
      <>
        <img src={image || glassArt} alt="" className="un2-modal-media" style={S.glassArt} />
        <GlassCorner />
        <div className="un2-modal-media" style={S.side(d.panel, d.minH)}>
          {/* compact (small success pop-up): the smaller stacked logo of the 'photo' layout (roundLogo · roundWord) */}
          <div style={compact ? { ...S.glassSide, paddingTop: SP2.xxl } : S.glassSide}>
            <img src={brandLogo} alt="" style={compact ? S.roundLogo : S.glassLogo} />
            <span style={compact ? S.roundWord : S.glassWord}>UrbanNest</span>
          </div>
        </div>
        <div style={S.glassSheet}>{content}</div>
      </>
    ),
    photo: () => (
      <>
        {/* fixed width (opt-in): the art is sized from the narrow panel (2 × panel, cover, anchored bottom-left) so its white oval —
            which starts at ≈ 46 % of the picture — begins where the sheet does; sized by height alone it left a white gap */}
        <img src={image || roundArt} alt="" className={centered ? 'un2-modal-media un2-modal-media-img' : 'un2-modal-media'}
          style={width ? { ...S.glassArt, width: d.panel * 2, objectFit: 'cover', objectPosition: 'left bottom' } : S.glassArt} />
        <BlueCorner />
        <div className="un2-modal-media" style={S.side(d.panel, d.minH)}>
          <div style={S.roundSide}>
            {width && <span style={S.roundHaze} aria-hidden="true" />}
            <img src={brandLogo} alt="" style={width ? { ...S.roundLogo, position: 'relative' } : S.roundLogo} />
            <span style={width ? { ...S.roundWord, position: 'relative' } : S.roundWord}>UrbanNest</span>
            <span style={width ? { ...S.roundBar, position: 'relative' } : S.roundBar} aria-hidden="true" />
          </div>
        </div>
        <div style={S.glassSheet}>{content}</div>
      </>
    ),
    house: () => (
      <>
        <div className="un2-modal-media" style={S.side(d.panel, d.minH, `linear-gradient(180deg, ${C2.white} 0%, ${C2.primaryTint} 45%, ${C2.chipBlue} 100%)`)}>
          <HousePicture image={image || panelPhoto} />
          <div style={S.houseCopy}>
            <Brand />
            {titles(true)}
          </div>
        </div>
        <div style={S.sheet(0)}><span className="un2-modal-media" aria-hidden="true"><WaveEdge /></span><BlueCorner small />{content}</div>
      </>
    ),
    light: () => (
      <>
        <div className="un2-modal-media" style={S.side(d.panel, d.minH, C2.primaryTint)}>
          <div style={{ ...S.sideCopy, height: '100%', boxSizing: 'border-box' }}>
            <Brand />
            <div style={S.lightArt} aria-hidden="true">{art}</div>
            {titles(false)}
          </div>
        </div>
        <div style={S.sheet(0)}>{content}</div>
      </>
    ),
    header: () => (
      <>
        <div style={S.top}>
          <img src={image || headerArt} alt="" className="un2-modal-media" style={S.topPhoto} />
          <div style={S.topCopy('54%')}><Brand />{titles(false)}</div>
          {badge && <div style={S.topBadge}>{badge}</div>}
        </div>
        <div style={S.sheet(0)}>{content}</div>
      </>
    ),
  };
  const background = layout === 'panel' || layout === 'curve' ? G2.panelModal
    : glass ? `linear-gradient(135deg, ${C2.white} 40%, ${C2.primaryWash} 75%, ${C2.primaryTint} 100%)` : C2.white;

  return createPortal(
    <div className="un2-modal-scrim" style={S.scrim(pageLeft)} onMouseDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={cardRef} tabIndex={-1} className="un2-modal" style={S.card(d, long, background, onTop)}
        role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <button type="button" className="un2-btn" style={S.close} onClick={onClose} aria-label="Close"><i className="ti ti-x" aria-hidden="true" /></button>
        {(LAYOUTS[layout] || LAYOUTS.panel)()}
      </div>
    </div>,
    document.body,
  );
}

// ─── PanelSection — one section of a PanelModal ──────────────────────────────
//   <PanelSection title="Payment">…</PanelSection>
// The first section sits right under the sheet's heading; every next one gets 20 + hairline + 20 above it
// (.un2-panel-sec in utilities.css). Props: title (optional) · children
export function PanelSection({ title, children }) {
  return (
    <section className="un2-panel-sec" style={S.section}>
      {title && <h4 style={UI2.popup.sectionTitle}>{title}</h4>}
      {children}
    </section>
  );
}
