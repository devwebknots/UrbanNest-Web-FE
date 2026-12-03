// src/pages/PMPortal/Leasing/Applications/ProcessingDetailsDrawer.jsx
//
// Processing Details — right-side drawer for one application's screening.
// Data: GET /api/pm/screening/applications/<id>/ (the existing screening
// workspace contract) — execution, checks per applicant, active criteria,
// summary, ranking, decision rights. Labels: UN Reference via the screening
// references endpoint (statuses, outcomes, CHECK_PROGRESS stages).
//
//   A. Processing state  — execution status + how many checks are Finished /
//      Ongoing / Yet to Start (CHECK_PROGRESS, derived by the backend from
//      each check's real status — never a result).
//   B. Processing details — one tab per applicant when the application has
//      co-applicants (Primary Applicant, Co-Applicant 1, 2 …, same as the View
//      Application drawer); each tab shows only that applicant's checks. One
//      row per check of an ACTIVE criterion:
//      applicant, method/provider, stage, status, outcome (only when one was
//      recorded), completion info, evidence (eye → secure document preview),
//      and the row's manager actions (Verify / Disposition). Criteria that
//      apply to an applicant but have no check yet show as Yet to Start.
//      Provider not integrated / pending / unresolved are never shown as an
//      applicant failure.
//   C. Application score — shown only when the backend has a final score;
//      otherwise "not final" with what is still unresolved.
//   D. Manager attention & decision — gate flags, unresolved items, the
//      current decision, and Approve / Decline through the existing
//      authorized decision endpoint (reason required; nothing automatic).
//
// Application lifecycle (Dec 2026): Approve / Decline appear only when the
// backend says screening is complete (canDecide — also enforced server-side);
// Approve sends the approval offer (one per unit: canApprove). Each check can
// carry an Additional Information Request (its own text field; history shown
// on the check). Withdraw offer while an offer is open; Proceed without the
// expired co-applicant / Close application only when a co-applicant expired.
// Status text is the PM persona's sub-status label from the API.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ModalSection, TabBar } from '../../../../components/ui';
import { C2, R2, SP2, T2, TONES2, UI2, pad } from '../../../../constants';
import { useScreeningReferences, makeLabeler } from '../../../UNAdminPortal/Configurations/Screening/screeningReferences';
import {
  apiScreeningWorkspace, apiInitiateApplication, apiVerifyCheck, apiDispositionCheck, apiDecideApplication,
  apiRequestInfo, apiWithdrawOffer, apiCoApplicantExpiry,
} from '../../Approvals/screeningApi';
import Drawer, { InfoRows, StatusEyebrow, DrawerSkeleton } from './Drawer';
import DocumentPreview from './DocumentPreview';
import { VerifyForm, DispositionForm, DecisionModal, InfoRequestForm, ReasonModal } from './screeningForms';

const PRIMARY_TYPE = 'PRIMARY';     // intake APPLICANT_TYPE code of the primary applicant (label = API typeLabel)
const APPROVE_CODE = 'APPROVED';   // intake APPLICATION_STATUS code of the approve decision (label from the API)
const PROGRESS_TONE = { FINISHED: TONES2.success, ONGOING: TONES2.primary, NOT_STARTED: TONES2.neutral };
const OUTCOME_TONE = { MEETS_CRITERIA: TONES2.success, REQUIRES_REVIEW: TONES2.warning, DOES_NOT_MEET_CRITERIA: TONES2.error };

const S = {
  card:     { ...UI2.stack(SP2.md) },
  stats:    { display: 'flex', flexWrap: 'wrap', gap: SP2.xl },
  stat:     { ...UI2.stack(SP2.xxs) },
  statLbl:  { ...T2.kpiLabel },
  statVal:  { ...T2.statInline },
  pill:     (tone) => UI2.statusPill(tone),
  dot:      (tone) => UI2.statusDot(tone),
  check:    { padding: pad(SP2.md, 0), borderTop: `1px solid ${C2.divider}` },
  checkTop: { display: 'flex', justifyContent: 'space-between', gap: SP2.md, alignItems: 'flex-start', flexWrap: 'wrap' },
  checkName:{ ...T2.bodyBold },
  tabs:     { marginBottom: SP2.xs },
  appHead:  { ...UI2.row(SP2.lg), flexWrap: 'wrap', padding: pad(SP2.sm, 0) },
  meta:     { ...T2.label },
  note:     { ...T2.caption },
  warn:     { ...T2.label, color: TONES2.warning.fg },
  tag:      UI2.pill(TONES2.neutral),
  actions:  { ...UI2.row(SP2.xs), flexWrap: 'wrap', justifyContent: 'flex-end' },
  actBtn:   { ...UI2.btn.soft, ...UI2.btnSm },
  brandBtn: { ...UI2.btn.brand, ...UI2.btnSm },
  eye:      UI2.btn.rowIcon(TONES2.primary),
  evid:     { ...UI2.row(SP2.xs), flexWrap: 'wrap', marginTop: SP2.xs },
  score:    { ...T2.figureMd },
  banner:   (tone) => ({ ...UI2.row(SP2.sm), alignItems: 'flex-start', background: tone.tint, color: tone.fg, borderRadius: R2.md, padding: pad(SP2.sm, SP2.md), ...T2.body }),
  list:     { margin: 0, paddingLeft: SP2.xl, ...T2.body },
  kv:       (first) => UI2.kvRow(first),
  kvVal:    { ...UI2.kvVal, textAlign: 'right' },
  error:    UI2.errorBanner,
  soft:     UI2.btn.soft,
  approve:  UI2.btn.brand,
  danger:   UI2.btn.danger,
  request:  { ...UI2.stack(SP2.xxs), marginTop: SP2.xs, paddingLeft: SP2.sm, borderLeft: `2px solid ${C2.divider}` },
};

const fmt = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

function Pill({ tone, children }) {
  return <span style={S.pill(tone)}><span style={S.dot(tone)} />{children}</span>;
}

function CheckItem({ check, applicant, criterion, label, outcomes, busy, onAction, onPreview, hideApplicant = false }) {
  const [mode, setMode] = useState(null);
  const docs = applicant.documents || [];
  const evidence = (check.evidence || []).map((id) => docs.find((d) => d.id === id)).filter(Boolean);
  return (
    <div style={S.check} data-testid={`check-${applicant.id}-${check.criterion}`}>
      <div style={S.checkTop}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={S.checkName}>
            {criterion?.title || check.criterion}{' '}
            {check.gate && <span style={S.tag}>Gate · not scored</span>}{' '}
            {!check.required && <span style={S.tag}>{label('CRITERION_REQUIREMENT', 'OPTIONAL')}</span>}
          </div>
          {!hideApplicant && <div style={S.meta}>{applicant.name} · {applicant.typeLabel}</div>}
          <div style={S.meta}>{check.methodLabel}{check.provider ? ` · ${check.provider}` : ''} · {check.statusLabel}</div>
          {!check.resolved && check.statusDescription && check.progress === 'ONGOING' && <div style={S.warn}>{check.statusDescription}</div>}
          {check.result?.scenario && <div style={S.meta}>Result: {check.result.scenario}</div>}
          {check.result?.findings && <div style={S.meta}>Findings: {check.result.findings}</div>}
          {check.reason && <div style={S.meta}>Comments: {check.reason}</div>}
          {check.reviewedBy && <div style={S.note}>Reviewed by {check.reviewedBy} · {fmt(check.reviewedAt)}</div>}
          {check.disposition && (
            <div style={S.meta}>Disposition: <b>{check.disposition.outcomeLabel}</b> — {check.disposition.reason}
              <span style={S.note}> ({check.disposition.by}, {fmt(check.disposition.at)})</span></div>
          )}
          {check.closureReasonLabel && <div style={S.warn}>{check.statusLabel}: {check.closureReasonLabel}</div>}
          {(check.infoRequests || []).map((r) => (
            <div key={r.id} style={S.request} data-testid={`info-request-${r.id}`}>
              <div style={S.meta}><b>Information requested</b> · {r.statusLabel} · {fmt(r.issuedAt)}{r.issuedBy ? ` by ${r.issuedBy}` : ''} · due {fmt(r.deadline)}</div>
              <div style={S.meta}>{r.requestText}</div>
              {r.respondedAt && <div style={S.meta}>Response ({fmt(r.respondedAt)}): {r.responseText || '—'}</div>}
              {(r.responseDocuments || []).length > 0 && (
                <div style={S.evid}>
                  <span style={S.note}>Documents:</span>
                  {r.responseDocuments.map((id) => docs.find((d) => d.id === id)).filter(Boolean).map((d) => (
                    <button key={d.id} type="button" style={S.eye} title={`View ${d.label}`} aria-label={`View response document ${d.label}`}
                      onClick={() => onPreview(applicant.id, { id: d.id, label: d.label })}>
                      <i className="ti ti-eye" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {evidence.length > 0 && (
            <div style={S.evid}>
              <span style={S.note}>Evidence:</span>
              {evidence.map((d) => (
                <button key={d.id} type="button" style={S.eye} title={`View ${d.label}`} aria-label={`View evidence ${d.label}`}
                  onClick={() => onPreview(applicant.id, { id: d.id, label: d.label })}>
                  <i className="ti ti-eye" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ ...UI2.stack(SP2.xs), alignItems: 'flex-end' }}>
          <Pill tone={PROGRESS_TONE[check.progress] || TONES2.neutral}>{check.progressLabel}</Pill>
          {check.effectiveOutcome && (
            <Pill tone={OUTCOME_TONE[check.effectiveOutcome] || TONES2.neutral}>{check.effectiveOutcomeLabel}</Pill>
          )}
          <div style={S.actions}>
            {check.canVerify && <button type="button" style={S.actBtn} onClick={() => setMode('verify')}>{check.reviewedAt ? 'Re-verify' : 'Verify'}</button>}
            {check.canDisposition && <button type="button" style={S.actBtn} onClick={() => setMode('disposition')}>Disposition</button>}
            {check.canRequestInfo && <button type="button" style={S.actBtn} onClick={() => setMode('request')}>Additional info request</button>}
          </div>
        </div>
      </div>
      {mode === 'verify' && (
        <VerifyForm check={check} criterion={criterion || {}} documents={docs} busy={busy} onCancel={() => setMode(null)}
          onSubmit={(data) => onAction(() => apiVerifyCheck(check.id, data)).then((ok) => ok && setMode(null))} />
      )}
      {mode === 'disposition' && (
        <DispositionForm outcomes={outcomes} busy={busy} onCancel={() => setMode(null)}
          onSubmit={(data) => onAction(() => apiDispositionCheck(check.id, data)).then((ok) => ok && setMode(null))} />
      )}
      {mode === 'request' && (
        <InfoRequestForm busy={busy} onCancel={() => setMode(null)}
          onSubmit={(text) => onAction(() => apiRequestInfo(check.id, text)).then((ok) => ok && setMode(null))} />
      )}
    </div>
  );
}

export default function ProcessingDetailsDrawer({ applicationId, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [deciding, setDeciding] = useState(null);   // { code, label, approve }
  const [lifecycleAction, setLifecycleAction] = useState(null);   // 'WITHDRAW_OFFER' | 'PROCEED' | 'CLOSE'
  const [appTab, setAppTab] = useState(null);       // applicant tab in Screening checks
  const refsData = useScreeningReferences();
  const label = useMemo(() => makeLabeler(refsData), [refsData]);
  const decisions = (refsData && refsData.decisions) || [];

  useEffect(() => {
    let alive = true;
    apiScreeningWorkspace(applicationId)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e.status === 404 ? 'This application is not available to you.' : e.message); });
    return () => { alive = false; };
  }, [applicationId]);

  // Runs one workflow action that returns the refreshed workspace payload.
  const onAction = useCallback(async (call) => {
    setBusy(true); setError(null);
    try {
      setData(await call());
      if (onChanged) onChanged();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }, [onChanged]);

  const screening = data?.screening;
  const criteria = data?.criteria || {};
  const applicants = data?.applicants || [];
  const checks = applicants.flatMap((a) => a.checks.map((c) => ({ c, a })));
  // Applicant tabs: Primary Applicant, then Co-Applicant 1, 2 … (labels from the API's typeLabel).
  const multi = applicants.length > 1;
  const appTabs = (() => {
    let co = 0;
    return applicants.map((a) => {
      if (a.type === PRIMARY_TYPE) return { id: a.id, label: a.typeLabel };
      co += 1;
      return { id: a.id, label: `${a.typeLabel} ${co}` };
    });
  })();
  const shownApplicant = applicants.find((a) => a.id === appTab) || applicants[0];
  const pending = applicants.flatMap((a) => (a.notStartedCriteria || [])
    .filter((cid) => criteria[cid]).map((cid) => ({ cid, a })));
  const counts = { FINISHED: 0, ONGOING: 0, NOT_STARTED: pending.length };
  checks.forEach(({ c }) => { counts[c.progress] = (counts[c.progress] || 0) + 1; });
  const unresolved = screening?.summary?.unresolved || [];
  const gateFlags = screening?.summary?.gateFlags || [];
  // The backend sets applicationScore only once every required check is resolved (final) — never partial.
  const finalScore = screening && screening.applicationScore !== null && screening.applicationScore !== undefined
    ? screening.applicationScore : null;
  const scoreRows = Object.entries(screening?.summary?.criteria || {});

  return (
    <Drawer
      eyebrow={data ? (screening
        ? <StatusEyebrow tone={finalScore !== null ? TONES2.success : TONES2.primary}>{screening.statusLabel}</StatusEyebrow>
        : <StatusEyebrow tone={TONES2.neutral}>{label('CHECK_PROGRESS', 'NOT_STARTED')}</StatusEyebrow>) : null}
      title={data ? `Processing details` : 'Processing details'}
      subtitle={data ? `${data.application.applicationNumber} · ${data.listing.propertyName} · Unit ${data.listing.unitNumber} · ${data.application.subStatusLabel || data.application.statusLabel}` : ''}
      ariaLabel="Processing details"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="un2-btn" style={S.soft} onClick={onClose}>Close</button>
          {data?.canWithdrawOffer && (
            <button type="button" className="un2-btn" style={S.soft} disabled={busy} onClick={() => setLifecycleAction('WITHDRAW_OFFER')}>
              <i className="ti ti-arrow-back-up" style={UI2.btnIcon} aria-hidden="true" /> Withdraw offer
            </button>
          )}
          {data?.canDecide && decisions.map((d) => {
            const approve = d.code === APPROVE_CODE;
            const blocked = approve && !data.canApprove;
            return (
              <button key={d.code} type="button" className="un2-btn" style={approve ? S.approve : S.soft} disabled={busy || blocked}
                title={blocked ? (data.approveBlockedReason || '') : undefined}
                onClick={() => setDeciding({ ...d, approve })}>
                <i className={`ti ${approve ? 'ti-check' : 'ti-x'}`} style={UI2.btnIcon} aria-hidden="true" /> {d.label}
              </button>
            );
          })}
        </>
      )}
    >
      {error && <div role="alert" style={S.error}><i className="ti ti-alert-circle" aria-hidden="true" /> {error}</div>}
      {!data && !error && <DrawerSkeleton />}

      {data && (
        <>
          {/* A. Processing state */}
          <ModalSection icon="ti-progress" title="Processing state" hint="Where each configured check stands right now.">
            <div style={S.card}>
              <div style={S.stats}>
                <div style={S.stat}>
                  <span style={S.statLbl}>Screening</span>
                  {screening
                    ? <Pill tone={finalScore !== null ? TONES2.success : TONES2.primary}>{screening.statusLabel}</Pill>
                    : <Pill tone={TONES2.neutral}>{label('CHECK_PROGRESS', 'NOT_STARTED')}</Pill>}
                </div>
                {screening && ['FINISHED', 'ONGOING', 'NOT_STARTED'].map((p) => (
                  <div key={p} style={S.stat} data-testid={`progress-${p}`}>
                    <span style={S.statLbl}>{label('CHECK_PROGRESS', p)}</span>
                    <span style={S.statVal}>{counts[p] || 0}</span>
                  </div>
                ))}
              </div>
              {screening && (
                <div style={{ ...S.note, marginTop: SP2.sm }}>
                  Started {fmt(screening.initiatedAt)}{screening.initiatedBy ? ` by ${screening.initiatedBy}` : ''}
                  {screening.completedAt ? ` · completed ${fmt(screening.completedAt)}` : ''}.
                </div>
              )}
              {!screening && (
                <div style={{ marginTop: SP2.sm }}>
                  {data.eligibleReason
                    ? <div style={S.meta}>Not eligible for screening: {data.eligibleReason}</div>
                    : <button type="button" style={S.brandBtn} disabled={busy} onClick={() => onAction(() => apiInitiateApplication(applicationId))}>Start screening</button>}
                </div>
              )}
              {screening && data.canInitiate && (
                <button type="button" style={{ ...S.actBtn, marginTop: SP2.sm }} disabled={busy}
                  onClick={() => onAction(() => apiInitiateApplication(applicationId))}>Screen newly eligible applicants</button>
              )}
            </div>
          </ModalSection>

          {/* B. Processing details */}
          {screening && (
            <ModalSection icon="ti-list-check" title="Screening checks" hint="Active criteria only, for each applicant separately. Pending or unresolved is never an applicant failure.">
              {multi && (
                <div style={S.tabs} data-testid="screening-applicant-tabs">
                  <TabBar variant="underline" ariaLabel="Applicants" value={shownApplicant?.id} onChange={setAppTab} tabs={appTabs} />
                </div>
              )}
              {shownApplicant && (() => {
                const a = shownApplicant;
                const own = a.checks;
                const ownPending = (a.notStartedCriteria || []).filter((cid) => criteria[cid]);
                return (
                  <div data-testid={`screening-applicant-${a.id}`}>
                    {multi && (
                      <div style={S.appHead}>
                        <span style={S.checkName}>{a.name}</span>
                        {a.applicantNumber && <span style={S.meta} data-testid={`screening-applicant-number-${a.id}`}>{a.applicantNumber}</span>}
                        <span style={S.meta}>{a.statusLabel}{a.closureReasonLabel ? ` — ${a.closureReasonLabel}` : ''}</span>
                        {a.excluded && <span style={S.tag}>Excluded from screening</span>}
                        {a.score !== null && a.score !== undefined && <span style={S.meta}>Individual score {a.score}</span>}
                      </div>
                    )}
                    {a.outstandingReason && <div style={S.warn}>{a.outstandingReason}</div>}
                    {own.length === 0 && ownPending.length === 0 && <div style={S.meta}>No checks for the active screening criteria.</div>}
                    {own.map((c) => (
                      <CheckItem key={c.id} check={c} applicant={a} criterion={criteria[c.criterion]} label={label} hideApplicant={multi}
                        outcomes={data.dispositionOutcomes} busy={busy} onAction={onAction}
                        onPreview={(applicantId, doc) => setPreview({ applicantId, doc })} />
                    ))}
                    {ownPending.map((cid) => (
                      <div key={`${a.id}-${cid}`} style={S.check} data-testid={`pending-${a.id}-${cid}`}>
                        <div style={S.checkTop}>
                          <div>
                            <div style={S.checkName}>{criteria[cid].title}</div>
                            {!multi && <div style={S.meta}>{[a.name, a.applicantNumber, a.typeLabel].filter(Boolean).join(' · ')}</div>}
                          </div>
                          <Pill tone={TONES2.neutral}>{label('CHECK_PROGRESS', 'NOT_STARTED')}</Pill>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </ModalSection>
          )}

          {/* C. Application score */}
          {screening && (
            <ModalSection icon="ti-chart-bar" title="Application score">
              <div>
                {finalScore !== null ? (
                  <>
                    <div style={S.stats}>
                      <div style={S.stat}><span style={S.statLbl}>Final score</span><span style={S.score} data-testid="final-score">{finalScore} / 100</span></div>
                      <div style={S.stat}><span style={S.statLbl}>Rank on this unit</span>
                        <span style={S.statVal}>{data.rank ? `${data.rank} of ${data.ranking.length}` : '—'}</span></div>
                    </div>
                    <div style={{ ...S.note, margin: pad(SP2.sm, 0) }}>
                      Weighted across the scored criteria below (weights total 100). Gate checks are reviewed, not scored. Decision support only.
                    </div>
                    {scoreRows.map(([cid, r], i) => (
                      <div key={cid} style={S.kv(i === 0)}>
                        <span>{criteria[cid]?.title || cid}</span>
                        <span style={S.kvVal}>{r.gate ? 'Gate' : `${r.weightage}% weight · ${r.value ?? '—'}`}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <div style={S.banner(TONES2.neutral)} data-testid="score-pending">
                    <i className="ti ti-hourglass" aria-hidden="true" />
                    <span>Score not final — {unresolved.length || 'some'} required item{unresolved.length === 1 ? '' : 's'} still unresolved. No score is shown until every required check is resolved.</span>
                  </div>
                )}
              </div>
            </ModalSection>
          )}

          {/* D. Manager attention & decision */}
          <ModalSection icon="ti-user-check" title="Manager actions" hint="Items needing your attention and the current decision. Approve / Decline are below.">
            <div style={S.card}>
              {data.coApplicantExpiryAction && (
                <div style={S.banner(TONES2.warning)} data-testid="co-applicant-expiry-action">
                  <i className="ti ti-user-x" aria-hidden="true" />
                  <div style={UI2.stack(SP2.sm)}>
                    <span>{data.application.subStatusDescription}</span>
                    <div style={S.actions}>
                      <button type="button" style={S.brandBtn} disabled={busy} onClick={() => setLifecycleAction('PROCEED')}>Proceed without expired co-applicant</button>
                      <button type="button" style={S.actBtn} disabled={busy} onClick={() => setLifecycleAction('CLOSE')}>Close application</button>
                    </div>
                  </div>
                </div>
              )}
              {!data.canDecide && data.decisionBlockedReason && !data.coApplicantExpiryAction && (
                <div style={S.meta} data-testid="decision-blocked">{data.decisionBlockedReason}</div>
              )}
              {screening?.requiresPmReview && (
                <div style={S.banner(TONES2.warning)}>
                  <i className="ti ti-alert-triangle" aria-hidden="true" />
                  <span>Needs your review: {gateFlags.map((g) => criteria[g.criterion]?.title || g.criterion).join(', ')}. A gate check never rejects an application automatically.</span>
                </div>
              )}
              {unresolved.length > 0 && (
                <div>
                  <div style={S.checkName}>Unresolved — verify, request information or record a disposition</div>
                  <ul style={S.list}>
                    {unresolved.map((u, i) => (
                      <li key={i}>
                        {u.type === 'APPLICANT' && `${u.applicantName}: ${u.reason}`}
                        {u.type === 'CHECK' && `${u.applicantName}: ${criteria[u.criterion]?.title || u.criterion} — ${(checks.find(({ c }) => c.id === u.checkId) || {}).c?.statusLabel || u.status}`}
                        {u.type === 'RULE' && u.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <InfoRows rows={[
                  ['Application status', [data.application.statusLabel, data.application.subStatusLabel].filter(Boolean).join(' · ')],
                  ['Response due', data.application.responseDeadline ? fmt(data.application.responseDeadline) : ''],
                  ['Waitlist position (rank)', data.application.waitlistRank ? String(data.application.waitlistRank) : ''],
                  ['Declines when the selection window ends', data.application.scheduledDeclineAt ? fmt(data.application.scheduledDeclineAt) : ''],
                  ['Offer accepted', data.application.offerAcceptedAt ? fmt(data.application.offerAcceptedAt) : ''],
                  ['Decision', screening?.decision ? `${screening.decision.by} · ${fmt(screening.decision.at)} — ${screening.decision.reason}` : ''],
                ]} />
              </div>
            </div>
          </ModalSection>
        </>
      )}

      {deciding && data && (
        <DecisionModal application={data.application} decision={deciding} busy={busy} onCancel={() => setDeciding(null)}
          onSubmit={(body) => onAction(() => apiDecideApplication(applicationId, body)).then((ok) => ok && setDeciding(null))} />
      )}
      {lifecycleAction && data && (
        <ReasonModal busy={busy} onCancel={() => setLifecycleAction(null)}
          {...({
            WITHDRAW_OFFER: { title: `Withdraw the approval offer on ${data.application.applicationNumber}?`, actionLabel: 'Withdraw offer', danger: true,
              intro: 'The application closes and the next waitlisted applicant on this unit receives the offer.' },
            PROCEED: { title: 'Proceed without the expired co-applicant?', actionLabel: 'Proceed', confirmLabel: 'I confirm the household proceeds without the expired co-applicant.',
              intro: 'They are excluded from further screening and lease processing (their history is kept); the co-applicant share is redistributed among the remaining co-applicants.' },
            CLOSE: { title: `Close application ${data.application.applicationNumber}?`, actionLabel: 'Close application', danger: true,
              intro: 'Screening closes, no household score is produced and the application cannot be approved.' },
          }[lifecycleAction])}
          onSubmit={({ reason, confirmed }) => onAction(() => (lifecycleAction === 'WITHDRAW_OFFER'
            ? apiWithdrawOffer(applicationId, reason)
            : apiCoApplicantExpiry(applicationId, { action: lifecycleAction, reason, confirmed })))
            .then((ok) => ok && setLifecycleAction(null))} />
      )}
      {preview && (
        <DocumentPreview applicationId={applicationId} applicantId={preview.applicantId} document={preview.doc}
          onClose={() => setPreview(null)} />
      )}
    </Drawer>
  );
}
