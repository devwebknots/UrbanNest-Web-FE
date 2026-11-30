// src/pages/ApplicationIntake/InviteApplication.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// PM Direct Application Link — the PM-side "Invite Application" action, used
// by the PM Portal and Landlord property / unit pages.
//
// Placement is decided by the backend (GET pm-invitations/eligibility/), never
// re-derived here:
//   placement PROPERTY (exactly one unit)  → <InviteApplicationButton level="PROPERTY" />
//   placement UNIT     (several units)     → <InviteApplicationButton level="UNIT" unitId=… />
// A button only renders where its level matches, so the property-level and
// unit-level actions are never shown together. Units without an active
// rental listing get no button. Without permission (LEASING) nothing shows;
// without the Leasing service the button is disabled with the reason.
//
// The modal is the Design System v2 Modal + FormField (the standard pop-up
// and form pieces): Property and Unit read-only, email required, name
// optional. Success is shown only after the server confirms the invitation
// was created AND the email was sent.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useState } from 'react';
import { FIELD2, FormField, Modal, ReadField } from '../../components/ui';
import { OP2, SP2, UI2 } from '../../constants';
import * as api from './applicationIntakeApi';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');

export function useInviteEligibility(propertyId) {
  const [eligibility, setEligibility] = useState(null);
  const load = useCallback(() => {
    if (!propertyId) return;
    api.apiGetPMInviteEligibility(propertyId)
      .then(setEligibility)
      .catch(() => setEligibility({ canInvite: false }));   // no action rather than a broken one
  }, [propertyId]);
  useEffect(() => { load(); }, [load]);
  return eligibility;
}

function InviteApplicationModal({ propertyName, unit, onClose }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [existing, setExisting] = useState(null);   // an open invitation for this email + unit
  const [sent, setSent] = useState(null);           // the server-confirmed invitation

  const send = async () => {
    setError(''); setFieldError(''); setExisting(null);
    if (!email.trim()) { setFieldError("Enter the prospective tenant's email address."); return; }
    setBusy(true);
    try {
      setSent(await api.apiCreatePMInvitation({ unitId: unit.unitId, email: email.trim(), name: name.trim() }));
    } catch (e) {
      if (e.body?.code === 'already_invited' && e.body.invitation) setExisting(e.body.invitation);
      if (e.body?.errors?.email) setFieldError(e.body.errors.email);
      else setError(e.status ? e.message : "Couldn't reach UrbanNest — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true); setError('');
    try {
      setSent(await api.apiResendPMInvitation(existing.id));
      setExisting(null);
    } catch (e) {
      setError(e.status ? e.message : "Couldn't reach UrbanNest — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const footer = sent ? (
    <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={onClose}>Done</button>
  ) : (
    <>
      <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose} disabled={busy}>Cancel</button>
      {existing ? (
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(busy ? { opacity: OP2.muted } : {}) }}
          onClick={resend} disabled={busy}>{busy ? 'Resending…' : 'Resend Invitation'}</button>
      ) : (
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(busy ? { opacity: OP2.muted } : {}) }}
          onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send Invitation'}</button>
      )}
    </>
  );

  return (
    <Modal
      title="Invite Application"
      subtitle={sent ? undefined : 'Email a secure link so a prospective tenant can apply for this unit.'}
      size="sm" media={false} onClose={onClose} footer={footer} note={error || undefined}
    >
      {sent ? (
        <div style={UI2.stack(SP2.sm)}>
          <p style={{ ...UI2.text.body, margin: 0 }}>
            Invitation sent to <strong>{sent.email}</strong> for {sent.propertyName} · Unit {sent.unitNumber}.
          </p>
          <p style={{ ...UI2.text.meta, margin: 0 }}>The link expires on {fmtDate(sent.expiresAt)}. You can follow it under Rental Applications.</p>
        </div>
      ) : (
        <div style={FIELD2.grid}>
          <FormField label="Property"><ReadField value={propertyName} /></FormField>
          <FormField label="Unit"><ReadField value={unit.unitNumber ? `Unit ${unit.unitNumber}` : ''} /></FormField>
          <FormField label="Prospective Tenant's Email Address *" full>
            <input
              className="un2-focus-ring" type="email" autoFocus value={email} disabled={busy}
              onChange={(e) => { setEmail(e.target.value); setFieldError(''); setExisting(null); }}
              placeholder="name@example.com" aria-required="true"
              style={{ ...FIELD2.input, ...(fieldError ? FIELD2.invalid : {}) }}
            />
            {fieldError && <span style={FIELD2.error}>{fieldError}</span>}
          </FormField>
          <FormField label="Prospective Tenant's Name (optional)" full>
            <input className="un2-focus-ring" value={name} disabled={busy} onChange={(e) => setName(e.target.value)}
              placeholder="Full name" style={FIELD2.input} />
          </FormField>
        </div>
      )}
    </Modal>
  );
}

export default function InviteApplicationButton({ eligibility, level, unitId, style, label = 'Invite Application' }) {
  const [open, setOpen] = useState(false);
  if (!eligibility?.canInvite || eligibility.placement !== level) return null;
  const unit = level === 'PROPERTY'
    ? eligibility.units?.[0]
    : eligibility.units?.find((u) => String(u.unitId) === String(unitId));
  if (!unit?.eligible) return null;

  const disabled = !eligibility.leasingEnabled;
  // The modal is portaled, but React events still bubble to this button's
  // parents (e.g. a clickable unit row) — stop them here.
  return (
    <span style={{ display: 'inline-flex' }} onClick={(e) => e.stopPropagation()}>
      <button
        type="button" className="un2-btn"
        style={{ ...UI2.btn.brand, ...UI2.btnSm, ...style, ...(disabled ? { opacity: OP2.muted, cursor: 'not-allowed' } : {}) }}
        disabled={disabled}
        title={disabled ? eligibility.leasingMessage : 'Email a prospective tenant a link to apply for this unit'}
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        <i className="ti ti-send" style={UI2.btnIcon} aria-hidden="true" /> {label}
      </button>
      {open && (
        <InviteApplicationModal propertyName={eligibility.propertyName} unit={unit} onClose={() => setOpen(false)} />
      )}
    </span>
  );
}
