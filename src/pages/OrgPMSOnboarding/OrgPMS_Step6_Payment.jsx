// OrgPMS_Step6_Payment.jsx — Org PMS onboarding, step 6 (Design System v2)
// Route: /org-onboarding/step-6 · same UI as steps 1–5 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Card-on-file check, validation, save and navigation are unchanged from the v1 page — only the presentation is v2.
// NOTE: no payment gateway is integrated (no Stripe anywhere) — only last4 + brand are sent to the backend, nothing is charged.
// Before going live replace the card fields with the gateway's own hosted fields.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { FormField, FIELD2, ModalSection } from '../../components/ui';
import { C2, TONES2, FS2, SP2, SZ2, T2, UI2 } from '../../constants';
import OrgOnboardingShell from './OrgOnboardingShell';
import { TextField, Hint, FileRow } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  fields:   UI2.stack(SP2.lg),
  brand:    { ...FIELD2.iconSlot('right'), width: 'auto', paddingRight: SP2.md, color: C2.textSecondary, fontSize: FS2.xs, pointerEvents: 'none' },
  link:     { ...UI2.btn.link, alignSelf: 'flex-start' },
  lock:     { ...UI2.row(SP2.sm), ...T2.caption },
  loading:  { ...UI2.row(SP2.sm), ...UI2.center, ...UI2.empty },
};

function formatCardNumber(val) {
  return val.replace(/\D/g,'').slice(0,16).replace(/(.{4})/g,'$1 ').trim();
}
function formatExpiry(val) {
  const clean = val.replace(/\D/g,'').slice(0,4);
  return clean.length > 2 ? clean.slice(0,2) + '/' + clean.slice(2) : clean;
}
function detectBrand(num) {
  const n = num.replace(/\s/g,'');
  if (/^4/.test(n))           return 'Visa';
  if (/^5[1-5]/.test(n))      return 'Mastercard';
  if (/^3[47]/.test(n))       return 'Amex';
  if (/^6(?:011|5)/.test(n))  return 'Discover';
  return null;
}

export default function OrgPMS_Step6_Payment() {
  const navigate = useNavigate();

  const [userName,      setUserName]      = useState('');
  const [cardNumber,    setCardNumber]    = useState('');
  const [cardName,      setCardName]      = useState('');
  const [expiry,        setExpiry]        = useState('');
  const [cvv,           setCvv]           = useState('');
  const [saving,        setSaving]        = useState(false);
  const [errors,        setErrors]        = useState({});  // always starts empty — no stale errors on Back

  // ── Card-on-file state (pre-population on Back) ────────────────────────────
  // null  = loading,  false = no card saved,  object = { last4, card_brand } = card exists
  const [savedCard,     setSavedCard]     = useState(null);
  // When true, hide the card-on-file summary and show the entry form instead
  const [changingCard,  setChangingCard]  = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    const orgId = localStorage.getItem('org_pms_id');
    if (!token) { setSavedCard(false); return; }

    // 1. Get user display name
    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User'); })
      .catch(() => {});

    // 2. Fetch org record to get real account_number + country
    if (!orgId) { setSavedCard(false); return; }
    fetch(`${API_BASE}/api/admin/org-pms/${orgId}/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data?.account_info) { setSavedCard(false); return; }
        // Account number and country are resolved on the server now
        // (Phase 3 Stage 3.0, G6); the client only checks the account exists.
        const accNum = data.account_info.account_number || '';

        // 3. Now check if a payment method already exists for this account.
        // Phase 3 Stage 3.0 (G6): account-scoped endpoint — the server finds
        // the account from this user's own application.
        if (!accNum) { setSavedCard(false); return; }
        return fetch(
          `${API_BASE}/api/account/payment-methods/?org_pms_id=${encodeURIComponent(orgId)}`,
          { headers:{ Authorization:'Bearer '+token } }
        );
      })
      .then(r => {
        if (!r || !r.ok) { setSavedCard(false); return null; }
        return r.json();
      })
      .then(data => {
        if (!data) return;
        // API may return an array or paginated { results: [...] }
        const list = Array.isArray(data) ? data : (data.results || []);
        const card = list.find(pm => pm.is_default) || list[0] || null;
        setSavedCard(card || false);
      })
      .catch(() => setSavedCard(false));
  }, []);

  const brand = detectBrand(cardNumber);

  const validate = () => {
    const e = {};
    const rawNum = cardNumber.replace(/\s/g,'');
    if (rawNum.length < 13)  e.cardNumber = 'Enter a valid card number';
    if (!cardName.trim())    e.cardName   = 'Required';
    if (expiry.length < 5)   e.expiry     = 'Enter a valid expiry date (MM/YY)';
    if (cvv.length < 3)      e.cvv        = 'Enter a valid CVV';
    return e;
  };

  // ── Continue when card on file is confirmed (no re-entry needed) ───────────
  const handleConfirmExisting = () => {
    navigate('/org-onboarding/step-7');
  };

  // ── Continue after entering a new card ────────────────────────────────────
  const handleContinue = async () => {
    if (bypass('BYPASS_ORG_STEP_6_PAYMENT')) { navigate('/org-onboarding/step-7'); return; }
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);

    try {
      const token  = localStorage.getItem('access_token');
      const rawNum = cardNumber.replace(/\s/g,'');

      // Phase 3 Stage 3.0 (G6): account-scoped endpoint. The server sets the
      // account, persona, country and gateway; only display details of the
      // card are sent (never the full card number).
      const orgId = localStorage.getItem('org_pms_id');
      const res = await fetch(`${API_BASE}/api/account/payment-methods/`, {
        method:  'POST',
        headers: { Authorization:'Bearer '+token, 'Content-Type':'application/json' },
        body: JSON.stringify({
          org_pms_id: Number(orgId),
          last4:      rawNum.slice(-4),
          card_brand: brand || 'UNKNOWN',
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // Phase 3 Stage 3.2 (Freeze P1): when online payments aren't
        // available in this environment the server answers 503
        // PAYMENT_GATEWAY_UNAVAILABLE and doesn't require a card, so
        // onboarding continues to Review & Submit.
        if (res.status === 503 && data.code === 'PAYMENT_GATEWAY_UNAVAILABLE') {
          navigate('/org-onboarding/step-7');
          return;
        }
        setErrors({ api: data.detail || 'Could not save payment method. Please try again.' });
        setSaving(false);
        return;
      }

      navigate('/org-onboarding/step-7');
    } catch {
      setErrors({ api:'Connection error. Please check your connection.' });
      setSaving(false);
    }
  };

  // ── Loading state while we check for a saved card ─────────────────────────
  const isLoadingCard = savedCard === null;

  // ── Decide which mode to show ─────────────────────────────────────────────
  // Show card-on-file summary if: card exists AND user hasn't clicked "Use a different card"
  const showCardOnFile = !isLoadingCard && savedCard && !changingCard;
  // Show entry form if: no card saved, OR user clicked "Use a different card"
  const showEntryForm  = !isLoadingCard && (!savedCard || changingCard);

  return (
    <OrgOnboardingShell current={6} userName={userName}
      note="Add a payment method to activate your trial. You will not be charged until your trial period ends.">
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Payment Method</h2>
          <p style={UI2.stepForm.sub}>Your card is securely tokenized. No charges until your trial ends.</p>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        <div style={UI2.stepForm.note(TONES2.success)}>
          <i className="ti ti-gift" style={UI2.stepForm.noteIcon} aria-hidden="true" />
          <span>Your trial is free. We tokenize your card now but will not charge it until your trial expires. You can cancel any time before then.</span>
        </div>

        {/* ── Checking for a saved card ── */}
        {isLoadingCard && (
          <div style={S.loading}><i className="ti ti-loader-2 un2-spin" aria-hidden="true" /> Checking payment details…</div>
        )}

        <div style={S.sections}>
          {/* ── Card on file (Back navigation) ── */}
          {showCardOnFile && (
            <ModalSection icon="ti-credit-card" title="Card on File">
              <FileRow icon="ti-credit-card" title={`${savedCard.card_brand || 'Card'} ending in ${savedCard.last4}`}
                sub="Saved and tokenized — no changes needed"
                status={<span style={UI2.statusPill(TONES2.success)}><span style={UI2.statusDot(TONES2.success)} />Saved</span>} />
              <button type="button" style={S.link} onClick={() => { setChangingCard(true); setErrors({}); }}>
                <i className="ti ti-refresh" style={UI2.btnIcon} aria-hidden="true" /> Use a different card
              </button>
            </ModalSection>
          )}

          {/* ── Card entry form (first visit or "Use a different card") ── */}
          {showEntryForm && (
            <ModalSection icon="ti-credit-card" title="Card Details">
              <div style={S.fields}>
                  <FormField label="Card Number *">
                    <div style={FIELD2.iconWrap}>
                      <TextField placeholder="1234 5678 9012 3456" value={cardNumber} maxLength={19} invalid={!!errors.cardNumber}
                        style={{ paddingRight: SZ2.btnSm.w }}
                        onChange={e => { setCardNumber(formatCardNumber(e.target.value)); setErrors(p=>({...p,cardNumber:''})); }} />
                      {brand && <span style={S.brand}>{brand}</span>}
                    </div>
                    <Hint error={errors.cardNumber} />
                  </FormField>
                  <FormField label="Cardholder Name *">
                    <TextField placeholder="As it appears on the card" value={cardName} invalid={!!errors.cardName}
                      onChange={e => { setCardName(e.target.value); setErrors(p=>({...p,cardName:''})); }} />
                    <Hint error={errors.cardName} />
                  </FormField>
                  <div style={FIELD2.grid}>
                    <FormField label="Expiry Date *">
                      <TextField placeholder="MM/YY" value={expiry} maxLength={5} invalid={!!errors.expiry}
                        onChange={e => { setExpiry(formatExpiry(e.target.value)); setErrors(p=>({...p,expiry:''})); }} />
                      <Hint error={errors.expiry} />
                    </FormField>
                    <FormField label="CVV *">
                      <TextField placeholder="•••" type="password" maxLength={4} value={cvv} invalid={!!errors.cvv}
                        onChange={e => { setCvv(e.target.value.replace(/\D/g,'')); setErrors(p=>({...p,cvv:''})); }} />
                      <Hint error={errors.cvv} />
                    </FormField>
                  </div>
                  {/* only when replacing a saved card */}
                  {changingCard && savedCard && (
                    <button type="button" style={S.link}
                      onClick={() => { setChangingCard(false); setErrors({}); setCardNumber(''); setCardName(''); setExpiry(''); setCvv(''); }}>
                      <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Keep existing card
                    </button>
                  )}
              </div>
            </ModalSection>
          )}
        </div>

        {!isLoadingCard && (
          <>
            <div style={S.lock}>
              <i className="ti ti-lock" aria-hidden="true" />
              <span>256-bit SSL encryption. We never store your full card number or CVV.</span>
            </div>

            {/* ── Footer ── */}
            <div style={UI2.stepForm.foot}>
              <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-5')}>
                <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
              </button>
              <div style={UI2.stepForm.footActs}>
                <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(saving ? UI2.btnOff : {}) }}
                  onClick={showCardOnFile ? handleConfirmExisting : handleContinue} disabled={saving}>
                  {saving
                    ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" />Processing…</>
                    : showCardOnFile
                      ? <>Continue <i className="ti ti-arrow-right" style={UI2.btnIcon} aria-hidden="true" /></>
                      : <><i className="ti ti-lock" style={UI2.btnIcon} aria-hidden="true" />Secure &amp; Continue</>}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </OrgOnboardingShell>
  );
}
