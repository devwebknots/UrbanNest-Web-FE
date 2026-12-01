// PMBillingPage.jsx — PM Portal: Account Settings → Billing & Payments (Design System v2)
// Route: /pm-portal/account/billing · Layout: Downloads/image 193.png
//
//   header block (UI2.pageHead) — title · subtitle → TabBar (Subscription · Add-on Services · Payment Methods · Invoices)
//   Subscription     plan card: plan (name · status) │ pay → HeroStats in equal columns → included chips; then open
//                    sections: Change plan · Payment for these actions (split by a hairline)
//   Add-on Services  (Downloads/image 196) open heading (│ picture) → white table panel (TableSection)
//   Payment Methods  (Downloads/image 199) two cards: saved cards (HeroStats sm) / add-card form │ picture panel (MediaSection)
//   Invoices         (Downloads/image 202) open heading → white table panel (TableSection)
//   PageFooter
//
// Presentation only: data, calls, conditions and texts are the shared billing screen's (AccountBilling/AccountBillingPage,
// which still serves /landlord-portal/billing and is unchanged). A payment whose outcome is uncertain is never re-sent
// automatically; every amount, status and refusal comes from the backend. Account owners only: Org staff see a notice.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { PMPageShell, Grid, Breadcrumb, PageFooter, ImageBackdrop } from '../../../components/layout';
import { TabBar, HeroStats, CardWave, DataTable, EmptyState, Modal, FormField, SelectField, FIELD2, Checkbox } from '../../../components/ui';
import { C2, TONES2, ACCENT2, accentTone, FS2, SP2, SZ2, LAYOUT2, OP2, T2, UI2, pad } from '../../../constants';
import { billingApi, identityFor, newIdempotencyKey } from '../../AccountBilling/accountApi';
import { errorText, formatDate, labelOf, money, statusLabel, useBillingOptions } from '../../AccountBilling/billingShared';
import { outcomeNotice, failureNotice, canRetry } from '../../AccountBilling/AccountBillingPage';
import addonArt from '../../../assets/pm/billing-addons-art.png';
import cardsArt from '../../../assets/pm/billing-cards-art-right.png';
import shieldArt from '../../../assets/pm/billing-shield-art.png';
import headerArt from '../../../assets/pm/billing-header-art.png';
import backdropArt from '../../../assets/landlord/wizard-backdrop.jpg';

const TABS = [
  { id: 'subscription', label: 'Subscription', icon: 'ti-receipt' },
  { id: 'addons', label: 'Add-on Services', icon: 'ti-stack-2' },
  { id: 'methods', label: 'Payment Methods', icon: 'ti-credit-card' },
  { id: 'invoices', label: 'Invoices', icon: 'ti-file-invoice' },
];
const DEFAULT_CARD = 'default';   // "Default card" option → no payment_method_id is sent

const PANEL_FADE = 'linear-gradient(270deg, black 72%, transparent 100%)';   // picture on the right: fades out on its left
const ROUND_FADE = 'radial-gradient(ellipse 50% 46% at 50% 54%, black 62%, transparent 100%)';   // small picture: fades out all round
// light blue spreading from the picture across the card (user 2026-12-01)
const MEDIA_WASH = `linear-gradient(90deg, ${C2.white} 0%, ${C2.primaryWash} 28%, ${C2.primaryTint} 48%, ${C2.chipBlue} 82%)`;
const ART_FADE = 'linear-gradient(90deg, transparent 0%, black 32%), linear-gradient(180deg, transparent 0%, black 38%)';

const WAVE_FADE = 'linear-gradient(90deg, transparent 0%, black 45%), linear-gradient(180deg, transparent 45%, black 70%)';

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  headBlock: { ...UI2.pageHead.block, position: 'relative', zIndex: 0 },
  // desk picture at the top right (design image 193): stands on the tab line, reaches the page edge, fades out on the left + top;
  // out of the flow and behind the text, so the header keeps its height
  headArt:   {
    position: 'absolute', right: -LAYOUT2.pageX, bottom: UI2.pageHead.block.paddingBottom, zIndex: -1, pointerEvents: 'none',
    width: '38%', maxWidth: SZ2.modal.sm, height: 'auto',
    WebkitMaskImage: ART_FADE, WebkitMaskComposite: 'source-in', maskImage: ART_FADE, maskComposite: 'intersect',
  },
  title:     { ...T2.heroHeading, margin: 0 },
  sub:       { ...T2.lead, margin: `${SP2.xs}px 0 0` },
  tabs:      UI2.pageHead.next,
  stack:     UI2.stack(SP2.xxl),
  // open sections split by a hairline (design); the first one has no line
  section:   (first) => ({ ...UI2.stack(SP2.xl), minWidth: 0, ...(first ? {} : { paddingTop: SP2.xxl, borderTop: `${SZ2.hairline}px solid ${C2.border}` }) }),
  secHead:   UI2.minWidth0,
  secTitle:  { ...T2.sectionTitle, fontSize: FS2.xl, margin: 0 },
  secSub:    { ...T2.label, margin: `${SP2.xs}px 0 0` },   // = Transactions / Services
  titleRow:  { ...UI2.row(SP2.md), flexWrap: 'wrap' },
  // current plan — one white card in three zones split by hairlines (user 2026-12-01)
  plan:      { ...UI2.card, position: 'relative', overflow: 'hidden', padding: pad(0, SP2.xxl), minWidth: 0 },
  // blue wave in the bottom-right corner = CardWave (Dashboard → Occupancy Rate), fading out on the left + top; zones sit over it
  planWave:  { position: 'absolute', right: 0, bottom: 0, width: '48%', height: '100%', pointerEvents: 'none', WebkitMaskImage: WAVE_FADE, WebkitMaskComposite: 'source-in', maskImage: WAVE_FADE, maskComposite: 'intersect' },
  planTop:   { ...UI2.rowBetween(SP2.xl), position: 'relative', flexWrap: 'wrap', padding: pad(SP2.xl, 0) },
  planZone:  { ...UI2.stack(SP2.lg), position: 'relative', padding: pad(SP2.xl, 0), borderTop: `${SZ2.hairline}px solid ${C2.divider}` },
  // Add-on Services — open heading → table panel
  tableSec:  { ...UI2.stack(SP2.xl), minWidth: 0 },   // heading → panel 20 = Transactions / Services
  tableHead: { ...UI2.rowBetween(SP2.xl), alignItems: 'flex-end' },
  tableArt:  { height: SZ2.profilePhoto, width: 'auto', flexShrink: 0, marginRight: SP2.sm },
  asideGrid: { alignItems: 'stretch', '--un2-col-wide': '1.65fr' },   // this grid only: ≈ 62 / 38; both cards share one height
  aside:     { ...UI2.card, ...UI2.stack(SP2.sm), minWidth: 0 },
  asideTitle:{ ...UI2.cardTitle, margin: 0 },
  asideNote: { ...UI2.stepForm.note(TONES2.primary), alignItems: 'flex-start', marginTop: 'auto' },   // standard note row (Org onboarding)
  // Payment Methods (design image 199) — heading + content │ picture panel on the right (user 2026-12-01)
  media:     { ...UI2.statsWash, background: MEDIA_WASH, display: 'flex', alignItems: 'stretch', padding: 0, minWidth: 0 },
  // small picture panel (160, user 2026-12-01): filled = the picture covers the panel, fading out on its left · small = the picture
  // alone, centred, fading out all round (a tall section doesn't enlarge it)
  mediaPic:  (small) => ({ position: 'relative', width: SZ2.thumbXl.w + SP2.lg, flexShrink: 0, ...(small ? {} : { WebkitMaskImage: PANEL_FADE, maskImage: PANEL_FADE }) }),
  mediaImg:  (small) => (small
    ? { position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: '100%', height: 'auto', display: 'block', WebkitMaskImage: ROUND_FADE, maskImage: ROUND_FADE }
    : { ...UI2.photoMedia, objectPosition: 'center 67%' }),
  mediaBody: { ...UI2.stack(SP2.xl), flex: 1, minWidth: 0, padding: pad(SP2.xl, SP2.xxl) },
  // one saved card = one mini stats row (HeroStats sm), no box of its own; a hairline between cards
  cardRow:   (first) => (first ? {} : { paddingTop: SP2.lg, borderTop: `${SZ2.hairline}px solid ${C2.border}` }),
  invoiceCell: UI2.row(SP2.md),   // icon tile + name = Bank Accounts → Property Owner table
  invoiceIcon: UI2.iconBox(SZ2.icon.sm, TONES2.neutral),
  sampleText:  { ...UI2.text.caption, color: C2.textMuted },   // plain text — no tag boxes inside tables (Approvals table rule)
  sampleRow: UI2.row(SP2.sm),
  included:  { ...UI2.row(SP2.lg), flexDirection: 'row', flexWrap: 'wrap' },
  caps:      UI2.capsLabel,
  chips:     { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  acts:      { ...UI2.row(SP2.sm), flexWrap: 'wrap', marginLeft: 'auto' },
  formRow:   { ...UI2.row(SP2.lg), alignItems: 'flex-end', flexWrap: 'wrap' },
  planField: { flex: '0 1 auto', width: SZ2.search, maxWidth: '100%' },
  hint:      UI2.text.meta,
  panel:     { ...UI2.card, minWidth: 0 },
  form:      { display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${SZ2.thumbXl.w}px, 1fr))`, columnGap: SP2.lg, rowGap: SP2.lg },
  status:    (tone) => ({ ...UI2.statusPill(tone), display: 'flex' }),   // block-level: the word sits on the row's text line (inline-flex hangs on the dot's edge, ~2px low)
  kvVal:     UI2.kvVal,
  // button that is waiting / not ready: full look, only the cursor says so
  btn:       (look, off) => ({ ...look, ...(off ? { cursor: 'not-allowed' } : {}) }),
  fieldBtn:  { minHeight: SZ2.field },   // sits level with the 36px field beside it
  btnIcon:   UI2.btnIcon,
  notice:    (tone) => ({ ...UI2.tintRow, background: tone.tint, color: tone.fg, ...T2.body }),
  noticeIcon:{ fontSize: FS2.xl, flexShrink: 0 },
  noticeText:{ flex: 1, minWidth: 0, color: C2.textPrimary },
  noticeX:   { ...UI2.btn.icon(SZ2.control.sm), color: 'inherit', fontSize: FS2.md },
};

// ── Small pieces ────────────────────────────────────────────────────────────
// page message — tinted row; warnings are red (the app never uses yellow)
function Notice({ kind = 'info', children, onClose }) {
  if (!children) return null;
  const tone = { error: TONES2.error, warning: TONES2.error, success: TONES2.success }[kind] || TONES2.primary;
  const icon = { error: 'ti-alert-circle', warning: 'ti-alert-triangle', success: 'ti-circle-check' }[kind] || 'ti-info-circle';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} style={S.notice(tone)}>
      <i className={`ti ${icon}`} style={S.noticeIcon} aria-hidden="true" />
      <div style={S.noticeText}>{children}</div>
      {onClose && <button type="button" style={S.noticeX} onClick={onClose} aria-label="Dismiss"><i className="ti ti-x" aria-hidden="true" /></button>}
    </div>
  );
}

// section heading — plain title + description, no icon (= Services / Transactions / Approvals, user 2026-12-01)
function SecHead({ title, badge, sub }) {
  return (
    <div style={S.secHead}>
      <div style={S.titleRow}><h2 style={S.secTitle}>{title}</h2>{badge}</div>
      {sub && <p style={S.secSub}>{sub}</p>}
    </div>
  );
}

function Section({ first = false, children, ...head }) {
  return (
    <section style={S.section(first)}>
      <SecHead {...head} />
      {children}
    </section>
  );
}

// open heading (│ picture) → white table panel, = PM Transactions "Billing Activity" (no card around the heading, no decoration)
// aside = a card beside the panel: a table with few short columns doesn't need the full width (user 2026-12-01)
function TableSection({ title, sub, art, aside, children }) {
  return (
    <section style={S.tableSec}>
      <div style={S.tableHead}>
        <div style={UI2.minWidth0}>
          <h2 style={S.secTitle}>{title}</h2>
          {sub && <p style={S.secSub}>{sub}</p>}
        </div>
        {art && <img className="un2-hide-md" src={art} alt="" style={S.tableArt} aria-hidden="true" />}
      </div>
      {aside
        ? <Grid layout="wideLeft" as="div" style={S.asideGrid}><div style={S.panel}>{children}</div>{aside}</Grid>
        : <div style={S.panel}>{children}</div>}
    </section>
  );
}

// heading + content │ picture panel (right), in one card (design image 199)
function MediaSection({ image, small = false, children, ...head }) {
  return (
    <section style={S.media}>
      <div style={S.mediaBody}>
        <SecHead {...head} />
        {children}
      </div>
      <div className="un2-hide-md" style={S.mediaPic(small)} aria-hidden="true"><img src={image} alt="" style={S.mediaImg(small)} /></div>
    </section>
  );
}

// card brand → its logo from the app's icon set; any other brand = the card icon
const BRAND_ICONS = [[/visa/i, 'ti-brand-visa'], [/master/i, 'ti-brand-mastercard']];
const brandIcon = name => (BRAND_ICONS.find(([re]) => re.test(name || '')) || [null, 'ti-credit-card'])[1];

// table status = dot + word (codes are not interpreted here, so the tone stays neutral — same as the shared screen)
const Status = ({ tone = TONES2.neutral, children }) => <span style={S.status(tone)}><span style={UI2.statusDot(tone)} />{children}</span>;

// label ……… value rows (pop-ups · Add-on billing card)
const Facts = ({ rows }) => (
  <div>{rows.map(([k, v], i) => <div key={k} style={UI2.kvRow(i === 0)}><span>{k}</span><span style={S.kvVal}>{v}</span></div>)}</div>
);

const cardLabel = (m, withDefault) => `${m.card_brand} •••• ${m.last4}${withDefault && m.is_default ? ' (default)' : ''}`;

// "Pay with" dropdown — '' = default card
function PayWith({ methods, value, onChange, withDefault = false }) {
  return (
    <SelectField label="Pay with" itemIcon="ti-credit-card" value={value === '' ? DEFAULT_CARD : value}
      onChange={v => onChange(v === DEFAULT_CARD ? '' : v)}
      options={[{ value: DEFAULT_CARD, label: 'Default card' }, ...methods.map(m => ({ value: m.id, label: cardLabel(m, withDefault) }))]} />
  );
}

// chip icon from the service's name; anything else = the generic service icon
const CHIP_ICONS = [[/lease/i, 'ti-file-text'], [/portal/i, 'ti-user'], [/web/i, 'ti-device-desktop'], [/screen/i, 'ti-shield-check'], [/rent|payment/i, 'ti-cash'], [/maint/i, 'ti-tool']];
const chipIcon = name => (CHIP_ICONS.find(([re]) => re.test(name || '')) || [null, 'ti-stack-2'])[1];

// ── Subscription ────────────────────────────────────────────────────────────
function SubscriptionTab({ id, data, options, reload, methods }) {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [enrol, setEnrol] = useState(null);       // enrolment quote
  const [decisions, setDecisions] = useState({}); // line_id → true (accept) / false (decline)
  const [startPlan, setStartPlan] = useState('');
  const [startCycle, setStartCycle] = useState('');
  const [startQuote, setStartQuote] = useState(null);
  const [changeTo, setChangeTo] = useState('');
  const [methodId, setMethodId] = useState('');
  const sub = data.subscription;
  const blocked = data.resolution && !['OK', 'NONE'].includes(data.resolution) && !sub;

  const run = async (fn) => {
    setBusy(true); setNotice(null);
    try { const res = await fn(); if (res) setNotice(outcomeNotice(res)); await reload(); }
    catch (e) { setNotice(failureNotice(e)); }
    finally { setBusy(false); }
  };

  const openEnrol = () => run(async () => {
    const q = await billingApi.enrolQuote(id);
    setEnrol(q);
    setDecisions(Object.fromEntries((q.lines || []).filter(l => l.available).map(l => [l.line_id, true])));
    return null;
  });
  const confirmEnrol = () => run(async () => {
    const accepted = Object.entries(decisions).filter(([, v]) => v).map(([k]) => Number(k));
    const declined = (enrol.lines || []).map(l => l.line_id).filter(lid => !accepted.includes(lid));
    const res = await billingApi.enrol(id, { fingerprint: enrol.quote_fingerprint, accepted, declined, paymentMethodId: methodId || null });
    setEnrol(null);
    return res;
  });
  const quoteStart = () => run(async () => { setStartQuote(await billingApi.startQuote(id, Number(startPlan), startCycle)); return null; });
  const confirmStart = () => run(async () => {
    const res = await billingApi.start(id, { plan: Number(startPlan), cycle: startCycle, fingerprint: startQuote.quote_fingerprint, paymentMethodId: methodId || null });
    setStartQuote(null);
    return res;
  });
  const payNow = () => run(() => billingApi.pay(id, methodId || null));
  const changePlan = () => run(() => billingApi.planChange(id, Number(changeTo)));

  const startOff = busy || !startPlan || !startCycle;
  const changeOff = busy || !changeTo;

  return (
    <div style={S.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {blocked && <Notice kind="warning">Your subscription needs attention from UrbanNest support ({data.resolution}). Please contact support.</Notice>}
      {/* "Online payments are not available" notice commented out (user 2026-12-01) — uncomment to restore
      {!options.payments_available && <Notice>Online payments are not available in this environment. Payment actions will be refused until a payment gateway is configured.</Notice>} */}

      {sub ? (
        <section style={S.plan}>
          <div style={S.planWave} aria-hidden="true"><CardWave opacity={OP2.soft} /></div>
          {/* plan + its actions */}
          <div style={S.planTop}>
            <SecHead title={data.plan ? data.plan.name : 'Subscription'} sub={`Account ${data.account.account_number}`}
              badge={<span style={UI2.pill(TONES2.primary)}>{statusLabel(options, 'subscription', sub.status)}</span>} />
            <div style={S.acts}>
              {!sub.enrolled && <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, busy)} disabled={busy} onClick={openEnrol}>Enrol in billing</button>}
              <button type="button" className="un2-btn" style={S.btn(sub.enrolled ? UI2.btn.brand : UI2.btn.soft, busy)} disabled={busy} onClick={payNow}>
                <i className="ti ti-credit-card" style={S.btnIcon} aria-hidden="true" /> Pay outstanding balance
              </button>
            </div>
          </div>
          {/* plan details — equal columns across the card */}
          <div style={S.planZone}>
            <HeroStats size="sm" className="un2-phero-stats un2-phero-stats-fill" stats={[
              { icon: 'ti-calendar-repeat', tone: TONES2.primary, label: 'Billing cycle', value: labelOf(options.billing_cycles, sub.billing_cycle) },
              { icon: 'ti-coins', tone: accentTone(ACCENT2.violet), label: 'Recurring price', value: money(sub.recurring_price, sub.currency) },
              { icon: 'ti-calendar-event', tone: accentTone(ACCENT2.blue), label: 'Next billing date', value: formatDate(sub.next_billing_date) },
              { icon: 'ti-hourglass', tone: accentTone(ACCENT2.teal), label: 'Trial ends', value: formatDate(sub.trial_end) },
              { icon: 'ti-circle-check', tone: sub.enrolled ? TONES2.success : TONES2.error, label: 'Billing enrolment',
                value: <span style={{ color: (sub.enrolled ? TONES2.success : TONES2.error).fg }}>{sub.enrolled ? 'Enrolled' : 'Not enrolled'}</span> },
            ]} />
            {data.pending_plan && (
              <Notice>Plan change scheduled: <strong>{data.pending_plan.name}</strong> at {money(sub.pending_recurring_price, sub.currency)} from your next renewal.</Notice>
            )}
          </div>
          {/* included services — label │ chips on one line */}
          {data.included_services.length > 0 && (
            <div style={{ ...S.planZone, ...S.included }}>
              <span style={S.caps}>Included with your plan</span>
              <div style={S.chips}>
                {data.included_services.map((s, i) => (
                  <span key={s.service_id} style={UI2.featureChip()}>
                    <i className={`ti ${chipIcon(s.service_name)}`} style={UI2.featureChipIcon(i)} aria-hidden="true" /> {s.service_name} × {s.included_quantity}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <Section first title="No active subscription" sub="Choose a plan to start a paid subscription. The first period is charged now.">
          {data.plans.length === 0 ? <EmptyState icon="ti-receipt" text="No plans are available for your account." /> : (
            <div style={S.formRow}>
              <FormField label="Plan" style={S.planField}>
                <SelectField label="Plan" placeholder="Select a plan" value={startPlan} onChange={v => { setStartPlan(v); setStartQuote(null); }}
                  options={data.plans.map(p => ({ value: p.id, label: p.name }))} />
              </FormField>
              <FormField label="Billing cycle" style={S.planField}>
                <SelectField label="Billing cycle" placeholder="Select a cycle" value={startCycle} onChange={v => { setStartCycle(v); setStartQuote(null); }}
                  options={options.billing_cycles.map(c => ({ value: c.code, label: c.label }))} />
              </FormField>
              <button type="button" className="un2-btn" style={{ ...S.btn(UI2.btn.brand, startOff), ...S.fieldBtn }} disabled={startOff} onClick={quoteStart}>Get quote</button>
            </div>
          )}
        </Section>
      )}

      {sub && sub.enrolled && (
        <Section first title="Change plan" sub="The new plan and price apply from your next renewal; your current plan stays active until then. The billing cycle cannot be changed.">
          <div style={S.formRow}>
            <FormField label="New plan" style={S.planField}>
              <SelectField label="New plan" placeholder="Select a plan" value={changeTo} onChange={setChangeTo}
                options={data.plans.map(p => ({ value: p.id, label: `${p.name}${p.id === sub.plan_id ? ' (current — cancels a scheduled change)' : ''}` }))} />
            </FormField>
            <button type="button" className="un2-btn" style={{ ...S.btn(UI2.btn.brand, changeOff), ...S.fieldBtn }} disabled={changeOff} onClick={changePlan}>Schedule change</button>
          </div>
        </Section>
      )}

      {methods.length > 0 && (
        <Section first={!!sub && !sub.enrolled} title="Payment for these actions">
          <FormField label="Pay with" style={S.planField}>   {/* same width as New plan (user 2026-12-01) */}
            <PayWith methods={methods} value={methodId} onChange={setMethodId} withDefault />
            <span style={S.hint}>Your default card is used if you don't choose one.</span>
          </FormField>
        </Section>
      )}

      {enrol && (
        <Modal title="Enrol in billing" subtitle={`${labelOf(options.billing_cycles, enrol.billing_cycle)} · ${formatDate(enrol.period_start)} – ${formatDate(enrol.period_end)}`}
          media={false} icon="ti-receipt" onClose={() => setEnrol(null)}
          footer={<>
            <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => setEnrol(null)}>Cancel</button>
            <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, busy)} disabled={busy} onClick={confirmEnrol}>Confirm enrolment</button>
          </>}>
          <div style={UI2.stack(SP2.lg)}>
            <Facts rows={[
              ['Plan price', money(enrol.base_price, enrol.currency)],
              ['Charged now (all accepted)', money(enrol.charge_now_if_all_accepted, enrol.currency)],
            ]} />
            {enrol.trial && <Notice>You are in a trial: nothing is charged now. Billing starts when the trial ends.</Notice>}
            {(enrol.lines || []).length > 0 && (
              <FormField label="Your existing add-on services">
                <div style={UI2.stack(SP2.sm)}>
                  {enrol.lines.map(l => (
                    <Checkbox key={l.line_id} disabled={!l.available} checked={Boolean(decisions[l.line_id])}
                      onChange={() => setDecisions({ ...decisions, [l.line_id]: !decisions[l.line_id] })}
                      label={`${l.service_name} × ${l.quantity}`}
                      hint={l.available ? money(l.amount, enrol.currency) : 'Not available on your plan — will end'} />
                  ))}
                </div>
                <span style={S.hint}>Unticked services end at enrolment; they are never charged.</span>
              </FormField>
            )}
          </div>
        </Modal>
      )}

      {startQuote && (
        <Modal title="Start paid subscription" media={false} icon="ti-receipt" onClose={() => setStartQuote(null)}
          subtitle={`${formatDate(startQuote.period_start)} – ${formatDate(startQuote.period_end)}`}
          footer={<>
            <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => setStartQuote(null)}>Cancel</button>
            <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, busy)} disabled={busy} onClick={confirmStart}>Pay {money(startQuote.price, startQuote.currency)} and start</button>
          </>}>
          <Facts rows={[
            ['Plan', (data.plans.find(p => p.id === startQuote.plan_id) || {}).name || '—'],
            ['Billing cycle', labelOf(options.billing_cycles, startQuote.billing_cycle)],
            ['Charged now', money(startQuote.price, startQuote.currency)],
          ]} />
        </Modal>
      )}
    </div>
  );
}

// ── Add-ons ─────────────────────────────────────────────────────────────────
// Same purchase flow as the shared AddonPurchaseModal (quote → confirm with one Idempotency-Key), with v2 fields.
function BuyAddonModal({ id, option, methods, options, onClose, onDone }) {
  const [quantity, setQuantity] = useState(1);
  const [quote, setQuote] = useState(null);
  const [methodId, setMethodId] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const keyRef = useRef(newIdempotencyKey());    // one key per purchase intent (replays are safe)

  const getQuote = async () => {
    setBusy(true); setNotice(null);
    try { setQuote(await billingApi.addonQuote(id, option.service_id, Number(quantity) || 1)); }
    catch (e) { setNotice(failureNotice(e)); }
    finally { setBusy(false); }
  };
  const confirm = async () => {
    setBusy(true); setNotice(null);
    try {
      const res = await billingApi.addonPurchase(id, {
        serviceId: option.service_id, quantity: quote.quantity, fingerprint: quote.quote_fingerprint,
        paymentMethodId: methodId || null, key: keyRef.current,
      });
      onDone(outcomeNotice(res));
    } catch (e) {
      if (e.code === 'QUOTE_CHANGED') { setQuote(null); keyRef.current = newIdempotencyKey(); }
      setNotice(failureNotice(e));
    } finally { setBusy(false); }
  };

  return (
    <Modal title={`Buy ${option.service_name}`} subtitle={option.short_description || 'Add-on service'} media={false} icon="ti-stack-2"
      onClose={onClose}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose}>Close</button>
        {quote
          ? <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, busy)} disabled={busy} onClick={confirm}>Confirm and pay {money(quote.charge, quote.currency)}</button>
          : <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, busy)} disabled={busy} onClick={getQuote}>Get quote</button>}
      </>}>
      <div style={UI2.stack(SP2.lg)}>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        {option.allows_quantity && (
          <FormField label="Quantity">
            <input type="number" min={1} className="un2-focus-ring" style={FIELD2.input} value={quantity} aria-label="Quantity"
              onChange={e => { setQuantity(e.target.value); setQuote(null); }} />
            {option.max_quantity && <span style={S.hint}>Up to {option.max_quantity} in total on your plan.</span>}
          </FormField>
        )}
        {methods.length > 0 && <FormField label="Pay with"><PayWith methods={methods} value={methodId} onChange={setMethodId} /></FormField>}
        {quote && (
          <Facts rows={[
            ['Unit price', money(quote.unit_price, quote.currency)],
            ['Quantity', quote.quantity],
            ['Charged now', money(quote.charge, quote.currency)],
            ['Covers', `${formatDate(quote.period_start)} – ${formatDate(quote.period_end)}`],
            ['Billing cycle', labelOf(options.billing_cycles, quote.billing_cycle)],
          ]} />
        )}
        {quote && <span style={S.hint}>The charge is prorated to your next billing date; afterwards the service renews with your subscription.</span>}
      </div>
    </Modal>
  );
}

// Sample rows (user 2026-12-01) — Available add-ons: added when there is exactly ONE real row · Purchases and Invoices: when
// there are none or one, so the row structure can be checked (words, not backend codes, in status / attempts). Display only: each
// carries a grey "Sample" word and its buttons are disabled, so nothing sample can be bought or paid (same rule as PM Services).
const SAMPLE_TIP = 'Sample row — not part of your account';
const SAMPLE_ADDONS = [
  { service_name: 'Tenant Screening', unit_price: 35, allows_quantity: false },
  { service_name: 'Digital Rent Collection', unit_price: 20, allows_quantity: false },
  { service_name: 'AI Maintenance Triage', unit_price: 19, allows_quantity: true, max_quantity: 5 },
];
const SAMPLE_LINES = [
  { service_name: 'Tenant Screening', quantity: 1, status: 'Active', price_paid: 35, added_at: '2026-11-18T12:00:00', attempts: [{ status: 'Paid' }], invoices: [] },
  { service_name: 'AI Maintenance Triage', quantity: 2, status: 'Pending', price_paid: 0, added_at: '2026-11-12T12:00:00', attempts: [{ status: 'Declined' }], invoices: [{ amount: 38, amount_paid: 0 }] },   // unpaid → shows Pay / retry
  { service_name: 'Digital Rent Collection', quantity: 1, status: 'Active', price_paid: 20, added_at: '2026-11-05T12:00:00', attempts: [{ status: 'Paid' }], invoices: [] },
];
const SAMPLE_INVOICES = [
  { no: 'S-103', invoice_date: '2026-10-28T12:00:00', period_start: '2026-10-28T12:00:00', period_end: '2026-11-28T12:00:00', amount: 302, amount_paid: 302, status: 'Paid' },
  { no: 'S-102', invoice_date: '2026-09-28T12:00:00', period_start: '2026-09-28T12:00:00', period_end: '2026-10-28T12:00:00', amount: 302, amount_paid: 302, status: 'Paid' },
  { no: 'S-101', invoice_date: '2026-08-28T12:00:00', period_start: '2026-08-28T12:00:00', period_end: '2026-09-28T12:00:00', amount: 50, amount_paid: 0, status: 'Pending' },
];
// at most `max` real rows (and at least `min`) → real rows + samples; otherwise the real rows untouched
const withSamples = (rows, samples, shape, { min = 1, max = 1 } = {}) => (rows.length < min || rows.length > max ? rows
  : [...rows, ...samples.filter(x => !x.service_name || !rows.some(y => y.service_name === x.service_name)).map((x, i) => ({ ...shape(rows[0], `sample-${i}`), ...x, isSample: true }))]);
const serviceCell = r => (r.isSample ? <span style={S.sampleRow}>{r.service_name}<span style={S.sampleText}>Sample</span></span> : r.service_name);

function AddonsTab({ id, data, options, reload, methods }) {
  const [buying, setBuying] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyLine, setBusyLine] = useState(null);

  const pay = async (line) => {
    setBusyLine(line.id); setNotice(null);
    try { setNotice(outcomeNotice(await billingApi.addonPay(id, line.id))); await reload(); }
    catch (e) { setNotice(failureNotice(e)); await reload(); }
    finally { setBusyLine(null); }
  };
  const refresh = async (line) => {
    setBusyLine(line.id);
    try { await billingApi.addonStatus(id, line.id); await reload(); } catch (e) { setNotice(failureNotice(e)); }
    finally { setBusyLine(null); }
  };

  const currency = data.subscription ? data.subscription.currency : null;
  const brandXs = { ...UI2.btn.brand, ...UI2.btnXs };
  const softXs = { ...UI2.btn.soft, ...UI2.btnXs };
  const addonRows = withSamples(data.addon_options, SAMPLE_ADDONS, (real, key) => ({ service_id: key, unit_currency: real.unit_currency, price_unit: real.price_unit }));
  const lineRows = withSamples(data.addon_lines, SAMPLE_LINES, (real, key) => ({ id: key, currency: real ? real.currency : currency }), { min: 0 });
  return (
    <div style={S.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <TableSection title="Available add-on services" sub="Services you can add to your current plan."
        aside={data.subscription && (
          <div style={S.aside}>
            <h3 style={S.asideTitle}>Add-on billing</h3>
            <Facts rows={[
              ['Current plan', data.plan ? data.plan.name : '—'],
              ['Billing cycle', labelOf(options.billing_cycles, data.subscription.billing_cycle)],
              ['Recurring price', money(data.subscription.recurring_price, currency)],
              ['Next billing date', formatDate(data.subscription.next_billing_date)],
            ]} />
            <div style={S.asideNote}>
              <i className="ti ti-info-circle" style={UI2.stepForm.noteIcon} aria-hidden="true" />
              <span style={UI2.minWidth0}>The charge is prorated to your next billing date; afterwards the service renews with your subscription.</span>
            </div>
          </div>
        )}>
          {!data.subscription || data.addon_options.length === 0
            ? <EmptyState icon="ti-stack-2" text={data.subscription ? 'Your plan has no add-on services.' : 'Start a subscription to buy add-on services.'} />
            : (
              <DataTable rowKey={r => r.service_id}
                columns={[
                  { key: 'service_name', label: 'Service', type: 'primary', width: 2, render: serviceCell },
                  { key: 'price', label: `${labelOf(options.billing_cycles, data.subscription.billing_cycle)} price`, type: 'amount', align: 'left', width: 1.1, fit: true,
                    render: r => (r.unit_price === null ? 'Not available on your cycle'
                      : `${money(r.unit_price, r.unit_currency || currency)}${r.price_unit ? ` · ${labelOf(options.price_units, r.price_unit)}` : ''}`) },
                  { key: 'qty', label: 'Quantity', width: 0.7, fit: true, render: r => (r.allows_quantity ? (r.max_quantity ? `Up to ${r.max_quantity}` : 'Any') : 'Single') },
                  { key: 'buy', label: 'Action', type: 'status', width: 0.5, fit: true, render: r => <button type="button" className="un2-btn" style={S.btn(brandXs, r.isSample)} disabled={r.isSample} title={r.isSample ? SAMPLE_TIP : undefined} onClick={() => setBuying(r)}>Buy</button> },
                ]}
                rows={addonRows} />
            )}
      </TableSection>

      <TableSection title="Your add-on purchases" sub="Pending purchases do not grant the service until payment settles."
        art={addonArt}>
          <DataTable rowKey={r => r.id}
            columns={[
              { key: 'service_name', label: 'Service', type: 'primary', width: 2, render: serviceCell },
              { key: 'quantity', label: 'Qty', width: 0.4, fit: true },
              { key: 'status', label: 'Status', type: 'status', width: 0.8, fit: true, render: r => <Status>{statusLabel(options, 'addon', r.status)}</Status> },
              { key: 'paid', label: 'Paid', type: 'amount', align: 'left', width: 0.7, fit: true, render: r => money(r.price_paid, r.currency) },
              { key: 'attempt', label: 'Last payment', fit: true,
                render: r => (r.attempts.length ? statusLabel(options, 'payment_attempt', r.attempts[r.attempts.length - 1].status) : '—') },
              { key: 'added_at', label: 'Added', type: 'secondary', fit: true, render: r => formatDate(r.added_at) },
              { key: 'actions', label: 'Action', type: 'status', width: 1.6, fit: true, render: r => (   // Refresh first (every row has it) → buttons line up; status type = button shadow not clipped
                <div style={UI2.row(SP2.lg)}>
                  <button type="button" className="un2-btn" style={S.btn(softXs, r.isSample || busyLine === r.id)} disabled={r.isSample || busyLine === r.id} title={r.isSample ? SAMPLE_TIP : undefined} onClick={() => refresh(r)}>Refresh</button>
                  {canRetry(r) && <button type="button" className="un2-btn" style={S.btn(brandXs, r.isSample || busyLine === r.id)} disabled={r.isSample || busyLine === r.id} title={r.isSample ? SAMPLE_TIP : undefined} onClick={() => pay(r)}>Pay / retry</button>}
                </div>
              ) },
            ]}
            rows={lineRows}
            empty={<EmptyState icon="ti-list-details" text="No add-on purchases yet." />} />
      </TableSection>

      {buying && (
        <BuyAddonModal id={id} option={buying} methods={methods} options={options}
          onClose={() => setBuying(null)}
          onDone={async (n) => { setBuying(null); setNotice(n); await reload(); }} />
      )}
    </div>
  );
}

// ── Payment methods ─────────────────────────────────────────────────────────
function MethodsTab({ id, methods, reload }) {
  const [form, setForm] = useState({ card_brand: '', last4: '', expires_at: '' });
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const off = busy || !form.card_brand || form.last4.length !== 4;
  const save = async () => {
    setBusy(true); setNotice(null);
    try {
      await billingApi.addPaymentMethod(id, { card_brand: form.card_brand, last4: form.last4, ...(form.expires_at ? { expires_at: form.expires_at } : {}) });
      setForm({ card_brand: '', last4: '', expires_at: '' });
      setNotice({ kind: 'success', text: 'Card saved as your default payment method.' });
      await reload();
    } catch (e) { setNotice(failureNotice(e)); }
    finally { setBusy(false); }
  };
  return (
    <div style={S.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <MediaSection image={cardsArt} title="Saved cards" sub="Your payment methods for subscriptions and add-on purchases.">
        {methods.length === 0 ? <EmptyState icon="ti-credit-card" text="No saved cards." /> : (
          <div style={UI2.stack(SP2.lg)}>
            {methods.map((m, i) => (
              <div key={m.id} style={S.cardRow(i === 0)}>
                <HeroStats size="sm" stats={[
                  { icon: brandIcon(m.card_brand), tone: TONES2.primary, label: m.card_brand, value: `•••• ${m.last4}` },
                  { icon: 'ti-calendar-due', tone: accentTone(ACCENT2.violet), label: 'Expires', value: formatDate(m.expires_at) },
                  { icon: 'ti-calendar-plus', tone: accentTone(ACCENT2.blue), label: 'Added', value: formatDate(m.created_at) },
                  { icon: 'ti-circle-check', tone: m.is_default ? TONES2.success : TONES2.neutral, label: 'Status',
                    value: m.is_default ? <span style={{ color: TONES2.success.fg }}>Default</span> : '—' },
                ]} />
              </div>
            ))}
          </div>
        )}
      </MediaSection>

      <MediaSection image={shieldArt} small title="Add a card"
        sub="Only the card summary is stored by UrbanNest; the full card number is handled by the payment provider. The new card becomes your default.">
        <div style={S.form}>
          <FormField label="Card brand"><input className="un2-focus-ring" style={FIELD2.input} aria-label="Card brand" placeholder="e.g. Visa" value={form.card_brand} onChange={e => setForm({ ...form, card_brand: e.target.value })} /></FormField>
          <FormField label="Last 4 digits"><input className="un2-focus-ring" style={FIELD2.input} aria-label="Last 4 digits" placeholder="e.g. 4242" inputMode="numeric" maxLength={4} value={form.last4} onChange={e => setForm({ ...form, last4: e.target.value.replace(/[^0-9]/g, '') })} /></FormField>
          <FormField label="Expiry date"><input type="date" className="un2-focus-ring" style={FIELD2.input} aria-label="Expiry date" value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })} /></FormField>
        </div>
        <div>
          <button type="button" className="un2-btn" style={S.btn(UI2.btn.brand, off)} disabled={off} onClick={save}>
            <i className="ti ti-plus" style={S.btnIcon} aria-hidden="true" /> Save card
          </button>
        </div>
      </MediaSection>
    </div>
  );
}

// ── Invoices ────────────────────────────────────────────────────────────────
function InvoicesTab({ id, options }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    billingApi.invoices(id).then(r => { if (live) setRows(r); }).catch(e => { if (live) setError(errorText(e)); });
    return () => { live = false; };
  }, [id]);
  // never while loading or after an error (rows is null then)
  const shown = rows === null ? [] : withSamples(rows, SAMPLE_INVOICES, (real, key) => ({ id: key, currency: real ? real.currency : null }), { min: 0 });
  return (
    <div style={S.stack}>
      {error && <Notice kind="error">{error}</Notice>}
      <TableSection title="Invoice history"
        sub="Downloadable invoice documents are not generated by the billing system yet; the details below are the invoice record.">
        <DataTable rowKey={r => r.id}
          columns={[
            { key: 'id', label: 'Invoice', type: 'primary', width: 1.75, fit: true, render: r => (
              <span style={S.invoiceCell}><span style={S.invoiceIcon} aria-hidden="true"><i className="ti ti-file-invoice" /></span>#{r.isSample ? r.no : r.id}{r.isSample && <span style={S.sampleText}>Sample</span>}</span>
            ) },
            { key: 'invoice_date', label: 'Date', type: 'secondary', width: 1.25, fit: true, render: r => formatDate(r.invoice_date) },
            { key: 'period', label: 'Period', type: 'secondary', width: 2.25, fit: true, render: r => (r.period_start ? `${formatDate(r.period_start)} – ${formatDate(r.period_end)}` : '—') },
            { key: 'amount', label: 'Amount', type: 'amount', align: 'left', width: 0.95, fit: true, render: r => money(r.amount, r.currency) },
            { key: 'amount_paid', label: 'Paid', type: 'amount', align: 'left', width: 0.95, fit: true, render: r => money(r.amount_paid, r.currency) },
            // green once the invoice is fully paid (from its amounts, not its status code); otherwise the neutral dot
            { key: 'status', label: 'Status', type: 'status', width: 1, fit: true, render: r => (
              <Status tone={Number(r.amount) > 0 && Number(r.amount_paid) >= Number(r.amount) ? TONES2.success : TONES2.neutral}>{statusLabel(options, 'invoice', r.status)}</Status>
            ) },
          ]}
          rows={shown}
          empty={<EmptyState icon="ti-file-invoice" text={rows === null ? 'Loading…' : 'No invoices yet.'} />} />
      </TableSection>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function PMBillingPage() {
  const { user, authLoading } = useAuth();
  const id = useMemo(() => identityFor(user, 'pm'), [user]);
  const { options, error: optionsError } = useBillingOptions();
  const [tab, setTab] = useState('subscription');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!id || id.isStaff) return;
    try { setData(await billingApi.overview(id)); setError(null); }
    catch (e) { setError(errorText(e)); }
  }, [id]);
  useEffect(() => { reload(); }, [reload]);

  const methods = (data && data.payment_methods) || [];
  let body;
  let ready = false;
  if (authLoading) body = null;
  else if (!id) body = <Notice kind="warning">Billing is available to Property Manager and Landlord accounts.</Notice>;
  else if (id.isStaff) body = <Notice>Billing is managed by your organisation's account owner. Team members cannot purchase or pay.</Notice>;
  else if (error) body = <Notice kind="error">{error}</Notice>;
  else if (optionsError) body = <Notice kind="error">{optionsError}</Notice>;
  else if (!data || !options) body = <EmptyState icon="ti-loader" text="Loading billing…" />;
  else {
    ready = true;
    body = (
      <>
        {tab === 'subscription' && <SubscriptionTab id={id} data={data} options={options} reload={reload} methods={methods} />}
        {tab === 'addons' && <AddonsTab id={id} data={data} options={options} reload={reload} methods={methods} />}
        {tab === 'methods' && <MethodsTab id={id} methods={methods} reload={reload} />}
        {tab === 'invoices' && <InvoicesTab id={id} options={options} />}
      </>
    );
  }

  return (
    <PMPageShell activeId="account-billing" animate backdrop={<ImageBackdrop image={backdropArt} />} searchPlaceholder="Search portfolios, settings, or help…">
      <Breadcrumb items={[{ label: 'Account Settings', href: '/pm-portal/account/profile' }, { label: 'Billing & Payments' }]} />

      {/* the v1 Account Settings tab strip is left out, as on the other Account Settings pages (the sidebar lists every page) */}
      <section style={S.headBlock}>
        {ready && <img className="un2-hide-md" src={headerArt} alt="" style={S.headArt} aria-hidden="true" />}
        <h1 style={S.title}>Billing &amp; Payments</h1>
        <p style={S.sub}>Your subscription, add-on services, payment methods and invoices.</p>
        {ready && (
          <div style={S.tabs}>
            <TabBar variant="underline" ariaLabel="Billing sections" value={tab} onChange={setTab} tabs={TABS} />
          </div>
        )}
      </section>

      {body}

      <PageFooter />
    </PMPageShell>
  );
}
