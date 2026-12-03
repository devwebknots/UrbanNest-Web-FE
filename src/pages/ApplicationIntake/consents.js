// src/pages/ApplicationIntake/consents.js
//
// The consent set an applicant gives in Stage 4 (Review, Consent & Submit) —
// type codes match the backend's CONSENT_FIELDS. One shared list so the
// applicant's form and the PM's View Application drawer show the same wording
// (moved out of Stage4_ReviewConsentSubmit.jsx unchanged).

export const CONSENTS = [
  { type: 'ACCURACY_ATTESTATION', label: 'Truth & Accuracy Attestation', text: 'I declare that all statements, disclosures, and uploaded documents provided in this application are true, accurate, and complete.', required: true },
  { type: 'BACKGROUND_SCREENING_AUTH', label: 'Background & Credit Screening Authorization', text: 'I authorize the applicable landlord/property manager to conduct background and credit screening as permitted by law.', required: true },
  { type: 'PRIVACY_CONSENT', label: 'Privacy & Data Processing Consent', text: 'I consent to UrbanNest processing my personal information for the purpose of this rental application.', required: true },
  { type: 'ELECTRONIC_COMMUNICATION_CONSENT', label: 'Electronic Communication Consent', text: 'I agree to receive application-related communications electronically.', required: false },
];
