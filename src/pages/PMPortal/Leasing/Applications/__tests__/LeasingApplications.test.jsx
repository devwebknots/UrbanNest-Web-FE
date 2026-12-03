// Leasing → Applications — portfolio, unit grid, View Application drawer and
// Processing Details drawer (Jest + RTL; every API module mocked, labels from
// mocked UN Reference hooks).
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import PortfolioApplications from '../PortfolioApplications';
import UnitApplications from '../UnitApplications';
import ApplicationDrawer from '../ApplicationDrawer';
import ProcessingDetailsDrawer from '../ProcessingDetailsDrawer';
import * as api from '../applicationsApi';
import * as scr from '../../../Approvals/screeningApi';

jest.mock('../applicationsApi');
jest.mock('../../../Approvals/screeningApi');
jest.mock('../../../../ApplicationIntake/applicationIntakeApi', () => ({
  apiDownloadDocument: jest.fn(() => Promise.resolve(new Blob(['x'], { type: 'application/pdf' }))),
}));
jest.mock('../../../../ApplicationIntake/useIntakeReferences', () => ({
  useIntakeReferences: () => ({
    loading: false, error: null, dropdown: () => [], rules: { primaryApplicantType: 'PRIMARY' },
    optionLabel: (t, c) => c || '', statusDescription: () => '',
    statusLabel: (t, c) => ({ APPLICANT_TYPE: { PRIMARY: 'Primary Applicant', CO_APPLICANT: 'Co-Applicant' } }[t] || {})[c] || c,
  }),
}));
const mockScrRefs = {
  references: { CHECK_PROGRESS: [{ code: 'FINISHED', label: 'Finished' }, { code: 'ONGOING', label: 'Ongoing' }, { code: 'NOT_STARTED', label: 'Yet to Start' }] },
  decisions: [{ code: 'APPROVED', label: 'Approved' }, { code: 'DECLINED', label: 'Declined' }],
};
jest.mock('../../../../UNAdminPortal/Configurations/Screening/screeningReferences', () => ({
  useScreeningReferences: () => mockScrRefs,
  makeLabeler: (d) => (t, c) => ((d.references[t] || []).find((r) => r.code === c) || {}).label || c,
}));

beforeAll(() => { global.URL.createObjectURL = jest.fn(() => 'blob:x'); global.URL.revokeObjectURL = jest.fn(); });
afterEach(() => jest.clearAllMocks());

// ── fixtures ────────────────────────────────────────────────────────────────
const PORTFOLIO = [
  { propertyId: 1, propertyName: 'Property A', address: '1 Main St', applicationsReceived: 4, activeApplications: 3,
    units: [{ unitId: 11, unitNumber: 'A1', unitTypeLabel: '2 Bedroom', photoUrl: 'https://img/a1.jpg', applicationsReceived: 4, activeApplications: 3 },
      { unitId: 12, unitNumber: 'A2', unitTypeLabel: '', photoUrl: null, applicationsReceived: 0, activeApplications: 0 }] },
  { propertyId: 2, propertyName: 'Property C', address: '', applicationsReceived: 1, activeApplications: 0,
    units: [{ unitId: 21, unitNumber: 'C1', unitTypeLabel: 'Studio', photoUrl: 'https://img/c1.jpg', applicationsReceived: 1, activeApplications: 0 }] },
];
const app = (n, over = {}) => ({
  id: `app-${n}`, applicationNumber: `A1-${n}`, status: 'SUBMITTED', statusLabel: 'Submitted', countryCode: 'US',
  sourceChannel: 'MARKETPLACE', sourceLabel: 'Marketplace', submittedAt: `2026-11-0${n}T10:00:00Z`,
  listingSummary: { listingId: 5, unitId: 11, propertyId: 1, propertyName: 'Property A', unitNumber: 'A1' },
  primaryApplicantId: `p${n}`, primaryApplicantName: `Applicant ${n}`, primaryApplicantStatusLabel: 'Submitted', coApplicants: [], ...over,
});
const UNIT_APPS = [
  app(1),
  app(2, { sourceChannel: 'PM_WEBSITE', sourceLabel: 'PM Website', coApplicants: [{ id: 'c2', fullName: 'Applicant Three', applicantStatusLabel: 'In Progress' }] }),
  app(3, { sourceChannel: 'PM_DIRECT_LINK', sourceLabel: 'Direct PM Link', primaryApplicantNumber: 'A1-3-01',
    coApplicants: [{ id: 'c3a', applicantNumber: 'A1-3-02', fullName: 'Applicant Five' }, { id: 'c3b', applicantNumber: 'A1-3-03', fullName: 'Applicant Six' }] }),
];
const SCREEN_LISTINGS = [{ id: 5, eligibleApplications: 1, applications: [
  { id: 'app-1', eligible: true, screening: null },
  { id: 'app-2', eligible: true, rank: 1, screening: { status: 'COMPLETED', statusLabel: 'Completed', applicationScore: 82, requiresPmReview: false, unresolvedCount: 0 } },
  { id: 'app-3', eligible: true, screening: { status: 'IN_PROGRESS', statusLabel: 'In Progress', applicationScore: null, requiresPmReview: true, unresolvedCount: 2 } },
] }];

// ── Screen 1 ────────────────────────────────────────────────────────────────
test('portfolio default: only properties / units with active applications; card shows tag and totals', async () => {
  api.apiApplicationsPortfolio.mockResolvedValue(PORTFOLIO);
  const onOpenUnit = jest.fn();
  render(<PortfolioApplications onOpenUnit={onOpenUnit} />);
  const a1 = await screen.findByTestId('unit-11');
  expect(within(a1).getByText('Multiple (03)')).toBeInTheDocument();
  expect(within(a1).getByText('2 Bedroom')).toBeInTheDocument();
  expect(screen.getByTestId('unit-received-11')).toHaveTextContent('04Received');
  expect(screen.queryByTestId('unit-12')).not.toBeInTheDocument();        // no active applications
  expect(screen.queryByTestId('property-2')).not.toBeInTheDocument();     // property without active applications
  fireEvent.click(a1);
  expect(onOpenUnit).toHaveBeenCalledWith(expect.objectContaining({ propertyId: 1 }), PORTFOLIO[0].units[0]);
});

test('portfolio filters: selecting a property / unit without active applications says so', async () => {
  api.apiApplicationsPortfolio.mockResolvedValue(PORTFOLIO);
  render(<PortfolioApplications onOpenUnit={() => {}} />);
  await screen.findByTestId('unit-11');
  fireEvent.click(screen.getByRole('button', { name: 'Filter by properties' }));
  fireEvent.click(screen.getByRole('option', { name: 'Property C' }));
  expect(await screen.findByTestId('property-none-2')).toHaveTextContent('No Active Applications');
  expect(screen.queryByTestId('property-1')).not.toBeInTheDocument();      // only the selection is shown
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));           // menu stays open for multi-select
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Filter by units' }));
  fireEvent.click(screen.getByRole('option', { name: 'Unit A2' }));
  expect(await screen.findByTestId('unit-none-12')).toHaveTextContent('No Active Applications');
  expect(screen.queryByTestId('unit-11')).not.toBeInTheDocument();
});

// ── Screen 2 ────────────────────────────────────────────────────────────────
function renderUnit() {
  api.apiUnitApplications.mockResolvedValue(UNIT_APPS);
  api.apiApplicationsPortfolio.mockResolvedValue(PORTFOLIO);
  api.apiPMInvitations.mockResolvedValue([]);
  scr.apiScreeningListings.mockResolvedValue(SCREEN_LISTINGS);
  return render(<UnitApplications unitId="11" />);
}

test('unit grid: three applications grouped, six applicant rows, sources and screening statuses', async () => {
  renderUnit();
  await screen.findByTestId('group-app-1');
  expect(screen.getByTestId('unit-total')).toHaveTextContent('3');
  ['app-1', 'app-2', 'app-3'].forEach((id) => expect(screen.getByTestId(`group-${id}`)).toBeInTheDocument());
  expect(within(screen.getByTestId('group-app-3')).getAllByRole('row')).toHaveLength(3);
  expect(screen.getAllByText('Co-Applicant')).toHaveLength(3);
  expect(screen.getByTestId('applicant-number-p3')).toHaveTextContent('A1-3-01');      // permanent applicant ID
  expect(screen.getByTestId('applicant-number-c3b')).toHaveTextContent('A1-3-03');
  ['Marketplace', 'PM Website', 'Direct PM Link'].forEach((s) => expect(screen.getAllByText(s).length).toBeGreaterThan(0));
  await waitFor(() => expect(screen.getByTestId('screening-app-1')).toHaveTextContent('Yet to Start'));
  expect(screen.getByTestId('screening-app-2')).toHaveTextContent('Score 82 · Rank 1');
  expect(screen.getByTestId('screening-app-3')).toHaveTextContent('In Progress');
  expect(screen.getByTestId('screening-app-3')).not.toHaveTextContent('Score');   // no partial score
});

test('searching for a co-applicant keeps the whole application group', async () => {
  renderUnit();
  await screen.findByTestId('group-app-1');
  fireEvent.change(screen.getByLabelText('Search applications'), { target: { value: 'applicant six' } });
  expect(screen.queryByTestId('group-app-1')).not.toBeInTheDocument();
  expect(within(screen.getByTestId('group-app-3')).getAllByRole('row')).toHaveLength(3);
});

// ── View Application drawer ─────────────────────────────────────────────────
const applicant = (id, role, name, docs = []) => ({
  id, role, statusLabel: 'Submitted', legalFirstName: name, legalLastName: '', email: `${id}@x.test`, consents: { PRIVACY_CONSENT: 'GRANTED' },
  rentalHistory: [], employment: { additionalIncome: [] }, documents: docs,
});
const detail = (applicants) => ({ ...app(2), applicants, dependents: [], occupantCount: applicants.length, propertyRequirements: {} });

test('single-applicant application: no tabs, details and documents shown', async () => {
  api.apiReceivedApplication.mockResolvedValue(detail([applicant('p1', 'PRIMARY', 'Solo', [{ id: 'd1', fileName: 'id.pdf', documentType: 'ID' }])]));
  render(<ApplicationDrawer applicationId="app-2" onClose={() => {}} />);
  await screen.findByTestId('applicant-details-p1');
  expect(screen.queryByTestId('applicant-tabs')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View id.pdf' })).toBeInTheDocument();
});

test('multi-applicant application: one tab per applicant, documents only under their own applicant', async () => {
  api.apiReceivedApplication.mockResolvedValue(detail([
    applicant('p1', 'PRIMARY', 'Prim', [{ id: 'd1', fileName: 'primary-id.pdf' }]),
    applicant('c1', 'CO_APPLICANT', 'CoOne', [{ id: 'd2', fileName: 'co1-payslip.pdf' }]),
    applicant('c2', 'CO_APPLICANT', 'CoTwo'),
  ]));
  render(<ApplicationDrawer applicationId="app-2" onClose={() => {}} />);
  const tabs = await screen.findByTestId('applicant-tabs');
  ['Primary Applicant', 'Co-Applicant 1', 'Co-Applicant 2'].forEach((t) => expect(within(tabs).getByText(t)).toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'View primary-id.pdf' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'View co1-payslip.pdf' })).not.toBeInTheDocument();
  fireEvent.click(within(tabs).getByText('Co-Applicant 1'));
  expect(await screen.findByRole('button', { name: 'View co1-payslip.pdf' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'View primary-id.pdf' })).not.toBeInTheDocument();
});

// ── Processing Details drawer ───────────────────────────────────────────────
const chk = (over) => ({
  id: 'k1', criterion: 'credit_criteria', methodLabel: 'Manual Verification', provider: '', status: 'PENDING_REVIEW',
  statusLabel: 'Pending Manual Review', statusDescription: '', required: true, gate: false, result: {}, outcome: null,
  effectiveOutcome: null, effectiveOutcomeLabel: '', evidence: [], resolved: false, progress: 'NOT_STARTED',
  progressLabel: 'Yet to Start', canVerify: true, canDisposition: true, ...over,
});
const ws = (over = {}) => ({
  application: { id: 'app-3', applicationNumber: 'A1-3', statusLabel: 'Submitted' },
  listing: { propertyName: 'Property A', unitNumber: 'A1' }, eligibleReason: null, canDecide: true, canInitiate: false,
  rank: null, ranking: [], dispositionOutcomes: [],
  criteria: { credit_criteria: { title: 'Credit', inputs: [], scenarioRows: [] }, identity_verification: { title: 'Identity', inputs: [], scenarioRows: [] } },
  screening: { status: 'IN_PROGRESS', statusLabel: 'In Progress', initiatedAt: '2026-11-29T10:00:00Z', applicationScore: null,
    requiresPmReview: false, decision: null, summary: { unresolved: [{ type: 'CHECK', checkId: 'k2', criterion: 'identity_verification', applicantName: 'Prim' }], criteria: {}, gateFlags: [] } },
  applicants: [{ id: 'p1', name: 'Prim', type: 'PRIMARY', typeLabel: 'Primary Applicant', statusLabel: 'Submitted', documents: [], notStartedCriteria: [], checks: [
    chk({ id: 'k1', progress: 'FINISHED', progressLabel: 'Finished', resolved: true, effectiveOutcome: 'MEETS_CRITERIA', effectiveOutcomeLabel: 'Meets Criteria', canDisposition: false }),
    chk({ id: 'k2', criterion: 'identity_verification', provider: 'IDVendor', status: 'PROVIDER_NOT_CONFIGURED', statusLabel: 'Provider Not Integrated',
      statusDescription: 'Not integrated; the check stays unresolved.', progress: 'ONGOING', progressLabel: 'Ongoing', canVerify: false }),
  ] }, { id: 'c1', name: 'CoOne', type: 'CO_APPLICANT', typeLabel: 'Co-Applicant', statusLabel: 'In Progress', documents: [], checks: [], notStartedCriteria: ['credit_criteria'], outstandingReason: 'Has not submitted yet.' }],
  ...over,
});

test('processing details: stages from the API, unintegrated provider is ongoing (not failed), no partial score', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws());
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  await screen.findByTestId('progress-FINISHED');
  expect(screen.getByTestId('progress-FINISHED')).toHaveTextContent('1');
  expect(screen.getByTestId('progress-ONGOING')).toHaveTextContent('1');
  expect(screen.getByTestId('progress-NOT_STARTED')).toHaveTextContent('1');            // co-applicant's credit check
  const idRow = screen.getByTestId('check-p1-identity_verification');
  expect(idRow).toHaveTextContent('Provider Not Integrated');
  expect(idRow).toHaveTextContent('Ongoing');
  expect(idRow).not.toHaveTextContent(/fail/i);
  fireEvent.click(within(screen.getByTestId('screening-applicant-tabs')).getByText('Co-Applicant 1'));
  expect(await screen.findByTestId('pending-c1-credit_criteria')).toHaveTextContent('Yet to Start');
  expect(screen.getByTestId('score-pending')).toBeInTheDocument();
  expect(screen.queryByTestId('final-score')).not.toBeInTheDocument();
});

test('processing details: final score shown only when the backend has one', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws({ screening: { ...ws().screening, status: 'COMPLETED', statusLabel: 'Completed',
    applicationScore: 82, summary: { unresolved: [], gateFlags: [], criteria: { credit_criteria: { weightage: 100, value: 82 } } } }, rank: 1, ranking: [{}, {}] }));
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  expect(await screen.findByTestId('final-score')).toHaveTextContent('82 / 100');
  expect(screen.queryByTestId('score-pending')).not.toBeInTheDocument();
});

test('decision goes through the existing endpoint with a required reason (nothing automatic)', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws());
  scr.apiDecideApplication.mockResolvedValue(ws({ canDecide: false }));
  window.confirm = jest.fn(() => true);
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  await screen.findByTestId('progress-FINISHED');
  expect(scr.apiDecideApplication).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Declined/ }));
  const submit = await screen.findByRole('button', { name: /Record decision — Declined/ });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Decision reason (required)'), { target: { value: 'Income not verified' } });
  fireEvent.click(submit);
  await waitFor(() => expect(scr.apiDecideApplication).toHaveBeenCalledWith('app-3', { decision: 'DECLINED', reason: 'Income not verified' }));
});

test('processing details: one tab per applicant, each showing only that applicant\'s checks', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws());
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  const tabs = await screen.findByTestId('screening-applicant-tabs');
  ['Primary Applicant', 'Co-Applicant 1'].forEach((t) => expect(within(tabs).getByText(t)).toBeInTheDocument());
  expect(screen.getByTestId('screening-applicant-p1')).toBeInTheDocument();
  expect(screen.getByTestId('check-p1-credit_criteria')).toBeInTheDocument();
  expect(screen.queryByTestId('pending-c1-credit_criteria')).not.toBeInTheDocument();
  fireEvent.click(within(tabs).getByText('Co-Applicant 1'));
  expect(await screen.findByTestId('screening-applicant-c1')).toHaveTextContent('Has not submitted yet.');
  expect(screen.queryByTestId('check-p1-credit_criteria')).not.toBeInTheDocument();
  expect(screen.getByTestId('progress-NOT_STARTED')).toHaveTextContent('1');      // state counts stay application-wide
});

test('processing details: single-applicant application shows no applicant tabs', async () => {
  const one = ws();
  scr.apiScreeningWorkspace.mockResolvedValue({ ...one, applicants: [one.applicants[0]] });
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  await screen.findByTestId('screening-applicant-p1');
  expect(screen.queryByTestId('screening-applicant-tabs')).not.toBeInTheDocument();
});

// ── Application lifecycle (Dec 2026) ────────────────────────────────────────
test('lifecycle: approve is disabled while the unit already has an offer; withdraw offer needs a reason', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws({
    canDecide: true, canApprove: false, approveBlockedReason: 'Application A1-9 already holds the approval offer for this unit.',
    canWithdrawOffer: true, application: { id: 'app-3', applicationNumber: 'A1-3', statusLabel: 'Decision', subStatusLabel: 'Awaiting applicant response' },
  }));
  scr.apiWithdrawOffer.mockResolvedValue(ws({ canDecide: false }));
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  const approve = await screen.findByRole('button', { name: /Approved/ });
  expect(approve).toBeDisabled();
  expect(approve).toHaveAttribute('title', 'Application A1-9 already holds the approval offer for this unit.');
  fireEvent.click(screen.getByRole('button', { name: /Withdraw offer/ }));
  const confirm = (await screen.findAllByRole('button', { name: 'Withdraw offer' })).pop();
  expect(confirm).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'Documents did not match' } });
  fireEvent.click(confirm);
  await waitFor(() => expect(scr.apiWithdrawOffer).toHaveBeenCalledWith('app-3', 'Documents did not match'));
});

test('lifecycle: decisions hidden with the backend reason until screening is complete', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws({ canDecide: false, decisionBlockedReason: 'Screening is not complete yet.' }));
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  expect(await screen.findByTestId('decision-blocked')).toHaveTextContent('Screening is not complete yet.');
  expect(screen.queryByRole('button', { name: /Approved/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Declined/ })).not.toBeInTheDocument();
});

test('lifecycle: additional info request goes to the request endpoint and its history shows on the check', async () => {
  const base = ws();
  const withReq = ws({ applicants: [{ ...base.applicants[0], checks: [
    chk({ id: 'k1', canRequestInfo: true, statusLabel: 'Additional Info Requested', infoRequests: [{ id: 'r1', status: 'OPEN', statusLabel: 'Awaiting Response',
      requestText: 'Upload two payslips', issuedAt: '2026-12-01T10:00:00Z', deadline: '2026-12-04T10:00:00Z', responseDocuments: [] }] }),
  ] }] });
  scr.apiScreeningWorkspace.mockResolvedValue(ws({ applicants: [{ ...base.applicants[0], checks: [chk({ id: 'k1', canRequestInfo: true })] }] }));
  scr.apiRequestInfo.mockResolvedValue(withReq);
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Additional info request' }));
  const form = screen.getByRole('form', { name: 'Additional info request' });
  fireEvent.change(within(form).getByLabelText('Reason / comments'), { target: { value: 'Upload two payslips' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Additional info request' }));
  await waitFor(() => expect(scr.apiRequestInfo).toHaveBeenCalledWith('k1', 'Upload two payslips'));
  expect(await screen.findByTestId('info-request-r1')).toHaveTextContent('Upload two payslips');
});

test('lifecycle: co-applicant expired — proceed needs reason and explicit confirmation', async () => {
  scr.apiScreeningWorkspace.mockResolvedValue(ws({ canDecide: false, coApplicantExpiryAction: true,
    application: { id: 'app-3', applicationNumber: 'A1-3', statusLabel: 'Screening', subStatusLabel: 'Co-applicant expired — action required',
      subStatusDescription: 'A co-applicant did not respond in time.' } }));
  scr.apiCoApplicantExpiry.mockResolvedValue(ws());
  render(<ProcessingDetailsDrawer applicationId="app-3" onClose={() => {}} />);
  const banner = await screen.findByTestId('co-applicant-expiry-action');
  expect(within(banner).getByRole('button', { name: 'Close application' })).toBeInTheDocument();
  fireEvent.click(within(banner).getByRole('button', { name: 'Proceed without expired co-applicant' }));
  fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'Two earners suffice' } });
  const proceed = screen.getByRole('button', { name: 'Proceed' });
  expect(proceed).toBeDisabled();                                    // explicit confirmation still missing
  fireEvent.click(screen.getByRole('checkbox', { name: /I confirm the household proceeds/ }));
  fireEvent.click(proceed);
  await waitFor(() => expect(scr.apiCoApplicantExpiry).toHaveBeenCalledWith('app-3',
    { action: 'PROCEED', reason: 'Two earners suffice', confirmed: true }));
});
