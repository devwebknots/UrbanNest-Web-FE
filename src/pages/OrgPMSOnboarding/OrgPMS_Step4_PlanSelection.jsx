// OrgPMS_Step4_PlanSelection.jsx — Org PMS onboarding, step 4 (Design System v2)
// Route: /org-onboarding/step-4 · same UI as steps 1–3 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Plans = ui/PhotoCard (the Available Plans card of Subscription & Billing). Plan loading / filtering / suggestion, billing
// cycles, save and navigation are unchanged — only the presentation is v2.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { useBillingOptions, defaultCycle } from '../AccountBilling/billingShared';
import { PhotoCard, RadioMark, EmptyState } from '../../components/ui';
import { C2, G2, SH2, TONES2, FW2, SP2, SZ2, T2, UI2 } from '../../constants';
import { planPhotoFor } from '../../assets/landlord/plans/planPhotos';
import OrgOnboardingShell from './OrgOnboardingShell';
import { Hint } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  head:     { ...UI2.rowBetween(SP2.md), alignItems: 'flex-start', flexWrap: 'wrap' },
  cycles:   UI2.row(SP2.xs),
  grid:     { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${SZ2.thumbFeature.w}px), 1fr))`, gap: SP2.lg },
  // white card inside the white form card → the panel-in-a-card shadow; selected = deep lift (SH2.personaSelected), no ring
  card:     (on, pickable) => ({ boxShadow: on ? SH2.personaSelected : SH2.tile, cursor: pickable ? 'pointer' : 'default' }),
  tagOn:    { ...UI2.photoTagGlass, gap: SP2.xs, background: G2.brandButton, border: 'none', fontWeight: FW2.semibold },
  counts:   { ...UI2.row(SP2.md), flexWrap: 'wrap', rowGap: SP2.xs },
  list:     UI2.stack(SP2.xs),
  feat:     { ...UI2.row(SP2.xs), ...UI2.text.label },
  featIcon: { color: C2.successStrong, flexShrink: 0 },
  price:    { ...UI2.stack(SP2.xxs), minWidth: 0 },
  priceRow: { ...UI2.row(SP2.xs), alignItems: 'baseline', whiteSpace: 'nowrap' },
  save:     { ...T2.caption, color: C2.successDark },
  // custom-priced plan (mockup B, user 2026-11-30): same card, footer = "Custom / pricing" │ Contact Sales on one line
  custom:   { ...UI2.stack(SP2.xs), minWidth: 0 },
  salesBtn: { ...UI2.btn.brand, ...UI2.btnXs, flexShrink: 0, cursor: 'not-allowed' },   // = Subscription & Billing custom plan (not wired: full look + tooltip)
  loading:  { ...UI2.row(SP2.sm), ...UI2.center, ...UI2.empty },
};

const CURRENCY_MAP = { US:'USD', IN:'INR', AE:'AED', GB:'GBP', AU:'AUD', CA:'CAD', SG:'SGD' };

function decodeJWT(token) {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); }
  catch { return null; }
}

function ServiceCounts({ included, addons }) {
  if (!included && !addons) return null;
  return (
    <div style={S.counts}>
      {included > 0 && <span style={UI2.statusPill(TONES2.success)}><i className="ti ti-circle-check" aria-hidden="true" />{included} included</span>}
      {addons > 0 && <span style={UI2.statusPill(TONES2.neutral)}><i className="ti ti-circle-plus" aria-hidden="true" />{addons} add-ons</span>}
    </div>
  );
}
function UnitRange({ plan }) {
  if (plan.unit_limit_min == null && plan.unit_limit_max == null) return null;
  return (
    <span style={UI2.context}>
      <i className="ti ti-building" aria-hidden="true" />{plan.unit_limit_max ? `${plan.unit_limit_min || 1}–${plan.unit_limit_max}` : `${plan.unit_limit_min || 1}+`} units
    </span>
  );
}

// ─── Plan card — the Available Plans photo card; the whole card is the radio (a custom-priced plan can't be picked) ───
function PlanCard({ plan, selected, onSelect, suggested }) {
  const isEnterprise = !plan.monthly_price;
  const includedSvcs = plan.included_services || [];
  const addonSvcs    = plan.addon_services    || [];
  const photo        = planPhotoFor(plan, isEnterprise);
  const pick         = () => onSelect(plan.id);
  return (
    <PhotoCard
      image={plan.image_url || photo.src}
      imageStyle={plan.image_url ? undefined : { objectPosition: photo.pos }}
      tags={(selected || suggested) ? <>
        {selected && <span style={S.tagOn}><i className="ti ti-check" aria-hidden="true" />Selected</span>}
        {suggested && <span style={UI2.photoTagGlass}>Suggested</span>}
      </> : undefined}
      title={plan.name}
      description={plan.short_description}
      footAlign="center"
      style={S.card(selected, !isEnterprise)}
      {...(isEnterprise ? {} : {
        className: 'un2-focus-soft', role: 'radio', 'aria-checked': !!selected, tabIndex: 0, onClick: pick,
        onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } },
      })}
      foot={isEnterprise ? (
        <div style={S.custom}>
          <span style={T2.cardFigure}>Custom</span>
          <span style={T2.caption}>pricing</span>
        </div>
      ) : (
        <div style={S.price}>
          <div style={S.priceRow}>
            <span style={T2.cardFigure}>${plan.monthly_price}</span>
            <span style={UI2.text.label}>/mo</span>
          </div>
          {plan.annual_price && (
            <span style={S.save}>Save {Math.round((1 - (plan.annual_price/12)/plan.monthly_price)*100)}% annually</span>
          )}
        </div>
      )}
      action={isEnterprise
        ? <button type="button" className="un2-btn" style={S.salesBtn} disabled title="Contact our sales team — not wired up yet">Contact Sales</button>
        : <RadioMark on={selected} />}
    >
      <ServiceCounts included={includedSvcs.length} addons={addonSvcs.length} />
      {includedSvcs.length > 0 && (
        <div style={S.list}>
          {includedSvcs.slice(0,3).map(svc => (
            <span key={svc.service_id} style={S.feat}><i className="ti ti-check" style={S.featIcon} aria-hidden="true" />{svc.service_name}</span>
          ))}
          {includedSvcs.length > 3 && <span style={T2.caption}>+{includedSvcs.length - 3} more services</span>}
        </div>
      )}
      <UnitRange plan={plan} />
    </PhotoCard>
  );
}

export default function OrgPMS_Step4_PlanSelection() {
  const navigate = useNavigate();

  const [userName,     setUserName]     = useState('');
  const [plans,        setPlans]        = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [suggestedId,  setSuggestedId]  = useState(null);
  // Phase 3 Stage 3.5 — cycles come from UN Dropdown BILLING_CYCLE (no
  // hardcoded MONTHLY / ANNUAL); the first configured one is the default.
  const { options: billingOptions } = useBillingOptions();
  const [billingCycle, setBillingCycle] = useState(() => localStorage.getItem('org_pms_billing_cycle') || '');
  useEffect(() => {
    if (!billingOptions) return;
    const codes = billingOptions.billing_cycles.map(c => c.code);
    if (!codes.includes(billingCycle)) setBillingCycle(defaultCycle(billingOptions));
  }, [billingOptions, billingCycle]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [errors,       setErrors]       = useState({});

  useEffect(() => {
    const token       = localStorage.getItem('access_token');
    const unitCount   = parseInt(localStorage.getItem('org_pms_unit_count') || '0', 10);
    const country     = localStorage.getItem('org_pms_country') || 'US';
    const currency    = CURRENCY_MAP[country] || 'USD';
    const savedPlanId = localStorage.getItem('org_pms_plan_id');
    if (!token) return;


    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User'); })
      .catch(() => {});

    fetch(`${API_BASE}/api/admin/plans/public/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.json())
      .then(data => {
        const allActive = Array.isArray(data) ? data.filter(p => p.status === 'ACTIVE') : [];

        const byUnit = unitCount > 0
          ? allActive.filter(p =>
              (p.unit_limit_min == null || unitCount >= p.unit_limit_min) &&
              (p.unit_limit_max == null || unitCount <= p.unit_limit_max)
            )
          : allActive;

        // Filter by currency — only show plans matching the org's country
        const activePlans = byUnit.filter(p =>
          !p.monthly_price_currency || p.monthly_price_currency === currency
        );

        setPlans(activePlans);

        // Pre-select saved plan if still in filtered list
        if (savedPlanId) {
          const savedPlan = activePlans.find(p => p.id === parseInt(savedPlanId, 10));
          if (savedPlan) {
            setSelectedPlan(savedPlan.id);
            setSuggestedId(savedPlan.id);
            setLoading(false);
            return;
          }
        }

        // Auto-suggest by unit count
        const match = activePlans.find(p =>
          (p.unit_limit_min == null || unitCount >= p.unit_limit_min) &&
          (p.unit_limit_max == null || unitCount <= p.unit_limit_max)
        );
        if (match) { setSuggestedId(match.id); setSelectedPlan(match.id); }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);
  
  const handleContinue = async () => {
    if (bypass('BYPASS_ORG_STEP_4_PLAN')) { navigate('/org-onboarding/step-5'); return; }
    if (!selectedPlan) { setErrors({ plan:'Please select a plan to continue.' }); return; }
    if (!billingCycle) { setErrors({ api:'Billing options are not available. Please try again shortly.' }); return; }
    setSaving(true);

    try {
      const token = localStorage.getItem('access_token');
      const orgId = localStorage.getItem('org_pms_id');

      localStorage.setItem('org_pms_plan_id',      selectedPlan);
      localStorage.setItem('org_pms_billing_cycle', billingCycle);

      // Phase 3 Stage 3.0 (G6): one account-scoped call. The server resolves
      // the account from this user's own application, sets the trial dates,
      // status, currency and persona itself, reuses the existing trial
      // subscription on a re-submit, and links it to the account.
      const subRes = await fetch(`${API_BASE}/api/account/subscription/`, {
        method:  'POST',
        headers: { Authorization:'Bearer '+token, 'Content-Type':'application/json' },
        body: JSON.stringify({
          org_pms_id:    Number(orgId),
          plan:          selectedPlan,
          billing_cycle: billingCycle,
        }),
      });

      if (!subRes.ok) {
        const data = await subRes.json().catch(() => ({}));
        setErrors({ api: data.detail || 'Could not save plan. Please try again.' });
        setSaving(false);
        return;
      }

      const subData = await subRes.json();
      localStorage.setItem('org_pms_subscription_id', subData.id);

      navigate('/org-onboarding/step-5');
    } catch {
      setErrors({ api:'Connection error. Please check your connection.' });
      setSaving(false);
    }
  };

  const blocked = saving||(loading&&!bypass('BYPASS_ORG_STEP_4_PLAN'));

  return (
    <OrgOnboardingShell current={4} userName={userName}
      note="Select the plan that best fits your portfolio size. You can upgrade or downgrade at any time after activation.">
      <div style={UI2.stepForm.card}>
        <div style={S.head}>
          <div style={UI2.minWidth0}>
            <h2 style={UI2.stepForm.title}>Select a Plan</h2>
            <p style={UI2.stepForm.sub}>
              {suggestedId ? 'A plan has been suggested based on your portfolio size.' : 'Choose the plan that fits your portfolio.'}
            </p>
          </div>
          <div style={S.cycles} role="group" aria-label="Billing cycle">
            {((billingOptions && billingOptions.billing_cycles) || []).map(({ code: cycle, label }) => (
              <button key={cycle} type="button" style={UI2.filterChip(billingCycle===cycle)} aria-pressed={billingCycle===cycle} onClick={() => setBillingCycle(cycle)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        <div style={UI2.stack(SP2.sm)}>
          {loading ? (
            <div style={S.loading}><i className="ti ti-loader-2 un2-spin" aria-hidden="true" /> Loading plans…</div>
          ) : plans.length === 0 ? (
            <EmptyState icon="ti-package-off" text="No plans available for your portfolio size. Please contact support." />
          ) : (
            <div style={S.grid} role="radiogroup" aria-label="Plans">
              {plans.map(plan => (
                <PlanCard key={plan.id} plan={plan} selected={selectedPlan===plan.id} suggested={suggestedId===plan.id}
                  onSelect={id => { setSelectedPlan(id); setErrors(p=>({...p,plan:''})); }} />
              ))}
            </div>
          )}
          <Hint error={errors.plan} />
        </div>

        <div style={UI2.stepForm.note(TONES2.success)}>
          <i className="ti ti-gift" style={UI2.stepForm.noteIcon} aria-hidden="true" />
          <span>All plans include a free trial period. Your card will be tokenized but not charged until your trial ends. You can cancel at any time before the trial expires.</span>
        </div>

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-3')}>
            <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
          </button>
          <div style={UI2.stepForm.footActs}>
            <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(blocked ? UI2.btnOff : {}) }} onClick={handleContinue} disabled={blocked}>
              {saving
                ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" />Saving…</>
                : <>Continue <i className="ti ti-arrow-right" style={UI2.btnIcon} aria-hidden="true" /></>}
            </button>
          </div>
        </div>
      </div>
    </OrgOnboardingShell>
  );
}
