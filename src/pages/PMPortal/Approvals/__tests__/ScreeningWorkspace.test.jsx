// Application Screening — PM screening workspace and the panel's screening
// controls (Jest + RTL, fetch mocked).
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import ScreeningWorkspace from '../ScreeningWorkspace';
import RentalApplicationsPanel from '../RentalApplicationsPanel';
import { _resetScreeningReferences } from '../../../UNAdminPortal/Configurations/Screening/screeningReferences';

const REFS = {
  references: { EVALUATION_OUTCOME: [{ code: 'MEETS_CRITERIA', label: 'Meets Criteria' }] },
  decisions: [{ code: 'APPROVED', label: 'Approved' }, { code: 'DECLINED', label: 'Declined' }],
};

const check = (over = {}) => ({
  id: 'chk-1', criterion: 'credit_criteria', applicantId: 'p1', method: 'MANUAL', methodLabel: 'Manual Verification',
  provider: '', status: 'PENDING_REVIEW', statusLabel: 'Pending Manual Review', statusDescription: '', required: true,
  gate: false, result: {}, outcome: null, effectiveOutcome: null, effectiveOutcomeLabel: '', reason: '', evidence: [],
  reviewedBy: null, reviewedAt: null, disposition: null, resolved: false, canVerify: true, canDisposition: true, ...over,
});

const workspace = (over = {}) => ({
  application: { id: 'app-1', applicationNumber: 'US-APP-1', statusLabel: 'Submitted', sourceLabel: 'Marketplace' },
  listing: { id: 7, propertyName: 'Elm Court', unitNumber: '1A' },
  eligibleReason: null, canDecide: true, canInitiate: true, rank: null, ranking: [],
  screening: {
    id: 'ex-1', status: 'IN_PROGRESS', statusLabel: 'In Progress', initiatedAt: '2026-11-29T10:00:00Z', initiatedBy: 'Pat PM',
    applicationScore: null, requiresPmReview: false, configSource: { resolved_from_location: false, pm_override_id: null },
    summary: { unresolved: [{ type: 'CHECK', checkId: 'chk-1', criterion: 'credit_criteria', applicantName: 'Pat Primary', status: 'PENDING_REVIEW' }], criteria: {}, gateFlags: [] },
    decision: null,
  },
  applicants: [
    { id: 'p1', name: 'Pat Primary', type: 'PRIMARY', typeLabel: 'Primary Applicant', statusLabel: 'Submitted', outstandingReason: null, score: null, documents: [{ id: 'd1', label: 'Government-Issued Identification' }], checks: [check()] },
    { id: 'c1', name: 'Cy Co', type: 'CO_APPLICANT', typeLabel: 'Co-Applicant', statusLabel: 'In Progress', outstandingReason: 'Has not submitted their part of the application yet.', score: null, documents: [], checks: [] },
  ],
  criteria: { credit_criteria: { title: 'Credit Risk & Bureau Parameters', gate: false, required: true, weightage: 30, inputs: ['credit_score'], scenarioRows: [{ id: 'credit_sc_05', scenario: 'Credit information missing / no credit history' }] } },
  dispositionOutcomes: [{ code: 'MEETS_CRITERIA', label: 'Meets Criteria' }, { code: 'REQUIRES_REVIEW', label: 'Requires Review' }],
  ...over,
});

function mockFetch(routes) {
  global.fetch = jest.fn((url, opts = {}) => {
    const method = opts.method || 'GET';
    const key = Object.keys(routes).find((k) => {
      const [m, path] = k.split(' ');
      return m === method && url.endsWith(path);
    });
    const body = key ? routes[key](opts) : {};
    const status = body && body.__status ? body.__status : 200;
    return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
  });
}

beforeEach(() => { _resetScreeningReferences(); window.confirm = jest.fn(() => true); });

test('shows applicants separately, outstanding co-applicant and unresolved items', async () => {
  mockFetch({ 'GET /pm/screening/applications/app-1/': () => workspace(), 'GET /pm/screening/references/': () => REFS });
  render(<ScreeningWorkspace appId="app-1" onClose={() => {}} />);
  expect(await screen.findByText(/Screening · US-APP-1/)).toBeInTheDocument();
  expect(screen.getByTestId('applicant-PRIMARY')).toHaveTextContent('Pat Primary');
  expect(screen.getByTestId('applicant-CO_APPLICANT')).toHaveTextContent('Outstanding: Has not submitted');
  expect(screen.getByText(/no final score until these are resolved/)).toBeInTheDocument();
  expect(screen.getByTestId('application-score')).toHaveTextContent('—');
});

test('manual verification posts the normalised input and refreshes', async () => {
  const done = workspace({ screening: { ...workspace().screening, applicationScore: 85, summary: { unresolved: [], criteria: {}, gateFlags: [] } } });
  done.applicants[0].checks = [check({ status: 'COMPLETED', statusLabel: 'Completed', effectiveOutcome: 'MEETS_CRITERIA', effectiveOutcomeLabel: 'Meets Criteria', resolved: true, canDisposition: false, reviewedAt: '2026-11-29T11:00:00Z', reviewedBy: 'Pat PM' })];
  mockFetch({
    'GET /pm/screening/applications/app-1/': () => workspace(),
    'GET /pm/screening/references/': () => REFS,
    'POST /pm/screening/checks/chk-1/verify/': () => done,
  });
  render(<ScreeningWorkspace appId="app-1" onClose={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
  fireEvent.change(screen.getByLabelText('Verified credit score'), { target: { value: '742' } });
  fireEvent.click(screen.getByLabelText(/Government-Issued Identification/));
  fireEvent.click(screen.getByRole('button', { name: 'Submit verification' }));
  await waitFor(() => expect(screen.getByTestId('application-score')).toHaveTextContent('85'));
  const call = global.fetch.mock.calls.find(([u, o]) => u.endsWith('/verify/') && o.method === 'POST');
  expect(JSON.parse(call[1].body)).toMatchObject({ values: { credit_score: '742' }, evidence: ['d1'] });
});

test('disposition requires an outcome and a reason', async () => {
  mockFetch({
    'GET /pm/screening/applications/app-1/': () => workspace(),
    'GET /pm/screening/references/': () => REFS,
    'POST /pm/screening/checks/chk-1/disposition/': () => workspace(),
  });
  render(<ScreeningWorkspace appId="app-1" onClose={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Disposition' }));
  const submit = screen.getByRole('button', { name: 'Record disposition' });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Disposition outcome'), { target: { value: 'REQUIRES_REVIEW' } });
  fireEvent.change(screen.getByLabelText('Disposition reason (required)'), { target: { value: 'Thin credit file' } });
  fireEvent.click(submit);
  await waitFor(() => expect(global.fetch.mock.calls.some(([u]) => u.endsWith('/disposition/'))).toBe(true));
  const call = global.fetch.mock.calls.find(([u]) => u.endsWith('/disposition/'));
  expect(JSON.parse(call[1].body)).toEqual({ outcome: 'REQUIRES_REVIEW', reason: 'Thin credit file' });
});

test('provider not integrated is shown as unresolved, not as a failure', async () => {
  const ws = workspace();
  ws.applicants[0].checks = [check({ method: 'PROVIDER', methodLabel: 'Third-Party Provider', provider: 'CreditLink Verify', status: 'PROVIDER_NOT_CONFIGURED', statusLabel: 'Provider Not Integrated', statusDescription: 'The configured screening provider is not currently integrated with UrbanNest.', canVerify: false })];
  mockFetch({ 'GET /pm/screening/applications/app-1/': () => ws, 'GET /pm/screening/references/': () => REFS });
  render(<ScreeningWorkspace appId="app-1" onClose={() => {}} />);
  const row = await screen.findByTestId('check-credit_criteria');
  expect(row).toHaveTextContent('not currently integrated');
  expect(row).toHaveTextContent('Unresolved');
  expect(within(row).queryByRole('button', { name: 'Verify' })).toBeNull();
});

test('decision needs a choice and a reason; labels come from references', async () => {
  const decided = workspace({ canDecide: false, application: { ...workspace().application, statusLabel: 'Approved' } });
  mockFetch({
    'GET /pm/screening/applications/app-1/': () => workspace(),
    'GET /pm/screening/references/': () => REFS,
    'POST /pm/screening/applications/app-1/decision/': () => decided,
  });
  render(<ScreeningWorkspace appId="app-1" onClose={() => {}} />);
  const approve = await screen.findByLabelText('Approved');
  const button = screen.getByRole('button', { name: 'Record decision' });
  expect(button).toBeDisabled();
  fireEvent.click(approve);
  fireEvent.change(screen.getByLabelText('Decision reason (required)'), { target: { value: 'Strong application' } });
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByText(/Status:/).parentElement).toHaveTextContent('Approved'));
  const call = global.fetch.mock.calls.find(([u]) => u.endsWith('/decision/'));
  expect(JSON.parse(call[1].body)).toEqual({ decision: 'APPROVED', reason: 'Strong application' });
});

test('panel: unit filter, counts, screen-all summary and per-row screening status', async () => {
  const listings = [{
    id: 7, propertyName: 'Elm Court', unitNumber: '1A', totalApplications: 2, eligibleApplications: 1,
    ranking: [{ rank: 1, applicationId: 'app-1', applicationNumber: 'US-APP-1', score: 85 }],
    applications: [
      { id: 'app-1', eligible: true, rank: 1, screening: { status: 'COMPLETED', statusLabel: 'Completed', applicationScore: 85, requiresPmReview: false, unresolvedCount: 0 } },
      { id: 'app-2', eligible: true, rank: null, screening: null },
    ],
  }];
  mockFetch({
    'GET /marketplace/application/received/': () => ([
      { id: 'app-1', applicationNumber: 'US-APP-1', listingId: 7, statusLabel: 'Submitted', sourceChannel: 'MARKETPLACE', sourceLabel: 'Marketplace', listingSummary: {} },
      { id: 'app-2', applicationNumber: 'US-APP-2', listingId: 7, statusLabel: 'Submitted', sourceChannel: 'PM_WEBSITE', sourceLabel: 'PM Website', listingSummary: {} },
    ]),
    'GET /marketplace/application/references/': () => ({ statuses: { APPLICATION_SOURCE: [] } }),
    'GET /marketplace/application/pm-invitations/': () => [],
    'GET /pm/screening/listings/': () => listings,
    'POST /pm/screening/listings/7/initiate/': () => ({ counts: { initiated: 1, updated: 0, already_initiated: 1, ineligible: 0, failed: 0 }, summary: { FAILED: [] } }),
  });
  render(<RentalApplicationsPanel />);
  expect(await screen.findByText('US-APP-2')).toBeInTheDocument();
  await screen.findByRole('option', { name: /Elm Court · Unit 1A/ });
  expect(screen.getByText('Score 85 · Rank #1')).toBeInTheDocument();
  expect(screen.getByText('Eligible — not started')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Screen' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Filter by unit listing'), { target: { value: '7' } });
  expect(screen.getByText(/2 application\(s\), 1 eligible for screening/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Screen all eligible (1)' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Screening started for 1 application(s)');
});
