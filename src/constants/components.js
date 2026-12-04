// ─────────────────────────────────────────────────────────────────────────────
// UrbanNest — Design System v2 · Reusable component styles
// VERSION 2 shared styles — the v1 equivalent in this folder is styles.js (older screens).
// Built only from v2 tokens. Spread these into inline styles, then add the
// page-specific bits (position, grid area…) on top:
//
//   import { UI2, TONES2 } from '../../constants';
//   <div style={UI2.card}>
//   <div style={UI2.iconBox(SZ2.icon.md, TONES2.success)}>
//   <span style={UI2.pill(TONES2.warning)}>Next 30 days</span>
//   <button style={UI2.btn.success}>Save</button>
// ─────────────────────────────────────────────────────────────────────────────

import { C2, G2, R2, SH2, TONES2, ACCENT2 } from './colors';
import { F2, FS2, FW2, LH2, LS2, T2 } from './fonts';
import { SP2, SZ2, MOTION2, LAYOUT2, BLUR2, OP2, pad } from './layout';

// Feature / service / amenity chip icons cycle through this harmonised set (no yellow)
const CHIP_ICON_ACCENTS = [ACCENT2.blue, ACCENT2.teal, ACCENT2.violet, ACCENT2.rose];

const center = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const rowBetween = (gap = SP2.md) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap });
const row = (gap = SP2.sm) => ({ display: 'flex', alignItems: 'center', gap });
const hairline = `1px solid ${C2.borderLight}`;
// Small caps label used as a card's heading when it has no icon header ("RENT COLLECTION")
const capsLabel = { ...T2.eyebrow, fontSize: FS2.xs, color: C2.textSecondary, letterSpacing: LS2.wide };

// Layer blur behind frosted-glass surfaces
const GLASS_BLUR = BLUR2.glass;

const btnBase = {
  ...center,
  gap: SP2.sm,
  minHeight: SZ2.control.md,
  padding: pad(SP2.xs, SP2.md),
  border: 'none',
  borderRadius: R2.button,
  fontFamily: F2.body,
  fontSize: FS2.base,
  fontWeight: FW2.medium,
  lineHeight: LH2.heading,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: `filter ${MOTION2.fast}, background ${MOTION2.fast}`,
};
// Round icon-only button (top-bar bell, row actions) — defined once: UI2.btn.icon + UI2.btn.rowIcon
const btnIconRound = (size = SZ2.control.md) => ({
  ...center, position: 'relative', width: size, height: size, flexShrink: 0, padding: 0,
  borderRadius: R2.round, border: 'none', background: 'transparent', color: C2.navyDeep, cursor: 'pointer', fontSize: FS2.xl,
});
// Soft (secondary) button — light blue fill, navy text. Defined once: UI2.btn.soft + UI2.toolbar.button
const btnSoft = { ...btnBase, background: C2.chipBlue, color: C2.navy };

// Pill search field wrapper — defined once here so UI2.searchField and UI2.toolbar.search share it
const searchField = {
  display: 'flex', alignItems: 'center', gap: SP2.sm, height: SZ2.control.md, padding: pad(0, SP2.sm, 0, SP2.lg),
  background: C2.white, border: `1px solid ${C2.cardBorder}`, borderRadius: R2.pill, boxShadow: SH2.control,
};
// The bare text input inside a search field (top bars, list toolbars)
const searchInput = { flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: F2.body, fontSize: FS2.base, color: C2.textPrimary };

// Icon glyph size that fits a given box size
const glyphFor =(size) => (size >= SZ2.icon.lg ? FS2.xxl : size >= SZ2.icon.md ? FS2.xl : size >= SZ2.icon.sm ? FS2.lg : FS2.base);

export const UI2 = {
  // ── Layout helpers ─────────────────────────────────────────────────────────
  center,
  row,
  rowBetween,
  stack:      (gap = SP2.sm) => ({ display: 'flex', flexDirection: 'column', gap }),
  truncate:   { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },

  // ── Surfaces ───────────────────────────────────────────────────────────────
  // Light container = pure white card (G2.glass), NO border, minimal soft shadow (SH2.glass)
  card: {
    fontFamily: F2.body,
    background: G2.glass,
    border: 'none',
    borderRadius: R2.xxl,
    boxShadow: SH2.glass,
    backdropFilter: GLASS_BLUR,
    WebkitBackdropFilter: GLASS_BLUR,
    padding: pad(LAYOUT2.cardY, LAYOUT2.cardX),
  },
  // Dark frosted glass over a photo (sidebar promo copy). Pair with a mask to feather its top.
  darkGlass: {
    background: G2.sidebarPromoGlass,
    backdropFilter: GLASS_BLUR,
    WebkitBackdropFilter: GLASS_BLUR,
  },
  darkCard: {
    fontFamily: F2.body,
    background: G2.darkCard,
    color: C2.onDark.text,
    borderRadius: R2.xxl,
    boxShadow: SH2.dark,
    padding: pad(LAYOUT2.cardY, LAYOUT2.cardY),
  },
  toneCard: (t) => ({
    fontFamily: F2.body,
    position: 'relative',
    overflow: 'hidden',
    background: G2.tone(t),
    border: `1px solid ${t.cardBorder}`,
    borderRadius: R2.xxl,
    boxShadow: SH2.card,
  }),
  tonePanel: (t) => ({
    position: 'relative',
    overflow: 'hidden',
    background: G2.panel(t),
    border: 'none',                 // inner boxes never have a border — the tint groups them
    borderRadius: R2.xl,
    padding: pad(LAYOUT2.cardY, LAYOUT2.cardX),
    boxShadow: 'none',
  }),
  // Inner light-tint tile inside a card (list items, mini panels)
  tile: {
    fontFamily: F2.body,
    background: G2.glassTile,
    border: 'none',                 // no border / hairline ring — soft lift only
    borderRadius: R2.lg,
    boxShadow: SH2.tile,
  },
  listRow: { display: 'flex', alignItems: 'center', gap: LAYOUT2.rowGap, padding: pad(LAYOUT2.rowY, SP2.xs) },   // divider only BETWEEN rows: pair with className="un2-row-divided"

  // ── Card header ────────────────────────────────────────────────────────────
  // Card header = its own zone: title + quiet subtitle, closed by a hairline so it never reads as
  // part of the list below (the first row's own top border is hidden — .un2-card-head + * in utilities.css).
  cardHeader:   { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: LAYOUT2.rowGap, paddingBottom: LAYOUT2.cardHeaderGap, marginBottom: SP2.sm, borderBottom: `1px solid ${C2.borderLight}` },
  cardTitle:    { ...T2.sectionTitle },
  cardSubtitle: { ...T2.cardSubtitle, marginTop: SP2.xxs },

  // ── Text ───────────────────────────────────────────────────────────────────
  text: {
    title:    { fontSize: FS2.base, fontWeight: FW2.semibold, color: C2.textPrimary, lineHeight: LH2.heading },
    // List item title (ListRow) — regular weight (400); pair with UI2.text.meta for its description line
    rowTitle: { fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textPrimary, lineHeight: LH2.heading },   // 400 — every list / item row title
    rowTitleLg: { fontSize: FS2.md, fontWeight: FW2.regular, color: C2.textPrimary, lineHeight: LH2.heading },   // 14 · 400 — rowTitle one step up (card / block titles inside compact cards, e.g. PM Subscription middle column)
    titleLg:  { fontSize: FS2.md, fontWeight: FW2.semibold, color: C2.textPrimary, lineHeight: LH2.heading },
    titleXl:  { fontFamily: F2.body, fontSize: FS2.lg, fontWeight: FW2.semibold, color: C2.textPrimary, lineHeight: LH2.heading },   // Inter 16 semibold — prominent item title (e.g. distribution channel name)
    body:     { ...T2.body },
    // Sub text / description under an item title (list rows, tiles, unit & property cards, addresses):
    // Playfair, 11px, muted grey — the ONE style for every description line. Use it, don't restyle per page.
    meta:     { fontFamily: F2.heading, fontWeight: FW2.regular, fontSize: FS2.xs, color: C2.textMuted, lineHeight: LH2.body },
    label:    { fontSize: FS2.sm, color: C2.textSecondary, lineHeight: LH2.body },
    caption:  { ...T2.caption },
    stat:     { fontSize: FS2.lg, fontWeight: FW2.semibold, color: C2.textPrimary, lineHeight: LH2.tight },
    figure:   { ...T2.figure },
    statLg:   { ...T2.statValue },
    // Numbers are always Inter: semibold here (<= 20px); big display numbers use figure / FW2.light
    number:   { fontFamily: F2.body, fontWeight: FW2.semibold, color: C2.navyDeep, lineHeight: LH2.none },
    lead:     { ...T2.lead },
    quote:    { ...T2.quote },
    eyebrow:  { ...T2.eyebrow },
  },

  // ── Icon boxes / avatars ───────────────────────────────────────────────────
  // tone: a TONES2 entry, or { soft, strong } pair
  iconBox: (size = SZ2.icon.md, tone = TONES2.primary, { round = false, solid = false } = {}) => ({
    ...center,
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: round ? R2.round : (size >= SZ2.icon.md ? R2.lg : R2.md),
    background: solid ? (tone.soft ? G2.toneFill(tone) : tone.strong) : tone.soft,
    color: solid ? C2.white : tone.strong,
    fontSize: glyphFor(size),
  }),
  avatar: (size = SZ2.icon.md, tone = TONES2.primary) => ({
    ...center,
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: R2.round,
    background: tone.soft,
    color: tone.fg,
    fontSize: size >= SZ2.icon.md ? FS2.sm : FS2.xs,
    fontWeight: FW2.semibold,
  }),

  // ── Pills / tags / badges ──────────────────────────────────────────────────
  pill: (tone = TONES2.neutral, { solid = false } = {}) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: SP2.xs,
    padding: pad(SP2.xs, SP2.md),
    borderRadius: R2.pill,
    background: solid ? (tone.soft ? G2.toneFill(tone) : tone.strong) : tone.soft,
    color: solid ? C2.white : tone.fg,
    fontSize: FS2.xs,
    fontWeight: FW2.semibold,
    lineHeight: LH2.heading,
    whiteSpace: 'nowrap',
  }),
  tag: (tone = TONES2.neutral) => ({
    display: 'inline-block',
    padding: pad(SP2.xxs, SP2.sm),
    borderRadius: R2.xs,
    background: tone.soft,
    color: tone.fg,
    fontSize: FS2.xxs,
    fontWeight: FW2.semibold,
    letterSpacing: LS2.wide,
    lineHeight: LH2.body,
  }),
  countBadge: {
    ...center,
    minWidth: SZ2.icon.xs,
    height: SZ2.icon.xs,
    padding: pad(0, SP2.sm),
    borderRadius: R2.pill,
    background: C2.white,          // white pill on the navy sidebar (no yellow in the UI)
    color: C2.navyDeep,
    fontSize: FS2.xs,
    fontWeight: FW2.semibold,
  },
  dot: (color = C2.success) => ({ width: SZ2.dot, height: SZ2.dot, borderRadius: R2.round, background: color, flexShrink: 0 }),
  // Status dot coloured by a tone — red / green use their gradient (G2.toneFill)
  statusDot: (tone = TONES2.success) => ({ width: SZ2.dot, height: SZ2.dot, borderRadius: R2.round, background: G2.toneFill(tone), flexShrink: 0 }),

  // ── Buttons ────────────────────────────────────────────────────────────────
  // App buttons — same four styles as the mobile app (components/Button.tsx).
  // Use these for every new screen:
  //   brand → main action (navy gradient, white text)
  //   soft  → secondary action (light blue fill, navy text)
  //   light → any action on a dark / photo background (white fill, navy text)
  //   RULE: on light / white surfaces the secondary action is ALWAYS soft — never a white button
  //         (light / outline). White buttons are only for dark or photo backgrounds.
  //   textLink → inline navy text action with arrow
  // The older primary / success / dark / outline styles stay for existing pages.
  btn: {
    base:    btnBase,
    brand:   { ...btnBase, background: G2.brandButton, color: C2.white, boxShadow: SH2.brandButton },
    soft:    btnSoft,
    light:   { ...btnBase, background: C2.white, color: C2.navy, boxShadow: SH2.lightButton },
    textLink: {
      display: 'inline-flex', alignItems: 'center', gap: SP2.xs, padding: 0, background: 'none', border: 'none', cursor: 'pointer',
      fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, color: C2.navy, whiteSpace: 'nowrap',
    },
    primary: { ...btnBase, background: G2.primaryButton, color: C2.white, boxShadow: SH2.primary },
    success: { ...btnBase, background: G2.successButton, color: C2.white, boxShadow: SH2.success },
    danger:  { ...btnBase, background: G2.errorButton, color: C2.white, boxShadow: SH2.error },     // destructive action (red gradient)
    dark:    { ...btnBase, background: C2.black, color: C2.white, boxShadow: SH2.darkButton },
    outline: { ...btnBase, background: C2.white, color: C2.textPrimary, border: `1px solid ${C2.cardBorder}`, boxShadow: SH2.control },
    // Tinted secondary action with meaning (no border — buttons are never outlined): UI2.btn.outlineTone(TONES2.success)
    outlineTone: (t = TONES2.primary) => ({ ...btnBase, background: t.soft, color: t.fg }),
    ghostOnDark: { ...btnBase, background: C2.onDark.surface, color: C2.white, border: `1px solid ${C2.onDark.border}`, backdropFilter: BLUR2.md, WebkitBackdropFilter: BLUR2.md },
    link: {
      display: 'inline-flex', alignItems: 'center', gap: SP2.xs, padding: 0, background: 'none', border: 'none', cursor: 'pointer',
      fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, color: C2.primary, whiteSpace: 'nowrap',
    },
    icon: btnIconRound,
    // Small round tinted row action (eye / ✓ / ✕ in tables and list rows): tone glyph on its soft tint;
    // on = false → grey + not-allowed (pair with disabled + a title saying why). Single source for every row icon action.
    rowIcon: (tone = TONES2.primary, on = true) => ({
      ...btnIconRound(SZ2.icon.xs), fontSize: FS2.sm,
      color: on ? tone.strong : C2.textSubtle, background: on ? tone.soft : C2.surfaceMuted, ...(on ? {} : { cursor: 'not-allowed' }),
    }),
    iconOutline: (size = SZ2.control.md) => ({
      ...center, width: size, height: size, flexShrink: 0, padding: 0,
      borderRadius: R2.button, border: `1px solid ${C2.cardBorder}`, background: C2.white, color: C2.textPrimary, cursor: 'pointer', fontSize: FS2.lg,
      boxShadow: SH2.control,
    }),
  },

  // Size modifier — spread AFTER a button style: { ...UI2.btn.outline, ...UI2.btnSm }
  btnSm: { minHeight: SZ2.control.sm, padding: pad(0, SP2.md), fontSize: FS2.sm, gap: SP2.xs },

  // STANDARD SMALL BUTTON — fixed width so a column of row actions (View · List · View Unit · Resume) all match.
  // Spread after a button colour: { ...UI2.btn.brand, ...UI2.btnSmStd }  (primary small button = brand colour)
  btnSmStd: { minHeight: SZ2.control.sm, width: SZ2.btnSm.w, padding: pad(0, SP2.sm), fontSize: FS2.sm, gap: SP2.xs, justifyContent: 'center' },

  // STANDARD PHOTO TAG — dark translucent label sitting ON a photo (PropertyCard type label · PM Services add-on ribbon).
  //   <span style={UI2.photoTag}>Condominium</span>   (position the row of tags per use: absolute top-left SP2.sm)
  photoTag: {
    display: 'inline-flex', alignItems: 'center', padding: pad(SP2.xs, SP2.md), borderRadius: R2.pill,
    background: C2.photoBadge, color: C2.white, fontSize: FS2.sm, fontWeight: FW2.semibold, lineHeight: LH2.heading,
    backdropFilter: BLUR2.sm, WebkitBackdropFilter: BLUR2.sm, whiteSpace: 'nowrap',
  },

  // STANDARD GLASS PHOTO TAG (compact) — frosted-glass label ON a card photo (PM Services add-on ribbon / Sample / Added).
  // Smoked navy glass (C2.photoGlass 45% — a clear 8% fill vanished on bright photos) + white glass edge + frosted-card
  // blur + soft text shadow, so the white text reads on ANY photo; fixed height SZ2.photoTagSm (20),
  // 10px Regular white text, 8px side padding. Use it for any small tag over a photo on a card; UI2.photoTag (dark navy,
  // 12px semibold) stays for the larger Portfolio property-card label.
  //   <div style={{ position: 'absolute', top: SP2.sm, left: SP2.sm, display: 'flex', gap: SP2.xs }}>
  //     <span style={UI2.photoTagGlass}>Instant Decision</span>
  //   </div>
  photoTagGlass: {
    display: 'inline-flex', alignItems: 'center', height: SZ2.photoTagSm, boxSizing: 'border-box', padding: pad(0, SP2.sm),
    borderRadius: R2.pill, border: `1px solid ${C2.onDark.border}`, background: C2.photoGlass, color: C2.white, textShadow: C2.photoGlassText,
    fontFamily: F2.body, fontSize: FS2.xxs, fontWeight: FW2.regular, lineHeight: LH2.heading, whiteSpace: 'nowrap',
    backdropFilter: BLUR2.glass, WebkitBackdropFilter: BLUR2.glass,
  },

  // SHADED PHOTO CAPTION — white text straight on a photo over a soft navy shade (no box, no blur):
  //   <div style={{ position: 'relative', overflow: 'hidden' }}> <img …/> <span style={UI2.photoShade.layer} />
  //     <div style={UI2.photoShade.copy}>…white text (C2.onDark)…</div> </div>
  photoShade: {
    layer: { position: 'absolute', inset: 0, background: G2.photoShade, pointerEvents: 'none' },
    copy:  { position: 'absolute', left: SP2.xl, right: SP2.xl, bottom: SP2.md + SP2.xxs, color: C2.white, textShadow: C2.photoGlassText },
  },

  // STANDARD EXTRA-SMALL BUTTON — use wherever a normal / small button looks bulky or there's no room
  // (actions inside tiles, dense cards, tight rows). Size only — spread AFTER a colour:
  //   { ...UI2.btn.brand, ...UI2.btnXs }  ·  { ...UI2.btn.soft, ...UI2.btnXs }  ·  icon: <i style={UI2.btnXsIcon} />
  // 28 high (SZ2.control.sm — user found 24 too short) · 10 side padding · 11px Medium text · 4 gap. First used: PM Services Included tiles.
  btnXs:       { minHeight: SZ2.control.sm, padding: pad(0, SP2.sm + SP2.xxs), fontSize: FS2.xs, gap: SP2.xs },
  btnXsIcon:   { fontSize: FS2.sm },                                                       // 12 — icon inside a btnXs button

  // STANDARD COMPACT CONTROL SIZE — every compact control shares it (same box size, same text size):
  //   compact inputs (FIELD2.inputSm) · choice / amenity tiles (ChoiceTile) · any future compact chip-row control
  //   { ...UI2.<style>, ...UI2.compact }   — size only (height · side padding · text), never colours
  compact:     { minHeight: SZ2.control.md, padding: pad(0, SP2.sm), fontSize: FS2.sm },   // 34 high · 8 side padding · 12 text
  compactIcon: { fontSize: FS2.md },                                                         // 14 — leading icon inside a compact control

  // STANDARD SELECTED-TICK BADGE — the round ✓ in the corner of a selected photo / media tile (same 18px as the
  // Checkbox box, light primary-blue gradient, white 11px ✓). Position it per use (absolute top-right).
  checkBadge:  { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: SZ2.check, height: SZ2.check, borderRadius: R2.round, background: G2.primaryButton, color: C2.white, fontSize: FS2.xs, flexShrink: 0 },

  // Small bordered "label value" chip, e.g. Occupancy 92%
  metricChip: {
    display: 'inline-flex', alignItems: 'center', gap: SP2.xs, padding: pad(SP2.xs, SP2.sm),
    borderRadius: R2.pill, background: C2.background, border: `1px solid ${C2.cardBorder}`,
    fontSize: FS2.xs, color: C2.textSecondary, lineHeight: LH2.heading, whiteSpace: 'nowrap',
  },

  // ── Inputs ─────────────────────────────────────────────────────────────────
  // Pill search field wrapper (pair with className="un2-focus-ring")
  searchField,
  // Its text input (no box of its own) — every search box: top bars + list toolbars
  searchInput,

  // ── Open page header block (PM Approvals is the reference) — single source for its vertical rhythm ──
  //   <section style={UI2.pageHead.block}>
  //     title (T2.heroHeading) + subtitle (T2.lead)
  //     <div style={UI2.pageHead.next}>  tabs / toolbar row  </div>      ← SP2.xl under the title
  //     <div style={UI2.pageHead.stats}> <HeroStats …/> </div>             ← SP2.xxl under that row
  //   </section>                                                          ← SP2.sm extra air before the first panel
  // open page heading (PM Listings is the reference): title + subtitle left · actions right · tabs under it
  pageHead: {
    block: { paddingBottom: SP2.sm },
    row:   { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: SP2.lg, flexWrap: 'wrap' },
    copy:  { display: 'flex', flexDirection: 'column', gap: SP2.xs, minWidth: 0 },
    title: { ...T2.heroHeading, margin: 0 },
    sub:   { ...T2.lead, margin: 0 },
    next:  { marginTop: SP2.xl },
    stats: { marginTop: SP2.xxl },
  },
  // ── Page section (PM Approvals / Listings are the reference) — every section under the header block:
  //   heading → content LAYOUT2.sectionGap (16) apart, plus SP2.sm extra air above the section (on top of the
  //   shell's section gap) so each section reads as its own block.  <section style={UI2.pageSection}>…</section>
  pageSection: { display: 'flex', flexDirection: 'column', gap: LAYOUT2.sectionGap, minWidth: 0, paddingTop: SP2.sm },

  // ── List toolbar (Listings is the reference) — single source for every "search · Options ▸ filters" toolbar ──
  //   <div className="un2-tray-tools" style={UI2.toolbar.tools}>
  //     <label className="un2-focus-ring un2-tray-search" style={UI2.toolbar.search}>
  //       <i className="ti ti-search" style={UI2.toolbar.searchIcon} /> <input style={UI2.searchInput} … />
  //     </label>
  //     <ActionTray compact label="Options">
  //       <div style={UI2.toolbar.menuWrap}><FilterMenu triggerStyle={UI2.toolbar.button} … /></div> …
  //     </ActionTray>
  //   </div>
  toolbar: {
    // list heading line: underline tabs left · actions right (Property List pages · PM All Properties)
    tabsLine:   { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: SP2.md, flexWrap: 'wrap' },
    tabsWrap:   { flex: '1 1 auto', minWidth: 0 },
    tools:      { ...row(LAYOUT2.inlineGap), marginLeft: 'auto', justifyContent: 'flex-end', flexWrap: 'wrap' },   // stays on the right, also when it wraps
    search:     { ...searchField, width: SZ2.searchSm, maxWidth: '100%' },   // compact search box
    searchIcon: { fontSize: FS2.lg, color: C2.textSecondary },
    menuWrap:   { flexShrink: 0 },   // FilterMenu with a custom trigger spans its parent — this keeps it button-sized
    button:     btnSoft,   // the soft (secondary) button — Filter / Sort triggers on a light surface
  },

  // ── Misc ───────────────────────────────────────────────────────────────────
  progressTrack: { height: SZ2.progress, borderRadius: R2.pill, background: C2.surfaceMuted, overflow: 'hidden' },
  progressFill:  (pct, bg = G2.successBar) => ({ width: `${pct}%`, height: '100%', borderRadius: R2.pill, background: bg }),
  divider:       { height: SZ2.hairline, background: C2.border, border: 'none' },
  empty:         { padding: pad(SP2.xxl, SP2.sm), textAlign: 'center', color: C2.textMuted, fontSize: FS2.base },
  // Left-aligned one-line empty note at the top of a card body ("No open tickets.")
  emptyInline:   { padding: pad(SP2.xs, 0, SP2.md), textAlign: 'left', color: C2.textMuted, fontSize: FS2.base },
  // Hover list row (avatar + name + meta + trailing pill). Pair with className="un2-row-hover".
  listRowHover:  { display: 'flex', alignItems: 'center', gap: LAYOUT2.rowGap, padding: pad(LAYOUT2.rowY, SP2.sm), borderRadius: R2.md },
  // Loading placeholder block. Pair with className="un2-skel".
  skeleton: (width, height, { onDark = false } = {}) => ({
    display: 'inline-block', width, height, ...(onDark ? { opacity: OP2.faint } : {}),
  }),

  // Recessed panel inside a card (expanded thread, inline form)
  inset: { background: C2.background, border: 'none', borderRadius: R2.lg, padding: SP2.md },

  // ── Filter chips (segmented choices above a list) ─────────────────────────
  //   <button style={UI2.filterChip(active)}>Vacant (1)</button>
  filterChip: (active = false) => ({
    ...center, minHeight: SZ2.control.sm, padding: pad(0, SP2.md), borderRadius: R2.button, cursor: 'pointer',   // same radius as every button
    border: `1px solid ${active ? 'transparent' : C2.cardBorder}`,   // selected = brand gradient (same as UI2.btn.brand)
    background: active ? G2.brandButton : C2.white,
    color: active ? C2.white : C2.textPrimary,
    boxShadow: active ? SH2.brandButton : SH2.control,
    fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, whiteSpace: 'nowrap',
  }),
  // Glass chip on a dark / photo background (hero amenities)
  chipOnDark: {
    display: 'inline-flex', alignItems: 'center', gap: SP2.xs, minHeight: SZ2.control.sm, padding: pad(0, SP2.md),
    borderRadius: R2.button, border: `1px solid ${C2.onDark.border}`, background: C2.onDark.surface, color: C2.white,
    fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, whiteSpace: 'nowrap',
    backdropFilter: BLUR2.sm, WebkitBackdropFilter: BLUR2.sm,
  },

  // ── Form fields ────────────────────────────────────────────────────────────
  // Pair with className="un2-focus-ring" on a wrapper for the focus glow.
  input: {
    width: '100%', height: SZ2.control.md, padding: pad(0, SP2.md), boxSizing: 'border-box',
    border: `1px solid ${C2.cardBorder}`, borderRadius: R2.md, background: C2.white, outline: 'none',
    fontFamily: F2.body, fontSize: FS2.base, color: C2.textPrimary,
  },
  select: {
    width: '100%', height: SZ2.control.md, padding: pad(0, SP2.sm), boxSizing: 'border-box', cursor: 'pointer',
    border: `1px solid ${C2.cardBorder}`, borderRadius: R2.md, background: C2.white, outline: 'none',
    fontFamily: F2.body, fontSize: FS2.base, color: C2.textPrimary,
  },

  // ── Chat bubbles ───────────────────────────────────────────────────────────
  //   mine = true → right-aligned blue bubble; false → left white bubble
  bubble: (mine = false) => ({
    maxWidth: '80%', padding: pad(SP2.sm, SP2.md), fontSize: FS2.sm, lineHeight: LH2.body,
    alignSelf: mine ? 'flex-end' : 'flex-start',
    background: mine ? C2.primarySoft : C2.white,
    color: mine ? C2.primaryDark : C2.textPrimary,
    border: mine ? 'none' : `1px solid ${C2.border}`,
    borderRadius: mine ? pad(R2.lg, R2.lg, R2.xs, R2.lg) : pad(R2.lg, R2.lg, R2.lg, R2.xs),
  }),

  // ── Icons ──────────────────────────────────────────────────────────────────
  btnIcon:  { fontSize: FS2.md },                                  // leading icon inside a button
  // Unavailable action — spread AFTER a button style: { ...UI2.btn.soft, ...UI2.btnOff } (+ disabled attr + a title
  // explaining why). One look for every "not available yet" button.
  btnOff:   { opacity: OP2.muted, cursor: 'not-allowed', boxShadow: 'none' },
  // Unavailable action ON THE PAGE ARTWORK (wave backdrop / photo — where buttons are UI2.btn.light): fading it would
  // make it vanish into the art, so it stays an opaque white button and only its text / icon go grey.
  //   { ...UI2.btn.light, ...UI2.btnOffOnArt }
  btnOffOnArt: { color: C2.textMuted, cursor: 'not-allowed' },
  chevron:  { fontSize: FS2.xl, color: C2.textSecondary },         // "go to" chevron on cards / rows
  minWidth0:{ minWidth: 0 },                                       // let a flex child truncate
  // Limit text to N lines with an ellipsis
  clamp: (lines = 2) => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
  errorBanner:   {
    display: 'flex', alignItems: 'center', gap: SP2.sm, padding: pad(SP2.md, SP2.lg), borderRadius: R2.lg,
    background: C2.errorTint, border: `1px solid ${C2.errorLight}`, color: C2.errorDark, fontSize: FS2.base,
  },
  thumb: { width: SZ2.thumb.w, height: SZ2.thumb.h, borderRadius: R2.lg, objectFit: 'cover', display: 'block', boxShadow: SH2.md },

  // ── Photo tiles + upload slots (PhotoBento gallery, floor plans) ──────────
  //   <div className="un2-zoom" style={UI2.photoTile}><img style={UI2.photoMedia} /></div>
  //   <button className="un2-raise" style={UI2.addTile(busy)}><i style={UI2.addTileIcon} /> Add images</button>
  // The add tile is the ONE place a dashed outline is used — it marks an empty upload slot, not a container.
  photoTile:   { position: 'relative', overflow: 'hidden', borderRadius: R2.xl, background: C2.surfaceMuted, boxShadow: SH2.md, minHeight: 0 },
  photoMedia:  { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  addTile: (busy = false) => ({
    ...center, flexDirection: 'column', gap: SP2.xs, width: '100%', height: '100%', minHeight: 0, padding: 0, boxSizing: 'border-box',
    borderRadius: R2.xl, border: `${SZ2.dashed}px dashed ${C2.cardBorder}`, background: C2.primaryWash,
    color: C2.textSecondary, fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, lineHeight: LH2.heading,
    cursor: busy ? 'progress' : 'pointer',
  }),
  addTileIcon: { fontSize: FS2.xxl, color: C2.primary },
  // "+N photos" overlay on the last gallery tile: navy scrim + white count (PhotoBento `more`)
  photoMore:      { ...center, flexDirection: 'column', gap: SP2.xxs, position: 'absolute', inset: 0, background: G2.photoMore, color: C2.white, fontFamily: F2.body, pointerEvents: 'none' },
  photoMoreCount: { ...T2.figureMd, color: C2.white },
  photoMoreText:  { fontSize: FS2.sm, fontWeight: FW2.medium, lineHeight: LH2.heading },
  // Small round "×" on a photo (remove) — light button rule: white fill on photos
  photoRemove: { ...center, position: 'absolute', top: SP2.xs, right: SP2.xs, width: SZ2.icon.xs, height: SZ2.icon.xs, padding: 0, border: 'none', borderRadius: R2.round, background: C2.white, color: C2.navyDeep, boxShadow: SH2.lightButton, fontSize: FS2.sm, cursor: 'pointer' },
  // Round light arrow on a photo (gallery ‹ ›): position left / right with UI2.photoArrow('left')
  // STANDARD carousel / sideways-row arrow — round white button, navy chevron, soft lift; both arrows always look the
  // same (user rule) — at the end of the row the arrow is just inactive (not-allowed cursor), never faded / flattened.
  // Use the Carousel component (components/ui/Carousel.jsx) for a whole scrolling row; this style alone for a
  // hand-placed arrow:  <button style={UI2.carouselArrow(atStart)}><i className="ti ti-chevron-left" /></button>
  carouselArrow: (disabled = false) => ({ ...center, flexShrink: 0, width: SZ2.control.md, height: SZ2.control.md, padding: 0, border: 'none', borderRadius: R2.round, background: C2.white, color: C2.navyDeep, boxShadow: SH2.lightButton, fontSize: FS2.lg, cursor: 'pointer', ...(disabled ? { cursor: 'not-allowed' } : {}) }),   // disabled keeps the SAME look (white · shadow · navy chevron) — only the cursor changes
  photoArrow: (side = 'left') => ({ ...center, position: 'absolute', top: '50%', [side]: SP2.md, transform: 'translateY(-50%)', width: SZ2.control.md, height: SZ2.control.md, padding: 0, border: 'none', borderRadius: R2.round, background: C2.white, color: C2.navyDeep, boxShadow: SH2.lightButton, fontSize: FS2.lg, cursor: 'pointer' }),

  // ── Tables (DataTable) — one style per column TYPE, used by every table ────
  table: {
    // Layout (Stripe / Linear / Airbnb-host pattern): header = soft rounded grey band, no underline ·
    // rows ~44px tall with faint separators + hover tint · cell padding = header padding so text lines up
    headBand:  { background: C2.background, borderRadius: R2.md, padding: pad(SP2.sm, SP2.md) },
    rowPad:    pad(LAYOUT2.rowY, SP2.md),   // row height = LAYOUT2.rowY (same as list / label-value rows)
    rule:      C2.divider,        // line between rows — same barely-visible divider as list rows
    ruleLight: C2.divider,
    // ONE size + ONE weight for every cell (13px Regular) — names, dates, categories and amounts alike.
    // Only colour differs (grey for secondary, green / red sign colour on amounts via UI2.signColor).
    // Header is LARGER than the content (14px Medium vs 13px Regular cells) so the two are clearly distinct.
    th:        { fontFamily: F2.body, fontSize: FS2.md, fontWeight: FW2.medium, lineHeight: LH2.heading, color: C2.textSecondary, whiteSpace: 'nowrap' },   // header 14px Medium — LARGER than the 13px cells
    cell:      { minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: F2.body, lineHeight: LH2.heading },
    primary:   { fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textPrimary },                                         // main entity
    secondary: { fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textSecondary, fontVariantNumeric: 'tabular-nums' },  // dates, refs
    text:      { fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textPrimary },                                       // plain values — identical to primary
    amount:    { fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textPrimary, fontVariantNumeric: 'tabular-nums' },   // money — same size + weight as all cells
    status:    { overflow: 'visible', fontSize: FS2.base, fontWeight: FW2.regular, color: C2.textPrimary },                       // pill / dot+word rendered by the column — never clipped; anything plain inside gets the standard 13px cell text
  },

  // MINI TABLE (<DataTable size="sm">) — the same table one size step down, for tight panels (PM Transactions beside the
  // detail card). ONLY sizes + spacing change: font family, weights, colours, alignment stay identical (user 2026-11-27).
  //   heading 13 Medium · cells 12 Regular · vertical padding = the standard table (row 8 · heading band 8 — user: keep the vertical space the same) · sides 8 · column gap 12
  tableSm: {
    headPad:   pad(SP2.sm, SP2.sm),          // vertical = standard heading band (8)
    rowPad:    pad(LAYOUT2.rowY, SP2.sm),     // vertical = standard row (LAYOUT2.rowY 8)
    thSize:    FS2.base,
    cellSize:  FS2.sm,
    columnGap: SP2.md,   // 12 — keeps the 7-col Transactions table inside its card (no stray sideways scrollbar)
  },

  // ── Dashboard card patterns (Landlord Dashboard is the reference) ──────────
  //   <SectionCard style={UI2.cardFill}>                         body is a column → footer pins to the bottom
  //     <div style={UI2.labelRow}><span style={UI2.capsLabel}>Rent collection</span>
  //                               <span style={UI2.context}><i className="ti ti-calendar" /> This month</span></div>
  //     …  <div style={UI2.subhead}>Recent payments</div>  …
  //     <div style={UI2.cardFoot}>Last month <span style={UI2.strong}>$412,800</span>
  //                               <span style={UI2.delta(true)}>+3.8% MoM</span></div>
  //   </SectionCard>
  cardFill:  { display: 'flex', flexDirection: 'column' },
  // Quick actions grid: <ActionTile plain> (icon over label) in a 2 × 2 grid
  //   <div style={UI2.quickActions}> <ActionTile plain …/> ×4 </div>   (2 columns · rows SP2.lg apart)
  // paddingTop / paddingBottom SP2.md = a list row's own padding (UI2.listRowHover), so the icons sit the same
  // distance from the header line and the card bottom as the rows of a list card (e.g. Recent Unit Activities)
  quickActions: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: SP2.lg, rowGap: SP2.lg, alignItems: 'start', paddingTop: SP2.md, paddingBottom: SP2.md },
  capsLabel,
  labelRow:  { ...rowBetween(), flexWrap: 'wrap', rowGap: SP2.xs, marginBottom: SP2.lg },        // caps label · context on the right
  context:   { display: 'flex', alignItems: 'center', gap: SP2.xs, ...T2.caption },               // small grey "icon + text" (This month, Target 96%)
  subhead:   { ...capsLabel, margin: pad(SP2.xl, 0, SP2.xs) },                                    // caps sub-section title inside a card body
  cardFoot:  { ...rowBetween(), flexWrap: 'wrap', rowGap: SP2.xs, marginTop: 'auto', paddingTop: SP2.md, borderTop: hairline, ...T2.label },
  strong:    { fontWeight: FW2.semibold, color: C2.textPrimary },                                 // emphasised value inside a sentence
  delta:     (up = true) => ({ display: 'inline-flex', alignItems: 'center', gap: SP2.xxs, fontWeight: FW2.semibold, color: up ? C2.successStrong : C2.errorDark }),
  // Status in tables / lists: coloured dot + coloured word, NO box / background — ● Active / ● Overdue.
  //   <span style={UI2.statusPill(TONES2.success)}><span style={UI2.statusDot(TONES2.success)} />Collected</span>
  statusPill: (tone = TONES2.success) => ({ display: 'inline-flex', alignItems: 'center', gap: SP2.sm, padding: 0, background: 'none', color: tone.fg, fontFamily: F2.body, fontSize: FS2.base, fontWeight: FW2.regular, lineHeight: LH2.heading, whiteSpace: 'nowrap' }),   // same 13px Regular as table cells
  // Status CHIP on a page header / picture (listing wizards "● Listing Status: Draft", user 2026-12-04): white pill · soft
  // shadow · dot · label 500 + value semibold.
  //   <span style={UI2.statusChip()}><span style={UI2.statusDot(TONES2.neutral)} /><span><span style={UI2.statusChipLabel}>Listing Status:</span> Draft</span></span>
  statusChip: (tone = TONES2.neutral) => ({ ...UI2.pill(tone), minHeight: SZ2.control.md, padding: `0 ${SP2.lg}px`, gap: SP2.sm, background: C2.white, color: C2.textPrimary, fontSize: FS2.base, fontWeight: FW2.semibold, boxShadow: SH2.control, flexShrink: 0 }),
  statusChipLabel: { fontWeight: FW2.medium },
  // Colour-only sign for amounts inside tables / text (no size or weight change): UI2.signColor(isPositive)
  signColor: (positive = true) => ({ color: positive ? C2.successStrong : C2.errorDark }),
  amount:    (positive = true) => ({ fontSize: FS2.base, fontWeight: FW2.semibold, color: positive ? C2.successStrong : C2.errorDark }),
  // Legend: ● key ………… value  (charts, rings)
  legendRow: { ...rowBetween(), fontSize: FS2.sm, color: C2.textSecondary, lineHeight: LH2.heading },
  // Label ……… value row in a details list (unit / lease facts): LAYOUT2.rowY padding, hairline between rows
  //   rows.map((r, i) => <div style={UI2.kvRow(i === 0)}><span>{r.lbl}</span><span style={UI2.kvVal}>{r.val}</span></div>)
  kvRow: (first = false) => ({ ...rowBetween(), fontSize: FS2.sm, fontWeight: FW2.regular, color: C2.textSecondary, lineHeight: LH2.heading, padding: pad(LAYOUT2.rowY, 0), ...(first ? {} : { borderTop: `1px solid ${C2.divider}` }) }),
  kvVal: { ...rowBetween(SP2.sm), justifyContent: 'flex-end', fontWeight: FW2.semibold, color: C2.textPrimary, textAlign: 'right', minWidth: 0 },
  legendKey: { display: 'flex', alignItems: 'center', gap: SP2.sm },
  legendVal: { fontWeight: FW2.semibold, color: C2.textPrimary },
  // List item marked by a coloured left rule instead of a box (tickets by priority): UI2.accentItem(TONES2.error)
  accentItem: (tone = TONES2.primary) => ({ padding: pad(SP2.xxs, 0, SP2.xxs, SP2.md), borderLeft: `${SZ2.accentBar}px solid ${tone.strong}`, marginTop: SP2.lg }),
  // Section heading INSIDE a divided panel column (un2-cols): plain icon + Playfair title, no box
  colHead:   { display: 'flex', alignItems: 'center', gap: SP2.sm, minWidth: 0 },
  colIcon:   { fontSize: FS2.xl, color: C2.primary, flexShrink: 0 },
  // Feature chip — ONE standard for features, services, amenities: neutral grey chip + dark text,
  // only the icon is coloured: <span style={UI2.featureChip()}><i style={UI2.featureChipIcon(i)} /> WiFi</span>
  // (the tone argument is ignored — chips are never colour-filled)
  featureChip: () => ({
    display: 'inline-flex', alignItems: 'center', gap: SP2.sm, padding: pad(SP2.xs, SP2.md), borderRadius: R2.md,
    background: TONES2.neutral.soft, color: TONES2.neutral.fg, fontFamily: F2.body, fontSize: FS2.sm, fontWeight: FW2.medium, lineHeight: LH2.heading, whiteSpace: 'nowrap',
  }),
  // Icon colour inside a feature chip — cycles blue · teal · violet · rose by index
  featureChipIcon: (i = 0) => ({ color: CHIP_ICON_ACCENTS[i % CHIP_ICON_ACCENTS.length].fg }),
  // Borderless tinted row at the bottom of a card (feature teaser / shortcut)
  tintRow:   { display: 'flex', alignItems: 'center', gap: SP2.md, padding: SP2.md, borderRadius: R2.lg, background: C2.primaryWash },
};

// ── Clipped table cell — wrap a long text value (name, role) so the column stops at SZ2.tableCellMax and the text
//    ends in "…" (full text on hover via title). DataTable columns are never narrower than their content, so the
//    clip has to sit on the content:  render: r => <span style={UI2.tableClip} title={r.name}>{r.name}</span>
UI2.tableClip = { display: 'block', maxWidth: SZ2.tableCellMax, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

// ── Table pager (footer under a DataTable: "Showing x of y" · ‹ 1 › ) — single source for every v2 table footer ──
//   <div style={UI2.pager.foot}><span>Showing 4 of 4 …</span>
//     <div style={UI2.pager.row}><button style={UI2.pager.btn} disabled>‹</button><span style={UI2.pager.current}>1</span>…</div></div>
// (PM Subscription & Billing · PM Transactions)
UI2.pager = {
  foot:    { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap', ...T2.caption },
  row:     UI2.row(SP2.xs),
  // SMALL size (user 2026-11-27: the 34px pager was bulky) — 28px (SZ2.control.sm) squares, 12px page number / chevrons
  btn:     { ...UI2.btn.iconOutline(SZ2.control.sm), fontSize: FS2.md, cursor: 'not-allowed' },   // prev / next (disabled while there is one page) — full look, no fade
  current: { ...UI2.btn.brand, width: SZ2.control.sm, minHeight: SZ2.control.sm, padding: 0, fontSize: FS2.sm, justifyContent: 'center', cursor: 'default' },
};

// ── Step-form page (step list on the left │ form in ONE white card) — single source: PM My Profile · Org PMS onboarding ──
//   <Grid layout="steps" as="div" style={UI2.stepForm.body}>
//     <div style={UI2.stepForm.steps}><StepList … /></div>
//     <div style={UI2.stepForm.scroll}> <div style={UI2.stepForm.card}> head · fields · foot </div> <PageFooter /> </div>
//   </Grid>
// The page itself doesn't scroll (PMPageShell contained) — only the form column does.
UI2.stepForm = {
  steps:    { alignSelf: 'stretch', paddingRight: SP2.xl, borderRight: `${SZ2.hairline}px solid ${C2.border}` },
  body:     { flex: '1 1 0', minHeight: 0, alignItems: 'stretch' },
  scroll:   { minHeight: 0, overflowY: 'auto', padding: pad(SP2.xs, SP2.xs, LAYOUT2.pageBottom) },   // xs inset → card shadow isn't clipped
  card:     { ...UI2.card, ...UI2.stack(SP2.xl), padding: pad(SP2.xxl, SP2.xxl), maxWidth: SZ2.modal.lg, width: '100%', boxSizing: 'border-box', minWidth: 0 },
  title:    { ...T2.pageTitle, margin: 0 },
  sub:      { ...T2.label, margin: `${SP2.xs}px 0 0` },
  note:     (tone) => ({ ...UI2.tintRow, background: tone.tint, color: tone.fg, ...T2.label }),
  noteIcon: { fontSize: FS2.lg, flexShrink: 0 },
  foot:     { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap', paddingTop: SP2.lg, borderTop: `${SZ2.hairline}px solid ${C2.border}` },
  footNote: { ...UI2.btn.link, cursor: 'default' },
  footActs: { ...UI2.row(SP2.sm), marginLeft: 'auto' },
};
// long step lists (5+): the step column scrolls by itself; xs inset so the current step's halo isn't clipped
UI2.stepForm.stepsScroll = { ...UI2.stepForm.steps, minHeight: 0, overflowY: 'auto', paddingLeft: SP2.xs, marginLeft: -SP2.xs, paddingBottom: LAYOUT2.pageBottom };

// Navy sidebar brand block (house logo · "UrbanNest" · caps sub line) — NavF, NavPM, Verify Ownership side column
//   <div style={UI2.sidebarBrand.logo}><img style={UI2.sidebarBrand.mark} /><div><div style={UI2.sidebarBrand.name}>UrbanNest</div>
//     <div style={UI2.sidebarBrand.sub}>Landlord Portal</div></div></div>
UI2.sidebarBrand = {
  logo: { ...UI2.row(SP2.sm), padding: pad(SP2.xl, SP2.lg), cursor: 'pointer', flexShrink: 0 },
  mark: { height: SZ2.icon.md, width: 'auto', aspectRatio: SZ2.brandLogoRatio, flexShrink: 0, display: 'block' },
  name: { ...T2.brandTitle, lineHeight: LH2.tight, letterSpacing: LS2.snug },
  sub:  { ...T2.eyebrow, color: C2.sidebarTextMuted, marginTop: SP2.xs },
};

// Navy sidebar promo at the bottom — building photo bleeding up behind the column (masked) + frosted copy panel.
// NavF, NavPM, Verify Ownership side column. Pass the photo: UI2.sidebarPromo.photo(sidebarBuilding)
//   <div style={UI2.sidebarPromo.wrap}>
//     <div style={UI2.sidebarPromo.photo(img)} aria-hidden="true" />
//     <div style={UI2.sidebarPromo.copy}><div style={UI2.sidebarPromo.glass} aria-hidden="true" />
//       <div style={UI2.sidebarPromo.title}>…</div><div style={UI2.sidebarPromo.text}>…</div></div>
//   </div>
UI2.sidebarPromo = {
  wrap:  { position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column' },
  photo: (img) => ({
    width: '100%', aspectRatio: SZ2.promoPhotoRatio, flexShrink: 0,
    marginTop: -SZ2.promoBleed, marginBottom: -SZ2.promoOverlap,
    backgroundImage: `${G2.sidebarPromoPhotoScrim}, url(${img})`,
    backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat',
    WebkitMaskImage: G2.sidebarPromoPhotoMask, maskImage: G2.sidebarPromoPhotoMask,
    pointerEvents: 'none',
  }),
  copy:  { position: 'relative', padding: pad(SP2.xl, SP2.lg, SP2.xl) },
  glass: {
    ...UI2.darkGlass,
    position: 'absolute', left: 0, right: 0, top: -SZ2.promoGlassBleed, bottom: 0,
    WebkitMaskImage: G2.sidebarPromoGlassMask, maskImage: G2.sidebarPromoGlassMask,
    pointerEvents: 'none',
  },
  title: {
    position: 'relative',
    fontFamily: F2.heading, fontSize: FS2.xl, fontWeight: FW2.semibold, color: C2.white,
    lineHeight: LH2.tight, letterSpacing: LS2.snug, marginBottom: SP2.sm,
  },
  text:  { position: 'relative', fontSize: FS2.sm, lineHeight: LH2.body, color: C2.onDark.textMuted, marginBottom: SP2.xl },
};

// ── POP-UP CONTENT (PanelModal — the standard pop-up, user 2026-12-01) — one source for the text + spacing of every pop-up:
//   heading 18 (the sheet) → 16 → content · sections: 20 + hairline + 20 · section heading 16 → 16 → content ·
//   rows / paragraphs 12 apart · row title 14 semibold → 4 → description 12 grey
// Use <PanelSection title> for sections and <FormattedText> for long backend text; never restyle per pop-up.
UI2.popup = {
  heading:      { ...T2.sectionTitle, fontSize: FS2.xl, color: C2.navyDeep, margin: 0 },
  sectionTitle: { ...UI2.cardTitle, margin: 0 },
  divider:      { marginTop: SP2.xl, paddingTop: SP2.xl, borderTop: `${SZ2.hairline}px solid ${C2.divider}` },   // above every section except the first
  contentGap:   SP2.lg,    // heading → content
  rowGap:       SP2.md,    // between rows / paragraphs / fields
  // last field of a short pop-up is a dropdown → room under it for its open list (n options), so the list never covers the buttons
  // or comes out of the pop-up:  <div style={UI2.popup.menuSpace(options.length)} />
  menuSpace:    (n) => ({ height: Math.min(SZ2.menu.maxH, n * SZ2.field + Math.max(0, n - 1) * SP2.xxs + SP2.xs * 2) + SP2.xs, flexShrink: 0 }),
  text:         { ...T2.body, margin: 0 },
  row:          { display: 'flex', alignItems: 'flex-start', gap: SP2.md },
  rowBody:      { display: 'flex', flexDirection: 'column', gap: SP2.xs, flex: 1, minWidth: 0 },
  rowTitle:     { ...UI2.text.titleLg, margin: 0 },
  rowText:      { ...T2.label, margin: 0 },
};

// SMALL selected-tick badge — UI2.checkBadge one size down (14px, 10px ✓) for rows (PM Services → Included with Your Plan)
UI2.checkBadgeSm = { ...UI2.checkBadge, width: SZ2.checkSm, height: SZ2.checkSm, fontSize: FS2.xxs };

// ── Stats card surface — white → lightest-blue wash + the corner curve (ui/StatsSwoosh). Single source: StatsCard · StatsLine.
UI2.statsWash = {
  ...UI2.card, background: `linear-gradient(90deg, ${C2.white} 0%, ${C2.primaryWash} 55%, ${C2.primaryTint} 100%)`,
  position: 'relative', overflow: 'hidden',
};
UI2.statsSwoosh = { position: 'absolute', right: 0, bottom: 0, width: '45%', height: '100%', pointerEvents: 'none' };

// ── Details list with the label ABOVE the value — single source: PM Subscription & Billing (Commercial Entity Info / Linked
//    Bank Accounts) · Org PMS onboarding (Review). 12 above / below each hairline (un2-row-divided), first row starts flush,
//    caps label (UI2.capsLabel) → value 4, value 14 · 400.   <div className="un2-row-divided" style={UI2.detail.row(i === 0)}>
UI2.detail = {
  row:   (first) => ({ ...UI2.row(SP2.md), alignItems: 'flex-start', padding: pad(first ? 0 : SP2.md, 0, SP2.md) }),
  body:  { ...UI2.stack(SP2.xs), minWidth: 0, flex: 1 },
  value: { ...UI2.text.rowTitleLg, ...UI2.truncate },
};
