// src/pages/ApplicationIntake/PMInvitePage.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// PM Direct Application Link — the recipient's side.
//
// /marketplace/application/pm-invite/:token/*  (PMInvitePage)
//   A prospective tenant lands here from the email a PM / Org PM / Landlord
//   sent with "Invite Application". Same "Option B, no automatic login"
//   journey as CoApplicantInvitePage, whose screens/gate this reuses:
//     1. invalid / expired / revoked link   → explain; ask the PM to resend
//     2. signed out                         → sign in, or create an account
//        (email pre-filled + locked) → existing verification → back here
//     3. signed in as someone else          → sign out and continue
//     4. the invited person                 → invitation card → Continue
//        (records OPENED — the preview GET never changes anything, so email
//        scanners / link previews can't open or accept the invitation)
//        → the existing four-stage intake as the PRIMARY applicant. The
//        provider accepts the invitation on the server first (idempotent)
//        and never falls back to local drafts.
//   Unlike a co-applicant, the recipient starts (or reuses) their OWN
//   household application; they never join someone else's.
//
// /marketplace/application/:applicationId/continue/*  (ApplicationContinuePage)
//   Resumes a PM Direct Link draft from the Applications list by id — its
//   listing need not be on the Marketplace, so the apply route can't be used.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import * as api from './applicationIntakeApi';
import { ApplicationIntakeProvider } from './ApplicationIntakeContext';
import { currencySymbol } from './applicationIntakeOptions';
import {
  Centered, InviteFlowGate, bodyStyle, cardStyle, primaryBtn, secondaryBtn, titleStyle,
} from './CoApplicantInvitePage';
import Stage1ApplicantHousehold from './Stage1_ApplicantHousehold';
import Stage2RentalFinancial from './Stage2_RentalFinancial';
import Stage3PropertyDocuments from './Stage3_PropertyDocuments';
import Stage4ReviewConsentSubmit from './Stage4_ReviewConsentSubmit';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');

// The backend's display summary (application_intake.serializers
// .listing_summary) → the fields the intake shell renders.
export function summaryFromBackend(s) {
  if (!s) return null;
  const cur = currencySymbol(s.country || 'US');
  return {
    ...s,
    kind: s.kind || 'listing',
    currency: cur,
    rentLabel: s.monthlyRent != null ? `${cur}${Number(s.monthlyRent).toLocaleString()} / mo` : 'Rent on request',
    monthlyRentRaw: s.monthlyRent ?? null,
  };
}

function IntakeStages() {
  return (
    <Routes>
      <Route index element={<Navigate to="stage-1" replace />} />
      <Route path="stage-1" element={<Stage1ApplicantHousehold />} />
      <Route path="stage-2" element={<Stage2RentalFinancial />} />
      <Route path="stage-3" element={<Stage3PropertyDocuments />} />
      <Route path="stage-4" element={<Stage4ReviewConsentSubmit />} />
    </Routes>
  );
}

function PMInvitationSummary({ preview }) {
  const s = preview.listingSummary || {};
  const inviter = preview.organizationName || preview.inviterName;
  return (
    <div style={bodyStyle}>
      <div><strong>Property:</strong> {s.propertyName}</div>
      {s.unitNumber && <div><strong>Unit:</strong> Unit {s.unitNumber}</div>}
      {s.address && <div><strong>Address:</strong> {s.address}</div>}
      {inviter && <div><strong>Invited by:</strong> {inviter}</div>}
      <div><strong>Your role:</strong> {preview.roleLabel}</div>
      {preview.expiresAt && preview.invitationStatus !== 'ACCEPTED' && (
        <div><strong>Invitation expires:</strong> {fmtDate(preview.expiresAt)}</div>
      )}
    </div>
  );
}

export default function PMInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, authLoading, clearAuth } = useAuth();
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [started, setStarted] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [showCreatePrompt, setShowCreatePrompt] = useState(false);

  const invitePath = `/marketplace/application/pm-invite/${token}`;

  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    api.apiGetPMInvitePreview(token)
      .then((data) => {
        setPreview(data);
        setError(null);
        // Already accepted by this account (refresh, resume, back button):
        // go straight back into the application.
        if (data.acceptedByYou) setStarted(true);
      })
      .catch((e) => setError(
        e.status
          ? (e.message || 'This invitation link is not valid.')
          : "We couldn't reach UrbanNest to check this invitation. Check your connection and reload the page.",
      ))
      .finally(() => setLoading(false));
  }, [token, authLoading, user]);

  if (loading || authLoading) {
    return <Centered><div style={bodyStyle}>Checking your invitation…</div></Centered>;
  }

  // 1. invalid / expired / revoked / unreachable
  if (error || !preview) {
    return (
      <Centered>
        <div style={titleStyle}>This invitation can't be used</div>
        <div style={bodyStyle}>{error || 'This invitation could not be found.'}</div>
        <div style={{ ...bodyStyle, marginTop: 10 }}>If you still want to apply, ask the property manager to send you a new invitation.</div>
      </Centered>
    );
  }

  const invitedEmail = preview.invitedEmail;
  const matches = !!user && (user.email || '').toLowerCase() === (invitedEmail || '').toLowerCase();
  const goSignIn = () => navigate('/', { state: { postLoginRedirect: invitePath, prefillEmail: invitedEmail } });
  const goSignUp = () => navigate('/signup', { state: { postLoginRedirect: invitePath, prefillEmail: invitedEmail, lockEmail: true } });

  // 2. signed out
  if (!user) {
    return (
      <Centered>
        <div style={titleStyle}>You're invited to apply for a rental.</div>
        <PMInvitationSummary preview={preview} />
        <div style={{ ...bodyStyle, marginTop: 14 }}>
          This invitation is for <strong>{invitedEmail}</strong>.{' '}
          {preview.accountExists
            ? 'Sign in with that account to continue.'
            : 'You need an UrbanNest account with that email address to continue.'}
        </div>
        {preview.accountExists ? (
          <button onClick={goSignIn} style={primaryBtn}>Sign in to continue</button>
        ) : (
          <>
            <button onClick={() => setShowCreatePrompt(true)} style={primaryBtn}>Continue</button>
            <button onClick={goSignIn} style={secondaryBtn}>I already have an account</button>
          </>
        )}
        {showCreatePrompt && (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 50 }}>
            <div style={cardStyle}>
              <div style={titleStyle}>Create your UrbanNest account to continue</div>
              <div style={bodyStyle}>
                Create a free account with <strong>{invitedEmail}</strong> and verify it. You'll come straight back to this application afterwards.
              </div>
              <button onClick={goSignUp} style={primaryBtn}>Create account</button>
              <button onClick={() => setShowCreatePrompt(false)} style={secondaryBtn}>Cancel</button>
            </div>
          </div>
        )}
      </Centered>
    );
  }

  // 3. signed in as someone else — never attach the invitation to this account
  if (!matches) {
    return (
      <Centered>
        <div style={titleStyle}>You're signed in with a different account</div>
        <PMInvitationSummary preview={preview} />
        <div style={{ ...bodyStyle, marginTop: 14 }}>
          You're signed in as <strong>{user.email}</strong>, but this invitation is for <strong>{invitedEmail}</strong>.
          Sign in with that email address to start this application.
        </div>
        <button onClick={() => { clearAuth(); }} style={primaryBtn}>
          Sign out and continue as {invitedEmail}
        </button>
      </Centered>
    );
  }

  // 4. the invited person
  if (!started) {
    const handleContinue = async () => {
      setContinuing(true);
      try {
        await api.apiContinuePMInvite(token);
      } catch (e) {
        // Recording OPENED is informational; acceptance re-validates the
        // link, so a failure here never blocks the applicant.
        console.warn('[PMInvite] could not record that the invitation was opened', e);
      }
      setContinuing(false);
      setStarted(true);
    };
    return (
      <Centered>
        <div style={titleStyle}>You're invited to apply for a rental.</div>
        <PMInvitationSummary preview={preview} />
        <div style={{ ...bodyStyle, marginTop: 14 }}>
          You'll complete the standard four-step UrbanNest application. You can save and come back at any time.
        </div>
        <button onClick={handleContinue} disabled={continuing} style={{ ...primaryBtn, opacity: continuing ? 0.7 : 1 }}>
          {continuing ? 'Opening…' : 'Start Application'}
        </button>
      </Centered>
    );
  }

  const summary = summaryFromBackend(preview.listingSummary);
  return (
    <ApplicationIntakeProvider
      kind={summary?.kind}
      listingId={summary?.listingId}
      listingSummary={summary}
      pmInvitationToken={token}
      basePath={invitePath}
    >
      <InviteFlowGate token={token} invitedEmail={invitedEmail} invitePath={invitePath}>
        <IntakeStages />
      </InviteFlowGate>
    </ApplicationIntakeProvider>
  );
}

// Resume a PM Direct Link draft by application id (Applications list).
export function ApplicationContinuePage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);

  const continuePath = `/marketplace/application/${applicationId}/continue`;

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/', { state: { postLoginRedirect: continuePath } });
      return;
    }
    api.apiGetApplication(applicationId)
      .then((data) => setSummary(summaryFromBackend(data?.household_application?.listingSummary) || {}))
      .catch((e) => setError(e.status ? (e.message || 'This application could not be found.')
        : "We couldn't reach UrbanNest. Check your connection and reload the page."));
  }, [applicationId, user, authLoading, navigate, continuePath]);

  if (error) {
    return (
      <Centered>
        <div style={titleStyle}>We couldn't open this application</div>
        <div style={bodyStyle}>{error}</div>
        <button onClick={() => navigate('/marketplace/account/applications')} style={primaryBtn}>Back to my applications</button>
      </Centered>
    );
  }
  if (authLoading || !summary) {
    return <Centered><div style={bodyStyle}>Loading application…</div></Centered>;
  }
  return (
    <ApplicationIntakeProvider
      kind={summary.kind}
      listingId={summary.listingId}
      listingSummary={summary}
      resumeApplicationId={applicationId}
      basePath={continuePath}
    >
      <InviteFlowGate token={applicationId} invitedEmail={user?.email} invitePath={continuePath}>
        <IntakeStages />
      </InviteFlowGate>
    </ApplicationIntakeProvider>
  );
}
