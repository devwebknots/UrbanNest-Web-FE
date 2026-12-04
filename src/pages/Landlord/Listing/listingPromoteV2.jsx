// src/pages/Landlord/Listing/listingPromoteV2.jsx
//
// VERSION 2 cards of the wizard's "Promote" step (Design System v2) — ONE copy, used by the Landlord Create Listing
// Step 3 and the PM Portal Multi-Unit Step 3. Look only: all data and handlers come from the page.
//
//   ChannelsCard · PlansCard (“Already Paid” rows · plan cards in a sideways row · cost bar) · LeadCards
//   PlanFeatures — the ✓ feature list (plan cards + the plan details pop-ups)
//   PROMOTE_S    — the styles (also used by the pages' plan details pop-ups)
// `icons` = show the icon box in the card headings.

import React, { useState, useEffect, useRef } from 'react';
import { Grid } from '../../../components/layout';
import { SectionCard, CornerArt, FormField, SelectField, FIELD2, Checkbox, Switch, RadioPill, TextLink } from '../../../components/ui';
import { C2, G2, TONES2, ACCENT2, F2, FS2, FW2, SP2, SZ2, R2, SH2, T2, UI2 } from '../../../constants';
import { AiAssist, WZ } from './listingWizardV2';
import planArt from '../../../assets/landlord/listings-hero.jpg';   // building art on the plan cards (Listings banner art)
import interiorArt from '../../../assets/pm/services/service-hd.jpg';
import villaArt from '../../../assets/landlord/login-hero.jpg';
import modelArt from '../../../assets/pm/add-property-art.png';
import waveArt from '../../../assets/landlord/dashboard-hero-light.jpg';

const CONTACT_METHODS = [{ value: 'Email', label: 'Email', icon: 'ti-mail' }, { value: 'Phone', label: 'Phone', icon: 'ti-phone' }];

export const PROMOTE_S = {
  // Distribution channel row — soft tinted tile (no border), muted when not available yet
  channel:    (on) => ({ ...UI2.tintRow, alignItems: 'flex-start', ...(on ? {} : { background: C2.background, opacity: 0.7 }) }),
  chIcon:     UI2.iconBox(SZ2.icon.lg, TONES2.primary),
  chName:     { ...T2.sectionTitle, ...UI2.row(SP2.sm), flexWrap: 'wrap' },   // Playfair 16 semibold — same style as the card titles (T2.sectionTitle)
  chDesc:     { ...UI2.text.label, margin: `${SP2.xxs}px 0 0` },
  soon:       { ...UI2.pill(TONES2.neutral) },
  checkPad:   { paddingTop: SP2.xxs },

  // "Already Paid" entitlement rows
  paidList:   { ...UI2.stack(SP2.sm), marginBottom: SP2.lg },
  paid:       (on) => ({ ...UI2.tintRow, justifyContent: 'space-between', cursor: 'pointer', border: 'none', width: '100%', textAlign: 'left', fontFamily: 'inherit', background: on ? TONES2.primary.soft : C2.background }),
  paidName:   { ...UI2.text.title, ...UI2.row(SP2.xs) },
  paidState:  (on) => ({ fontSize: FS2.sm, fontWeight: FW2.medium, color: on ? C2.primary : C2.textSecondary, flexShrink: 0 }),

  // Plan cards — sideways row
  planRow:    { ...UI2.row(SP2.sm), alignItems: 'stretch' },
  // padding gives the cards' shadows room (a scrolling row clips anything outside it); the negative margin keeps
  // the cards lined up with the rest of the card body
  planScroll: { display: 'flex', gap: SP2.md, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollBehavior: 'smooth', flex: 1, minWidth: 0, padding: SP2.md, margin: -SP2.md },
  arrow:      (on) => ({ ...UI2.carouselArrow(!on), alignSelf: 'center' }),   // standard carousel arrow (UI2.carouselArrow)
  plan:       {
    position: 'relative', overflow: 'hidden', flex: `0 0 ${SZ2.planCard.basis}`, minWidth: SZ2.planCard.w, maxWidth: '100%', scrollSnapAlign: 'start',   // ≈ ⅔ of the container, never under planCard.w
    padding: SP2.xl, borderRadius: R2.xl, background: C2.white, cursor: 'pointer',
    boxShadow: SH2.tile,    // elevation ladder: panel INSIDE a card (container shadows are made for the page bg) — no ring
  },
  planArt:    { position: 'absolute', top: 0, right: 0, bottom: 0, width: SZ2.planCard.art, pointerEvents: 'none',
                backgroundImage: `url(${planArt})`, backgroundSize: 'cover', backgroundPosition: 'right center',
                WebkitMaskImage: G2.planArtMask, maskImage: G2.planArtMask },
  planBody:   { position: 'relative', maxWidth: '55%' },
  planHead:   { ...UI2.row(SP2.md), justifyContent: 'space-between' },
  planLine:   { display: 'inline-flex', alignItems: 'center', gap: SP2.sm, minWidth: 0, whiteSpace: 'nowrap' },   // name · price badge, centred on one line
  planName:   { ...UI2.text.titleLg, fontFamily: F2.heading, fontSize: FS2.lg },  // Playfair 16 (standard)
  planTag:    { ...UI2.pill(TONES2.purple), marginBottom: SP2.xs },
  // price as a HIGHLIGHT badge: light primary-blue gradient (same as the selected ticks) · white text · ⚡ bolt icon
  planPrice:  { ...UI2.pill(TONES2.primary, { solid: true }), background: G2.accentBar(ACCENT2.teal), gap: SP2.xxs },   // TEAL accent (not blue)
  planSuffix: { ...UI2.text.label, marginLeft: SP2.xs },
  planDesc:   { ...UI2.cardSubtitle, margin: `${SP2.sm}px 0 0` },   // same style as the card subtitle ("Boost visibility…")
  feats:      { ...UI2.stack(SP2.xs), marginTop: SP2.md },
  feat:       { ...UI2.row(SP2.xs), alignItems: 'flex-start', fontSize: FS2.sm, color: C2.textBody },
  featIcon:   { color: C2.primary, fontSize: FS2.md, flexShrink: 0 },
  planBtn:    (on) => ({ ...(on ? UI2.btn.brand : UI2.btn.soft), width: SZ2.planCard.btn, marginTop: SP2.lg }),   // selected = dark navy brand CTA
  // Promotion cost bar
  cost:       { ...UI2.tintRow, justifyContent: 'space-between', marginTop: SP2.lg },
  costLabel:  { ...T2.sectionTitle },   // Playfair 16 semibold — same style as the card titles
  // `arrowsOnTop` (opt-in): arrows sit in the card header, so the row gets the full card width — plan cards keep their style
  topArrows:  UI2.row(SP2.sm),
  noBar:      { scrollbarWidth: 'none', scrollPaddingInline: SP2.md },
  onePlan:    { flex: '0 0 100%', minWidth: 0, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },   // one whole card in view — the next one only after an arrow
  topContent: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flex: 1 },
  // arrowsOnTop content: name + price (one line) · description · button + Details
  topDesc:    { marginTop: SP2.md },
  topActions: { ...UI2.row(SP2.lg), marginTop: 'auto', paddingTop: SP2.lg },   // button + Details sit at the bottom of the card
  topBtn:     { ...UI2.btnSm, width: 'auto', marginTop: 0 },
  costValue:  { ...T2.kpiValue, fontFamily: F2.heading, fontWeight: FW2.semibold },   // 20 · Playfair · 600
  costSuffix: { ...UI2.text.label, marginLeft: SP2.xs },

  // Lead Preferences rows
  prefRow:    { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP2.lg },
  // Plan details modal
  modalPrice: { ...T2.kpiValue },                       // 20 — standard figure
  fineLabel:  { ...UI2.capsLabel, display: 'block', marginTop: SP2.lg, marginBottom: SP2.xs },
  fine:       { ...UI2.text.label, ...UI2.inset },
};

const S = PROMOTE_S;

// `variedArt` (opt-in): each plan card gets its own photo, in plan order (repeats after the last one);
// the other photos get the same light finish the first art has built in (G2.planArtWave + G2.planArtWash)
const PLAN_ARTS = [
  [planArt, 'right center'], [interiorArt, 'center'], [villaArt, 'center 60%'],
  [modelArt, 'center'], [waveArt, 'center'],
];
const artFor = (i) => {
  const [url, position] = PLAN_ARTS[i % PLAN_ARTS.length];
  if (url === planArt) return S.planArt;
  return {
    ...S.planArt,
    backgroundImage: `${G2.planArtWave}, ${G2.planArtWash}, url(${url})`,
    backgroundSize: '100% 100%, 100% 100%, cover',
    backgroundPosition: `left bottom, left top, ${position}`,
    backgroundRepeat: 'no-repeat',
    filter: 'brightness(1.08)',
  };
};

const DAYS = [
  ['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'],
  ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun'],
];

export function PlanFeatures({ features = [] }) {
  if (!features.length) return null;
  return (
    <div style={S.feats}>
      {features.map((f, i) => <div key={i} style={S.feat}><i className="ti ti-check" style={S.featIcon} aria-hidden="true" />{f}</div>)}
    </div>
  );
}

export function ChannelsCard({ channels, onToggle, icons = false }) {
  return (
    <SectionCard
      icon={icons ? 'ti-stack-2' : undefined}
      title="Distribution Channels"
      subtitle="Select where this listing will be published"
      pattern={false}
      decoration={<CornerArt />}
    >
      <div style={{ ...UI2.stack(SP2.sm), ...WZ.body }}>
        {channels.map(ch => (
          <div key={ch.id} style={S.channel(ch.isAvailable)}>
            <span style={S.checkPad}>
              <Checkbox checked={ch.checked} onChange={() => onToggle(ch.id)} disabled={!ch.isAvailable} />
            </span>
            <span style={S.chIcon}><i className={`ti ${ch.icon}`} aria-hidden="true" /></span>
            <div style={UI2.minWidth0}>
              <div style={S.chName}>
                {ch.name}
                {!ch.isAvailable && <span style={S.soon}>Coming Soon</span>}
              </div>
              {ch.desc && <p style={S.chDesc}>{ch.desc}</p>}
            </div>
          </div>
        ))}
        {channels.length === 0 && <div style={UI2.emptyInline}>No distribution channels configured yet.</div>}
      </div>
    </SectionCard>
  );
}

export function PlansCard({
  plans, subscriptions, selectedPlanId, selectedSubscriptionId, onChoosePlan, onChooseSubscription, onDetails,
  costLabel = 'Promotion Cost', costValue, costSuffix, icons = false, style, arrowsOnTop = false, variedArt = false,
}) {
  // Plan row — arrows scroll it one card at a time; they grey out at either end
  const planRowRef = useRef(null);
  const [planEdges, setPlanEdges] = useState({ left: false, right: false });
  const updatePlanEdges = () => {
    const el = planRowRef.current;
    if (!el) return;
    setPlanEdges({ left: el.scrollLeft > 0, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  };
  useEffect(() => {
    updatePlanEdges();
    window.addEventListener('resize', updatePlanEdges);
    return () => window.removeEventListener('resize', updatePlanEdges);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans.length]);
  // one card per click — the card's real (container-relative) width + the gap
  const scrollPlans = (dir) => {
    const el = planRowRef.current;
    const cardW = el?.firstElementChild?.offsetWidth || SZ2.planCard.w;
    el?.scrollBy({ left: dir * (cardW + SP2.md), behavior: 'smooth' });
  };
  const showArrows = plans.length > 1;
  const prevArrow = (
    <button type="button" style={S.arrow(planEdges.left)} onClick={() => scrollPlans(-1)} disabled={!planEdges.left} aria-label="Previous plans">
      <i className="ti ti-chevron-left" aria-hidden="true" />
    </button>
  );
  const nextArrow = (
    <button type="button" style={S.arrow(planEdges.right)} onClick={() => scrollPlans(1)} disabled={!planEdges.right} aria-label="Next plans">
      <i className="ti ti-chevron-right" aria-hidden="true" />
    </button>
  );

  return (
    <SectionCard
      icon={icons ? 'ti-speakerphone' : undefined}
      title="Promotion Plan"
      subtitle="Boost visibility for this listing on the marketplace"
      pattern={false}
      decoration={<CornerArt />}
      style={style}
      action={arrowsOnTop && showArrows ? <div style={S.topArrows}>{prevArrow}{nextArrow}</div> : undefined}
    >
      <div style={WZ.body}>
        {/* "Already Paid" standing entitlements — above the plans, since they're the cheaper (already paid) option */}
        {subscriptions.length > 0 && (
          <div style={S.paidList}>
            {subscriptions.map(sub => {
              const planName = sub.plan_detail ? sub.plan_detail.name : `Plan #${sub.plan}`;
              const selected = sub.id === selectedSubscriptionId;
              const expiresLabel = new Date(sub.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              return (
                <button key={sub.id} type="button" style={S.paid(selected)} onClick={() => onChooseSubscription(sub.id)} aria-pressed={selected}>
                  <span style={UI2.minWidth0}>
                    <span style={S.paidName}>
                      <i className="ti ti-rosette-discount-check" style={{ color: C2.primary }} aria-hidden="true" />
                      Already Paid — {planName}
                    </span>
                    <span style={{ ...WZ.hint, display: 'block' }}>Standing entitlement, purchased from My Services · Valid through {expiresLabel}</span>
                  </span>
                  <span style={S.paidState(selected)}>{selected ? '✓ Selected' : 'Use this'}</span>
                </button>
              );
            })}
          </div>
        )}

        <div style={S.planRow}>
          {showArrows && !arrowsOnTop && prevArrow}

          <div ref={planRowRef} style={arrowsOnTop ? { ...S.planScroll, ...S.noBar } : S.planScroll} onScroll={updatePlanEdges}>
            {plans.map((plan, index) => {
              const selected = plan.id === selectedPlanId && !selectedSubscriptionId;
              const detailsLink = (
                <span onClick={e => e.stopPropagation()}>
                  <TextLink onClick={() => onDetails(plan.id)}>Details</TextLink>
                </span>
              );
              return (
                <div key={plan.id} style={arrowsOnTop ? { ...S.plan, ...S.onePlan } : S.plan} onClick={() => onChoosePlan(plan.id)} role="radio" aria-checked={selected}>
                  <div style={variedArt ? artFor(index) : S.planArt} aria-hidden="true" />
                  <div style={arrowsOnTop ? { ...S.planBody, ...S.topContent } : S.planBody}>
                    {plan.tag && <span style={S.planTag}>{plan.tag}</span>}
                    <div style={arrowsOnTop ? { ...S.planHead, alignSelf: 'stretch' } : S.planHead}>
                      {/* name + price on ONE line (Playfair), Details on the right (arrowsOnTop: beside the button) */}
                      <span style={S.planLine}>
                        <span style={S.planName}>{plan.name}</span>
                        <span style={S.planPrice}><i className="ti ti-bolt" aria-hidden="true" />{plan.priceLabel}</span>
                        {plan.priceSuffix && <span style={S.planSuffix}>{plan.priceSuffix}</span>}
                      </span>
                      {!arrowsOnTop && detailsLink}
                    </div>
                    {plan.desc && <p style={arrowsOnTop ? { ...S.planDesc, ...S.topDesc } : S.planDesc}>{plan.desc}</p>}
                    <PlanFeatures features={plan.features} />
                    <div style={arrowsOnTop ? S.topActions : undefined}>
                      <button
                        type="button" className="un2-btn" style={arrowsOnTop ? { ...S.planBtn(selected), ...S.topBtn } : S.planBtn(selected)}
                        onClick={e => { e.stopPropagation(); onChoosePlan(plan.id); }}
                      >
                        {selected && <i className="ti ti-check" style={UI2.btnIcon} aria-hidden="true" />}
                        {selected ? 'Selected' : 'Select Plan'}
                      </button>
                      {arrowsOnTop && detailsLink}
                    </div>
                  </div>
                </div>
              );
            })}
            {plans.length === 0 && <div style={UI2.emptyInline}>No promotion plans available for this listing.</div>}
          </div>

          {showArrows && !arrowsOnTop && nextArrow}
        </div>

        <div style={S.cost}>
          <span style={S.costLabel}>{costLabel}</span>
          <span>
            <span style={S.costValue}>{costValue}</span>
            {costSuffix && <span style={S.costSuffix}>{costSuffix}</span>}
          </span>
        </div>
      </div>
    </SectionCard>
  );
}

// Lead Contact · Showing Settings · Lead Preferences (the right column)
export function LeadCards({
  leadContact, onContact, showing, onShowing, onToggleDay, leadPrefs, onTogglePref,
  contactSubtitle = 'Who receives inquiries from this listing', icons = false, solidAi = false,
}) {
  const contactField = (label, key) => (
    <FormField label={label}>
      <input className="un2-focus-ring" style={FIELD2.input} value={leadContact[key]} onChange={e => onContact(key, e.target.value)} aria-label={label} />
    </FormField>
  );
  const pref = (key, title, hint) => (
    <div style={S.prefRow}>
      <div>
        <div style={WZ.strong}>{title}</div>
        <p style={WZ.hint}>{hint}</p>
      </div>
      <Switch on={leadPrefs[key]} onChange={() => onTogglePref(key)} label={title} />
    </div>
  );
  return (
    <>
      <SectionCard icon={icons ? 'ti-user' : undefined} title="Lead Contact" subtitle={contactSubtitle} pattern={false}>
        <Grid layout="two" as="div" style={{ ...WZ.fields, ...WZ.body }}>
          {contactField('Contact Name', 'contactName')}
          {contactField('Contact Phone', 'contactPhone')}
          {contactField('Contact Email', 'contactEmail')}
          <FormField label="Preferred Contact Method">
            <SelectField label="Preferred contact method" options={CONTACT_METHODS} value={leadContact.preferredContactMethod} onChange={v => onContact('preferredContactMethod', v || 'Email')} />
          </FormField>
        </Grid>
      </SectionCard>

      <SectionCard icon={icons ? 'ti-calendar' : undefined} title="Showing Settings" pattern={false}>
        <div style={{ ...UI2.stack(SP2.lg), ...WZ.body }}>
          <div>
            <span style={WZ.group}>Showing Method</span>
            <div style={WZ.radios} role="radiogroup" aria-label="Showing method">
              <RadioPill label="Self-Guided" on={showing.showingMethod === 'SELF_GUIDED'} onClick={() => onShowing('showingMethod', 'SELF_GUIDED')} />
              <RadioPill label="Scheduled" on={showing.showingMethod === 'SCHEDULED'} onClick={() => onShowing('showingMethod', 'SCHEDULED')} />
            </div>
          </div>
          <FormField label="Showing Instructions" action={<AiAssist solid={solidAi} />}>
            <textarea
              className="un2-focus-ring"
              style={FIELD2.textarea}
              placeholder="Add instructions for how prospects can view this property…"
              value={showing.showingInstructions}
              onChange={e => onShowing('showingInstructions', e.target.value)}
              aria-label="Showing instructions"
            />
          </FormField>
          <div>
            <span style={WZ.group}>Available Days</span>
            <div style={WZ.checks}>
              {DAYS.map(([key, label]) => (
                <Checkbox key={key} checked={showing.availableDays[key]} onChange={() => onToggleDay(key)} label={label} />
              ))}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard icon={icons ? 'ti-adjustments-horizontal' : undefined} title="Lead Preferences" pattern={false} style={WZ.fill}>
        <div style={WZ.body}>
          {pref('sendAutoResponse', 'Send automatic response', 'Instant acknowledgement email to new inquiries')}
          <div style={WZ.rule} />
          {pref('requirePreScreening', 'Require pre-screening', 'Income/move-in questions before contact is shared')}
        </div>
      </SectionCard>
    </>
  );
}
