// websiteTheme.js — VERSION 2 foundation for every rendered website
// (Independent PM · Landlord · Community templates — one shared design).
//
// RULE (user, 2026-12-05): whatever the PM / landlord cannot give follows Design System v2 FULLY.
//   The owner gives only CONTENT: texts, images, phone / email / links and two colours (Brand + Accent).
//   Everything else is v2 and nothing here may invent a value:
//     font families / sizes / weights / line heights  → T2 · UI2.text · FS2 · FW2 (v2 type rules, heading max 24)
//     spacing                                          → SP2 · LAYOUT2 (page padding, card padding, grid gaps)
//     control heights                                  → SZ2.control (buttons) · FIELD2 (form fields)
//     cards / tags / icon boxes / pills                → UI2 builders (card radius, SH2.glass shadow, no border)
//     neutral colours                                  → C2
//   Owner colours: Brand colour → buttons, tints, panels (one hue, v2 brand-button recipe);
//                  Accent colour → small highlights only (eyebrow text, icons). Empty → v2 navy / blue.

import { C2, F2, FW2, FS2, R2, SH2, SP2, SZ2, LAYOUT2, T2, UI2, pad } from '../../constants';

export const FONT = { heading: F2.heading, body: F2.body };
export const WEIGHT = FW2;

// v2 type scale (FS2) — one scale on every screen size, headings capped at 24 (FS2.xxxl).
// [desktop, mobile] kept for the size() helper; both values are the same v2 size.
const one = (v) => [v, v];
export const TYPE = {
  display: one(FS2.xxxl),   // hero headline        = T2.heroHeading (24)
  h1: one(FS2.xxxl),        // page title           = T2.heroHeading (24)
  h2: one(FS2.xl),          // section title        = T2.pageTitle (18)
  h3: one(FS2.lg),          // card title           = T2.sectionTitle / UI2.cardTitle (16)
  figure: one(FS2.xxl),     // key numbers          = T2.kpiValue (20)
  lead: one(FS2.base),      // intro under a title  = T2.lead (13)
  body: one(FS2.base),      // body copy            = T2.body (13)
  small: one(FS2.sm),       // secondary            = T2.label (12)
  label: one(FS2.xxs),      // caps labels          = UI2.capsLabel / T2.eyebrow (10)
};
export const size = (key) => TYPE[key][0];

// Heading presets per level — the v2 heading styles themselves (Playfair 600)
export const HEADING = {
  display: T2.heroHeading,
  h1: T2.heroHeading,
  h2: T2.pageTitle,
  h3: T2.sectionTitle,
};

export const NEUTRAL = {
  text: C2.navyDeep,
  body: C2.textBody,
  muted: C2.textSecondary,
  subtle: C2.textMuted,
  border: C2.divider,
  field: C2.cardBorder,
  surface: C2.white,
  white: C2.white,
  photo: C2.surfaceMuted,
  onDark: C2.onDark.textSoft,
  onDarkMuted: C2.onDark.textMuted,
  onDarkSurface: C2.onDark.surface,
  onDarkBorder: C2.onDark.divider,
  glass: C2.photoGlass,
};

const HEX = /^#[0-9A-Fa-f]{6}$/;
const FALLBACK = { primary: '#03264C', accent: '#0659B2' };   // = G2.brandButton stops (v2 brand navy → blue)

// CSS custom properties for one website, from its site content.
export function themeVars(site = {}) {
  const primary = HEX.test(site.primary_color || '') ? site.primary_color : FALLBACK.primary;
  const accent = HEX.test(site.accent_color || '') ? site.accent_color : FALLBACK.accent;
  return {
    '--site-primary': primary,
    '--site-accent': accent,
    // Surfaces come from the BRAND colour only (navy brand → the cool v2 tints). The accent colour is used
    // only for small highlights (eyebrow text, icons) — never for backgrounds or buttons.
    '--site-bg': `color-mix(in srgb, ${primary} 3%, ${C2.white})`,           // = v2 pageBg
    '--site-panel': `color-mix(in srgb, ${primary} 5%, ${C2.white})`,        // tinted panels inside cards
    '--site-soft': `color-mix(in srgb, ${primary} 9%, ${C2.white})`,         // soft button / icon box (= v2 chipBlue)
    '--site-dark': `color-mix(in srgb, ${primary} 94%, ${C2.black})`,        // dark band (= v2 navy panels)
    // v2 brand-button recipe (dark → lighter of ONE colour, 90deg) in the brand colour
    '--site-gradient': `linear-gradient(90deg, ${primary} 0%, color-mix(in srgb, ${primary} 72%, ${C2.white}) 100%)`,
    '--site-glow': `color-mix(in srgb, ${primary} 28%, transparent)`,
  };
}

export const V = {
  primary: 'var(--site-primary)',
  accent: 'var(--site-accent)',
  bg: 'var(--site-bg)',
  panel: 'var(--site-panel)',
  soft: 'var(--site-soft)',
  dark: 'var(--site-dark)',
  gradient: 'var(--site-gradient)',
  glow: 'var(--site-glow)',
};

// Site colours shaped like a TONES2 entry, so the v2 UI2 builders (iconBox, pill…) can use them
export const SITE_TONE = { fg: V.primary, strong: V.accent, soft: V.soft, tint: V.panel };

export const RADIUS = { sm: R2.button, md: R2.lg, lg: R2.xl, xl: R2.xxl, pill: R2.pill, round: R2.round };
export const SHADOW = {
  card: SH2.glass,                                  // every card: minimal v2 shadow, no border
  hover: SH2.cardHover,
  lift: SH2.lg,                                     // hero photo / floating pieces
  button: '0 6px 14px var(--site-glow)',            // = SH2.brandButton in the brand colour
};
export const MAX_WIDTH = 1200;
export const COMPACT_BELOW = 760;   // container width (px) under which the mobile layout is used

// v2 spacing (SP2 / LAYOUT2) — [desktop, mobile]
export const SPACE = {
  band: [SP2.huge, SP2.xxl],                      // between page sections (40 / 24)
  gutter: [LAYOUT2.pageX, SP2.lg],                // page side padding (24 / 16)
  gap: [SP2.lg, SP2.md],                          // between cards in a grid (16 / 12)
  block: [SP2.xxl, SP2.xl],                       // between blocks inside a section (24 / 20)
};
export const space = (key, compact) => SPACE[key][compact ? 1 : 0];
export const CARD_PAD = pad(LAYOUT2.cardY, LAYOUT2.cardX);   // = SectionCard padding (16 / 20)
export const CONTROL = SZ2.control;                          // button heights (sm 28 · md 34 · lg 40)

// ── Text roles = the v2 styles themselves (spread them; never type a size / weight in a section) ──────
// (compact is accepted for older callers; v2 uses one scale)
export const TEXT = {
  eyebrow: () => ({ ...T2.eyebrow, color: V.accent }),                                      // caps 10 / 600, accent
  label: () => ({ ...UI2.capsLabel }),                                                      // caps 10 / 600 grey
  title: () => ({ fontFamily: F2.body, ...UI2.text.rowTitle }),                              // item / row title 13 / 400 (= ListRow) — pair with meta
  cardName: () => ({ ...T2.sectionTitle }),                                                 // property card name, Playfair 16 / 600 (= v2 PropertyCard)
  row: () => ({ fontFamily: F2.body, ...UI2.text.rowTitleLg, color: NEUTRAL.text }),         // value / row text 14 / 400
  figure: () => ({ ...T2.kpiValue }),                                                       // key number 20 / 400 Inter
  figureSm: () => ({ ...T2.cardFigure }),                                                   // number in a card 16 / 400 Inter
  body: () => ({ ...T2.body }),                                                             // 13 / 400
  small: () => ({ ...T2.label }),                                                           // 12 / 400 grey
  meta: () => ({ ...UI2.text.meta }),                                                       // Playfair 11 grey (description under a title)
  lead: () => ({ ...T2.lead }),                                                             // Playfair 13 grey (intro under a heading)
  quote: () => ({ ...T2.quote, color: NEUTRAL.body }),                                      // Playfair italic — real quotations only
  brand: () => ({ ...T2.pageTitle, color: NEUTRAL.text }),                                  // site name in header / footer (18)
};
