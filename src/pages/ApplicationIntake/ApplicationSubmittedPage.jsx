// src/pages/ApplicationIntake/ApplicationSubmittedPage.jsx
//
// Figma screen 5 ("Application Submitted & Underwriting Initiated").
// Real content: application ref, household status, co-applicant list and
// statuses, submitted timestamp (approach doc §7 — Primary Applicant
// Dashboard / Co-Applicant Tracking).
//
// Application lifecycle (Dec 2026): the status shown is the renter's
// persona label + description of the application's sub-status (from the
// API). The applicant's outstanding actions come from `openActions`: the
// approval offer / waitlist invitation (primary applicant: Accept / Decline
// before the deadline) and their own Additional Information Requests (text
// and documents, before the deadline). The former hardcoded "Live
// Underwriting Track" sample (fixed, misleading progress) is removed.

import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import * as api from './applicationIntakeApi';
import { C, F, RADIUS, SHADOW } from './applicationIntakeTokens';
import { ListingAgentCard } from './ApplicationIntakeShell';
import { useIntakeReferences } from './useIntakeReferences';

// Session 55 — status labels and descriptions come from the UN Reference
// tables (statusLabel / statusDescription on the application, or
// useIntakeReferences when only the code is known). Nothing hardcoded.

const fmtWhen = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const card = { background: C.cardBg, border: `1px solid ${C.cardBorder}`, borderRadius: RADIUS.md, padding: 18, marginBottom: 16, boxShadow: SHADOW.card };
const cardTitle = { fontFamily: F.body, fontSize: 13, fontWeight: 800, color: C.textPrimary, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.03em' };
const btn = (primary) => ({ border: primary ? 'none' : `1px solid ${C.cardBorder}`, background: primary ? C.navy : C.white, color: primary ? C.white : C.textPrimary,
  borderRadius: 8, padding: '8px 16px', cursor: 'pointer', fontFamily: F.body, fontSize: 13, fontWeight: 700 });

// Approval offer / waitlist invitation — primary applicant only (the API sends `response` only to them).
function ResponseCard({ applicationId, response, application, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmingDecline, setConfirmingDecline] = useState(false);
  const answer = async (accept) => {
    setBusy(true); setError(null);
    try {
      const call = response.kind === 'OFFER' ? api.apiRespondToOffer : api.apiRespondToWaitlist;
      onUpdated(await call(applicationId, accept));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const offer = response.kind === 'OFFER';
  return (
    <div style={{ ...card, borderColor: C.navy }} data-testid="renter-response-card">
      <div style={cardTitle}>{application?.subStatusLabel}</div>
      <div style={{ fontFamily: F.body, fontSize: 13, color: C.textSecondary, marginBottom: 6 }}>{application?.subStatusDescription}</div>
      {response.deadline && (
        <div style={{ fontFamily: F.body, fontSize: 13, fontWeight: 700, color: C.textPrimary, marginBottom: 12 }}>
          Respond by {fmtWhen(response.deadline)}
        </div>
      )}
      {error && <div role="alert" style={{ color: C.danger, fontSize: 13, marginBottom: 8 }}>{error}</div>}
      {/* Accepting stays one click (the renter can still withdraw); declining closes the application, so it is confirmed. */}
      {confirmingDecline ? (
        <>
          <div style={{ fontFamily: F.body, fontSize: 13, color: C.textPrimary, marginBottom: 12 }}>
            {offer ? 'Declining the approval offer' : 'Declining the waitlist invitation'} closes this application. This cannot be undone.
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" style={{ ...btn(true), background: C.danger }} disabled={busy} onClick={() => answer(false)}>Confirm decline</button>
            <button type="button" style={btn(false)} disabled={busy} onClick={() => setConfirmingDecline(false)}>{offer ? 'Keep offer' : 'Keep invitation'}</button>
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" style={btn(true)} disabled={busy} onClick={() => answer(true)}>{offer ? 'Accept offer' : 'Accept waitlist'}</button>
          <button type="button" style={btn(false)} disabled={busy} onClick={() => setConfirmingDecline(true)}>{offer ? 'Decline offer' : 'Decline waitlist'}</button>
        </div>
      )}
    </div>
  );
}

// Withdraw — primary applicant only, while the application is open (the API sends `canWithdraw`).
// Two-step: withdrawal ends the application for the whole household and cannot be undone.
function WithdrawCard({ applicationId, onUpdated }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const withdraw = async () => {
    setBusy(true); setError(null);
    try {
      onUpdated(await api.apiWithdrawApplication(applicationId));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={card} data-testid="renter-withdraw-card">
      <div style={cardTitle}>Withdraw application</div>
      {confirming ? (
        <>
          <div style={{ fontFamily: F.body, fontSize: 13, color: C.textPrimary, marginBottom: 12 }}>
            Withdrawing ends this application for your whole household. This cannot be undone.
          </div>
          {error && <div role="alert" style={{ color: C.danger, fontSize: 13, marginBottom: 8 }}>{error}</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" style={{ ...btn(true), background: C.danger }} disabled={busy} onClick={withdraw}>Confirm withdrawal</button>
            <button type="button" style={btn(false)} disabled={busy} onClick={() => setConfirming(false)}>Keep application</button>
          </div>
        </>
      ) : (
        <button type="button" style={btn(false)} onClick={() => setConfirming(true)}>Withdraw application</button>
      )}
    </div>
  );
}

// One Additional Information Request: what is needed, the deadline, and the response form.
function InfoRequestItem({ applicationId, request, onUpdated }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const send = async () => {
    setBusy(true); setError(null);
    try {
      onUpdated(await api.apiRespondToInfoRequest(applicationId, request.id, text.trim(), files));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ padding: '12px 0', borderTop: `1px dashed ${C.cardBorder}` }} data-testid={`renter-info-request-${request.id}`}>
      <div style={{ fontFamily: F.body, fontSize: 13.5, fontWeight: 700, color: C.textPrimary }}>{request.checkName} · {request.statusLabel}</div>
      <div style={{ fontFamily: F.body, fontSize: 13, color: C.textPrimary, margin: '6px 0' }}>{request.requestText}</div>
      <div style={{ fontFamily: F.body, fontSize: 12.5, color: C.textSecondary }}>
        {request.respondedAt ? `Responded ${fmtWhen(request.respondedAt)}` : `Respond by ${fmtWhen(request.deadline)}`}
      </div>
      {request.respondedAt && request.responseText && (
        <div style={{ fontFamily: F.body, fontSize: 13, color: C.textPrimary, marginTop: 6, whiteSpace: 'pre-wrap' }} data-testid={`renter-info-response-${request.id}`}>
          Your response: {request.responseText}
        </div>
      )}
      {request.canRespond && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <textarea aria-label={`Response for ${request.checkName}`} value={text} onChange={(e) => setText(e.target.value)}
            style={{ minHeight: 70, borderRadius: 8, border: `1px solid ${C.cardBorder}`, padding: 10, fontFamily: F.body, fontSize: 13 }} />
          <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" aria-label={`Supporting documents for ${request.checkName}`}
            onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          {error && <div role="alert" style={{ color: C.danger, fontSize: 13 }}>{error}</div>}
          <div><button type="button" style={btn(true)} disabled={busy || (!text.trim() && files.length === 0)} onClick={send}>Send response</button></div>
        </div>
      )}
    </div>
  );
}

export default function ApplicationSubmittedPage() {
  const { applicationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [application, setApplication] = useState(location.state?.application || null);
  const refs = useIntakeReferences(location.state?.application?.countryCode);
  const [applicant, setApplicant] = useState(location.state?.applicant || null);
  const [listingSummaryState] = useState(location.state?.listingSummary || null);
  const [loading, setLoading] = useState(!location.state?.application);
  const [openActions, setOpenActions] = useState(null);

  // Any envelope response (GET or an action) refreshes the page state.
  const applyEnvelope = (data) => {
    if (!data) return;
    if (data.household_application) setApplication(data.household_application);
    if (data.applicant) setApplicant(data.applicant);
    setOpenActions(data.openActions || null);
  };

  useEffect(() => {
    if (applicationId === 'draft') { setLoading(false); return; }
    // Always fetched (also when arriving with navigation state) so the status and open actions are current.
    api.apiGetApplication(applicationId)
      .then(applyEnvelope)
      .catch(() => { /* backend not available — fall back to whatever we have */ })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId]);

  if (loading) {
    return <div style={{ padding: 60, textAlign: 'center', fontFamily: F.body, color: C.textSecondary }}>Loading your application status…</div>;
  }

  const status = application?.status;
  const listingSummary = listingSummaryState || application?.listingSummary || null;
  const coApplicants = application?.coApplicants || [];

  return (
    <div style={{ height: '100vh', overflowY: 'auto', background: C.pageBg, fontFamily: F.body }}>
      <div style={{ background: C.navy, color: C.white, padding: '14px 28px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ fontFamily: F.serif, fontSize: 19, fontWeight: 700 }}>UrbanNest</span>
        <span style={{ fontFamily: F.body, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', background: 'rgba(255,255,255,0.12)', padding: '3px 9px', borderRadius: 20 }}>
          Renter Portal
        </span>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '28px 20px 60px' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navyDark})`, color: C.white, borderRadius: RADIUS.lg, padding: 26, marginBottom: 20 }}>
          <div style={{ fontFamily: F.body, fontSize: 10.5, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', background: 'rgba(255,255,255,0.12)', display: 'inline-block', padding: '3px 10px', borderRadius: 20, marginBottom: 12 }}>
            {application?.statusLabel || 'Application Submitted'}
          </div>
          <div style={{ fontFamily: F.serif, fontSize: 26, fontWeight: 700, marginBottom: 8 }}>
            Your application is in.
          </div>
          <div style={{ fontFamily: F.body, fontSize: 13.5, color: 'rgba(255,255,255,0.85)', maxWidth: 560 }}>
            {listingSummary ? `Your section for ${listingSummary.propertyName || 'this listing'} has been received.` : 'Your section of this household application has been received.'}
          </div>
          <div style={{ display: 'flex', gap: 24, marginTop: 18, flexWrap: 'wrap', fontFamily: F.body, fontSize: 12 }}>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 10, textTransform: 'uppercase', fontWeight: 700 }}>Application Ref</div>
              <div style={{ fontWeight: 800 }}>{application?.applicationNumber || 'Pending backend confirmation'}</div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 10, textTransform: 'uppercase', fontWeight: 700 }}>Submitted</div>
              <div style={{ fontWeight: 800 }}>{applicant?.submittedAt ? new Date(applicant.submittedAt).toLocaleString() : '—'}</div>
            </div>
          </div>
        </div>

        {openActions?.response && application?.id && (
          <ResponseCard applicationId={application.id} response={openActions.response} application={application} onUpdated={applyEnvelope} />
        )}
        {(openActions?.infoRequests || []).length > 0 && application?.id && (
          <div style={card} data-testid="renter-info-requests">
            <div style={cardTitle}>Information requested</div>
            {openActions.infoRequests.map((r) => (
              <InfoRequestItem key={r.id} applicationId={application.id} request={r} onUpdated={applyEnvelope} />
            ))}
          </div>
        )}

        <div style={{ background: C.cardBg, border: `1px solid ${C.cardBorder}`, borderRadius: RADIUS.md, padding: 18, marginBottom: 16, boxShadow: SHADOW.card }}>
          <div style={{ fontFamily: F.body, fontSize: 13, fontWeight: 800, color: C.textPrimary, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Household Application Status
          </div>
          <div style={{ fontFamily: F.body, fontSize: 14, fontWeight: 700, color: C.navy, marginBottom: 4 }}>{application?.subStatusLabel || application?.statusLabel || refs.statusLabel('STATUS', status)}</div>
          <div style={{ fontFamily: F.body, fontSize: 12.5, color: C.textSecondary }}>{application?.subStatusDescription || application?.statusDescription || refs.statusDescription('STATUS', status)}</div>

          {coApplicants.length > 0 && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px dashed ${C.cardBorder}` }}>
              <div style={{ fontFamily: F.body, fontSize: 11.5, fontWeight: 700, color: C.textSecondary, marginBottom: 8 }}>Co-Applicant Progress</div>
              {coApplicants.map((c) => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontFamily: F.body, fontSize: 12.5 }}>
                  <span style={{ color: C.textPrimary, fontWeight: 700 }}>{c.fullName}</span>
                  <span style={{ color: C.textSecondary }}>{c.invitationStatus === refs.rules.acceptedInvitationStatus
                    ? (c.applicantStatusLabel || refs.statusLabel('APPLICANT_STATUS', c.applicantStatus))
                    : (c.invitationStatusLabel || refs.statusLabel('INVITATION_STATUS', c.invitationStatus))}</span>
                </div>
              ))}
            </div>
          )}
        </div>


        {openActions?.canWithdraw && application?.id && (
          <WithdrawCard applicationId={application.id} onUpdated={applyEnvelope} />
        )}

        <div style={{ maxWidth: 360 }}>
          <ListingAgentCard listingAgent={listingSummary?.listingAgent} listingKind={listingSummary?.kind} listingId={listingSummary?.listingId} />
        </div>

        <button
          onClick={() => navigate('/marketplace')}
          style={{ marginTop: 20, width: '100%', padding: '13px 0', borderRadius: 8, border: 'none', background: C.navy, color: C.white, fontFamily: F.body, fontSize: 13.5, fontWeight: 700, cursor: 'pointer' }}
        >
          Go to Marketplace
        </button>
      </div>
    </div>
  );
}
