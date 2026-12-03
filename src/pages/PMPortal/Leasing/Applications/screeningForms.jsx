// src/pages/PMPortal/Leasing/Applications/screeningForms.jsx
//
// Manager actions inside Processing Details — the existing screening workflow
// (POST checks/<id>/verify/, checks/<id>/disposition/, applications/<id>/
// decision/), restyled for Design System v2. The backend enforces every rule
// (authorization, open execution, scenario validity, reason required, audit
// log); these forms only collect the input. Options come from the API: the
// configured scenario rows of the criterion, the scoreable disposition
// outcomes and the Approve / Decline decisions (UN Reference).

import React, { useState } from 'react';
import { FormField, SelectField, FIELD2, Checkbox, Modal } from '../../../../components/ui';
import { R2, SP2, T2, TONES2, UI2, pad } from '../../../../constants';

const S = {
  form:   (tone) => ({ ...UI2.stack(SP2.md), background: tone.tint, borderRadius: R2.lg, padding: pad(SP2.md, SP2.lg), marginTop: SP2.sm }),
  row:    { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  submit: { ...UI2.btn.brand, ...UI2.btnSm },
  cancel: { ...UI2.btn.soft, ...UI2.btnSm },
  hint:   { ...T2.caption },
  input:  FIELD2.input,
  area:   { ...FIELD2.textarea, minHeight: 64 },
};

// Field captions for the two numeric inputs the backend accepts (the input keys come from the API's criterion.inputs).
const INPUT_LABEL = { credit_score: 'Verified credit score', verified_monthly_income: 'Verified monthly income' };

export function VerifyForm({ check, criterion, documents, onSubmit, onCancel, busy }) {
  const [row, setRow] = useState(check.result?.scenario_row_id || '');
  const [values, setValues] = useState(check.result?.values || {});
  const [findings, setFindings] = useState(check.result?.findings || '');
  const [reason, setReason] = useState(check.reason || '');
  const [evidence, setEvidence] = useState(check.evidence || []);
  const inputs = criterion.inputs || [];
  const submit = (e) => {
    e.preventDefault();
    const hasValue = inputs.some((k) => values[k] !== undefined && values[k] !== '');
    onSubmit({ scenario_row_id: hasValue ? undefined : row, values: hasValue ? values : {}, findings, reason, evidence });
  };
  return (
    <form onSubmit={submit} style={S.form(TONES2.primary)} aria-label="Manual verification">
      {inputs.map((k) => (
        <FormField key={k} label={INPUT_LABEL[k] || k}>
          <input className="un2-focus-ring" type="number" style={S.input} aria-label={INPUT_LABEL[k] || k} value={values[k] ?? ''}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
        </FormField>
      ))}
      <FormField label={inputs.length ? 'Or select the applicable scenario' : 'Applicable scenario'}>
        <SelectField label="Applicable scenario" value={row} onChange={(v) => setRow(v || '')}
          options={(criterion.scenarioRows || []).map((r) => ({ value: r.id, label: r.scenario }))} />
      </FormField>
      <FormField label="Findings">
        <textarea className="un2-focus-ring" style={S.area} aria-label="Findings" value={findings} onChange={(e) => setFindings(e.target.value)} />
      </FormField>
      <FormField label="Reason / comments">
        <textarea className="un2-focus-ring" style={S.area} aria-label="Reason / comments" value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      {documents.length > 0 && (
        <FormField label="Supporting evidence (this applicant’s documents)">
          {documents.map((d) => (
            <Checkbox key={d.id} label={d.label} checked={evidence.includes(d.id)}
              onChange={() => setEvidence(evidence.includes(d.id) ? evidence.filter((x) => x !== d.id) : [...evidence, d.id])} />
          ))}
        </FormField>
      )}
      <div style={S.row}>
        <button type="submit" style={S.submit} disabled={busy}>Submit verification</button>
        <button type="button" style={S.cancel} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function DispositionForm({ outcomes, onSubmit, onCancel, busy }) {
  const [outcome, setOutcome] = useState('');
  const [reason, setReason] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ outcome, reason }); }} style={S.form(TONES2.warning)} aria-label="Record disposition">
      <FormField label="Disposition outcome">
        <SelectField label="Disposition outcome" value={outcome} onChange={(v) => setOutcome(v || '')}
          options={outcomes.map((o) => ({ value: o.code, label: o.label }))} />
      </FormField>
      <FormField label="Disposition reason (required)">
        <textarea className="un2-focus-ring" style={S.area} aria-label="Disposition reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      <div style={S.row}>
        <button type="submit" style={S.submit} disabled={busy || !outcome || !reason.trim()}>Record disposition</button>
        <button type="button" style={S.cancel} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Additional Information Request on one check — its own empty "Reason / comments" field, so a check's saved
// internal verification comments can never be sent to the applicant by accident. The text is stored on the
// request record and shown to the applicant. Validation (text required) and the fixed deadline are the backend's.
export function InfoRequestForm({ onSubmit, onCancel, busy }) {
  const [text, setText] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(text); }} style={S.form(TONES2.primary)} aria-label="Additional info request">
      <FormField label="Reason / comments">
        <textarea className="un2-focus-ring" style={S.area} aria-label="Reason / comments" value={text} onChange={(e) => setText(e.target.value)} />
      </FormField>
      <div style={S.hint}>Shown to the applicant with a fixed response deadline. An issued request cannot be edited, extended or cancelled.</div>
      <div style={S.row}>
        <button type="submit" style={S.submit} disabled={busy}>Additional info request</button>
        <button type="button" style={S.cancel} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Reason pop-up for an application-level action (withdraw offer, close application, proceed without the
// expired co-applicant). `confirmLabel` adds the explicit confirmation checkbox the backend requires.
export function ReasonModal({ title, intro, actionLabel, tone, danger, confirmLabel, onSubmit, onCancel, busy }) {
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const ready = reason.trim() && (!confirmLabel || confirmed);
  return (
    <Modal variant="confirm" icon={danger ? 'ti-alert-triangle' : 'ti-circle-check'} tone={tone || (danger ? TONES2.error : TONES2.primary)}
      title={title} onClose={onCancel}
      footer={(
        <>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="un2-btn" style={danger ? UI2.btn.danger : UI2.btn.brand} disabled={busy || !ready}
            onClick={() => onSubmit({ reason, confirmed })}>{busy ? 'Saving…' : actionLabel}</button>
        </>
      )}
    >
      <div style={UI2.stack(SP2.md)}>
        {intro && <div style={S.hint}>{intro}</div>}
        <FormField label="Reason (required)">
          <textarea className="un2-focus-ring" style={S.area} aria-label="Reason (required)" value={reason}
            onChange={(e) => setReason(e.target.value)} autoFocus />
        </FormField>
        {confirmLabel && <Checkbox label={confirmLabel} checked={confirmed} onChange={() => setConfirmed((c) => !c)} />}
      </div>
    </Modal>
  );
}

// Approve / Decline reason pop-up — same flow as the Approvals → Overview Reject pop-up (standard v2 Modal,
// confirm variant). The decision code and its label come from the API (UN Reference); reason is required.
export function DecisionModal({ application, decision, onSubmit, onCancel, busy }) {
  const [reason, setReason] = useState('');
  return (
    <Modal
      variant="confirm"
      icon={decision.approve ? 'ti-circle-check' : 'ti-circle-x'}
      tone={decision.approve ? TONES2.success : TONES2.error}
      title={`${decision.label} application ${application.applicationNumber}?`}
      onClose={onCancel}
      footer={(
        <>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="un2-btn" style={decision.approve ? UI2.btn.brand : UI2.btn.danger}
            disabled={busy || !reason.trim()} onClick={() => onSubmit({ decision: decision.code, reason })}>
            {busy ? 'Saving…' : `Record decision — ${decision.label}`}
          </button>
        </>
      )}
    >
      <div style={UI2.stack(SP2.md)}>
        <div style={S.hint}>The screening score is decision support only — the decision is yours and is recorded with your reason.</div>
        <FormField label="Decision reason (required)">
          <textarea className="un2-focus-ring" style={S.area} aria-label="Decision reason (required)" value={reason}
            onChange={(e) => setReason(e.target.value)} autoFocus />
        </FormField>
      </div>
    </Modal>
  );
}
