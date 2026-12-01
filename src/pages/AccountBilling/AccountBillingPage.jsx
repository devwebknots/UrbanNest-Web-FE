// AccountBillingPage.jsx — Phase 3 Stage 3.5: customer billing for the
// Organizational PM, Independent PM and Landlord accounts.
//
// Routes: /pm-portal/account/billing (PM Portal, Account Settings)
//         /landlord-portal/billing   (Landlord Portal)
//
// Wired only to the existing billing backend (Stage 3.2 / 3.3) plus the
// Stage 3.5 read routes:
//   Subscription   enrolment quote → enrol, paid-start quote → start,
//                  pay now / retry (subscription/pay/), plan change (enrolled)
//   Add-ons        quote → confirm purchase (Idempotency-Key), pay / retry,
//                  status refresh; pending and declined states shown
//   Payment methods  card summary only (raw card data is never sent)
//   Invoices       invoice history (read only)
// Every amount, status and refusal comes from the backend. A payment whose
// outcome is uncertain is never re-sent automatically: retry is a separate,
// explicit action and the backend refuses it while an attempt is live.
// Account owners only (A12): Org staff see a notice instead.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SectionCard, DataTable, EmptyState, TabBar, Modal } from '../../components/ui';
import { SP2, UI2, T2, TONES2 } from '../../constants';
import AccountSettingsSubnav from '../PMPortal/AccountSettings/AccountSettingsSubnav';
import { billingApi, identityFor, newIdempotencyKey } from './accountApi';
import {
  Field, Notice, PAGE, Pill, PortalShell, Stat, errorText, formatDate, labelOf, money, statusLabel,
  useBillingOptions,
} from './billingShared';

const TABS = [
  { id: 'subscription', label: 'Subscription', icon: 'ti-receipt' },
  { id: 'addons', label: 'Add-on services', icon: 'ti-stack-2' },
  { id: 'methods', label: 'Payment methods', icon: 'ti-credit-card' },
  { id: 'invoices', label: 'Invoices', icon: 'ti-file-invoice' },
];

// Result of a pay / purchase call → message for the screen. The backend's
// outcome codes and texts are shown as they come.
export function outcomeNotice(res) {
  const d = (res && res.data) || {};
  if (res && res.status === 202) return { kind: 'warning', text: d.detail || 'Payment in progress. Refresh the status in a moment.' };
  return { kind: 'success', text: d.detail || 'Done.' };
}

export function failureNotice(e) {
  // 402 PAYMENT_DECLINED and 409 PAYMENT_IN_PROGRESS are expected states, not crashes.
  const kind = e && (e.status === 402 || e.status === 409) ? 'warning' : 'error';
  return { kind, text: errorText(e) };
}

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

  const methodPicker = methods.length > 0 && (
    <Field label="Pay with" hint="Your default card is used if you don't choose one.">
      <select style={PAGE.input} value={methodId} onChange={e => setMethodId(e.target.value)}>
        <option value="">Default card</option>
        {methods.map(m => <option key={m.id} value={m.id}>{m.card_brand} •••• {m.last4}{m.is_default ? ' (default)' : ''}</option>)}
      </select>
    </Field>
  );

  return (
    <div style={PAGE.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {blocked && (
        <Notice kind="warning">Your subscription needs attention from UrbanNest support ({data.resolution}). Please contact support.</Notice>
      )}
      {!options.payments_available && (
        <Notice kind="info">Online payments are not available in this environment. Payment actions will be refused until a payment gateway is configured.</Notice>
      )}

      {sub ? (
        <SectionCard icon="ti-receipt" title={data.plan ? data.plan.name : 'Subscription'}
          subtitle={`Account ${data.account.account_number}`}
          badge={<Pill tone={TONES2.primary}>{statusLabel(options, 'subscription', sub.status)}</Pill>}>
          <div style={PAGE.stats}>
            <Stat label="Billing cycle" value={labelOf(options.billing_cycles, sub.billing_cycle)} />
            <Stat label="Recurring price" value={money(sub.recurring_price, sub.currency)} />
            <Stat label="Next billing date" value={formatDate(sub.next_billing_date)} />
            <Stat label="Trial ends" value={formatDate(sub.trial_end)} />
            <Stat label="Billing enrolment" value={sub.enrolled ? 'Enrolled' : 'Not enrolled'} tone={sub.enrolled ? TONES2.success : TONES2.warning} />
          </div>
          {data.pending_plan && (
            <div style={{ marginTop: SP2.lg }}>
              <Notice kind="info">Plan change scheduled: <strong>{data.pending_plan.name}</strong> at {money(sub.pending_recurring_price, sub.currency)} from your next renewal.</Notice>
            </div>
          )}
          {data.included_services.length > 0 && (
            <div style={{ marginTop: SP2.lg, ...UI2.stack(SP2.xs) }}>
              <span style={UI2.text.eyebrow}>Included with your plan</span>
              <div style={PAGE.row}>
                {data.included_services.map(s => <Pill key={s.service_id}>{s.service_name} × {s.included_quantity}</Pill>)}
              </div>
            </div>
          )}
          <div style={{ ...PAGE.row, marginTop: SP2.xl }}>
            {!sub.enrolled && <button type="button" style={PAGE.btn} disabled={busy} onClick={openEnrol}>Enrol in billing</button>}
            <button type="button" style={PAGE.btnOutline} disabled={busy} onClick={payNow}>Pay outstanding balance</button>
          </div>
        </SectionCard>
      ) : (
        <SectionCard icon="ti-receipt" title="No active subscription"
          subtitle="Choose a plan to start a paid subscription. The first period is charged now.">
          {data.plans.length === 0 ? <EmptyState icon="ti-receipt" text="No plans are available for your account." /> : (
            <div style={UI2.stack(SP2.md)}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: SP2.md }}>
                <Field label="Plan">
                  <select style={PAGE.input} value={startPlan} onChange={e => { setStartPlan(e.target.value); setStartQuote(null); }}>
                    <option value="">Select a plan</option>
                    {data.plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Billing cycle">
                  <select style={PAGE.input} value={startCycle} onChange={e => { setStartCycle(e.target.value); setStartQuote(null); }}>
                    <option value="">Select a cycle</option>
                    {options.billing_cycles.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </Field>
              </div>
              <div style={PAGE.row}>
                <button type="button" style={PAGE.btn} disabled={busy || !startPlan || !startCycle} onClick={quoteStart}>Get quote</button>
              </div>
            </div>
          )}
        </SectionCard>
      )}

      {sub && sub.enrolled && (
        <SectionCard icon="ti-arrows-exchange" title="Change plan"
          subtitle="The new plan and price apply from your next renewal; your current plan stays active until then. The billing cycle cannot be changed.">
          <div style={{ ...PAGE.row, alignItems: 'flex-end' }}>
            <div style={{ minWidth: 260 }}>
              <Field label="New plan">
                <select style={PAGE.input} value={changeTo} onChange={e => setChangeTo(e.target.value)}>
                  <option value="">Select a plan</option>
                  {data.plans.map(p => <option key={p.id} value={p.id}>{p.name}{p.id === sub.plan_id ? ' (current — cancels a scheduled change)' : ''}</option>)}
                </select>
              </Field>
            </div>
            <button type="button" style={PAGE.btn} disabled={busy || !changeTo} onClick={changePlan}>Schedule change</button>
          </div>
        </SectionCard>
      )}

      {methodPicker && <SectionCard icon="ti-credit-card" title="Payment for these actions">{methodPicker}</SectionCard>}

      {enrol && (
        <Modal title="Enrol in billing" subtitle={`${labelOf(options.billing_cycles, enrol.billing_cycle)} · ${formatDate(enrol.period_start)} – ${formatDate(enrol.period_end)}`}
          media={false} onClose={() => setEnrol(null)}
          footer={<>
            <button type="button" style={UI2.btn.soft} onClick={() => setEnrol(null)}>Cancel</button>
            <button type="button" style={UI2.btn.brand} disabled={busy} onClick={confirmEnrol}>Confirm enrolment</button>
          </>}>
          <div style={UI2.stack(SP2.md)}>
            <div style={PAGE.stats}>
              <Stat label="Plan price" value={money(enrol.base_price, enrol.currency)} />
              <Stat label="Charged now (all accepted)" value={money(enrol.charge_now_if_all_accepted, enrol.currency)} />
            </div>
            {enrol.trial && <Notice kind="info">You are in a trial: nothing is charged now. Billing starts when the trial ends.</Notice>}
            {(enrol.lines || []).length > 0 && (
              <div style={UI2.stack(SP2.sm)}>
                <span style={UI2.text.eyebrow}>Your existing add-on services</span>
                {enrol.lines.map(l => (
                  <label key={l.line_id} style={{ ...UI2.row(SP2.sm), ...T2.body }}>
                    <input type="checkbox" disabled={!l.available} checked={Boolean(decisions[l.line_id])}
                      onChange={e => setDecisions({ ...decisions, [l.line_id]: e.target.checked })} />
                    <span style={{ flex: 1 }}>{l.service_name} × {l.quantity}</span>
                    <span>{l.available ? money(l.amount, enrol.currency) : 'Not available on your plan — will end'}</span>
                  </label>
                ))}
                <span style={T2.caption}>Unticked services end at enrolment; they are never charged.</span>
              </div>
            )}
          </div>
        </Modal>
      )}

      {startQuote && (
        <Modal title="Start paid subscription" media={false} onClose={() => setStartQuote(null)}
          subtitle={`${formatDate(startQuote.period_start)} – ${formatDate(startQuote.period_end)}`}
          footer={<>
            <button type="button" style={UI2.btn.soft} onClick={() => setStartQuote(null)}>Cancel</button>
            <button type="button" style={UI2.btn.brand} disabled={busy} onClick={confirmStart}>Pay {money(startQuote.price, startQuote.currency)} and start</button>
          </>}>
          <div style={PAGE.stats}>
            <Stat label="Plan" value={(data.plans.find(p => p.id === startQuote.plan_id) || {}).name || '—'} />
            <Stat label="Billing cycle" value={labelOf(options.billing_cycles, startQuote.billing_cycle)} />
            <Stat label="Charged now" value={money(startQuote.price, startQuote.currency)} />
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Add-ons ─────────────────────────────────────────────────────────────────
// A line can be (re)paid when an invoice of its scope is unpaid and at least
// one attempt exists; the backend decides whether that is allowed now.
export function canRetry(line) {
  const unpaid = (line.invoices || []).some(i => Number(i.amount_paid) < Number(i.amount));
  return unpaid && (line.attempts || []).length > 0;
}

export function AddonPurchaseModal({ id, option, methods, options, onClose, onDone }) {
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
    <Modal title={`Buy ${option.service_name}`} subtitle={option.short_description || 'Add-on service'} media={false}
      onClose={onClose}
      footer={<>
        <button type="button" style={UI2.btn.soft} onClick={onClose}>Close</button>
        {quote
          ? <button type="button" style={UI2.btn.brand} disabled={busy} onClick={confirm}>Confirm and pay {money(quote.charge, quote.currency)}</button>
          : <button type="button" style={UI2.btn.brand} disabled={busy} onClick={getQuote}>Get quote</button>}
      </>}>
      <div style={UI2.stack(SP2.md)}>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        {option.allows_quantity && (
          <Field label="Quantity" hint={option.max_quantity ? `Up to ${option.max_quantity} in total on your plan.` : null}>
            <input type="number" min={1} style={PAGE.input} value={quantity}
              onChange={e => { setQuantity(e.target.value); setQuote(null); }} />
          </Field>
        )}
        {methods.length > 0 && (
          <Field label="Pay with">
            <select style={PAGE.input} value={methodId} onChange={e => setMethodId(e.target.value)}>
              <option value="">Default card</option>
              {methods.map(m => <option key={m.id} value={m.id}>{m.card_brand} •••• {m.last4}</option>)}
            </select>
          </Field>
        )}
        {quote && (
          <div style={PAGE.stats}>
            <Stat label="Unit price" value={money(quote.unit_price, quote.currency)} />
            <Stat label="Quantity" value={quote.quantity} />
            <Stat label="Charged now" value={money(quote.charge, quote.currency)} />
            <Stat label="Covers" value={`${formatDate(quote.period_start)} – ${formatDate(quote.period_end)}`} />
            <Stat label="Billing cycle" value={labelOf(options.billing_cycles, quote.billing_cycle)} />
          </div>
        )}
        {quote && <span style={T2.caption}>The charge is prorated to your next billing date; afterwards the service renews with your subscription.</span>}
      </div>
    </Modal>
  );
}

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
  return (
    <div style={PAGE.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <SectionCard icon="ti-shopping-cart" title="Available add-on services" subtitle="Services you can add to your current plan.">
        {!data.subscription || data.addon_options.length === 0
          ? <EmptyState icon="ti-stack-2" text={data.subscription ? 'Your plan has no add-on services.' : 'Start a subscription to buy add-on services.'} />
          : (
            <DataTable rowKey={r => r.service_id}
              columns={[
                { key: 'service_name', label: 'Service', type: 'primary' },
                { key: 'price', label: `Price per ${labelOf(options.billing_cycles, data.subscription.billing_cycle).toLowerCase()} period`, type: 'amount', fit: true,
                  render: r => (r.unit_price === null ? 'Not available on your cycle'
                    : `${money(r.unit_price, r.unit_currency || currency)}${r.price_unit ? ` · ${labelOf(options.price_units, r.price_unit)}` : ''}`) },
                { key: 'qty', label: 'Quantity', render: r => (r.allows_quantity ? (r.max_quantity ? `Up to ${r.max_quantity}` : 'Any') : 'Single') },
                { key: 'buy', label: '', fit: true, render: r => <button type="button" style={PAGE.btn} onClick={() => setBuying(r)}>Buy</button> },
              ]}
              rows={data.addon_options} />
          )}
      </SectionCard>

      <SectionCard icon="ti-list-details" title="Your add-on purchases" subtitle="Pending purchases do not grant the service until payment settles.">
        <DataTable rowKey={r => r.id}
          columns={[
            { key: 'service_name', label: 'Service', type: 'primary' },
            { key: 'quantity', label: 'Qty', fit: true },
            { key: 'status', label: 'Status', type: 'status', fit: true, render: r => <Pill>{statusLabel(options, 'addon', r.status)}</Pill> },
            { key: 'paid', label: 'Paid', type: 'amount', fit: true, render: r => money(r.price_paid, r.currency) },
            { key: 'attempt', label: 'Last payment', fit: true,
              render: r => (r.attempts.length ? statusLabel(options, 'payment_attempt', r.attempts[r.attempts.length - 1].status) : '—') },
            { key: 'added_at', label: 'Added', type: 'secondary', fit: true, render: r => formatDate(r.added_at) },
            { key: 'actions', label: '', fit: true, render: r => (
              <div style={PAGE.row}>
                {canRetry(r) && <button type="button" style={PAGE.btnSoft} disabled={busyLine === r.id} onClick={() => pay(r)}>Pay / retry</button>}
                <button type="button" style={PAGE.btnOutline} disabled={busyLine === r.id} onClick={() => refresh(r)}>Refresh</button>
              </div>
            ) },
          ]}
          rows={data.addon_lines}
          empty={<EmptyState icon="ti-list-details" text="No add-on purchases yet." />} />
      </SectionCard>

      {buying && (
        <AddonPurchaseModal id={id} option={buying} methods={methods} options={options}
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
    <div style={PAGE.stack}>
      {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <SectionCard icon="ti-credit-card" title="Saved cards">
        <DataTable rowKey={r => r.id}
          columns={[
            { key: 'card', label: 'Card', type: 'primary', render: r => `${r.card_brand} •••• ${r.last4}` },
            { key: 'expires_at', label: 'Expires', type: 'secondary', render: r => formatDate(r.expires_at) },
            { key: 'is_default', label: '', fit: true, render: r => (r.is_default ? <Pill tone={TONES2.success}>Default</Pill> : null) },
            { key: 'created_at', label: 'Added', type: 'secondary', fit: true, render: r => formatDate(r.created_at) },
          ]}
          rows={methods} empty={<EmptyState icon="ti-credit-card" text="No saved cards." />} />
      </SectionCard>
      <SectionCard icon="ti-plus" title="Add a card"
        subtitle="Only the card summary is stored by UrbanNest; the full card number is handled by the payment provider. The new card becomes your default.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: SP2.md }}>
          <Field label="Card brand"><input style={PAGE.input} value={form.card_brand} onChange={e => setForm({ ...form, card_brand: e.target.value })} /></Field>
          <Field label="Last 4 digits"><input style={PAGE.input} inputMode="numeric" maxLength={4} value={form.last4} onChange={e => setForm({ ...form, last4: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="Expiry date"><input type="date" style={PAGE.input} value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })} /></Field>
        </div>
        <div style={{ ...PAGE.row, marginTop: SP2.lg }}>
          <button type="button" style={PAGE.btn} disabled={busy || !form.card_brand || form.last4.length !== 4} onClick={save}>Save card</button>
        </div>
      </SectionCard>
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
  return (
    <SectionCard icon="ti-file-invoice" title="Invoice history"
      subtitle="Downloadable invoice documents are not generated by the billing system yet; the details below are the invoice record.">
      {error && <Notice kind="error">{error}</Notice>}
      <DataTable rowKey={r => r.id}
        columns={[
          { key: 'id', label: 'Invoice', type: 'secondary', fit: true, render: r => `#${r.id}` },
          { key: 'invoice_date', label: 'Date', type: 'secondary', fit: true, render: r => formatDate(r.invoice_date) },
          { key: 'period', label: 'Period', type: 'secondary', render: r => (r.period_start ? `${formatDate(r.period_start)} – ${formatDate(r.period_end)}` : '—') },
          { key: 'amount', label: 'Amount', type: 'amount', fit: true, render: r => money(r.amount, r.currency) },
          { key: 'amount_paid', label: 'Paid', type: 'amount', fit: true, render: r => money(r.amount_paid, r.currency) },
          { key: 'status', label: 'Status', type: 'status', fit: true, render: r => <Pill>{statusLabel(options, 'invoice', r.status)}</Pill> },
        ]}
        rows={rows || []}
        empty={<EmptyState icon="ti-file-invoice" text={rows === null ? 'Loading…' : 'No invoices yet.'} />} />
    </SectionCard>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function AccountBillingPage({ portal = 'pm' }) {
  const { user, authLoading } = useAuth();
  const id = useMemo(() => identityFor(user, portal), [user, portal]);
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
  if (authLoading) body = null;
  else if (!id) body = <Notice kind="warning">Billing is available to Property Manager and Landlord accounts.</Notice>;
  else if (id.isStaff) body = <Notice kind="info">Billing is managed by your organisation's account owner. Team members cannot purchase or pay.</Notice>;
  else if (error) body = <Notice kind="error">{error}</Notice>;
  else if (optionsError) body = <Notice kind="error">{optionsError}</Notice>;
  else if (!data || !options) body = <EmptyState icon="ti-loader" text="Loading billing…" />;
  else {
    body = (
      <div style={PAGE.stack}>
        <TabBar tabs={TABS} value={tab} onChange={setTab} variant="underline" />
        {tab === 'subscription' && <SubscriptionTab id={id} data={data} options={options} reload={reload} methods={methods} />}
        {tab === 'addons' && <AddonsTab id={id} data={data} options={options} reload={reload} methods={methods} />}
        {tab === 'methods' && <MethodsTab id={id} methods={methods} reload={reload} />}
        {tab === 'invoices' && <InvoicesTab id={id} options={options} />}
      </div>
    );
  }

  return (
    <PortalShell portal={portal} navId={portal === 'landlord' ? 'billing' : 'account-billing'} title="Billing & Payments"
      subnav={portal === 'landlord' ? null : <AccountSettingsSubnav activeTab="billing" />}>
      <div style={PAGE.stack}>
        <div style={PAGE.header}>
          <div style={UI2.stack(SP2.xs)}>
            <h1 style={PAGE.title}>Billing & Payments</h1>
            <p style={PAGE.sub}>Your subscription, add-on services, payment methods and invoices.</p>
          </div>
        </div>
        {body}
      </div>
    </PortalShell>
  );
}

