// ScreeningWorkspace.jsx — Application Screening (Stages 2–5): the PM/LL
// workspace for one application, opened from RentalApplicationsPanel.
//
// Shows each applicant's checks separately (primary and co-applicants),
// lets an authorized PM/staff user complete manual verifications, record a
// disposition for an unresolved check, see individual and final scores and
// the unit Listing's ranking, and record the final Approve / Decline
// decision with a mandatory reason. Every status, outcome and label comes
// from the API (UN Reference) — nothing is hardcoded here. A score never
// decides anything: the decision is always the PM's action.
import React, { useEffect, useState } from 'react';
import {
  apiScreeningWorkspace, apiInitiateApplication, apiVerifyCheck, apiDispositionCheck, apiDecideApplication,
} from './screeningApi';
import { useScreeningReferences } from '../../UNAdminPortal/Configurations/Screening/screeningReferences';

const C = {
  primary: '#002D5B', white: '#FFFFFF', border: 'rgba(0,0,0,0.06)', borderMed: 'rgba(0,0,0,0.10)',
  textPrimary: '#0F172A', textSec: '#64748B', textTert: '#94A3B8', web: '#1D4ED8', webBg: '#EFF6FF',
  neutralBg: '#F1F5F9', danger: '#DC2626', dangerBg: '#FEF2F2', green: '#15803D', greenBg: '#F0FDF4',
  amber: '#B45309', amberBg: '#FFFBEB',
};
const F = { headline: "'Noto Serif', serif", body: "'Nunito Sans', sans-serif" };
const btn = { border: `1px solid ${C.borderMed}`, background: C.white, borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontFamily: F.body, fontSize: 12 };
const btnPrimary = { ...btn, background: C.primary, color: C.white, border: 'none', fontWeight: 700 };
const input = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.borderMed}`, borderRadius: 7, padding: '7px 10px', fontFamily: F.body, fontSize: 13 };
const label = { display: 'block', fontSize: 11, fontWeight: 700, color: C.textSec, margin: '8px 0 4px' };

const OUTCOME_TONE = { MEETS_CRITERIA: [C.greenBg, C.green], REQUIRES_REVIEW: [C.amberBg, C.amber], DOES_NOT_MEET_CRITERIA: [C.dangerBg, C.danger] };

function Pill({ children, tone }) {
  const [bg, fg] = tone || [C.neutralBg, C.textSec];
  return <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: 99, fontSize: 11, fontWeight: 700, background: bg, color: fg }}>{children}</span>;
}

const fmt = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const score = (v) => (v === null || v === undefined ? '—' : `${v}`);

function VerifyForm({ check, criterion, documents, onSubmit, onCancel, busy }) {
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
    <form onSubmit={submit} style={{ background: C.neutralBg, borderRadius: 8, padding: 12, marginTop: 8 }} aria-label="Manual verification">
      {inputs.map((k) => (
        <div key={k}>
          <label style={label} htmlFor={`${check.id}-${k}`}>{k === 'credit_score' ? 'Verified credit score' : 'Verified monthly income'}</label>
          <input id={`${check.id}-${k}`} type="number" style={input} value={values[k] ?? ''}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
        </div>
      ))}
      <label style={label} htmlFor={`${check.id}-row`}>{inputs.length ? 'Or select the applicable scenario' : 'Applicable scenario'}</label>
      <select id={`${check.id}-row`} style={input} value={row} onChange={(e) => setRow(e.target.value)}>
        <option value="">Select…</option>
        {(criterion.scenarioRows || []).map((r) => <option key={r.id} value={r.id}>{r.scenario}</option>)}
      </select>
      <label style={label} htmlFor={`${check.id}-findings`}>Findings</label>
      <textarea id={`${check.id}-findings`} style={{ ...input, minHeight: 54 }} value={findings} onChange={(e) => setFindings(e.target.value)} />
      <label style={label} htmlFor={`${check.id}-reason`}>Reason / comments</label>
      <textarea id={`${check.id}-reason`} style={{ ...input, minHeight: 40 }} value={reason} onChange={(e) => setReason(e.target.value)} />
      {documents.length > 0 && (
        <>
          <span style={label}>Supporting evidence (applicant documents)</span>
          {documents.map((d) => (
            <label key={d.id} style={{ display: 'block', fontSize: 12 }}>
              <input type="checkbox" checked={evidence.includes(d.id)}
                onChange={(e) => setEvidence(e.target.checked ? [...evidence, d.id] : evidence.filter((x) => x !== d.id))} /> {d.label}
            </label>
          ))}
        </>
      )}
      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
        <button type="submit" style={btnPrimary} disabled={busy}>Submit verification</button>
        <button type="button" style={btn} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function DispositionForm({ checkId, outcomes, onSubmit, onCancel, busy }) {
  const [outcome, setOutcome] = useState('');
  const [reason, setReason] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ outcome, reason }); }}
      style={{ background: C.amberBg, borderRadius: 8, padding: 12, marginTop: 8 }} aria-label="Record disposition">
      <label style={label} htmlFor={`${checkId}-disp-outcome`}>Disposition outcome</label>
      <select id={`${checkId}-disp-outcome`} style={input} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
        <option value="">Select…</option>
        {outcomes.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
      </select>
      <label style={label} htmlFor={`${checkId}-disp-reason`}>Disposition reason (required)</label>
      <textarea id={`${checkId}-disp-reason`} style={{ ...input, minHeight: 50 }} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
        <button type="submit" style={btnPrimary} disabled={busy || !outcome || !reason.trim()}>Record disposition</button>
        <button type="button" style={btn} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function CheckRow({ check, criterion, documents, outcomes, onAction, busy }) {
  const [mode, setMode] = useState(null);
  const outcomeCode = check.effectiveOutcome;
  return (
    <div style={{ borderTop: `1px solid ${C.border}`, padding: '10px 0' }} data-testid={`check-${check.criterion}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ fontSize: 13 }}>
          <div style={{ fontWeight: 700, color: C.textPrimary }}>
            {criterion?.title || check.criterion}{' '}
            {check.gate && <Pill>Gate · not scored</Pill>}{' '}
            {!check.required && <Pill>Optional</Pill>}
          </div>
          <div style={{ color: C.textSec, fontSize: 12 }}>
            {check.methodLabel}{check.provider ? ` · ${check.provider}` : ''} · {check.statusLabel}
          </div>
          {check.provider && !check.resolved && (
            <div style={{ color: C.amber, fontSize: 12, marginTop: 2 }}>
              {check.statusDescription || ''} {check.provider ? `(${check.provider})` : ''}
            </div>
          )}
          {check.result?.scenario && <div style={{ fontSize: 12, marginTop: 2 }}>Result: {check.result.scenario}</div>}
          {check.result?.findings && <div style={{ fontSize: 12, color: C.textSec }}>Findings: {check.result.findings}</div>}
          {check.reason && <div style={{ fontSize: 12, color: C.textSec }}>Comments: {check.reason}</div>}
          {check.reviewedBy && <div style={{ fontSize: 11, color: C.textTert }}>Reviewed by {check.reviewedBy} · {fmt(check.reviewedAt)}</div>}
          {check.disposition && (
            <div style={{ fontSize: 12, marginTop: 2 }}>
              Disposition: <b>{check.disposition.outcomeLabel}</b> — {check.disposition.reason}
              <span style={{ color: C.textTert }}> ({check.disposition.by}, {fmt(check.disposition.at)})</span>
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
          {outcomeCode ? <Pill tone={OUTCOME_TONE[outcomeCode]}>{check.effectiveOutcomeLabel}</Pill> : <Pill>Unresolved</Pill>}
          <div style={{ marginTop: 6 }}>
            {check.canVerify && <button type="button" style={{ ...btn, marginLeft: 6 }} onClick={() => setMode('verify')}>{check.reviewedAt ? 'Re-verify' : 'Verify'}</button>}
            {check.canDisposition && <button type="button" style={{ ...btn, marginLeft: 6 }} onClick={() => setMode('disposition')}>Disposition</button>}
          </div>
        </div>
      </div>
      {mode === 'verify' && (
        <VerifyForm check={check} criterion={criterion || {}} documents={documents} busy={busy}
          onCancel={() => setMode(null)} onSubmit={(data) => onAction(() => apiVerifyCheck(check.id, data)).then((ok) => ok && setMode(null))} />
      )}
      {mode === 'disposition' && (
        <DispositionForm checkId={check.id} outcomes={outcomes} busy={busy} onCancel={() => setMode(null)}
          onSubmit={(data) => onAction(() => apiDispositionCheck(check.id, data)).then((ok) => ok && setMode(null))} />
      )}
    </div>
  );
}

function DecisionPanel({ data, decisions, onAction, busy }) {
  const [decision, setDecision] = useState('');
  const [reason, setReason] = useState('');
  const app = data.application;
  if (!data.canDecide) {
    const d = data.screening?.decision;
    return (
      <div style={{ fontSize: 13 }}>
        <b>Status:</b> {app.statusLabel}
        {d && <div style={{ color: C.textSec, fontSize: 12 }}>Decided by {d.by} · {fmt(d.at)} — {d.reason}</div>}
      </div>
    );
  }
  return (
    <form aria-label="Application decision" onSubmit={(e) => {
      e.preventDefault();
      const chosen = decisions.find((x) => x.code === decision);
      if (!window.confirm(`${chosen ? chosen.label : decision} application ${app.applicationNumber}?`)) return;
      onAction(() => apiDecideApplication(app.id, { decision, reason }));
    }}>
      <div style={{ fontSize: 12, color: C.textSec, marginBottom: 6 }}>
        The screening score is decision support only — the decision is yours.
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {decisions.map((d) => (
          <label key={d.code} style={{ fontSize: 13 }}>
            <input type="radio" name="decision" value={d.code} checked={decision === d.code} onChange={() => setDecision(d.code)} /> {d.label}
          </label>
        ))}
      </div>
      <label style={label} htmlFor="decision-reason">Decision reason (required)</label>
      <textarea id="decision-reason" style={{ ...input, minHeight: 50 }} value={reason} onChange={(e) => setReason(e.target.value)} />
      <button type="submit" style={{ ...btnPrimary, marginTop: 8 }} disabled={busy || !decision || !reason.trim()}>Record decision</button>
    </form>
  );
}

export default function ScreeningWorkspace({ appId, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const refs = useScreeningReferences();
  const decisions = (refs && refs.decisions) || [];

  useEffect(() => {
    let alive = true;
    apiScreeningWorkspace(appId).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [appId]);

  // Runs one API action that returns the refreshed workspace payload.
  const onAction = async (call) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const next = await call();
      setData(next);
      if (onChanged) onChanged();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const screening = data?.screening;
  const unresolved = screening?.summary?.unresolved || [];
  const gateFlags = screening?.summary?.gateFlags || [];
  const criteria = data?.criteria || {};

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.35)', zIndex: 60, display: 'flex', justifyContent: 'flex-end' }} onClick={onClose}>
      <div role="dialog" aria-label="Application screening" style={{ width: 780, maxWidth: '100%', background: C.white, height: '100%', overflowY: 'auto', padding: 24, fontFamily: F.body }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: F.headline, fontSize: 20, color: C.textPrimary }}>
              Screening · {data ? data.application.applicationNumber : '…'}
            </h2>
            {data && <div style={{ fontSize: 12, color: C.textSec }}>{data.listing.propertyName} · Unit {data.listing.unitNumber} · {data.application.statusLabel} · {data.application.sourceLabel}</div>}
          </div>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18 }} aria-label="Close"><i className="ti ti-x" /></button>
        </div>
        {error && <p role="alert" style={{ color: C.danger, fontSize: 13 }}>{error}</p>}
        {notice && <p style={{ color: C.green, fontSize: 13 }}>{notice}</p>}
        {!data && !error && <p style={{ fontSize: 13, color: C.textSec }}>Loading…</p>}

        {data && !screening && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 14 }}>
            <div style={{ fontSize: 13, marginBottom: 8 }}>Screening has not been started for this application.</div>
            {data.eligibleReason
              ? <div style={{ fontSize: 13, color: C.textSec }}>Not eligible: {data.eligibleReason}</div>
              : <button type="button" style={btnPrimary} disabled={busy} onClick={() => onAction(() => apiInitiateApplication(appId))}>Start screening</button>}
          </div>
        )}

        {screening && (
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 14, fontSize: 13 }}>
            <div><div style={{ color: C.textTert, fontSize: 11, fontWeight: 700 }}>SCREENING</div><Pill tone={screening.applicationScore !== null ? [C.greenBg, C.green] : null}>{screening.statusLabel}</Pill></div>
            <div><div style={{ color: C.textTert, fontSize: 11, fontWeight: 700 }}>APPLICATION SCORE</div><b data-testid="application-score">{score(screening.applicationScore)}</b></div>
            <div><div style={{ color: C.textTert, fontSize: 11, fontWeight: 700 }}>RANK ON THIS UNIT</div><b>{data.rank ? `${data.rank} of ${data.ranking.length}` : 'Not ranked'}</b></div>
            <div style={{ flex: 1, minWidth: 200, color: C.textSec, fontSize: 12 }}>
              Started {fmt(screening.initiatedAt)}{screening.initiatedBy ? ` by ${screening.initiatedBy}` : ''}.
              {screening.configSource && ` Configuration: ${screening.configSource.resolved_from_location ? 'location record' : 'UrbanNest Admin Default'}${screening.configSource.pm_override_id ? ' + your customizations' : ''}.`}
            </div>
            {data.canInitiate && (
              <button type="button" style={btn} disabled={busy} onClick={() => onAction(() => apiInitiateApplication(appId))}>Screen newly eligible applicants</button>
            )}
          </div>
        )}

        {screening?.requiresPmReview && (
          <div style={{ background: C.amberBg, color: C.amber, borderRadius: 8, padding: 10, fontSize: 13, marginBottom: 12 }}>
            A gate check needs your review ({gateFlags.map((g) => criteria[g.criterion]?.title || g.criterion).join(', ')}). It never rejects the application automatically.
          </div>
        )}

        {unresolved.length > 0 && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, marginBottom: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Unresolved — no final score until these are resolved</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
              {unresolved.map((u, i) => (
                <li key={i}>
                  {u.type === 'APPLICANT' && `${u.applicantName}: ${u.reason}`}
                  {u.type === 'CHECK' && `${u.applicantName}: ${criteria[u.criterion]?.title || u.criterion} — ${(data.applicants.flatMap((a) => a.checks).find((c) => c.id === u.checkId) || {}).statusLabel || u.status}`}
                  {u.type === 'RULE' && u.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {data && data.applicants.map((a) => (
          <div key={a.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 12 }} data-testid={`applicant-${a.type}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{a.name} <Pill>{a.typeLabel}</Pill></div>
              <div style={{ fontSize: 13 }}>Individual score: <b>{score(a.score)}</b></div>
            </div>
            <div style={{ fontSize: 12, color: C.textSec }}>{a.statusLabel}</div>
            {a.outstandingReason && <div style={{ fontSize: 12, color: C.amber, marginTop: 4 }}>Outstanding: {a.outstandingReason}</div>}
            {a.checks.map((c) => (
              <CheckRow key={c.id} check={c} criterion={criteria[c.criterion]} documents={a.documents}
                outcomes={data.dispositionOutcomes} onAction={onAction} busy={busy} />
            ))}
          </div>
        ))}

        {screening && Object.keys(screening.summary?.criteria || {}).length > 0 && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Application-level results</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <tbody>
                {Object.entries(screening.summary.criteria).map(([cid, r]) => (
                  <tr key={cid}>
                    <td style={{ padding: '4px 0' }}>{criteria[cid]?.title || cid}</td>
                    <td style={{ color: C.textSec }}>{r.gate ? 'Gate' : `${r.weightage}%`}</td>
                    <td style={{ color: C.textSec }}>{r.mode === 'HOUSEHOLD' ? 'Household scenario' : r.mode === 'APPLICANT_WEIGHTED' ? 'Applicant-weighted' : r.resolved ? '' : 'Unresolved'}</td>
                    <td style={{ textAlign: 'right' }}>{r.value !== null && r.value !== undefined ? `${r.value}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.ranking.length > 0 && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Ranking — Unit {data.listing.unitNumber}</div>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 12.5 }}>
              {data.ranking.map((r) => (
                <li key={r.applicationId} style={{ fontWeight: r.applicationId === data.application.id ? 700 : 400 }}>
                  {r.applicationNumber} — {r.score}{r.requiresPmReview ? ' (gate review)' : ''}
                </li>
              ))}
            </ol>
          </div>
        )}

        {data && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Decision</div>
            <DecisionPanel data={data} decisions={decisions} onAction={onAction} busy={busy} />
          </div>
        )}
      </div>
    </div>
  );
}
