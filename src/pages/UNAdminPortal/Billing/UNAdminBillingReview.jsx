// UNAdminBillingReview.jsx — OPERATIONS → Payment Review (Phase 3 Stage 3.5).
//
// UN Admin investigates and resolves payment attempts the billing engine
// could not settle on its own:
//   - awaiting review (outcome uncertain, escalated):  Confirm charged (with
//     the gateway reference) or Confirm not charged
//   - charged but not applied:                         Apply, or Record refund
//     (with the refund reference made at the gateway)
// Backend: /api/admin/billing/attempts/… — HTTP wrappers of the existing
// Stage 3.2 resolution functions (lock order, exactly-once settlement and the
// ActivityLog are theirs). Which statuses need review and which actions each
// allows come from the server (configured transitions); this screen shows
// them. Nothing here charges a card or refunds through a gateway, and an
// uncertain payment is never recharged.

import React, { useCallback, useEffect, useState } from 'react';
import { SectionCard, DataTable, EmptyState, Modal } from '../../../components/ui';
import { SP2, UI2, T2, TONES2 } from '../../../constants';
import { request } from '../../AccountBilling/accountApi';
import { Field, Notice, PAGE, Pill, errorText, formatDate, money, statusLabel, useBillingOptions } from '../../AccountBilling/billingShared';

const ACTION_COPY = {
  'confirm-charged': { label: 'Confirm charged', needs: 'gateway_reference', hint: 'The payment reference shown at the gateway. The invoice is settled with it.' },
  'confirm-not-charged': { label: 'Confirm not charged', needs: null, hint: 'The customer was not charged. The invoice stays open so the customer can pay again.' },
  apply: { label: 'Apply payment', needs: null, hint: 'Apply the successful charge to the invoice(s). Refused if the scope no longer matches.' },
  'record-refund': { label: 'Record refund', needs: 'refund_reference', hint: 'Record a refund you have already made at the gateway. A rationale is required.' },
};

function ActionModal({ attempt, action, onClose, onDone }) {
  const copy = ACTION_COPY[action];
  const [ref, setRef] = useState('');
  const [rationale, setRationale] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const body = { rationale };
      if (copy.needs) body[copy.needs] = ref;
      const res = await request(`/admin/billing/attempts/${attempt.id}/${action}/`, { method: 'POST', body });
      onDone(res.data);
    } catch (e) {
      setError(e.body && e.body.reason ? `${errorText(e)} (${e.body.reason})` : errorText(e));
    } finally { setBusy(false); }
  };
  return (
    <Modal title={copy.label} subtitle={`Attempt #${attempt.id} · ${money(attempt.amount, attempt.currency)}`} media={false}
      onClose={onClose}
      footer={<>
        <button type="button" style={UI2.btn.soft} onClick={onClose}>Cancel</button>
        <button type="button" style={action === 'record-refund' ? UI2.btn.danger : UI2.btn.brand}
          disabled={busy || (copy.needs && !ref.trim()) || (action === 'record-refund' && !rationale.trim())} onClick={submit}>{copy.label}</button>
      </>}>
      <div style={UI2.stack(SP2.md)}>
        <span style={T2.body}>{copy.hint}</span>
        {error && <Notice kind="error">{error}</Notice>}
        {copy.needs && (
          <Field label={copy.needs === 'gateway_reference' ? 'Gateway payment reference' : 'Refund reference'}>
            <input style={PAGE.input} value={ref} onChange={e => setRef(e.target.value)} />
          </Field>
        )}
        <Field label={action === 'record-refund' ? 'Rationale (required)' : 'Rationale'}>
          <textarea style={{ ...PAGE.input, height: 'auto', minHeight: 80, paddingTop: 8 }} value={rationale} onChange={e => setRationale(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function AttemptDetail({ attemptId, options, onClose, onChanged }) {
  const [a, setA] = useState(null);
  const [error, setError] = useState(null);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState(null);
  const load = useCallback(() => request(`/admin/billing/attempts/${attemptId}/`).then(r => setA(r.data)).catch(e => setError(errorText(e))), [attemptId]);
  useEffect(() => { load(); }, [load]);
  return (
    <Modal title={`Payment attempt #${attemptId}`} subtitle={a ? `${a.account_number} · ${a.scope_ref}` : ''} size="lg" media={false} onClose={onClose}
      footer={<button type="button" style={UI2.btn.soft} onClick={onClose}>Close</button>}>
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      {!a && !error && <EmptyState icon="ti-loader" text="Loading…" />}
      {a && (
        <div style={UI2.stack(SP2.lg)}>
          <div style={PAGE.stats}>
            <div style={UI2.stack(SP2.xxs)}><span style={T2.caption}>Status</span><Pill tone={TONES2.warning}>{statusLabel(options, 'payment_attempt', a.status)}</Pill></div>
            <div style={UI2.stack(SP2.xxs)}><span style={T2.caption}>Amount</span><span style={UI2.text.stat}>{money(a.amount, a.currency)}</span></div>
            <div style={UI2.stack(SP2.xxs)}><span style={T2.caption}>Gateway</span><span style={T2.body}>{a.gateway}</span></div>
            <div style={UI2.stack(SP2.xxs)}><span style={T2.caption}>Gateway payment id</span><span style={T2.body}>{a.gateway_payment_id || '—'}</span></div>
            <div style={UI2.stack(SP2.xxs)}><span style={T2.caption}>Refund reference</span><span style={T2.body}>{a.refund_reference || '—'}</span></div>
          </div>
          <div style={PAGE.row}>
            {a.actions.length === 0 && <span style={T2.caption}>No action is allowed for this attempt in its current status.</span>}
            {a.actions.map(name => (
              <button key={name} type="button" style={name === 'record-refund' ? PAGE.btnDanger : PAGE.btn} onClick={() => setAction(name)}>{ACTION_COPY[name].label}</button>
            ))}
          </div>
          <SectionCard icon="ti-file-invoice" title="Invoices in this payment scope">
            <DataTable rowKey={r => r.id}
              columns={[
                { key: 'id', label: 'Invoice', type: 'secondary', fit: true, render: r => `#${r.id}` },
                { key: 'billable', label: 'For', render: r => `${r.billable_type || '—'}${r.billable_id ? ` #${r.billable_id}` : ''}` },
                { key: 'period', label: 'Period', type: 'secondary', render: r => (r.period_start ? `${formatDate(r.period_start)} – ${formatDate(r.period_end)}` : '—') },
                { key: 'amount', label: 'Amount', type: 'amount', fit: true, render: r => money(r.amount, r.currency) },
                { key: 'paid', label: 'Paid', type: 'amount', fit: true, render: r => money(r.amount_paid, r.currency) },
                { key: 'status', label: 'Status', fit: true, render: r => statusLabel(options, 'invoice', r.status) },
                { key: 'settled', label: 'Settled by this attempt', fit: true, render: r => (r.settled_by_this_attempt ? 'Yes' : 'No') },
              ]}
              rows={a.invoices} empty={<EmptyState icon="ti-file-invoice" text="No invoices." />} />
          </SectionCard>
          {a.lines.length > 0 && (
            <SectionCard icon="ti-stack-2" title="Add-on lines">
              <DataTable rowKey={r => r.id}
                columns={[
                  { key: 'service_name', label: 'Service', type: 'primary' },
                  { key: 'quantity', label: 'Qty', fit: true },
                  { key: 'status', label: 'Status', fit: true, render: r => statusLabel(options, 'addon', r.status) },
                ]}
                rows={a.lines} />
            </SectionCard>
          )}
          <SectionCard icon="ti-history" title="Attempts in this scope and audit history">
            <div style={UI2.stack(SP2.sm)}>
              {a.scope_attempts.map(x => (
                <span key={x.id} style={T2.body}>#{x.id} · attempt {x.attempt_no} · {statusLabel(options, 'payment_attempt', x.status)} · {formatDate(x.created_at)}</span>
              ))}
              {a.history.map((h, i) => (
                <span key={i} style={T2.caption}>{formatDate(h.at)} · {h.action}{h.by ? ` · ${h.by}` : ''}{h.rationale ? ` · “${h.rationale}”` : ''}</span>
              ))}
            </div>
          </SectionCard>
        </div>
      )}
      {action && a && (
        <ActionModal attempt={a} action={action} onClose={() => setAction(null)}
          onDone={(d) => { setAction(null); setA(d.attempt); setNotice(d.detail); onChanged(); }} />
      )}
    </Modal>
  );
}

export default function UNAdminBillingReview() {
  const { options } = useBillingOptions();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(null);
  const load = useCallback(() => request('/admin/billing/attempts/review/', { query: { status: filter || undefined } })
    .then(r => { setData(r.data); setError(null); }).catch(e => setError(errorText(e))), [filter]);
  useEffect(() => { load(); }, [load]);

  return (
    <div style={PAGE.stack}>
      <div style={PAGE.header}>
        <div style={UI2.stack(SP2.xs)}>
          <h1 style={PAGE.title}>Payment Review</h1>
          <p style={PAGE.sub}>Payment attempts that need a UN Admin decision. Every action is audited.</p>
        </div>
        {data && (
          <select style={{ ...UI2.select, width: 240 }} value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by status">
            <option value="">All needing review</option>
            {data.statuses.map(s => <option key={s} value={s}>{statusLabel(options, 'payment_attempt', s)}</option>)}
          </select>
        )}
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      <SectionCard icon="ti-alert-triangle" title="Attempts awaiting review">
        <DataTable rowKey={r => r.id}
          columns={[
            { key: 'id', label: 'Attempt', type: 'secondary', fit: true, render: r => `#${r.id}` },
            { key: 'account_number', label: 'Account', type: 'primary' },
            { key: 'scope_ref', label: 'Scope', type: 'secondary' },
            { key: 'amount', label: 'Amount', type: 'amount', fit: true, render: r => money(r.amount, r.currency) },
            { key: 'status', label: 'Status', type: 'status', fit: true, render: r => <Pill tone={TONES2.warning}>{statusLabel(options, 'payment_attempt', r.status)}</Pill> },
            { key: 'updated_at', label: 'Updated', type: 'secondary', fit: true, render: r => formatDate(r.updated_at) },
            { key: 'open', label: '', fit: true, render: r => <button type="button" style={PAGE.btnSoft} onClick={() => setOpen(r.id)}>Review</button> },
          ]}
          rows={(data && data.attempts) || []}
          empty={<EmptyState icon="ti-circle-check" text={data ? 'Nothing needs review.' : 'Loading…'} />} />
      </SectionCard>
      {open && <AttemptDetail attemptId={open} options={options} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}
