// billingShared.jsx — Phase 3 Stage 3.5: shared pieces of the customer
// billing and website screens (Design System v2).
//
// Nothing here holds a status, cycle or price-unit value: labels come from
// GET /api/account/billing/options/ (UN Reference / UN Dropdowns). A code the
// options don't know is shown as the code itself.

import React, { useEffect, useState } from 'react';
import NavB from '../../components/layout/NavB';
import NavF from '../../components/layout/NavF';
import PMTopBar from '../../components/layout/PMTopBar';
import { C2, SP2, UI2, T2, TONES2, pad } from '../../constants';
import { billingApi } from './accountApi';

// ── Options (labels) ────────────────────────────────────────────────────────
let optionsCache = null;
export function useBillingOptions() {
  const [options, setOptions] = useState(optionsCache);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (optionsCache) return undefined;
    let live = true;
    billingApi.options().then(o => { optionsCache = o; if (live) setOptions(o); })
      .catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);
  return { options, error };
}

export function labelOf(list, code) {
  if (!code) return '—';
  const hit = (list || []).find(o => o.code === code);
  return hit ? hit.label : code;
}

// A billing cycle option ({code, label, months}) from the options endpoint.
export function cycleOption(options, code) {
  return ((options && options.billing_cycles) || []).find(o => o.code === code) || null;
}

// The default cycle: the first configured option (UN Dropdown sort order).
export function defaultCycle(options) {
  const list = (options && options.billing_cycles) || [];
  return list.length ? list[0].code : '';
}

// (price, currency) of a plan for a cycle, exactly as the backend's
// plan_price: a 1-month cycle → monthly price; 12-month → annual price
// (null when the plan has none). The server prices every charge itself;
// this is display only.
export function planPriceFor(plan, options, code) {
  const c = cycleOption(options, code);
  if (!plan || !c) return { price: null, currency: null };
  if (c.months === 1) return { price: plan.monthly_price, currency: plan.monthly_price_currency };
  if (c.months === 12 && plan.annual_price != null) {
    return { price: plan.annual_price, currency: plan.annual_price_currency || plan.monthly_price_currency };
  }
  return { price: null, currency: null };
}

// Price-unit label from UN Dropdown PRICE_UNIT (code when unknown).
export function priceUnitLabel(options, code) {
  return code ? labelOf(options && options.price_units, code) : '';
}

export function statusLabel(options, entity, code) {
  return labelOf(options && options.statuses && options.statuses[entity], code);
}

// ── Formatting ──────────────────────────────────────────────────────────────
export function money(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  if (Number.isNaN(n)) return String(amount);
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD' }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency || ''}`.trim();
  }
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// ── Small UI pieces ─────────────────────────────────────────────────────────
export function Pill({ children, tone = TONES2.neutral }) {
  return <span style={UI2.pill(tone)}>{children}</span>;
}

export function Notice({ kind = 'info', children, onClose }) {
  if (!children) return null;
  const tone = { error: TONES2.error, success: TONES2.success, warning: TONES2.warning, info: TONES2.primary }[kind] || TONES2.primary;
  const icon = { error: 'ti-alert-circle', success: 'ti-circle-check', warning: 'ti-alert-triangle', info: 'ti-info-circle' }[kind];
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} style={{
      ...UI2.row(SP2.sm), alignItems: 'flex-start', padding: pad(SP2.md, SP2.lg), borderRadius: 10,
      background: tone.tint, color: tone.fg, border: `1px solid ${tone.soft}`, ...T2.body,
    }}>
      <i className={`ti ${icon}`} aria-hidden="true" style={{ marginTop: 2 }} />
      <div style={{ flex: 1 }}>{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss"
          style={{ ...UI2.btn.link, color: tone.fg }}><i className="ti ti-x" /></button>
      )}
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label style={UI2.stack(SP2.xs)}>
      <span style={{ ...UI2.text.label, fontWeight: 600 }}>{label}</span>
      {children}
      {hint && <span style={T2.caption}>{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, tone }) {
  return (
    <div style={{ ...UI2.stack(SP2.xxs), minWidth: 110 }}>
      <span style={T2.caption}>{label}</span>
      <span style={{ ...UI2.text.stat, color: tone ? tone.fg : C2.textPrimary }}>{value}</span>
    </div>
  );
}

// Error text from an ApiError (backend UN Message text), plus the missing
// fields a publish refusal lists.
export function errorText(e) {
  if (!e) return null;
  const missing = e.body && Array.isArray(e.body.missing) && e.body.missing.length
    ? ` Missing: ${e.body.missing.join(', ')}.` : '';
  return `${e.message || 'Something went wrong.'}${missing}`;
}

// ── Portal shell ────────────────────────────────────────────────────────────
// The PM Portal (Org PM, Independent PM, Org staff) and the Landlord Portal
// keep their own navigation; the page body is shared.
const SHELL = {
  shell: { display: 'flex', height: '100vh', background: C2.pageBg || '#F8FAFC', overflow: 'hidden' },
  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 },
  content: { flex: 1, overflowY: 'auto', padding: pad(SP2.xxl, SP2.xxxl, SP2.huge) },
  topbar: { background: C2.white, borderBottom: `1px solid ${C2.borderLight}`, padding: pad(0, SP2.xxl), height: 52,
    display: 'flex', alignItems: 'center', flexShrink: 0, ...T2.body, fontWeight: 600 },
};

export function PortalShell({ portal, navId, title, subnav, children }) {
  if (portal === 'landlord') {
    return (
      <div style={SHELL.shell}>
        <NavF activePage={navId} />
        <div style={SHELL.main}>
          <div style={SHELL.topbar}>{title}</div>
          <div style={SHELL.content}>{children}</div>
        </div>
      </div>
    );
  }
  return (
    <div style={SHELL.shell}>
      <NavB activeId={navId} />
      <div style={SHELL.main}>
        <PMTopBar />
        <div style={SHELL.content}>
          {subnav}
          {children}
        </div>
      </div>
    </div>
  );
}

export const PAGE = {
  stack: UI2.stack(SP2.xl),
  header: { ...UI2.row(SP2.md), justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap' },
  title: { ...T2.pageHeroTitle, fontSize: 28, margin: 0 },
  sub: { ...T2.body, color: C2.textSecondary, margin: 0 },
  row: { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  input: UI2.input,
  btn: { ...UI2.btn.brand, ...UI2.btnSm },
  btnSoft: { ...UI2.btn.soft, ...UI2.btnSm },
  btnOutline: { ...UI2.btn.outline, ...UI2.btnSm },
  btnDanger: { ...UI2.btn.danger, ...UI2.btnSm },
  stats: { ...UI2.row(SP2.xxl), flexWrap: 'wrap', alignItems: 'flex-start' },
};
