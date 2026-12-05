// Shared building blocks for website sections — Design System v2, one design for all three templates
// (Independent PM · Landlord · Community). Every value is a v2 token / builder (see websiteTheme.js):
//
//   Band        page-width section band — v2 spacing (SPACE.band / gutter)
//   Eyebrow     T2.eyebrow in the accent colour · `pill` = soft tinted pill (hero)
//   Heading     the v2 heading presets (T2.heroHeading 24 · T2.pageTitle 18 · T2.sectionTitle 16)
//   Text        T2.body · level="lead" = T2.lead · "small" = T2.label
//   SectionHead eyebrow · heading · intro (+ aside on the right)
//   Action      UI2.btn.base (+ UI2.btnSm) in the brand colour: primary (brand gradient) · accent · soft ·
//               outline / light (dark surfaces only) · link — never a white button on a light surface
//   Picture     photo (v2 placeholder surface) · Card = UI2.card (white, SH2.glass, no border, SectionCard padding)
//   Tag         on a photo = UI2.photoTagGlass; soft / accent = UI2.pill in the site tone
//   IconBox     UI2.iconBox in the site tone · EmptyNote = ui/EmptyState · Initials = UI2.avatar look

import React, { useId } from 'react';
import { useWebsite } from './WebsiteContext';
import {
  NEUTRAL, RADIUS, SHADOW, MAX_WIDTH, V, TEXT, HEADING, SITE_TONE, CARD_PAD, space,
} from './websiteTheme';
import { C2, G2, LS2, SP2, SZ2, T2, UI2, pad } from '../../constants';
import EmptyState from '../ui/EmptyState';
import { WAVE } from '../ui/WaveHero';
import CardPattern from '../ui/CardPattern';
import placeholderImage from '../../assets/landlord/property-placeholder.jpg';
// Hero photo when the owner sets none: the Landlord dashboard banner art (bright building framed by soft
// waves, light sky) — made for the ProfileHero blend the website hero copies. (Shared file; read-only use.)
import heroFallback from '../../assets/landlord/dashboard-hero-light.jpg';
export const HERO_FALLBACK = heroFallback;

export const PREVIEW_NOTE = 'Preview — not active';

// Page-width band with the v2 section rhythm.
export function Band({ children, tone = 'plain', style, id }) {
  const { compact } = useWebsite();
  const bg = tone === 'panel' ? V.panel : tone === 'dark' ? V.dark : 'transparent';
  return (
    <section id={id} style={{ background: bg, padding: pad(space('band', compact), 0), ...style }}>
      <div style={{ maxWidth: MAX_WIDTH, margin: '0 auto', padding: pad(0, space('gutter', compact)) }}>{children}</div>
    </section>
  );
}

// `rule` is accepted for older callers but draws nothing (v2: no accent rule beside / above titles).
export function Eyebrow({ children, onDark = false, pill = false, style }) {
  if (!children) return null;
  const base = { ...TEXT.eyebrow(), display: 'flex', alignItems: 'center', gap: SP2.sm, marginBottom: SP2.sm };
  const look = onDark
    ? { color: NEUTRAL.onDarkMuted }
    : pill
      ? { display: 'inline-flex', background: V.soft, padding: pad(SP2.xs, SP2.md), borderRadius: RADIUS.pill }
      : null;
  return <div style={{ ...base, ...look, ...style }}>{children}</div>;
}

export function Heading({ as: Tag = 'h2', level = 'h2', children, onDark = false, style }) {
  if (!children) return null;
  return <Tag style={{ ...(HEADING[level] || HEADING.h2), margin: 0, ...(onDark ? { color: NEUTRAL.white } : null), ...style }}>{children}</Tag>;
}

export function Text({ children, level = 'body', onDark = false, muted = false, style }) {
  if (!children) return null;
  const role = level === 'lead' ? TEXT.lead() : level === 'small' ? TEXT.small() : TEXT.body();
  return (
    <p style={{
      ...role, margin: 0, whiteSpace: 'pre-line',
      ...(onDark ? { color: NEUTRAL.onDark } : muted ? { color: NEUTRAL.muted } : null), ...style,
    }}>{children}</p>
  );
}

export function SectionHead({ eyebrow, title, intro, center = false, onDark = false, aside }) {
  const { compact } = useWebsite();
  if (!eyebrow && !title && !intro) return null;
  const row = !compact && aside;
  return (
    <div style={{
      display: 'flex', flexDirection: row ? 'row' : 'column', gap: SP2.lg,
      justifyContent: 'space-between', alignItems: row ? 'flex-end' : (center ? 'center' : 'flex-start'),
      textAlign: center ? 'center' : 'left', marginBottom: space('block', compact),
    }}>
      <div style={{ maxWidth: SZ2.heroContentMax }}>
        <Eyebrow onDark={onDark} style={center ? { justifyContent: 'center' } : null}>{eyebrow}</Eyebrow>
        <Heading onDark={onDark}>{title}</Heading>
        {intro && <Text level="lead" onDark={onDark} style={{ marginTop: SP2.xs }}>{intro}</Text>}
      </div>
      {aside}
    </div>
  );
}

// A button or link. Internal page targets navigate; everything else
// (apply, booking, form submit, external links) is inert in preview mode.
export function Action({ children, kind = 'primary', to, href, onDark = false, full = false, small = false, icon, onClick, disabled }) {
  const { mode, navigate, manifest } = useWebsite();
  if (!children) return null;
  const pageEnabled = to && (manifest?.structure?.pages || []).some(p => p.page === to && p.enabled);
  // Internal = moves within the website: a page link (`to`) or an in-site
  // handler (`onClick`, e.g. opening a property or resetting a search).
  // Everything else (apply, booking, form submit, external `href`) is inert
  // in preview mode.
  const internal = Boolean(pageEnabled);
  // Live (Stage 3.5): an action with nothing behind it (no page, handler or
  // link — e.g. a capability the platform doesn't run yet) is shown disabled
  // rather than a button that does nothing.
  const inert = disabled || (!internal && !onClick && (mode === 'preview' || !href));
  // v2 button colours in the brand colour. Never a white button on a light surface: `outline` / `light`
  // there fall back to the soft (tinted) button.
  const soft = { background: V.soft, color: V.primary };
  const palette = {
    primary: { background: V.gradient, color: NEUTRAL.white, boxShadow: SHADOW.button },
    accent: { background: V.accent, color: NEUTRAL.white, boxShadow: SHADOW.button },
    soft,
    outline: onDark ? { background: 'transparent', color: NEUTRAL.white, border: `1px solid ${NEUTRAL.onDarkBorder}` } : soft,
    light: onDark ? { background: NEUTRAL.white, color: V.primary } : soft,
    link: { ...UI2.btn.link, color: onDark ? NEUTRAL.white : V.accent },
  }[kind] || soft;
  const style = {
    ...UI2.btn.base, ...(small ? UI2.btnSm : null), ...palette,
    ...(kind === 'link' ? { minHeight: 0, padding: 0, background: 'transparent', boxShadow: 'none' } : null),
    width: full ? '100%' : undefined, cursor: inert ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
    opacity: inert && mode === 'preview' && !disabled ? 0.92 : (disabled ? 0.5 : 1),
    textDecoration: 'none', boxSizing: 'border-box',
  };
  const handle = (e) => {
    e.preventDefault();
    if (inert) return;
    if (internal) navigate(to);
    else if (onClick) onClick();
    else if (href) window.open(href, '_blank', 'noopener,noreferrer');
  };
  return (
    <button type="button" className="un2-btn" style={style} onClick={handle} aria-disabled={inert || undefined}
      title={inert && mode === 'preview' ? PREVIEW_NOTE : undefined} data-inert={inert ? 'true' : undefined}>
      {icon && <i className={`ti ${icon}`} style={UI2.btnIcon} aria-hidden="true" />}
      {children}
    </button>
  );
}

// Banner = the ProfileHero surface (Landlord dashboard banner): G2.profileHero · R2.xxl · SH2.glass. ONE surface
// for every page header / call-to-action banner (Home hero · About profile · CTA), so all pages share the look.
// Padding: phones 20 / 16 · wide 24 / 32 (= ProfileHero). Children may position absolutely inside.
export const bannerPad = (compact) => (compact ? pad(SP2.xl, SP2.lg) : pad(SP2.xxl, SP2.xxxl));
export function Banner({ children, style }) {
  const { compact } = useWebsite();
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', isolation: 'isolate', borderRadius: RADIUS.xl, background: G2.profileHero,
      boxShadow: SHADOW.card, padding: bannerPad(compact), ...style,
    }}>{children}</div>
  );
}

// Banner photo = ProfileHero's artwork blend. Wide: behind the right side from max(40%, 560px), left edge
// feathered (--un2-profile-hero-mask), anchored 'left center'. Phones: a 2 : 1 strip bled to the banner edges
// above the text, bottom edge feathered (--un2-profile-hero-mask-top). Empty image → the dashboard banner art.
// The owner's own photo gets the SAME frame as the dashboard art (the template stays, only the picture changes):
// pastel sky wash + a soft white sweep in the top-left corner + the glassy wave along the base (= WaveHero's
// wave, ui/WaveHero WAVE). The default art already has its waves baked in, so it is shown as is.
const TOP_SWEEP = 'M0 0 L0 30 C6 16 16 5 30 0 Z';   // viewBox 0 0 100 100 — the dashboard art's top-left arc
export function BannerArt({ image }) {
  const { compact } = useWebsite();
  const uid = useId().replace(/:/g, '');
  const svgBox = { position: 'absolute', left: 0, right: 0, width: '100%', display: 'block' };
  return (
    <div aria-hidden="true" style={{
      backgroundImage: `url(${image || HERO_FALLBACK})`, backgroundSize: 'cover', backgroundPosition: compact ? 'center top' : 'left center',
      backgroundRepeat: 'no-repeat', pointerEvents: 'none', overflow: 'hidden',
      ...(compact
        ? { position: 'relative', aspectRatio: '2 / 1', margin: pad(-SP2.xl, -SP2.lg, SP2.xs), WebkitMaskImage: 'var(--un2-profile-hero-mask-top)', maskImage: 'var(--un2-profile-hero-mask-top)' }
        : { position: 'absolute', top: 0, right: 0, bottom: 0, left: `max(${SZ2.profileHeroPhotoStart}, ${SZ2.profileHeroTextEnd}px)`, WebkitMaskImage: 'var(--un2-profile-hero-mask)', maskImage: 'var(--un2-profile-hero-mask)' }),
    }}>
      {image && (
        <>
          <div style={{ position: 'absolute', inset: 0, background: G2.profileHeroWash }} />
          <svg style={{ ...svgBox, top: 0, height: '100%' }} viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={TOP_SWEEP} fill={C2.white} fillOpacity={0.85} />
          </svg>
          <svg style={{ ...svgBox, bottom: -SZ2.hairline * 2, height: `calc(40% + ${SZ2.hairline * 2}px)` }} viewBox="0 0 100 40" preserveAspectRatio="none">
            <defs>
              <linearGradient id={`${uid}-wave`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={C2.heroWaveCrest} />
                <stop offset="0.5" stopColor={C2.heroWaveBase} />
                <stop offset="1" stopColor={C2.chipBlue} />
              </linearGradient>
            </defs>
            <path d={WAVE.body} fill={`url(#${uid}-wave)`} />
            <path d={WAVE.crest} fill="none" stroke={C2.white} strokeWidth={SZ2.hairline * 2} vectorEffect="non-scaling-stroke" />
          </svg>
        </>
      )}
    </div>
  );
}

// Banner text column (= ProfileHero content + readability glow behind the text; glow off on phones).
export function BannerText({ children }) {
  const { compact } = useWebsite();
  return (
    <div style={{ position: 'relative', zIndex: 1, maxWidth: compact ? undefined : SZ2.profileHeroContentMax, minWidth: 0 }}>
      {!compact && <div aria-hidden="true" style={{ position: 'absolute', top: -SP2.xxl, bottom: -SP2.xxl, left: -SP2.xxxl, right: -SZ2.icon.lg * 2, zIndex: -1, pointerEvents: 'none', background: G2.profileHeroGlow }} />}
      {children}
    </div>
  );
}

// Check strip = the Home hero feature strip: ✓ · title · meta, open (no cards), hairline above, items split by
// vertical hairlines. Columns: up to `max` side by side from 560px wide · phones (< 560) = 1 column.
// items [{ title, text }]
export function CheckStrip({ items, max = 3, style }) {
  const { compact, twoUp } = useWebsite();
  if (!items.length) return null;
  const n = compact && !twoUp ? 1 : Math.min(items.length, max);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, rowGap: SP2.md, paddingTop: SP2.xl, borderTop: `1px solid ${NEUTRAL.border}`, ...style }}>
      {items.map((f, i) => (
        <div key={i} style={{
          display: 'flex', gap: SP2.sm, alignItems: 'flex-start', minWidth: 0,
          padding: n === 1 ? 0 : pad(0, SP2.md, 0, i % n ? SP2.md : 0), borderLeft: n > 1 && i % n ? `1px solid ${NEUTRAL.border}` : 'none',
        }}>
          <CheckMark />
          <div style={{ minWidth: 0 }}>
            <div style={TEXT.title()}>{f.title}</div>
            {f.text && <div style={TEXT.meta()}>{f.text}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

// Image with the v2 placeholder surface when no image is set.
// fallback: image shown when src is empty (default = the property placeholder; the hero passes HERO_FALLBACK)
export function Picture({ src, fallback = placeholderImage, alt = '', height, ratio, rounded = RADIUS.lg, style, children }) {
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', borderRadius: rounded, background: NEUTRAL.photo,
      height, aspectRatio: ratio, ...style,
    }}>
      <img src={src || fallback} alt={alt} loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      {children}
    </div>
  );
}

// v2 card (= UI2.card / SectionCard): white · SH2.glass · no border · card padding. tone="panel" = tinted panel.
// pattern: the SectionCard corner art (ui/CardPattern, faint, behind the content) — true = 'skyline' on wide
// screens and the lower 'waves' on phones (the skyline's tall blocks would sit behind the full-width button there);
// or a variant name for both. White cards only.
export function Card({ children, style, padded = true, tone = 'white', pattern = false }) {
  const { compact } = useWebsite();
  const variant = pattern && tone !== 'panel' && (typeof pattern === 'string' ? pattern : (compact ? 'waves' : 'skyline'));
  return (
    <div style={{
      ...UI2.card, background: tone === 'panel' ? V.panel : NEUTRAL.white,
      boxShadow: tone === 'panel' ? 'none' : SHADOW.card, padding: padded ? CARD_PAD : 0,
      ...(variant ? { position: 'relative', isolation: 'isolate' } : null), ...style,
    }}>
      {variant && <CardPattern variant={variant} />}
      {children}
    </div>
  );
}

const gridCols = (cols, compact, twoUp) => (compact ? (twoUp ? Math.min(cols, 2) : 1) : cols);   // narrow: 2 columns while there is room, 1 on phones

// Open item columns (no cards): items sit on the page split ONLY by hairlines — a vertical line between items
// in a row, a horizontal line between rows. Same column rules as Grid.
export function LinedGrid({ children, cols = 3 }) {
  const { compact, twoUp } = useWebsite();
  const n = gridCols(cols, compact, twoUp);
  const x = space('block', compact);
  const items = React.Children.toArray(children);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, rowGap: x }}>
      {items.map((child, i) => (
        <div key={child.key || i} style={{
          minWidth: 0,
          paddingLeft: i % n ? x : 0, paddingRight: (i % n) < n - 1 ? x : 0,
          borderLeft: i % n ? `1px solid ${NEUTRAL.border}` : 'none',
          ...(i >= n ? { paddingTop: x, borderTop: `1px solid ${NEUTRAL.border}` } : null),
        }}>{child}</div>
      ))}
    </div>
  );
}

export function Grid({ children, cols = 3, gap }) {
  const { compact, twoUp } = useWebsite();
  const n = gridCols(cols, compact, twoUp);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: gap === undefined ? space('gap', compact) : gap }}>
      {children}
    </div>
  );
}

// Tag. light / dark = on a photo (UI2.photoTagGlass); soft / accent = UI2.pill in the site tone.
export function Tag({ children, tone = 'light', style }) {
  if (!children) return null;
  const look = tone === 'soft'
    ? { ...UI2.pill(SITE_TONE), background: V.panel, color: NEUTRAL.body }
    : tone === 'accent'
      ? { ...UI2.pill(SITE_TONE), background: V.soft, color: V.primary }
      : UI2.photoTagGlass;
  return <span style={{ ...look, ...style }}>{children}</span>;
}

export function IconBox({ icon, onDark = false, round = false }) {
  const tone = onDark ? { soft: NEUTRAL.onDarkSurface, strong: NEUTRAL.white } : SITE_TONE;
  return <div style={UI2.iconBox(SZ2.icon.md, tone, { round })}><i className={`ti ${icon}`} aria-hidden="true" /></div>;
}

// Honest empty state for PMS-driven sections with nothing to show — the v2 EmptyState on a tinted panel.
export function EmptyNote({ icon = 'ti-home-off', children }) {
  return (
    <div style={{ background: V.panel, borderRadius: RADIUS.lg, padding: pad(SP2.huge, SP2.xl) }}>
      <EmptyState icon={icon} text={children} />
    </div>
  );
}

// Initials avatar for people without a photo (= UI2.avatar in the brand gradient).
export function Initials({ name, sizePx = SZ2.icon.lg }) {
  const initials = (name || '?').split(/\s+/).map(s => s[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  return (
    <div style={{ ...UI2.avatar(sizePx, { soft: V.primary, fg: NEUTRAL.white }), background: V.gradient, fontSize: sizePx * 0.38 }}>{initials}</div>
  );
}

// Tick before a list item = the v2 round check badge (UI2.checkBadge) in the brand gradient.
export function CheckMark() {
  return <span style={{ ...UI2.checkBadge, background: V.gradient, marginTop: SP2.xxs }} aria-hidden="true"><i className="ti ti-check" /></span>;
}

// Card header = the v2 SectionCard header (UI2.cardHeader): card title (Playfair 16) · subtitle · aside, hairline under.
export function CardHead({ title, sub, aside }) {
  if (!title && !sub) return null;
  return (
    <div style={UI2.cardHeader}>
      <div style={{ minWidth: 0 }}>
        {title && <div style={UI2.cardTitle}>{title}</div>}
        {sub && <div style={UI2.cardSubtitle}>{sub}</div>}
      </div>
      {aside}
    </div>
  );
}

// Stats row = the v2 HeroStats SMALL version (HeroStats size="sm", the MINI row for tight spaces):
// round tinted icon (SZ2.icon.md, site colour) · caps label (T2.eyebrow, grey, wide spacing) · value
// (UI2.text.rowTitleLg 14 / 400 navy). Wide: one row, hairlines between, SP2.lg sides, the first stat on the
// content line. Phones: 2-column grid, no hairlines (= .un2-phero-stats ≤ 860px). Open on the page (no card),
// framed by a hairline above and below.
// items [{ icon?, label, value }] — without an icon one is picked from the label.
const STAT_ICONS = [
  [/renew|retention|lease/i, 'ti-refresh'], [/support|emergency|hour|24/i, 'ti-headset'], [/manag|personal/i, 'ti-user-check'],
  [/response|reply|answer|time/i, 'ti-clock'], [/satisf|rating|review|happy/i, 'ti-star'], [/year|experience/i, 'ti-award'],
  [/propert|home|unit|door/i, 'ti-home'], [/tenant|resident|famil|client/i, 'ti-users'], [/occup|vacan/i, 'ti-key'],
];
const statIcon = (label = '') => (STAT_ICONS.find(([re]) => re.test(label)) || [null, 'ti-chart-bar'])[1];

export function StatsRow({ items }) {
  const { compact } = useWebsite();
  if (!items.length) return null;
  return (
    <div style={{
      padding: pad(SP2.lg, 0), borderTop: `1px solid ${NEUTRAL.border}`, borderBottom: `1px solid ${NEUTRAL.border}`,
      ...(compact
        ? { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: pad(SP2.lg, SP2.md) }
        : { display: 'flex', flexWrap: 'wrap', rowGap: SP2.lg }),
    }}>
      {items.map((s, i) => (
        <div key={i} style={{
          display: 'flex', alignItems: 'center', gap: SP2.sm, minWidth: 0,
          ...(compact ? null : { padding: pad(0, SP2.lg, 0, i ? SP2.lg : 0), borderLeft: i ? `1px solid ${NEUTRAL.border}` : 'none' }),
        }}>
          <div style={UI2.iconBox(SZ2.icon.md, SITE_TONE, { round: true })}><i className={`ti ${s.icon || statIcon(s.label)}`} aria-hidden="true" /></div>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...T2.eyebrow, color: NEUTRAL.muted, letterSpacing: LS2.wide }}>{s.label}</div>
            <div style={{ ...UI2.text.rowTitleLg, color: NEUTRAL.text, marginTop: SP2.xxs }}>{s.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
