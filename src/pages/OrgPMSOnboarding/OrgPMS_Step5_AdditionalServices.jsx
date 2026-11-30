// OrgPMS_Step5_AdditionalServices.jsx — Org PMS onboarding, step 5 (Design System v2)
// Route: /org-onboarding/step-5 · same UI as steps 1–4 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Add-on loading, selection, total and navigation are unchanged from the v1 page — only the presentation is v2.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ModalSection, EmptyState } from '../../components/ui';
import { TONES2, SP2, T2, UI2 } from '../../constants';
import OrgOnboardingShell from './OrgOnboardingShell';
import { OptionRow } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  options:  UI2.stack(SP2.md),
  price:    { ...UI2.row(SP2.xxs), alignItems: 'baseline', flexShrink: 0, whiteSpace: 'nowrap' },   // = plan / add-on price (figure · grey unit)
  total:    { ...UI2.tintRow, justifyContent: 'space-between' },
  loading:  { ...UI2.row(SP2.sm), ...UI2.center, ...UI2.empty },
};

// ─── Add-on row — checkbox · icon · name · text │ price ────────────────────────
function AddonCard({ svc, selected, onToggle }) {
  const price     = svc.effective_price ?? svc.addon_price ?? svc.service_price;
  const priceUnit = svc.effective_currency ?? svc.addon_price_currency ?? svc.service_price_unit;
  return (
    <OptionRow multi icon={svc.service_icon || 'ti-puzzle'} label={svc.service_name} desc={svc.service_description}
      selected={selected} onSelect={onToggle}
      aside={price ? (
        <span style={S.price}>
          <span style={T2.cardFigure}>+${price}</span>
          <span style={UI2.text.label}>/{priceUnit==='PER_MONTH'?'mo':'unit'}</span>
        </span>
      ) : null} />
  );
}

export default function OrgPMS_Step5_AdditionalServices() {
  const navigate = useNavigate();

  const [userName,       setUserName]       = useState('');
  const [addonServices,  setAddonServices]  = useState([]);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [saving,         setSaving]         = useState(false);
  const [errors,         setErrors]         = useState({});

  useEffect(() => {
    const token       = localStorage.getItem('access_token');
    const planId      = localStorage.getItem('org_pms_plan_id');
    const savedAddons = JSON.parse(localStorage.getItem('org_pms_selected_addons') || '[]');

    // ── Pre-restore selected add-ons from previous visit ──
    if (savedAddons.length > 0) setSelectedAddons(savedAddons);

    if (!token || !planId) { setLoading(false); return; }

    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User'); })
      .catch(() => {});

    // ── Use public endpoint — services are nested under data.services ──
    fetch(`${API_BASE}/api/admin/plans/public/${planId}/services/?type=ADDON`, {
      headers: { Authorization:'Bearer '+token },
    })
      .then(r => r.json())
      .then(data => {
        // Public endpoint returns { plan_id, plan_name, services: [...] }
        const arr = Array.isArray(data?.services) ? data.services : Array.isArray(data) ? data : [];
        setAddonServices(arr);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const toggleAddon = (svcId) => {
    setSelectedAddons(p => p.includes(svcId) ? p.filter(x => x !== svcId) : [...p, svcId]);
  };

  const handleContinue = async () => {
    setSaving(true);
    localStorage.setItem('org_pms_selected_addons', JSON.stringify(selectedAddons));
    navigate('/org-onboarding/step-6');
  };

  const selectedServices = addonServices.filter(s => selectedAddons.includes(s.service_id));
  const totalAddon = selectedServices.reduce((sum, s) => sum + parseFloat(s.effective_price || s.addon_price || s.service_price || 0), 0);

  return (
    <OrgOnboardingShell current={5} userName={userName}
      note="Enhance your plan with optional add-on services. You can add or remove these at any time after activation.">
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Additional Services</h2>
          <p style={UI2.stepForm.sub}>These add-ons are available for your selected plan. All are optional — skip to continue.</p>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        {loading ? (
          <div style={S.loading}><i className="ti ti-loader-2 un2-spin" aria-hidden="true" /> Loading add-ons…</div>
        ) : addonServices.length === 0 ? (
          <EmptyState icon="ti-puzzle" title="No add-ons for this plan" text="Your selected plan has no optional add-ons. Click Continue to proceed." />
        ) : (
          <>
            <div style={S.sections}>
              <ModalSection icon="ti-puzzle" title="Available Add-ons">
                <div style={S.options} role="group" aria-label="Available add-ons">
                  {addonServices.map(svc => (
                    <AddonCard key={svc.service_id} svc={svc}
                      selected={selectedAddons.includes(svc.service_id)}
                      onToggle={() => toggleAddon(svc.service_id)} />
                  ))}
                </div>
              </ModalSection>
            </div>

            {selectedAddons.length > 0 && (
              <div style={S.total}>
                <span style={UI2.statusPill(TONES2.success)}>
                  <i className="ti ti-circle-check" aria-hidden="true" />{selectedAddons.length} add-on{selectedAddons.length>1?'s':''} selected
                </span>
                <span style={S.price}>
                  <span style={T2.cardFigure}>+${totalAddon.toFixed(2)}</span>
                  <span style={UI2.text.label}>/mo</span>
                </span>
              </div>
            )}
          </>
        )}

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-4')}>
            <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
          </button>
          <div style={UI2.stepForm.footActs}>
            {!loading && addonServices.length > 0 && selectedAddons.length === 0 && (
              <span style={T2.caption}>Skip — no add-ons needed</span>
            )}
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
