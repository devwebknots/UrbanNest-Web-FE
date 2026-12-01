// PMServices.jsx — PM Portal: Account Settings → Services tab BODY (Design System v2)
// Rendered by PMSubscriptionPage (which owns the catalog / plan data, the cart and the promotion + service-detail
// modals) inside its PMPageShell frame — this file is presentation only.
//
// Redesign 2 (client found the first pass cluttered) — each section gets ONE clear presentation:
//   Header stats   — PMServicesStats (below) = the shared slim ui/StatsLine (= PM Transactions, user 2026-11-30), rendered by PMSubscriptionPage IN THE PAGE
//                    HEADER under the title / subtitle (= Landlord Dashboard hero), not under the tabs (user 2026-11-27)
//   Gate notice    — plan gate as a soft tinted notice row (UI2.tintRow), only when there is no plan
//   Included       — open section heading (title · count pill · note │ Manage Plan Limits — no white card around the section,
//                    user 2026-11-27); ONE white card: service rows (photo thumb · name │ small selected tick · description) that fill the left │ the
//                    SELECTED service's photo on the right, always the same height (user 2026-12-01, replaces the numbered StepList)
//   Add-Ons        — open section heading + the standard Carousel of white photo cards (one tag on the photo,
//                    price + caption on a borderless tint row, full-width action)
//   Promotion      — navy banner (NavyGlow): copy + actions on the left, the three figures in one frosted panel
//   More From UN   — same as Add-Ons: open heading + Carousel of the same photo card (glass Coming Soon tag ·
//                    title · description · footer: program icon + tag │ Notify Me)
//
// Not-wired buttons keep their full look (no fade) — disabled + cursor not-allowed + tooltip.
// Sample services (when the real catalog is empty) carry a SAMPLE tag and never buy anything — same rule as v1.

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Grid } from '../../../components/layout';
import { NavyGlow, TextLink, Carousel, PhotoCard, StatsLine } from '../../../components/ui';
import { C2, TONES2, ACCENT2, accentTone, FS2, R2, SP2, SZ2, T2, UI2, pad } from '../../../constants';
import hdLease from '../../../assets/pm/services/lease-management-hd.jpg';
import hdPortal from '../../../assets/pm/services/tenant-portal-hd.jpg';
import hdWebsite from '../../../assets/pm/services/website-hd.jpg';
import hdOnboarding from '../../../assets/pm/services/tenant-onboarding-hd.jpg';
import hdDefault from '../../../assets/pm/services/service-hd.jpg';
import { brief, BRIEF } from './serviceText';

// Included services: HD photo (2000px, Unsplash licence) picked by the service's name; anything else = the default photo
const HD_PHOTOS = [[/lease/i, hdLease], [/portal/i, hdPortal], [/web ?site/i, hdWebsite], [/onboard/i, hdOnboarding]];
const hdPhoto = name => (HD_PHOTOS.find(([re]) => re.test(name || '')) || [null, hdDefault])[1];

const ON = C2.onDark;
// Listing Promotion banner switched off for now (user 2026-11-27) — code kept as is; flip to true to show it again
const SHOW_PROMO_BANNER = false;
const THUMB = { width: SZ2.thumb.w, height: SZ2.thumb.h };   // service row photo
const OFF = { cursor: 'not-allowed' };   // not wired / gated: full look, only the cursor + tooltip say so

const S = {
  // page-section rhythm, roomier on this page only (user 2026-11-27: "tightly packed"): shell gap 16 + 24 above each
  // section = 40 between sections, heading → content 20. Shared UI2.pageSection itself is unchanged.
  section:    { ...UI2.pageSection, paddingTop: SP2.xxl, gap: SP2.xl },
  // FIRST section under the tabs: header block (8) + shell gap (16) only = 24, same gap as Subscription & Billing under its tabs
  overview:   { ...UI2.pageSection, paddingTop: 0, gap: SP2.xl },
  // ── gate notice (no plan yet) — borderless tinted row, not a second card
  gate:       { ...UI2.tintRow, flexWrap: 'wrap', padding: pad(SP2.md, SP2.lg) },
  gateIcon:   UI2.iconBox(SZ2.icon.md, TONES2.primary, { round: true }),
  gateText:   { ...T2.body, color: C2.textPrimary, flex: '1 1 0', minWidth: SZ2.thumbFeature.w, margin: 0 },
  // ── open section heading (Add-Ons)
  // heading + count sit on ONE text baseline (centring an 18px Playfair title against 13px Inter looks off)
  secTitleRow:{ ...UI2.row(SP2.md), flexWrap: 'wrap', alignItems: 'baseline' },
  secTitle:   { ...T2.sectionTitle, fontSize: FS2.xl, margin: 0 },
  secSub:     { ...UI2.text.meta, margin: `${SP2.xs}px 0 0` },
  // section counts = the table status style (dot + coloured 13px Regular word, NO box) — user 2026-11-27
  // the word carries the baseline (alignItems baseline); the dot stays centred on the word
  count:      { ...UI2.statusPill(TONES2.primary), alignItems: 'baseline' },
  countDot:   { ...UI2.statusDot(TONES2.primary), alignSelf: 'center' },
  // ── Included (open heading + one card: service rows │ selected service photo)
  // one white card: rows on the left │ photo on the right. Both always share ONE height — the rows grow to fill the photo's
  // height; a long list is capped (incMax) and scrolls, so the photo never gets too tall (user 2026-12-01)
  incGrid:    { ...UI2.card, padding: SP2.md, gap: SP2.md, alignItems: 'stretch', '--un2-col-wide': '1.6fr' },   // this grid only: ≈ 38 / 62
  // no padding of its own: first / last row line up with the photo's top / bottom edge. Scrolls only past 4 rows
  incList:    (long) => ({ ...UI2.stack(SP2.sm), margin: 0, padding: 0, listStyle: 'none', minWidth: 0, ...(long ? { maxHeight: SZ2.incMax, overflowY: 'auto' } : {}) }),
  // fewer than 3 services: each row keeps a third of the photo's height and the missing rows stay blank — rows never stretch to fill (user 2026-12-01)
  incItem:    (few) => ({ display: 'flex', ...(few ? { flex: '0 0 auto', minHeight: 'min-content', height: `calc((100% - ${SP2.sm * 2}px) / 3)` } : { flex: '1 0 auto' }) }),
  incRow:     (on) => ({ ...UI2.row(SP2.lg), width: '100%', minWidth: 0, padding: pad(SP2.md, SP2.lg, SP2.md, SP2.md), border: 'none', borderRadius: R2.lg, textAlign: 'left', cursor: 'pointer', fontFamily: T2.body.fontFamily, background: on ? C2.primaryTint : 'transparent' }),
  incThumb:   { ...UI2.photoTile, ...THUMB, flexShrink: 0, borderRadius: R2.md, boxShadow: 'none' },
  incRowText: { ...UI2.stack(SP2.sm), flex: 1, minWidth: 0 },
  incRowHead: { ...UI2.rowBetween(SP2.sm), minHeight: SZ2.check },   // name │ small selected tick (UI2.checkBadgeSm, user 2026-12-01: instead of Active; height kept when there is no tick); description under both
  incRowDesc: UI2.text.meta,   // shortened by brief(), never clamped
  incName:    (on) => ({ ...UI2.text.rowTitleLg, ...UI2.truncate, minWidth: 0, color: on ? C2.navyDeep : C2.textPrimary }),
  // selected service = full photo, same look as the Subscription plan card: sharp photo · UI2.photoShade · glass tags
  // top-left · white title + text │ actions at the bottom (mockup A — user 2026-11-30).
  incCard:    { ...UI2.photoTile, minHeight: SZ2.incPhoto, borderRadius: R2.lg, boxShadow: 'none' },
  incTags:    { position: 'absolute', top: SP2.lg, left: SP2.xl, right: SP2.xl, display: 'flex', flexWrap: 'wrap', gap: SP2.xs },
  incCopy:    { ...UI2.photoShade.copy, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: SP2.lg, rowGap: SP2.sm },
  incText:    { ...UI2.stack(SP2.xxs), flex: '1 1 0', minWidth: SZ2.thumbFeature.w },
  incTitle:   { ...T2.heroTitle, fontSize: FS2.xxl, margin: 0 },   // = the plan name on the plan card
  incDesc:    { ...UI2.text.meta, color: ON.textSoft, margin: 0 },
  incActs:    UI2.row(SP2.sm),
  incGhost:   { ...UI2.btn.ghostOnDark, ...UI2.btnXs, ...OFF },
  incView:    { ...UI2.btn.light, ...UI2.btnXs },
  // baseline: Manage Plan Limits sits on the SAME text line as the section title (not at the block's top edge)
  secHead:    { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap', alignItems: 'baseline' },
  sampleTag:  UI2.tag(TONES2.neutral),
  // ── Add-on cards — built on the Portfolio PropertyCard recipe (the confirmed v2 photo card):
  //   photo inset SP2.xs with top-only radius · glass tag on the photo (UI2.photoTagGlass) · body pad(md, lg, lg) with
  //   SP2.lg between zones · title + description (list-row pair) · price footer above a hairline with the btnXs action
  // footer: price + caption on the left │ compact action on the right (wraps under on a very narrow card)
  priceInfo:  { ...UI2.stack(SP2.xs), minWidth: 0 },
  priceLine:  { ...UI2.row(SP2.xs), alignItems: 'baseline' },
  price:      T2.cardFigure,   // standard small figure — 16px · 400
  priceUnit:  UI2.text.label,
  caption:    UI2.context,
  captionIcon:{ color: C2.primary },
  // card actions = the standard extra-small button (UI2.btnXs — user: full-width 40px buttons were bulky on these cards)
  // always the dark primary — only the label changes with the state (user 2026-11-30)
  cardBtn:    { ...UI2.btn.brand, ...UI2.btnXs, flexShrink: 0 },
  // ── promotion banner
  promo:      { ...UI2.darkCard, position: 'relative', overflow: 'hidden', padding: pad(SP2.xxl, SP2.xxl) },
  promoIn:    { position: 'relative', display: 'flex', alignItems: 'center', gap: SP2.xxl, flexWrap: 'wrap' },
  promoText:  { ...UI2.stack(SP2.md), flex: '1 1 0', minWidth: SZ2.thumbFeature.w * 1.5 },
  promoBadge: { ...UI2.pill(TONES2.success), alignSelf: 'flex-start', gap: SP2.xs, textTransform: 'uppercase', letterSpacing: '0.04em' },
  promoTitle: { ...T2.heroTitle, fontSize: FS2.xxl, margin: 0 },
  promoSub:   { ...T2.body, color: ON.textSoft, margin: 0, maxWidth: SZ2.heroContentMax },
  promoActs:  { ...UI2.row(SP2.sm), flexWrap: 'wrap', marginTop: SP2.xs },
  promoNote:  { ...T2.caption, color: ON.textMuted },
  promoStats: { ...UI2.darkGlass, display: 'flex', borderRadius: R2.xl, padding: pad(SP2.lg, 0) },
  promoStat:  (first) => ({ ...UI2.stack(SP2.xs), padding: pad(0, SP2.xl), ...(first ? {} : { borderLeft: `${SZ2.hairline}px solid ${ON.divider}` }) }),
  promoIcon:  { fontSize: FS2.xl, color: ON.textMuted },
  promoVal:   { ...T2.kpiValue, color: C2.white },
  promoLbl:   { ...T2.eyebrow, color: ON.textMuted },
  // ── More From UrbanNest — same card as Add-Ons (card · cardPhoto · cardBody · cardHead · priceFoot); its footer
  //    holds the program icon + tag line instead of a price
  extIcon:    (i) => UI2.iconBox(SZ2.icon.sm, accentTone([ACCENT2.blue, ACCENT2.teal, ACCENT2.violet][i % 3]), { round: true }),
  extInfo:    { ...UI2.row(SP2.sm), flex: 1, minWidth: 0 },
  extTag:     { ...UI2.context, display: 'block', minWidth: 0, ...UI2.truncate },   // block so the … ellipsis works
  // footer on ONE line, everything centred (icon 28 = btnXs 28); a long tag line truncates instead of pushing the button down
  btnIcon:    UI2.btnIcon,
};

// ── Header stats (Services tab) = the shared slim stats strip (ui/StatsLine, user 2026-11-30;
//    also used by PM Transactions)
export function PMServicesStats({ ownedCount, subIncludedCount, subAddonCount, availableAddons, activeCampaignsCount }) {
  return (
    <StatsLine ariaLabel="Services summary" stats={[
      { icon: 'ti-stack-2',     label: 'Active Services',   value: ownedCount },
      { icon: 'ti-stack-3',     label: 'In Plan',           value: subIncludedCount },
      { icon: 'ti-puzzle',      label: 'Active Add-ons',    value: subAddonCount },
      { icon: 'ti-circle-plus', label: 'Available Add-ons', value: availableAddons },
      { icon: 'ti-speakerphone', label: 'Active Campaigns',  value: activeCampaignsCount },
    ]} />
  );
}

export default function PMServices({
  buyGateClosed, subscription, sub, activeCampaignsCount,
  includedReal, displayIncluded, displayAddons, addonsAvailable, addonsAdded, externalPrograms,
  visualAddon, flavorFor, priceUnitFor,
  isInCart, onOpenService, onAddToCart, onOpenPromo, activePromoSub, minPromoPrice, promoTierCount,
}) {
  const navigate = useNavigate();
  const [picked, setPicked] = useState(0);   // Included: index of the selected service
  const [brokenPhotos, setBrokenPhotos] = useState({});   // service photos that failed to load → a bundled photo is shown instead
  const incPhoto = s => (s.image && !s.isSample && brokenPhotos[s.id] !== s.image ? s.image : hdPhoto(s.name));   // sample cards always use the HD photo
  const photoFailed = s => { if (s.image && brokenPhotos[s.id] !== s.image) setBrokenPhotos(b => ({ ...b, [s.id]: s.image })); };
  // Add-On cards draw their photo inside the shared PhotoCard → test each uploaded photo here, so a missing one falls back too
  const addonKey = displayAddons.map(s => `${s.id}:${s.image || ''}`).join('|');
  useEffect(() => {
    const probes = displayAddons.filter(s => s.image && !s.isSample).map(s => {
      const img = new Image();
      img.onerror = () => setBrokenPhotos(b => ({ ...b, [s.id]: s.image }));
      img.src = s.image;
      return img;
    });
    return () => probes.forEach(img => { img.onerror = null; });
  }, [addonKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const addonPhoto = (s, i) => (s.image && brokenPhotos[s.id] !== s.image ? s.image : visualAddon(i));
  const incIdx = Math.min(picked, Math.max(0, displayIncluded.length - 1));
  // shown under the Included title when its real list is empty and sample cards stand in
  const includedNote = includedReal > 0 ? null
    : `${subscription ? 'Your current plan has no services included by default.' : 'Subscribe to a plan to see what’s included.'} Showing sample cards below for preview.`;
  const sampleTip = 'Sample service — not part of your real plan';

  return (
    <>
      {/* ── plan gate (no plan yet) — the stats now live in the page header (PMServicesStats) ── */}
      {buyGateClosed && (
        <section style={S.overview}>
          <div style={S.gate}>
            <span style={S.gateIcon} aria-hidden="true"><i className="ti ti-info-circle" /></span>
            <p style={S.gateText}><strong>Subscribe to a Plan first</strong> — buying an add-on service requires an active subscription.</p>
            <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => navigate('/pm-portal/account/subscription')}>
              Go to Subscription &amp; Billing <i className="ti ti-arrow-right" style={S.btnIcon} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* ── Included with Your Plan — one card: service rows (left) │ selected service's photo (right) ── */}
      <section style={buyGateClosed ? S.section : S.overview}>   {/* first section when there is no gate notice → same gap under the tabs as Subscription & Billing */}
        <div style={S.secHead}>
          <div style={UI2.minWidth0}>
            <div style={S.secTitleRow}>
              <h2 style={S.secTitle}>Included with Your Plan</h2>
              <span style={S.count}><span style={S.countDot} /><span>{includedReal} Active Service{includedReal === 1 ? '' : 's'}{subscription && sub?.plan_name ? ` • ${sub.plan_name}` : ''}</span></span>
            </div>
            {includedNote && <p style={S.secSub}>{includedNote}</p>}
          </div>
          <TextLink onClick={() => navigate('/pm-portal/account/subscription')}>Manage Plan Limits</TextLink>
        </div>
          <Grid layout="wideRight" as="div" style={S.incGrid}>
            <ul style={S.incList(displayIncluded.length > 4)} aria-label="Included services">
              {displayIncluded.map((s, i) => {
                const on = i === incIdx;
                return (
                  <li key={`inc-row-${s.id}`} style={S.incItem(displayIncluded.length < 3)}>
                    <button type="button" className="un2-focus-soft" style={S.incRow(on)} aria-pressed={on} onClick={() => setPicked(i)}>
                      <span style={S.incThumb} aria-hidden="true">
                        <img src={incPhoto(s)} alt="" style={UI2.photoMedia} onError={() => photoFailed(s)} />
                      </span>
                      <span style={S.incRowText}>
                        <span style={S.incRowHead}>
                          <span style={S.incName(on)}>{s.name}</span>
                          {on && <span style={UI2.checkBadgeSm} aria-hidden="true"><i className="ti ti-check" /></span>}
                        </span>
                        {s.short_description && <span style={S.incRowDesc} title={s.short_description}>{brief(s.short_description, BRIEF.row)}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {displayIncluded.slice(incIdx, incIdx + 1).map(s => {
              const sample = !!s.isSample;
              return (
                <article key={`inc-${s.id}`} className="un2-zoom" style={S.incCard}>
                  <img src={incPhoto(s)} alt="" style={UI2.photoMedia} onError={() => photoFailed(s)} />
                  <span style={UI2.photoShade.layer} aria-hidden="true" />
                  <div style={S.incTags}>
                    <span style={UI2.photoTagGlass}>Active</span>
                    {sample && <span style={UI2.photoTagGlass}>Sample</span>}
                  </div>
                  <div className="un2-swap" style={S.incCopy}>
                    <div style={S.incText}>
                      <h3 style={S.incTitle}>{s.name}</h3>
                      {s.short_description && <p style={S.incDesc} title={s.short_description}>{brief(s.short_description, BRIEF.photo)}</p>}
                    </div>
                    <div style={S.incActs}>
                      <button type="button" className="un2-btn" style={S.incGhost} disabled
                        title={sample ? sampleTip : "Service configuration isn't built yet"}>Configure</button>
                      <button type="button" className="un2-btn" style={{ ...S.incView, ...(sample ? OFF : {}) }} disabled={sample}
                        title={sample ? sampleTip : undefined} onClick={() => !sample && onOpenService(s)}>
                        View Details <i className="ti ti-arrow-right" style={UI2.btnXsIcon} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </Grid>
      </section>

      {/* ── Add-Ons for Your Plan — photo cards carousel ── */}
      <section style={S.section}>
        <div>
          <div style={S.secTitleRow}>
            <h2 style={S.secTitle}>Add-Ons for Your Plan</h2>
            <span style={S.count}><span style={S.countDot} /><span>{addonsAvailable} Available • {addonsAdded} Added</span></span>
          </div>
          <p style={S.secSub}>Extend your plan with optional add-on services — activate instantly, cancel anytime.</p>
        </div>
        <Carousel label="add-on services" itemWidth={PhotoCard.width} minItemWidth={PhotoCard.width}>
          {displayAddons.map((s, i) => {
            const sample = !!s.isSample;
            const inCart = !sample && isInCart(s.id);
            const flavor = flavorFor(i);
            const priceBig = sample ? s.priceDisplay : `$${(Number(s.price) || 0).toFixed(2)}`;
            const priceUnit = sample ? s.priceUnitDisplay : priceUnitFor(s.price_unit);
            let btn;
            if (sample) btn = <button type="button" style={{ ...S.cardBtn, ...OFF }} disabled title={sampleTip}>{buyGateClosed ? 'Subscribe First' : '+ Add to Plan'}</button>;
            else if (s.owned) btn = <button type="button" style={{ ...S.cardBtn, ...OFF }} disabled title="Service configuration isn't built yet">Configure Service</button>;
            else btn = (
              <button type="button" className="un2-btn" style={{ ...S.cardBtn, ...(buyGateClosed && !inCart ? OFF : {}) }}
                disabled={buyGateClosed && !inCart} title={buyGateClosed ? 'Subscribe to a plan first to buy add-on services' : undefined}
                onClick={() => { if (!inCart && !buyGateClosed) onAddToCart(s); }}>
                {inCart ? '✓ In Cart' : buyGateClosed ? 'Subscribe First' : '+ Add to Plan'}
              </button>
            );
            return (
              <PhotoCard
                key={`addon-${s.id}`}
                image={addonPhoto(s, i)}
                tags={<>
                  {sample && <span style={UI2.photoTagGlass}>Sample</span>}
                  <span style={UI2.photoTagGlass}>{s.owned ? '✓ Added' : flavor.ribbon}</span>
                </>}
                title={s.name}
                description={brief(s.short_description, BRIEF.card)}
                descLines={5}
                foot={(
                  <div style={S.priceInfo}>
                    <span style={S.priceLine}><span style={S.price}>{priceBig}</span><span style={S.priceUnit}>{priceUnit}</span></span>
                    {/* sparkle icon commented out on the compact card so the caption fits beside the button (user 2026-11-30): <i className="ti ti-sparkles" style={S.captionIcon} aria-hidden="true" /> */}
                    <span style={S.caption}>{flavor.caption}</span>
                  </div>
                )}
                action={btn}
              />
            );
          })}
        </Carousel>
      </section>

      {/* ── Listing Promotion banner — HIDDEN for now (user 2026-11-27); set SHOW_PROMO_BANNER = true to bring it back ── */}
      {SHOW_PROMO_BANNER && (
      <section style={S.section}>
        <div style={S.promo}>
          <NavyGlow variant={3} pattern={4} />   {/* banner colours (deep navy → royal blue, glow top-right) + flowing-lines pattern */}
          <div style={S.promoIn}>
            <div style={S.promoText}>
              <span style={S.promoBadge}><i className="ti ti-building-store" aria-hidden="true" /> UrbanNest Marketplace</span>
              <h2 style={S.promoTitle}>Get your listings seen first.</h2>
              <p style={S.promoSub}>Buy a Listing Promotion plan once, then apply it free on any eligible listing later — no extra charge at publish time (“Already Paid”).</p>
              <div style={S.promoActs}>
                <button type="button" className="un2-btn" style={UI2.btn.light} onClick={onOpenPromo}>
                  {activePromoSub ? 'Explore More Plans' : 'Explore Promotion Plans'} <i className="ti ti-arrow-right" style={S.btnIcon} aria-hidden="true" />
                </button>
                <button type="button" className="un2-btn" style={UI2.btn.ghostOnDark} onClick={() => navigate('/pm-portal/marketing/listings')}>
                  <i className="ti ti-eye" style={S.btnIcon} aria-hidden="true" /> Browse Active Inventory
                </button>
              </div>
              {activePromoSub && (
                <span style={S.promoNote}>
                  ✓ Already Paid — {activePromoSub.plan_detail?.name || activePromoSub.plan_name || 'Plan'}
                  {activePromoSub.expires_at ? ` · valid through ${new Date(activePromoSub.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                </span>
              )}
            </div>
            <div style={S.promoStats}>
              {[
                ['ti-speakerphone', activeCampaignsCount, 'Active slots'],
                ['ti-tag', minPromoPrice !== null ? `$${minPromoPrice.toFixed(0)}` : '—', 'Starting at'],
                ['ti-layers-subtract', promoTierCount, 'Plan tiers'],
              ].map(([icon, v, l], i) => (
                <div key={l} style={S.promoStat(i === 0)}>
                  <i className={`ti ${icon}`} style={S.promoIcon} aria-hidden="true" />
                  <div style={S.promoVal}>{v}</div>
                  <div style={S.promoLbl}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ── More From UrbanNest — same open heading + carousel + card as Add-Ons ── */}
      <section style={S.section}>
        <div>
          <div style={S.secTitleRow}>
            <h2 style={S.secTitle}>More From UrbanNest</h2>
            <span style={S.count}><span style={S.countDot} /><span>Early Access Pipeline</span></span>
          </div>
          <p style={S.secSub}>Exclusive resident perks and auxiliary revenue opportunities designed for your portfolio.</p>
        </div>
        <Carousel label="more from UrbanNest" itemWidth={PhotoCard.width} minItemWidth={PhotoCard.width}>
          {externalPrograms.map((p, i) => (
            <PhotoCard
              key={p.key}
              image={p.image}
              tags={<span style={UI2.photoTagGlass}>Coming Soon</span>}
              title={p.title}
              description={brief(p.desc, BRIEF.card)}
              descLines={5}
              footAlign="center"
              foot={(
                <div style={S.extInfo}>
                  {/* icon commented out on the compact card so the tag line fits (user 2026-11-30: shrink) — uncomment to restore
                  <span style={S.extIcon(i)} aria-hidden="true"><i className={`ti ${p.icon}`} /></span> */}
                  <span style={S.extTag}>{p.tag}</span>
                </div>
              )}
              action={(
                <button type="button" className="un2-btn" style={{ ...S.cardBtn, ...OFF }} disabled title="Not available yet">
                  <i className="ti ti-bell" style={UI2.btnXsIcon} aria-hidden="true" /> Notify Me
                </button>
              )}
            />
          ))}
        </Carousel>
      </section>
    </>
  );
}
