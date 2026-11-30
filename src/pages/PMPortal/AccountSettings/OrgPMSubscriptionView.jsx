// OrgPMSubscriptionView.jsx — PM Portal → Account Settings → Subscription &
// Billing and Services for an Organizational PM (Phase 3 Stage 3.5 addition,
// Joe 2026-11-28).
//
// Same layout and styles as the Independent PM page (PMSubscriptionPage.jsx:
// current-plan card, billing breakdown, available plans carousel, stat tiles,
// Included / Add-on service carousels), but wired ONLY to the Stage 3.5
// account billing endpoints:
//   GET  /api/account/billing/                    plan, subscription, services, add-on lines, plans
//   POST /api/account/subscription/plan-change/   (enrolled subscriptions only)
//   add-on quote → purchase                       (AddonPurchaseModal, Stage 3.5)
// The Independent PM's direct subscribe / entitlement calls are never used
// for an Org account (no new billing logic). Enrolment, paid start, pay-now
// and invoices stay on the Billing & Payments tab.
//
// Billing belongs to the account owner (A12): Org staff see a notice.
// Every amount, status label, cycle and price unit comes from the backend.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import NavB from '../../../components/layout/NavB';
import PMTopBar from '../../../components/layout/PMTopBar';
import AccountSettingsSubnav from './AccountSettingsSubnav';
import { billingApi } from '../../AccountBilling/accountApi';
import { AddonPurchaseModal } from '../../AccountBilling/AccountBillingPage';
import {
  errorText, formatDate, labelOf, money, planPriceFor, priceUnitLabel, statusLabel, useBillingOptions,
} from '../../AccountBilling/billingShared';
import {
  ADDON_VISUALS, INCLUDED_VISUALS, subscriptionColors, subscriptionFonts, subscriptionStyles, visualFor,
} from './PMSubscriptionPage';

const BILLING_ROUTE = '/pm-portal/account/billing';

function Notice({ kind, children, onClose }) {
  const C = subscriptionColors;
  const tone = kind === 'error' ? { bg: '#FEF2F2', bd: '#FECACA', fg: '#B91C1C' }
    : kind === 'success' ? { bg: C.greenBg, bd: C.greenBorder, fg: C.green }
      : kind === 'warning' ? { bg: C.amberBg, bd: C.amberBorder, fg: C.amber }
        : { bg: C.blueBg, bd: C.blueBorder, fg: C.primary };
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: tone.bg, border: `1px solid ${tone.bd}`, color: tone.fg, borderRadius: 10, padding: '10px 14px', fontSize: 12.5, marginBottom: 16 }}>
      <span>{children}</span>
      {onClose && <span style={{ cursor: 'pointer' }} onClick={onClose}><i className="ti ti-x" aria-hidden="true" /></span>}
    </div>
  );
}

function PlanChangeModal({ plans, currentPlanId, onClose, onConfirm, busy, notice }) {
  const S = subscriptionStyles;
  const [planId, setPlanId] = useState('');
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.modal} onClick={e => e.stopPropagation()}>
        <h3 style={S.modalH3}>Change plan</h3>
        <p style={S.modalSub}>The new plan takes effect at your next renewal. Choosing your current plan cancels a pending change.</p>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <select style={{ width: '100%', height: 40, borderRadius: 8, border: '1px solid rgba(0,0,0,0.12)', padding: '0 10px', fontSize: 13, marginBottom: 16 }}
          value={planId} onChange={e => setPlanId(e.target.value)}>
          <option value="">Select a plan…</option>
          {plans.map(p => <option key={p.id} value={p.id}>{p.name}{p.id === currentPlanId ? ' (current)' : ''}</option>)}
        </select>
        <div style={S.modalActions}>
          <button style={S.btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button style={{ ...S.btnPrimary, opacity: busy || !planId ? 0.6 : 1 }} disabled={busy || !planId} onClick={() => onConfirm(Number(planId))}>
            {busy ? 'Saving…' : 'Schedule change'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function OrgPMSubscriptionView({ identity }) {
  const S = subscriptionStyles;
  const C = subscriptionColors;
  const F = subscriptionFonts;
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = location.pathname.endsWith('/services') ? 'services' : 'subscription';
  const { options, error: optionsError } = useBillingOptions();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [buying, setBuying] = useState(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [changeBusy, setChangeBusy] = useState(false);
  const [changeNotice, setChangeNotice] = useState(null);
  const planTrackRef = useRef(null);

  const isStaff = !!(identity && identity.isStaff);

  const load = useCallback(() => {
    if (isStaff) { setLoading(false); return Promise.resolve(); }
    setError(null);
    return billingApi.overview(identity)
      .then(setData)
      .catch(e => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [identity, isStaff]);
  useEffect(() => { load(); }, [load]);

  const sub = data && data.subscription;
  const plan = data && data.plan;
  const cycleLabel = sub && options ? labelOf(options.billing_cycles, sub.billing_cycle) : '';
  const planPriceRaw = sub && plan && options ? planPriceFor(plan, options, sub.billing_cycle) : null;
  const planPrice = planPriceRaw && planPriceRaw.price != null ? planPriceRaw : null;
  const included = (data && data.included_services) || [];
  const addonOptions = (data && data.addon_options) || [];
  const addonLines = (data && data.addon_lines) || [];
  const plans = (data && data.plans) || [];

  const scheduleChange = async (planId) => {
    setChangeBusy(true); setChangeNotice(null); setNotice(null);
    try {
      const res = await billingApi.planChange(identity, planId);
      setChangeOpen(false);
      setNotice({ kind: 'success', text: (res.data && res.data.detail) || 'Plan change scheduled.' });
      await load();
    } catch (e) {
      // Shown in the modal when it is open, otherwise above the page.
      if (changeOpen) setChangeNotice({ kind: 'warning', text: errorText(e) });
      else setNotice({ kind: 'warning', text: errorText(e) });
    } finally { setChangeBusy(false); }
  };

  const scrollPlans = (dir) => {
    const el = planTrackRef.current;
    if (el) el.scrollBy({ left: dir * 468, behavior: 'smooth' });
  };

  // ── Subscription tab ────────────────────────────────────────────────────
  const renderSubscription = () => (
    <>
      <div style={S.subGrid}>
        <div style={S.subLeftCol}>
          <div style={S.curPlanCard}>
            {sub && plan ? (
              <>
                <div style={S.curPlanImgBanner}>
                  <div style={S.curPlanImgBannerPlaceholder}><i className="ti ti-stack-2" aria-hidden="true" /></div>
                  <div style={S.curPlanImgBannerFade} />
                </div>
                <div style={S.curPlanCardBody}>
                  <div style={S.curPlanTopRow}>
                    <div>
                      <div style={S.curPlanTierRow}>
                        <span style={S.curPlanTierLabel}>Active Tier</span>
                        <span style={S.pillActive}>● {statusLabel(options, 'subscription', sub.status)}</span>
                        <span style={S.curPlanPersonaPill}>Organizational PM</span>
                      </div>
                      <div style={S.curPlanTitle}>{plan.name}</div>
                      <div style={S.curPlanDateRange}>
                        <i className="ti ti-calendar-event" aria-hidden="true" />
                        {sub.billing_anchor_date ? `Since ${formatDate(sub.billing_anchor_date)}` : 'Not yet started'}
                        {sub.next_billing_date ? ` · renews ${formatDate(sub.next_billing_date)}` : ''}
                      </div>
                    </div>
                    <div>
                      <div style={S.curPlanPriceBig}>{planPrice ? money(planPrice.price, planPrice.currency) : '—'}</div>
                      <div style={S.curPlanPriceSub}>{cycleLabel}</div>
                    </div>
                  </div>
                  {plan.short_description && <p style={S.curPlanDesc}>{plan.short_description}</p>}
                  <div style={S.curPlanDivider} />
                  <div style={S.curPlanTilesRow}>
                    <div style={S.curPlanTile}>
                      <span style={S.curPlanTileIcon}><i className="ti ti-shield-check" aria-hidden="true" /></span>
                      <div>
                        <div style={S.curPlanTileLabel}>Entitlement</div>
                        <div style={S.curPlanTileValue}>{included.length} included · {addonLines.length} add-on purchase{addonLines.length === 1 ? '' : 's'}</div>
                        <div style={S.curPlanTileSub}>Billed {cycleLabel.toLowerCase()} · {sub.currency}</div>
                      </div>
                    </div>
                    <div style={S.curPlanTile}>
                      <span style={S.curPlanTileIcon}><i className="ti ti-calendar-event" aria-hidden="true" /></span>
                      <div>
                        <div style={S.curPlanTileLabel}>Next Renewal</div>
                        <div style={S.curPlanTileValue}>{sub.next_billing_date ? formatDate(sub.next_billing_date) : 'Not scheduled'}</div>
                        <div style={S.curPlanTileSub}>{sub.recurring_price ? `Recurring ${money(sub.recurring_price, sub.currency)}` : (sub.enrolled ? '' : 'Not enrolled for renewal')}</div>
                      </div>
                    </div>
                  </div>
                  {data.pending_plan && (
                    <div style={{ ...S.banner, marginTop: 12 }}>Plan change scheduled: <strong>{data.pending_plan.name}</strong> from your next renewal.</div>
                  )}
                  {included.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                      {included.map(s => (
                        <span key={`inc-${s.service_id}`} style={{ ...S.svcBadge, background: C.greenBg, color: C.green }}>✓ {s.service_name}{s.included_quantity ? ` ×${s.included_quantity}` : ''}</span>
                      ))}
                    </div>
                  )}
                  <div style={S.curPlanActionsRow}>
                    <button style={S.btnPrimary} onClick={() => { setChangeNotice(null); setChangeOpen(true); }} disabled={!sub.enrolled}
                      title={sub.enrolled ? undefined : 'Enrol your subscription on the Billing & Payments tab to change plans'}>
                      Change Plan
                    </button>
                    <button style={S.btnSecondary} onClick={() => navigate(BILLING_ROUTE)}>Billing &amp; Payments</button>
                  </div>
                </div>
              </>
            ) : (
              <div style={S.curPlanCardBody}>
                <div style={S.curPlanEmpty}>
                  <p style={{ fontSize: 13, color: C.textSecondary, marginBottom: 14 }}>
                    {data && data.resolution && !['OK', 'NONE'].includes(data.resolution)
                      ? 'Your subscription needs attention from UrbanNest support before it can be shown here.'
                      : 'Your organisation does not have an active subscription yet. Start one on the Billing & Payments tab.'}
                  </p>
                  <button style={S.btnPrimary} onClick={() => navigate(BILLING_ROUTE)}>Go to Billing &amp; Payments</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={S.subMidCol}>
          <div style={S.bbCard}>
            <div style={S.bbHeaderRow}>
              <div style={S.bbTitle}>Billing Breakdown</div>
              <span style={S.bbIcon}><i className="ti ti-receipt" aria-hidden="true" /></span>
            </div>
            {sub && planPrice ? (
              <div style={S.bbRows}>
                <div style={S.bbRow}>
                  <div>
                    <div style={S.bbRowLabel}>Base Plan</div>
                    <div style={S.bbRowSub}>{plan.name}</div>
                  </div>
                  <span style={S.bbRowValue}>{money(planPrice.price, planPrice.currency)}</span>
                </div>
                <div style={S.bbRow}>
                  <div>
                    <div style={S.bbRowLabel}>Add-on purchases</div>
                    <div style={S.bbRowSub}>{addonLines.length} on this subscription</div>
                  </div>
                  <span style={S.bbRowValue}>—</span>
                </div>
                <div style={S.bbDivider} />
                <div style={S.bbTotalRow}>
                  <span style={S.bbTotalLabel}>Recurring</span>
                  <span style={S.bbTotalValue}>{sub.recurring_price ? money(sub.recurring_price, sub.currency) : money(planPrice.price, planPrice.currency)}</span>
                </div>
                <div style={S.bbTotalSub}>{sub.currency} · billed {cycleLabel.toLowerCase()}</div>
              </div>
            ) : (
              <div style={{ fontSize: 11.5, color: C.textTertiary }}>Start a subscription to see your billing breakdown here.</div>
            )}
          </div>
          <div style={S.eeCard}>
            <div style={S.eeLabel}>Invoices &amp; payments</div>
            <div style={S.eeTitle}>Pay, enrol or review invoices</div>
            <div style={S.eeBody}>Payment methods, outstanding balances, enrolment and your invoice history are on the Billing &amp; Payments tab.</div>
            <button style={S.eeCta} onClick={() => navigate(BILLING_ROUTE)}>Open Billing &amp; Payments <i className="ti ti-arrow-right" aria-hidden="true" /></button>
          </div>
        </div>

        <div style={S.subRightCol}>
          <div style={S.acCard}>
            <div style={S.acHeaderRow}>
              <div style={S.acTitle}>Payment Methods</div>
              <span style={S.acIcon}><i className="ti ti-credit-card" aria-hidden="true" /></span>
            </div>
            {(data && data.payment_methods && data.payment_methods.length) ? data.payment_methods.map(m => (
              <div key={m.id} style={S.acMetricRow}>
                <span style={S.acMetricLabel}>{m.card_brand} •••• {m.last4}</span>
                <span style={S.acMetricValue}>{m.is_default ? 'Default' : ''}</span>
              </div>
            )) : <div style={{ fontSize: 11.5, color: C.textTertiary }}>No payment method on file.</div>}
            <div style={S.acDivider} />
            <div style={S.acMetricRow}>
              <span style={S.acMetricLabel}>Account</span>
              <span style={S.acMetricValue}>{data && data.account ? data.account.account_number : '—'}</span>
            </div>
          </div>
        </div>

        <div style={S.subAvailablePlansBlock}>
          <div style={S.sectionHdr}>
            <div style={S.sectionH2}>Available Plans</div>
            <span style={S.sectionCount}>{plans.length} plan(s) available for Organizational PM</span>
          </div>
          <div style={S.planCarouselWrap}>
            <button style={S.planCarouselArrow} onClick={() => scrollPlans(-1)} aria-label="Scroll plans left"><i className="ti ti-chevron-left" aria-hidden="true" /></button>
            <style>{`.pm-plan-carousel-track::-webkit-scrollbar { display: none; }`}</style>
            <div ref={planTrackRef} className="pm-plan-carousel-track" style={S.planCarouselTrack}>
              {plans.map(p => {
                const isCurrent = !!(plan && plan.id === p.id);
                const priceRaw = sub && options ? planPriceFor(p, options, sub.billing_cycle) : null;
                const price = priceRaw && priceRaw.price != null ? priceRaw : null;
                return (
                  <div key={p.id} data-plan-card style={S.planCardV2(isCurrent)}>
                    <div style={S.planCardImgWrap}>
                      <div style={S.planCardImgPlaceholder}><i className="ti ti-stack-2" aria-hidden="true" /></div>
                      <div style={S.planCardGradient} />
                      {isCurrent && <span style={S.planCardStatusPill}>● Current</span>}
                      <span style={S.planCardCurrencyPill}>{p.monthly_price_currency || p.annual_price_currency || ''}</span>
                      <div style={S.planCardImgName}>{p.name}</div>
                    </div>
                    <div style={S.planCardBodyV2}>
                      <div>
                        {price
                          ? <><span style={S.planCardPriceV2}>{money(price.price, price.currency)}</span><span style={S.planCardPriceUnit}> / {cycleLabel.toLowerCase()}</span></>
                          : <span style={S.planCardPriceV2}>{p.monthly_price ? money(p.monthly_price, p.monthly_price_currency) : '—'}</span>}
                      </div>
                      {p.annual_price && <div style={S.planCardAnnual}>({money(p.annual_price, p.annual_price_currency)} annual)</div>}
                      <p style={S.planCardDescV2}>{p.short_description}</p>
                      <button
                        style={{ ...S.planCardBtnPill, ...(isCurrent ? S.planCardBtnPillOutline : S.planCardBtnPillSolid) }}
                        disabled={isCurrent || (sub ? !sub.enrolled : false)}
                        title={sub && !sub.enrolled ? 'Enrol your subscription on the Billing & Payments tab to change plans' : undefined}
                        onClick={() => (sub ? scheduleChange(p.id) : navigate(BILLING_ROUTE))}>
                        {isCurrent ? 'Current Plan' : sub ? 'Switch at renewal' : 'Start on Billing & Payments'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button style={S.planCarouselArrow} onClick={() => scrollPlans(1)} aria-label="Scroll plans right"><i className="ti ti-chevron-right" aria-hidden="true" /></button>
          </div>
        </div>
      </div>
    </>
  );

  // ── Services tab ────────────────────────────────────────────────────────
  const renderServices = () => (
    <>
      {!sub && (
        <div style={S.gateBanner}>
          <div style={S.gateBannerText}><strong>Start a subscription first</strong> — add-on services are bought for an active subscription.</div>
          <button style={S.btnPrimary} onClick={() => navigate(BILLING_ROUTE)}>Go to Billing &amp; Payments</button>
        </div>
      )}
      <div style={S.statRow}>
        <div style={S.statTile(C.primary, C.blueBg)}>
          <div style={S.statTileTop}><span style={S.statLabel}>Included With Plan</span><span style={S.statIconTint(C.blueBg, C.primary)}><i className="ti ti-package" aria-hidden="true" /></span></div>
          <div style={S.statValue}>{included.length}</div>
          <div style={S.statSub}>{plan ? `Covered by ${plan.name}` : 'No plan yet'}</div>
        </div>
        <div style={S.statTile(C.blue, C.blueBg)}>
          <div style={S.statTileTop}><span style={S.statLabel}>Add-On Purchases</span><span style={S.statIconTint(C.blueBg, C.blue)}><i className="ti ti-circle-check" aria-hidden="true" /></span></div>
          <div style={S.statValue}>{addonLines.length}</div>
          <div style={S.statSub}>On this subscription</div>
        </div>
        <div style={S.statTile(C.green, C.greenBg)}>
          <div style={S.statTileTop}><span style={S.statLabel}>Available Add-On's</span><span style={S.statIconTint(C.greenBg, C.green)}><i className="ti ti-plus" aria-hidden="true" /></span></div>
          <div style={S.statValue}>{addonOptions.length}</div>
          <div style={S.statSub}>{sub ? 'Offered by your plan' : 'Start a subscription first'}</div>
        </div>
      </div>

      <div style={S.svcSectionHdr}>
        <div style={S.svcSectionTop}>
          <div style={S.svcSectionTitleRow}>
            <div style={S.svcSectionH2}>Included with Your Plan</div>
            <span style={S.svcSectionPill}>{included.length} Service{included.length === 1 ? '' : 's'}{plan ? ` • ${plan.name}` : ''}</span>
          </div>
        </div>
      </div>
      {included.length === 0 && <p style={S.svcSampleNote}>{sub ? 'Your current plan has no services included by default.' : 'Start a subscription to see what’s included.'}</p>}
      <div style={{ ...S.svcScrollOuter, marginBottom: 28 }}>
        <div style={S.svcScrollRow}>
          {included.map((s, i) => (
            <div key={`inc-${s.service_id}`} style={{ ...S.svcCard, ...S.svcCardW3, cursor: 'default' }}>
              <div style={{ ...S.svcMedia, backgroundImage: `url(${visualFor(INCLUDED_VISUALS, i)})` }}>
                <span style={S.svcMediaStatusPill}><i className="ti ti-circle-check" aria-hidden="true" /> Included</span>
              </div>
              <div style={S.svcBody}>
                <div style={{ ...S.svcTitleSerif, ...S.svcTitleClamp }}>{s.service_name}</div>
                <p style={S.svcDesc}>{s.included_quantity ? `${s.included_quantity} included with your plan` : 'Included with your plan'}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={S.svcSectionHdr}>
        <div style={S.svcSectionTop}>
          <div style={S.svcSectionTitleRow}>
            <div style={S.svcSectionH2}>Add-Ons for Your Plan</div>
            <span style={S.svcSectionPill}>{addonOptions.length} Available</span>
          </div>
        </div>
        <p style={S.svcSectionSub}>Add optional services to your plan. The first charge is prorated to your next renewal.</p>
      </div>
      {addonOptions.length === 0 && <p style={S.svcSampleNote}>{sub ? 'Your plan has no add-on services.' : 'Start a subscription to buy add-on services.'}</p>}
      <div style={{ ...S.svcScrollOuter, marginBottom: 28 }}>
        <div style={S.svcScrollRow}>
          {addonOptions.map((o, i) => {
            const available = o.unit_price !== null && o.unit_price !== undefined;
            return (
              <div key={`add-${o.service_id}`} style={{ ...S.svcCard, ...S.svcCardW3, cursor: 'default' }}>
                <div style={{ ...S.svcMedia, backgroundImage: `url(${visualFor(ADDON_VISUALS, i)})` }} />
                <div style={S.svcBody}>
                  <div style={{ ...S.svcTitleSerif, ...S.svcTitleClamp }}>{o.service_name}</div>
                  <p style={S.svcDesc}>{o.short_description}</p>
                  <div style={S.svcDivider} />
                  <div style={S.svcPriceRow}>
                    <span>
                      <span style={S.svcPriceBig}>{available ? money(o.unit_price, o.unit_currency || (sub && sub.currency)) : '—'}</span>
                      {available && <span style={S.svcPriceUnit}>/ {cycleLabel.toLowerCase()}{o.price_unit ? ` · ${priceUnitLabel(options, o.price_unit)}` : ''}</span>}
                    </span>
                    <span style={S.svcPriceCaption}>{o.allows_quantity ? (o.max_quantity ? `Up to ${o.max_quantity}` : 'Any quantity') : 'Single'}</span>
                  </div>
                  <div style={S.svcBtnRow}>
                    <button style={{ ...S.svcBtn, ...(available ? S.svcBtnBlue : S.svcBtnBlueDisabled), flex: 1 }}
                      disabled={!available} title={available ? undefined : 'Not sold on your billing cycle'}
                      onClick={() => setBuying(o)}>
                      Buy Service
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {addonLines.length > 0 && (
        <>
          <div style={S.sectionHdr}>
            <div style={S.sectionH2}>Your add-on purchases</div>
            <span style={S.sectionCount}>Pending purchases don’t grant the service until payment settles</span>
          </div>
          <div style={{ background: C.white, border: `1px solid ${C.border}`, borderRadius: 12, marginBottom: 28 }}>
            {addonLines.map(l => (
              <div key={l.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 12.5 }}>
                <span style={{ fontWeight: 600, color: C.textPrimary }}>{l.service_name} × {l.quantity}</span>
                <span style={{ color: C.textSecondary }}>{statusLabel(options, 'addon', l.status)} · {money(l.price_paid, l.currency)} · {formatDate(l.added_at)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );

  return (
    <div style={S.shell}>
      <NavB activeId={activeTab === 'services' ? 'account-services' : 'account-subscription'} />
      <div style={S.main}>
        <PMTopBar />
        <div style={S.content}>
          <div style={S.crumb}>
            Account Settings <i className="ti ti-chevron-right" style={{ fontSize: 12 }} aria-hidden="true" />
            <span style={{ color: C.textSecondary }}>{activeTab === 'services' ? 'Services' : 'Subscription & Billing'}</span>
          </div>
          <div style={S.hdrRow}>
            <div>
              <h1 style={{ ...S.h1, fontFamily: F.headline }}>{activeTab === 'services' ? 'Services' : 'Subscription & Billing'}</h1>
              <p style={S.sub}>Your organisation’s plan, included services and add-ons.</p>
            </div>
          </div>

          <AccountSettingsSubnav activeTab={activeTab} />

          {isStaff && (
            <div style={{ ...S.emptyState, marginBottom: 20 }}>
              <p style={S.emptyP}>Billing for your organisation is managed by the account owner.</p>
            </div>
          )}
          {!isStaff && (loading || !options) && !error && !optionsError && (
            <div style={{ fontSize: 12.5, color: C.textTertiary, padding: '24px 0' }}>Loading your subscription…</div>
          )}
          {!isStaff && (error || optionsError) && (
            <div style={{ ...S.emptyState, marginBottom: 20 }}>
              <p style={S.emptyP}>{error || optionsError}</p>
              <button style={S.btnPrimary} onClick={load}>Retry</button>
            </div>
          )}
          {!isStaff && !loading && !error && data && options && (
            <>
              {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
              {activeTab === 'subscription' ? renderSubscription() : renderServices()}
            </>
          )}
        </div>
      </div>

      {changeOpen && (
        <PlanChangeModal plans={plans} currentPlanId={plan ? plan.id : null} busy={changeBusy} notice={changeNotice}
          onClose={() => setChangeOpen(false)} onConfirm={scheduleChange} />
      )}
      {buying && (
        <AddonPurchaseModal id={identity} option={buying} methods={(data && data.payment_methods) || []} options={options}
          onClose={() => setBuying(null)}
          onDone={async (n) => { setBuying(null); setNotice(n); await load(); }} />
      )}
    </div>
  );
}
