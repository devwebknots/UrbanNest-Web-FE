// src/pages/PMPortal/Leasing/Applications/ApplicationDrawer.jsx
//
// View Application — right-side drawer over the Unit Applications grid.
//
// Data: GET received/<id>/ (existing Application Intake PM endpoint, LEASING
// scope) — the application, every applicant's full submitted record and their
// document list. Labels: UN Reference / UN Dropdown via useIntakeReferences
// (country of the application); consent wording = the intake's own CONSENTS.
//
// Layout:
//   Application & household — application-level facts only (status, source,
//     move-in, occupants, dependents, pets, vehicles). Pets and vehicles are
//     household-level (stored on the primary applicant by the intake design),
//     so they are shown here once and never repeated inside an applicant tab.
//   Applicant(s) — one applicant: shown directly. Primary + co-applicants: one
//     tab per real applicant record (Primary Applicant, Co-Applicant 1, 2, …).
//     Each tab shows ONLY that applicant's personal, address, rental, income,
//     document and consent data; documents preview through DocumentPreview.

import React, { useEffect, useMemo, useState } from 'react';
import { TabBar, ModalSection } from '../../../../components/ui';
import { C2, R2, SP2, SZ2, T2, TONES2, UI2, pad } from '../../../../constants';
import { useIntakeReferences } from '../../../ApplicationIntake/useIntakeReferences';
import { currencySymbol, employmentDurationLabel } from '../../../ApplicationIntake/applicationIntakeOptions';
import { CONSENTS } from '../../../ApplicationIntake/consents';
import Drawer, { InfoRows, StatusEyebrow, DrawerSkeleton } from './Drawer';
import DocumentPreview from './DocumentPreview';
import { apiReceivedApplication } from './applicationsApi';

// Same pieces as the Approvals → Overview detail pop-up (ModalSection · InfoRows · document rows · check rows).
const S = {
  sub:      { ...UI2.text.rowTitle, fontWeight: T2.bodyBold.fontWeight, margin: pad(SP2.md, 0, SP2.xs) },
  entry:    { background: C2.surfaceMuted, borderRadius: R2.md, padding: pad(SP2.xs, SP2.md), marginTop: SP2.sm },
  doc:      { ...UI2.row(SP2.md), padding: pad(SP2.sm, SP2.md), borderRadius: R2.md, background: C2.surfaceMuted },
  docIcon:  { ...UI2.iconBox(SZ2.icon.sm, TONES2.primary) },
  docText:  { flex: 1, minWidth: 0 },
  docName:  { ...UI2.text.rowTitle, ...UI2.truncate },
  docMeta:  { ...UI2.text.meta, ...UI2.truncate },
  eye:      UI2.btn.rowIcon(TONES2.primary),
  check:    (pass) => ({ ...UI2.checkBadge, ...(pass ? {} : { background: C2.errorLight, color: C2.errorDark }) }),
  checkRow: (first) => ({ ...UI2.kvRow(first), justifyContent: 'flex-start', gap: SP2.sm }),
  checkVal: (pass) => ({ marginLeft: 'auto', fontWeight: T2.bodyBold.fontWeight, color: pass ? C2.primaryDark : C2.textSecondary }),
  tabs:     { margin: pad(SP2.lg, 0, SP2.xs) },
  muted:    UI2.emptyInline,
  error:    UI2.errorBanner,
  closeBtn: UI2.btn.soft,
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

function ApplicantDetails({ app, applicant, refs, money, onPreview }) {
  const emp = applicant.employment || {};
  const duration = employmentDurationLabel(emp.employmentStartDate, emp.employmentEndDate);
  const address = [applicant.addressStreet1, applicant.addressStreet2, applicant.addressCity, applicant.addressState, applicant.addressZip]
    .filter(Boolean).join(', ');
  return (
    <div data-testid={`applicant-details-${applicant.id}`}>
      <ModalSection icon="ti-user" title="Personal details">
        <InfoRows rows={[
          ['Applicant #', applicant.applicantNumber],
          ['Legal name', [applicant.legalFirstName, applicant.legalMiddleName, applicant.legalLastName].filter(Boolean).join(' ')],
          ['Role', refs.statusLabel('APPLICANT_TYPE', applicant.role)],
          ['Applicant status', applicant.statusLabel],
          ['Relationship to primary', applicant.relationship],
          ['Date of birth', fmtDate(applicant.dateOfBirth)],
          ['Email', applicant.email],
          ['Phone', applicant.phone],
          ['Current address', address],
          ['Invitation', applicant.role !== refs.rules.primaryApplicantType ? applicant.invitationStatusLabel : ''],
          ['Submitted', fmtDateTime(applicant.submittedAt)],
        ]} />
      </ModalSection>

      <ModalSection icon="ti-home" title="Rental history">
        {applicant.hasNoRentalHistory && <div style={S.muted}>The applicant stated they have no rental history.</div>}
        {!applicant.hasNoRentalHistory && !(applicant.rentalHistory || []).length && <div style={S.muted}>Not provided.</div>}
        {(applicant.rentalHistory || []).map((r) => (
          <div key={r.id} style={S.entry}>
            <InfoRows rows={[
              ['Residence', [r.addressStreet1, r.addressStreet2, r.city, r.state, r.zip].filter(Boolean).join(', ')],
              ['Residence type', r.tenantshipType ? refs.optionLabel('RESIDENCE_TYPE', r.tenantshipType) : ''],
              ['Current residence', r.isCurrent ? 'Yes' : ''],
              ['Period', [fmtDate(r.startDate), r.isCurrent ? 'Present' : fmtDate(r.endDate)].filter(Boolean).join(' – ')],
              ['Monthly rent', r.monthlyRent ? money(r.monthlyRent) : ''],
              ['Landlord', r.landlordName],
              ['Landlord contact', r.landlordContact],
              ['Reason for leaving', r.reasonForLeaving],
            ]} />
          </div>
        ))}
      </ModalSection>

      <ModalSection icon="ti-briefcase" title="Employment & income">
        <InfoRows rows={[
          ['Employment status', emp.status ? refs.optionLabel('EMPLOYMENT_STATUS', emp.status) : ''],
          ['Employer', emp.employerName],
          ['Job title', emp.jobTitle],
          ['Start date', fmtDate(emp.employmentStartDate)],
          ['End date', fmtDate(emp.employmentEndDate)],
          ['Employment duration', duration],
          ['Employer contact', emp.employerContact],
          ['Monthly income', emp.monthlyIncome ? money(emp.monthlyIncome) : ''],
        ]} />
        {(emp.additionalIncome || []).length > 0 && <p style={S.sub}>Additional income</p>}
        {(emp.additionalIncome || []).map((x) => (
          <div key={x.id} style={S.entry}>
            <InfoRows rows={[
              ['Source', refs.optionLabel('ADDITIONAL_INCOME_SOURCE', x.source)],
              ['Amount', x.amount ? money(x.amount) : ''],
              ['Frequency', refs.optionLabel('ADDITIONAL_INCOME_FREQUENCY', x.frequency)],
            ]} />
          </div>
        ))}
      </ModalSection>

      <ModalSection icon="ti-files" title="Documents">
        {!(applicant.documents || []).length && <div style={S.muted}>No documents uploaded.</div>}
        <div style={UI2.stack(SP2.sm)}>
        {(applicant.documents || []).map((d) => (
          <div key={d.id} style={S.doc}>
            <span style={S.docIcon}><i className="ti ti-file-description" aria-hidden="true" /></span>
            <div style={S.docText}>
              <div style={S.docName}>{d.label || refs.optionLabel('DOCUMENT_TYPE', d.documentType)}</div>
              <div style={S.docMeta}>{d.fileName}{d.uploadedAt ? ` · ${fmtDate(d.uploadedAt)}` : ''}</div>
            </div>
            <button type="button" style={S.eye} title="View document" aria-label={`View ${d.fileName}`}
              onClick={() => onPreview(applicant.id, { ...d, documentTypeLabel: refs.optionLabel('DOCUMENT_TYPE', d.documentType) })}>
              <i className="ti ti-eye" aria-hidden="true" />
            </button>
          </div>
        ))}
        </div>
      </ModalSection>

      <ModalSection icon="ti-checklist" title="Consent">
        {CONSENTS.map((c, i) => {
          const granted = (applicant.consents || {})[c.type] === 'GRANTED';
          return (
            <div key={c.type} style={S.checkRow(i === 0)}>
              <span style={S.check(granted)}><i className={`ti ${granted ? 'ti-check' : 'ti-minus'}`} aria-hidden="true" /></span>
              <span style={{ color: C2.textPrimary }}>{c.label}</span>
              <span style={S.checkVal(granted)}>{granted ? 'Granted' : 'Not granted'}</span>
            </div>
          );
        })}
        <div style={{ height: SP2.sm }} />
        <InfoRows rows={[
          ['Typed legal name', applicant.typedLegalName],
          ['Attested', fmtDateTime(applicant.attestedAt)],
          ['Consent version', applicant.consentVersion],
        ]} />
      </ModalSection>
    </div>
  );
}

export default function ApplicationDrawer({ applicationId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(null);
  const [preview, setPreview] = useState(null);
  const refs = useIntakeReferences(data?.countryCode);

  useEffect(() => {
    let alive = true;
    apiReceivedApplication(applicationId)
      .then((d) => { if (alive) { setData(d); setTab(d.applicants?.[0]?.id || null); } })
      .catch((e) => { if (alive) setError(e.status === 404 ? 'This application is not available to you.' : e.message); });
    return () => { alive = false; };
  }, [applicationId]);

  const money = useMemo(() => {
    const sym = currencySymbol(data?.listingSummary?.country || data?.countryCode);
    return (v) => `${sym}${Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  }, [data]);

  const applicants = data?.applicants || [];
  // Tabs: one per real applicant record — "Primary Applicant", then "Co-Applicant 1", "Co-Applicant 2", …
  const tabs = useMemo(() => {
    let co = 0;
    return applicants.map((a) => {
      const role = refs.statusLabel('APPLICANT_TYPE', a.role);
      if (a.role === refs.rules.primaryApplicantType) return { id: a.id, label: role };
      co += 1;
      return { id: a.id, label: `${role} ${co}` };
    });
  }, [applicants, refs]);
  const current = applicants.find((a) => a.id === tab) || applicants[0];
  const req = data?.propertyRequirements || {};

  return (
    <Drawer
      eyebrow={data ? <StatusEyebrow tone={TONES2.primary}>{data.subStatusLabel || data.statusLabel}</StatusEyebrow> : null}
      title={data ? (data.primaryApplicantName || `Application ${data.applicationNumber}`) : 'Application'}
      subtitle={data ? `${data.applicationNumber} · ${data.listingSummary?.propertyName || ''} · Unit ${data.listingSummary?.unitNumber || ''} · ${data.sourceLabel}` : ''}
      ariaLabel="View application"
      onClose={onClose}
      footer={<button type="button" className="un2-btn" style={S.closeBtn} onClick={onClose}>Close</button>}
    >
      {error && <div role="alert" style={S.error}><i className="ti ti-alert-circle" aria-hidden="true" /> {error}</div>}
      {!data && !error && <DrawerSkeleton />}
      {data && (
        <>
          <ModalSection icon="ti-users" title="Application & household">
            <InfoRows rows={[
              ['Application status', [data.statusLabel, data.subStatusLabel].filter(Boolean).join(' · ')],
              ['Source', data.sourceLabel],
              ['Submitted', fmtDateTime(data.submittedAt)],
              ['Desired move-in', fmtDate(data.desiredMoveInDate)],
              ['Monthly rent', data.listingSummary?.monthlyRent ? money(data.listingSummary.monthlyRent) : ''],
              ['Address', data.listingSummary?.address],
              ['Occupants', data.occupantCount],
            ]} />
            {(data.dependents || []).length > 0 && <p style={S.sub}>Dependents</p>}
            {(data.dependents || []).map((d) => (
              <div key={d.id} style={S.entry}>
                <InfoRows rows={[['Name', d.fullName], ['Relationship', d.relationshipLabel || refs.optionLabel('DEPENDENT_RELATIONSHIP', d.relationship)], ['Date of birth', fmtDate(d.dateOfBirth)]]} />
              </div>
            ))}
            {(req.pets || []).length > 0 && <p style={S.sub}>Pets</p>}
            {(req.pets || []).map((p) => (
              <div key={p.id} style={S.entry}><InfoRows rows={[['Type', p.petTypeLabel], ['Breed', p.breed], ['Approximate weight', p.weight]]} /></div>
            ))}
            {(req.vehicles || []).length > 0 && <p style={S.sub}>Vehicles</p>}
            {(req.vehicles || []).map((v) => (
              <div key={v.id} style={S.entry}><InfoRows rows={[['Type', v.vehicleTypeLabel], ['Brand', v.brand]]} /></div>
            ))}
          </ModalSection>

          {applicants.length > 1 && (
            <div style={S.tabs} data-testid="applicant-tabs">
              <TabBar variant="underline" ariaLabel="Applicants" value={current?.id} onChange={setTab} tabs={tabs} />
            </div>
          )}
          {current && (
            <ApplicantDetails key={current.id} app={data} applicant={current} refs={refs} money={money}
              onPreview={(applicantId, doc) => setPreview({ applicantId, doc })} />
          )}
        </>
      )}
      {preview && (
        <DocumentPreview applicationId={applicationId} applicantId={preview.applicantId} document={preview.doc}
          onClose={() => setPreview(null)} />
      )}
    </Drawer>
  );
}
