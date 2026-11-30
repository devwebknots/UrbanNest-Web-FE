// OrgPMS_Step7_ReviewSubmit.jsx — Org PMS onboarding, step 7 (Design System v2)
// Route: /org-onboarding/step-7 · same UI as steps 1–6 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Summary loading, readiness checks, submit and navigation are unchanged from the v1 page — only the presentation is v2.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { useBillingOptions, cycleOption, planPriceFor } from '../AccountBilling/billingShared';
import { ModalSection } from '../../components/ui';
import { C2, TONES2, FS2, FW2, SP2, SZ2, T2, UI2, LAYOUT2, pad } from '../../constants';
import OrgOnboardingShell from './OrgOnboardingShell';
import { FileRow } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  // label-over-value rows = UI2.detail (shared with Subscription & Billing): caps label over value │ Edit link
  value:    { ...UI2.detail.value, ...UI2.text.rowTitle },   // 13 · 400 = form input text (FIELD2.input) — user 2026-11-30
  check:    { ...UI2.rowBetween(SP2.md), padding: pad(LAYOUT2.rowY, 0) },
  checkKey: { ...UI2.row(SP2.sm), minWidth: 0 },
  checkIcon:(tone) => ({ fontSize: FS2.lg, color: tone.strong, flexShrink: 0 }),
  blocks:   UI2.stack(SP2.lg),
  addons:   UI2.stack(0),
  addonHead:{ ...UI2.capsLabel, display: 'block', marginBottom: SP2.xs },
  addonKey: { ...UI2.row(SP2.sm), minWidth: 0, ...UI2.text.rowTitle },
  addonIcon:{ color: C2.primary },
  // add-ons total = the Billing Breakdown total (Subscription & Billing): hairline · label 14 · 400 │ figure 16 · 400
  total:    { ...UI2.rowBetween(SP2.md), paddingTop: SP2.sm, borderTop: `${SZ2.hairline}px solid ${C2.border}` },
  planSide: { ...UI2.row(SP2.md), flexShrink: 0 },
  loading:  { ...UI2.row(SP2.sm), ...T2.label },
  empty:    { ...T2.body, margin: 0 },
  noteTitle:{ display: 'block', fontWeight: FW2.semibold },
  // submitted screen
  done:     { ...UI2.stack(SP2.lg), flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: SP2.huge },
  doneIcon: { ...UI2.iconBox(SZ2.profilePhoto, TONES2.success, { round: true }), fontSize: FS2.score },
  doneTitle:{ ...T2.heroHeading, margin: 0 },
  doneText: { ...T2.body, margin: 0, maxWidth: SZ2.modal.sm },
  doneNote: { ...UI2.stepForm.note(TONES2.primary), maxWidth: SZ2.modal.sm, textAlign: 'left' },
};

const CHECK_LABELS = {
  documents_uploaded:     'Required documents uploaded',
  plan_selected:          'Subscription plan selected',
  payment_method_on_file: 'Payment method on file',
  company_info_complete:  'Company information complete',
  integration_method_set: 'Integration method selected',
};

function CheckRow({ label, passed, loading }) {
  const tone = loading ? TONES2.primary : passed ? TONES2.success : TONES2.error;
  return (
    <div className="un2-row-divided" style={S.check}>
      <span style={S.checkKey}>
        <i className={`ti ${loading ? 'ti-loader-2 un2-spin' : passed ? 'ti-circle-check-filled' : 'ti-circle-x-filled'}`} style={S.checkIcon(tone)} aria-hidden="true" />
        <span style={UI2.text.rowTitle}>{label}</span>
      </span>
      <span style={UI2.statusPill(tone)}><span style={UI2.statusDot(tone)} />{loading ? 'Checking…' : passed ? 'Pass' : 'Fail'}</span>
    </div>
  );
}

function SummaryRow({ label, value, step, first = false }) {
  const navigate = useNavigate();
  return (
    <div className="un2-row-divided" style={UI2.detail.row(first)}>
      <div style={UI2.detail.body}>
        <span style={UI2.capsLabel}>{label}</span>
        <span style={S.value}>{value || '—'}</span>
      </div>
      {step && <button type="button" style={UI2.btn.link} onClick={() => navigate('/org-onboarding/step-'+step)}>Edit</button>}
    </div>
  );
}

function SubmissionSuccess({ companyName }) {
  const navigate = useNavigate();
  return (
    <section style={S.done}>
      <span style={S.doneIcon} aria-hidden="true"><i className="ti ti-circle-check" /></span>
      <h2 style={S.doneTitle}>Application Submitted!</h2>
      <p style={S.doneText}><span style={UI2.strong}>{companyName}</span> has been submitted for review.</p>
      <p style={S.doneText}>
        Our compliance team will review your application and documents within <span style={UI2.strong}>2–3 business days</span>. You'll receive an email notification once a decision is made.
      </p>
      <div style={S.doneNote}>
        <i className="ti ti-mail" style={UI2.stepForm.noteIcon} aria-hidden="true" />
        <span>Check your email for a confirmation and updates on your application status.</span>
      </div>
      <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => navigate('/persona-select')}>Back to Dashboard</button>
    </section>
  );
}

export default function OrgPMS_Step7_ReviewSubmit() {
  const navigate = useNavigate();
  const { options: billingOptions } = useBillingOptions();

  const [userName,     setUserName]     = useState('');
  const [summary,      setSummary]      = useState(null);
  const [planDetails,  setPlanDetails]  = useState(null);
  const [addonDetails, setAddonDetails] = useState([]);
  const [checks,       setChecks]       = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitted,    setSubmitted]    = useState(false);
  const [failed,       setFailed]       = useState([]);
  const [apiError,     setApiError]     = useState('');

  useEffect(() => {
    const token  = localStorage.getItem('access_token');
    const orgId  = localStorage.getItem('org_pms_id');
    const planId = localStorage.getItem('org_pms_plan_id');
    const selectedAddons = JSON.parse(localStorage.getItem('org_pms_selected_addons') || '[]');
    if (!token || !orgId) return;

    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User'); })
      .catch(() => {});

    fetch(`${API_BASE}/api/admin/org-pms/${orgId}/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.json())
      .then(data => setSummary(data))
      .catch(() => {});

    if (planId) {
      // ← CHANGED: use public endpoint instead of admin endpoint
      fetch(`${API_BASE}/api/admin/plans/public/${planId}/`, { headers:{ Authorization:'Bearer '+token } })
        .then(r => r.json())
        .then(data => setPlanDetails(data))
        .catch(() => {});

      if (selectedAddons.length > 0) {
        // ← CHANGED: use public endpoint instead of admin endpoint
        fetch(`${API_BASE}/api/admin/plans/public/${planId}/services/?type=ADDON`, { headers:{ Authorization:'Bearer '+token } })
          .then(r => r.json())
          .then(data => {
            const services = Array.isArray(data?.services) ? data.services : Array.isArray(data) ? data : [];
            setAddonDetails(services.filter(s => selectedAddons.includes(s.service_id)));
          })
          .catch(() => {});
      }
    }
  }, []);

  const runChecksAndSubmit = async () => {
    if (bypass('BYPASS_ORG_STEP_7_SUBMIT')) { setSubmitted(true); return; }
    setCheckLoading(true);
    setApiError('');
    const token = localStorage.getItem('access_token');
    const orgId = localStorage.getItem('org_pms_id');

    try {
      const res  = await fetch(`${API_BASE}/api/admin/org-pms/${orgId}/submit/`, {
        method:  'POST',
        headers: { Authorization:'Bearer '+token, 'Content-Type':'application/json' },
      });
      const data = await res.json();

      setChecks(data.checks);
      setFailed(data.failed || []);
      setCheckLoading(false);

      if (data.submitted) {
        setSubmitting(true);
        setTimeout(() => {
          setSubmitting(false);
          setSubmitted(true);
        }, 1200);
      }
    } catch {
      setApiError('Could not submit. Please check your connection and try again.');
      setCheckLoading(false);
    }
  };

  const scenario     = localStorage.getItem('org_pms_scenario');
  const integration  = localStorage.getItem('org_pms_integration_method');
  // Phase 3 Stage 3.5 — the cycle chosen in Step 4; its label and the plan
  // price for it come from UN Dropdown BILLING_CYCLE (no MONTHLY / ANNUAL).
  const billingCycle = localStorage.getItem('org_pms_billing_cycle') || '';

  const INTEGRATION_LABELS = {
    MANUAL:'Manual Entry', CSV:'CSV Import', API:'API Integration',
    MIGRATE:'Full Migration', SYNC:'Parallel Sync',
  };
  const SCENARIO_LABELS_MAP = {
    A:'Scenario A — New Setup',
    B:'Scenario B — Data Migration',
    C:'Scenario C — Parallel Sync',
  };

  const cycleOpt  = cycleOption(billingOptions, billingCycle);
  const cyclePlan = planDetails ? planPriceFor(planDetails, billingOptions, billingCycle) : { price: null };
  const planPrice = planDetails
    ? (cyclePlan.price != null
      ? `${cyclePlan.currency ? cyclePlan.currency + ' ' : ''}${cyclePlan.price} / ${cycleOpt ? cycleOpt.label.toLowerCase() : billingCycle}`
      : '—')
    : null;

  const addonTotal       = addonDetails.reduce((sum, s) => sum + parseFloat(s.effective_price || s.addon_price || s.service_price || 0), 0);
  const allChecksPassed  = checks && failed.length === 0;
  const someChecksFailed = checks && failed.length > 0;

  const busy = submitting || checkLoading || someChecksFailed;

  if (submitted) {
    return (
      <OrgOnboardingShell current={7} userName={userName} bare>
        <SubmissionSuccess companyName={summary?.company_name || 'Your company'} />
      </OrgOnboardingShell>
    );
  }

  return (
    <OrgOnboardingShell current={7} userName={userName} note="Review your details and submit for UN Admin review.">
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Review &amp; Submit for Review</h2>
          <p style={UI2.stepForm.sub}>Verify your details below. Once submitted, our compliance team will review your application within 2–3 business days.</p>
        </div>

        {apiError && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{apiError}</span>
          </div>
        )}

        <div style={UI2.stepForm.note(TONES2.primary)}>
          <i className="ti ti-info-circle" style={UI2.stepForm.noteIcon} aria-hidden="true" />
          <span>After submission, a UrbanNest compliance officer will review your documents and company details. You will receive an email notification within 2–3 business days.</span>
        </div>

        <div style={S.sections}>
          <ModalSection icon="ti-building" title="Company Details">
            {summary ? (
              <div>
                <SummaryRow first label="Company Name" value={summary.company_name}                    step={1} />
                <SummaryRow label="Registration No." value={summary.company_reg_number}              step={1} />
                <SummaryRow label="Company Type"     value={summary.company_type}                    step={1} />
                <SummaryRow label="Country"          value={summary.account_info?.country}           step={1} />
                <SummaryRow label="Account Number"   value={summary.account_info?.account_number} />
                <SummaryRow label="Application No."  value={summary.account_info?.application_number} />
              </div>
            ) : (
              <div style={S.loading}><i className="ti ti-loader-2 un2-spin" aria-hidden="true" /> Loading…</div>
            )}
          </ModalSection>

          <ModalSection icon="ti-settings" title="Setup Configuration">
            <div>
              <SummaryRow first label="Scenario"     value={SCENARIO_LABELS_MAP[scenario] || scenario}     step={1} />
              <SummaryRow label="Integration Method" value={INTEGRATION_LABELS[integration] || integration} step={3} />
            </div>
          </ModalSection>

          <ModalSection icon="ti-stack-2" title="Plan & Services">
            {planDetails ? (
              <div style={S.blocks}>
                <FileRow title={planDetails.name} sub={cycleOpt ? `${cycleOpt.label} billing` : (billingCycle || '—')}
                  action={(
                    <span style={S.planSide}>
                      <span style={T2.cardFigure}>{planPrice}</span>
                      <button type="button" style={UI2.btn.link} onClick={() => navigate('/org-onboarding/step-4')}>Edit</button>
                    </span>
                  )} />
                {addonDetails.length > 0 && (
                  <div style={S.addons}>
                    <span style={S.addonHead}>Add-on Services</span>
                    {addonDetails.map(svc => (
                      <div key={svc.service_id} className="un2-row-divided" style={S.check}>
                        <span style={S.addonKey}><i className={`ti ${svc.service_icon||'ti-puzzle'}`} style={S.addonIcon} aria-hidden="true" />{svc.service_name}</span>
                        <span style={UI2.text.rowTitle}>+${svc.effective_price || svc.addon_price || svc.service_price}/mo</span>
                      </div>
                    ))}
                    <div style={S.total}>
                      <span style={UI2.text.rowTitleLg}>Add-ons total:</span>
                      <span style={T2.cardFigure}>+${addonTotal.toFixed(2)}/mo</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p style={S.empty}>
                No plan selected — <button type="button" style={UI2.btn.link} onClick={() => navigate('/org-onboarding/step-4')}>Select a plan</button>
              </p>
            )}
          </ModalSection>

          <ModalSection icon="ti-list-check" title="Readiness Checks"
            hint="These checks run automatically when you click Submit. All must pass before your application can be submitted for review.">
            {(checks || checkLoading) && (
              <div style={S.blocks}>
                <div>
                  {/* Phase 3 Stage 3.2: render only the checks the server returned
                      (payment_method_on_file is omitted when payments are unavailable). */}
                  {Object.entries(CHECK_LABELS).filter(([key]) => !checks || key in checks).map(([key, label]) => (
                    <CheckRow key={key} label={label} passed={checks?.[key]} loading={checkLoading} />
                  ))}
                </div>
                {allChecksPassed && (
                  <div style={UI2.stepForm.note(TONES2.success)}>
                    <i className="ti ti-circle-check" style={UI2.stepForm.noteIcon} aria-hidden="true" />
                    <span style={S.noteTitle}>All checks passed — submitting your application…</span>
                  </div>
                )}
                {someChecksFailed && (
                  <div style={UI2.stepForm.note(TONES2.error)} role="alert">
                    <i className="ti ti-alert-circle" style={UI2.stepForm.noteIcon} aria-hidden="true" />
                    <span>
                      <span style={S.noteTitle}>{failed.length} check{failed.length>1?'s':''} failed — please fix before submitting.</span>
                      Use the Edit links above to go back and complete the missing information.
                    </span>
                  </div>
                )}
              </div>
            )}
          </ModalSection>
        </div>

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-6')}>
            <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
          </button>
          <div style={UI2.stepForm.footActs}>
            <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(busy ? UI2.btnOff : {}) }} onClick={runChecksAndSubmit} disabled={busy}>
              {submitting || checkLoading
                ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" />{checkLoading?'Checking…':'Submitting…'}</>
                : <><i className="ti ti-send" style={UI2.btnIcon} aria-hidden="true" />Submit for Review</>}
            </button>
          </div>
        </div>
      </div>
    </OrgOnboardingShell>
  );
}
