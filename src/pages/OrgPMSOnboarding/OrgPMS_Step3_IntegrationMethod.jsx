// OrgPMS_Step3_IntegrationMethod.jsx — Org PMS onboarding, step 3 (Design System v2)
// Route: /org-onboarding/step-3 · same UI as steps 1–2 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Scenario options, validation, save and navigation are unchanged from the v1 page — only the presentation is v2.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { ModalSection } from '../../components/ui';
import { TONES2, ACCENT2, accentTone, SP2, UI2 } from '../../constants';
import OrgOnboardingShell from './OrgOnboardingShell';
import { Hint, OptionRow } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  options:  UI2.stack(SP2.md),
  badge:    (tone) => ({ ...UI2.statusPill(tone), alignSelf: 'flex-start' }),
};

function decodeJWT(token) {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); }
  catch { return null; }
}

// ─── Scenario A options ────────────────────────────────────────────────────────
const SCENARIO_A_OPTIONS = [
  {
    value: 'MANUAL',
    icon:  'ti-forms',
    label: 'Manual Entry',
    desc:  'Add properties, units, and tenants manually through the UrbanNest portal. Best for smaller portfolios getting started fresh.',
  },
  {
    value: 'CSV',
    icon:  'ti-file-spreadsheet',
    label: 'CSV Import',
    desc:  'Upload a spreadsheet of your existing properties and units. We provide a template to make it easy.',
  },
  {
    value: 'API',
    icon:  'ti-api',
    label: 'API Integration',
    desc:  'Connect your existing tools via REST API. Ideal for teams with technical resources or custom-built systems.',
  },
];

// ─── Scenario B/C options ──────────────────────────────────────────────────────
const SCENARIO_B_OPTIONS = [
  {
    value: 'MIGRATE',
    icon:  'ti-database-import',
    label: 'Full Data Migration',
    desc:  'Our team migrates all your existing data — properties, units, tenants, leases, and history — from your current PMS into UrbanNest.',
  },
  {
    value: 'API',
    icon:  'ti-api',
    label: 'API-Based Migration',
    desc:  'Use our migration API to sync data programmatically. Recommended for teams with in-house engineering resources.',
  },
];

const SCENARIO_C_OPTIONS = [
  {
    value: 'SYNC',
    icon:  'ti-refresh',
    label: 'Parallel Sync',
    desc:  'Run UrbanNest alongside your existing system simultaneously. Data syncs in real time while your team transitions at their own pace.',
  },
  {
    value: 'API',
    icon:  'ti-api',
    label: 'API Sync',
    desc:  'Bidirectional API sync — UrbanNest and your current system stay in sync automatically. Full engineering support provided.',
  },
];

// ─── Scenario status + heading (per scenario) ─────────────────────────────────
const SCENARIO_META = {
  A: { label:'Scenario A — New Setup',      tone: TONES2.success,
       title:'How would you like to add your portfolio data?',
       hint:"Choose the method that best fits your team's workflow. You can change this later." },
  B: { label:'Scenario B — Data Migration', tone: accentTone(ACCENT2.violet),
       title:'How would you like to migrate your existing data?',
       hint:"Our team will assist with the migration. You'll receive a dedicated onboarding manager." },
  C: { label:'Scenario C — Parallel Sync',  tone: TONES2.primary,
       title:'How would you like to sync your enterprise data?',
       hint:'Enterprise accounts receive a dedicated integration team and SLA-backed support.' },
};

// ─── Main ──────────────────────────────────────────────────────────────────────
export default function OrgPMS_Step3_IntegrationMethod() {
  const navigate = useNavigate();

  const [userName,           setUserName]           = useState('');
  const [scenario,           setScenario]           = useState('A');
  const [integrationMethod,  setIntegrationMethod]  = useState('');
  const [saving,             setSaving]             = useState(false);
  const [errors,             setErrors]             = useState({});

  useEffect(() => {
    const token    = localStorage.getItem('access_token');
    const saved_sc = localStorage.getItem('org_pms_scenario') || 'A';
    setScenario(saved_sc);
    const savedMethod = localStorage.getItem('org_pms_integration_method') || '';
    if (savedMethod) setIntegrationMethod(savedMethod);

    if (!token) return;
    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User');
        else { const d = decodeJWT(token); if (d) setUserName(d.email||'User'); }
      })
      .catch(() => {});
  }, []);

  const options = scenario === 'A' ? SCENARIO_A_OPTIONS : scenario === 'B' ? SCENARIO_B_OPTIONS : SCENARIO_C_OPTIONS;
  const meta    = SCENARIO_META[scenario] || SCENARIO_META['A'];

  const handleContinue = async () => {
    if (bypass('BYPASS_ORG_STEP_3_INTEGRATION')) { navigate('/org-onboarding/step-4'); return; }
    if (!integrationMethod) { setErrors({ method: 'Please select an integration method to continue.' }); return; }
    setSaving(true);

    try {
      const token  = localStorage.getItem('access_token');
      const orgId  = localStorage.getItem('org_pms_id');

      const res = await fetch(`${API_BASE}/api/admin/org-pms/${orgId}/`, {
        method:  'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ integration_method: integrationMethod }),
      });

      if (!res.ok) {
        const data = await res.json();
        setErrors({ api: data.detail || 'Could not save. Please try again.' });
        setSaving(false);
        return;
      }

      localStorage.setItem('org_pms_integration_method', integrationMethod);
      navigate('/org-onboarding/step-4');
    } catch {
      setErrors({ api: 'Connection error. Please check your connection.' });
      setSaving(false);
    }
  };

  return (
    <OrgOnboardingShell current={3} userName={userName}
      note="Choose how you'd like to set up and manage your portfolio data in UrbanNest.">
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Integration Method</h2>
          <p style={UI2.stepForm.sub}>Select how your portfolio data will be set up in UrbanNest.</p>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        {/* scenario — standard v2 status text (icon + word, no box) */}
        <span style={S.badge(meta.tone)}><i className="ti ti-info-circle" aria-hidden="true" />{meta.label}</span>

        <div style={S.sections}>
          <ModalSection icon="ti-plug-connected" title={meta.title} hint={meta.hint}>
            <div style={S.options} role="radiogroup" aria-label={meta.title}>
              {options.map(opt => (
                <OptionRow key={opt.value} icon={opt.icon} label={opt.label} desc={opt.desc} selected={integrationMethod === opt.value}
                  onSelect={() => { setIntegrationMethod(opt.value); setErrors(p => ({ ...p, method:'' })); }} />
              ))}
              <Hint error={errors.method} />
            </div>
          </ModalSection>
        </div>

        {/* Scenario C note */}
        {scenario === 'C' && (
          <div style={UI2.stepForm.note(TONES2.primary)}>
            <i className="ti ti-star" style={UI2.stepForm.noteIcon} aria-hidden="true" />
            <span>Enterprise accounts include a dedicated integration manager, priority support, and a custom onboarding SLA. Our team will contact you within 1 business day.</span>
          </div>
        )}

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-2')}>
            <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
          </button>
          <div style={UI2.stepForm.footActs}>
            <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(saving ? UI2.btnOff : {}) }} onClick={handleContinue} disabled={saving}>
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
