// Application lifecycle (Dec 2026) — renter portal status page: persona status
// text from the API, approval offer response, Additional Information Request
// response. API module mocked.
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import ApplicationSubmittedPage from '../ApplicationSubmittedPage';
import * as api from '../applicationIntakeApi';

jest.mock('../applicationIntakeApi');
jest.mock('../ApplicationIntakeShell', () => ({ ListingAgentCard: () => null }));
jest.mock('../useIntakeReferences', () => ({
  useIntakeReferences: () => ({
    loading: false, error: null, rules: { acceptedInvitationStatus: 'ACCEPTED' },
    statusLabel: (t, c) => c || '', statusDescription: () => '',
  }),
}));

const envelope = (over = {}, actions = { response: null, infoRequests: [] }) => ({
  household_application: {
    id: 'app-1', applicationNumber: 'UN-US-APP-2026-000001', status: 'DECISION', statusLabel: 'Decision',
    subStatus: 'APPROVED_AWAITING_RESPONSE', subStatusLabel: 'Application approved — response required',
    subStatusDescription: 'Please accept or decline the offer before the deadline.', coApplicants: [], listingSummary: {},
    ...over,
  },
  applicant: { id: 'p1', submittedAt: '2026-11-30T10:00:00Z' },
  openActions: actions,
});

const renderAt = () => render(
  <MemoryRouter initialEntries={['/marketplace/application/app-1/status']}>
    <Routes><Route path="/marketplace/application/:applicationId/status" element={<ApplicationSubmittedPage />} /></Routes>
  </MemoryRouter>,
);

afterEach(() => jest.clearAllMocks());

test('approval offer: renter sees their persona text and accepts before the deadline', async () => {
  api.apiGetApplication.mockResolvedValue(envelope({}, { response: { kind: 'OFFER', deadline: '2026-12-04T10:00:00Z' }, infoRequests: [] }));
  api.apiRespondToOffer.mockResolvedValue(envelope({ status: 'LEASE_PREPARATION', subStatusLabel: 'Offer accepted' }));
  renderAt();
  const card = await screen.findByTestId('renter-response-card');
  expect(card).toHaveTextContent('Application approved — response required');
  expect(card).toHaveTextContent('Respond by');
  fireEvent.click(screen.getByRole('button', { name: 'Accept offer' }));
  await waitFor(() => expect(api.apiRespondToOffer).toHaveBeenCalledWith('app-1', true));
  await waitFor(() => expect(screen.queryByTestId('renter-response-card')).not.toBeInTheDocument());
  expect(screen.getAllByText('Offer accepted').length).toBeGreaterThan(0);
});

test('withdrawal: primary applicant confirms, then the card is gone and the withdrawn status shows', async () => {
  api.apiGetApplication.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Screening in progress' },
    { response: null, infoRequests: [], canWithdraw: true }));
  api.apiWithdrawApplication.mockResolvedValue(envelope({ status: 'WITHDRAWN', subStatusLabel: 'Application withdrawn' },
    { response: null, infoRequests: [], canWithdraw: false }));
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw application' }));
  expect(api.apiWithdrawApplication).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Keep application' }));
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw application' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
  await waitFor(() => expect(api.apiWithdrawApplication).toHaveBeenCalledWith('app-1'));
  await waitFor(() => expect(screen.queryByTestId('renter-withdraw-card')).not.toBeInTheDocument());
  expect(screen.getByText('Application withdrawn')).toBeInTheDocument();
});

test('withdrawal is not offered without canWithdraw (co-applicant or closed application)', async () => {
  api.apiGetApplication.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Screening in progress' }));
  renderAt();
  await screen.findByText('Screening in progress');
  expect(screen.queryByTestId('renter-withdraw-card')).not.toBeInTheDocument();
});

test('information request: shows the check, the request and the deadline; responds with text', async () => {
  const req = { id: 'r1', checkName: 'Income Check', requestText: 'Upload two payslips', deadline: '2026-12-04T10:00:00Z',
    status: 'OPEN', statusLabel: 'Awaiting Response', canRespond: true, respondedAt: null, responseText: '' };
  api.apiGetApplication.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Additional information requested' },
    { response: null, infoRequests: [req] }));
  api.apiRespondToInfoRequest.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Screening in progress' },
    { response: null, infoRequests: [{ ...req, status: 'RESPONDED', statusLabel: 'Responded', canRespond: false, respondedAt: '2026-12-02T10:00:00Z',
      responseText: 'Attached by email' }] }));
  renderAt();
  const item = await screen.findByTestId('renter-info-request-r1');
  expect(item).toHaveTextContent('Income Check');
  expect(item).toHaveTextContent('Upload two payslips');
  expect(item).toHaveTextContent('Respond by');
  const send = screen.getByRole('button', { name: 'Send response' });
  expect(send).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Response for Income Check'), { target: { value: 'Attached by email' } });
  fireEvent.click(send);
  await waitFor(() => expect(api.apiRespondToInfoRequest).toHaveBeenCalledWith('app-1', 'r1', 'Attached by email', []));
  expect((await screen.findAllByText(/Responded/)).length).toBeGreaterThan(0);
  // The submitted text is shown back from the existing responseText field; the form is gone.
  expect(screen.getByTestId('renter-info-response-r1')).toHaveTextContent('Attached by email');
  expect(screen.queryByLabelText('Response for Income Check')).not.toBeInTheDocument();
});

test('status badge: shows the application status label, falling back to "Application Submitted"', async () => {
  api.apiGetApplication.mockResolvedValue(envelope({ status: 'CLOSED', statusLabel: 'Closed', subStatusLabel: 'Offer declined' }));
  const { unmount } = renderAt();
  expect(await screen.findByText('Closed')).toBeInTheDocument();
  expect(screen.queryByText('Application Submitted')).not.toBeInTheDocument();
  expect(screen.getByText('Your application is in.')).toBeInTheDocument();   // headline unchanged
  unmount();
  api.apiGetApplication.mockResolvedValue(envelope({ statusLabel: undefined }));
  renderAt();
  expect(await screen.findByText('Application Submitted')).toBeInTheDocument();
});

// Both decline actions: confirm first; Keep restores the original buttons without calling the API.
test.each([
  ['OFFER', 'Decline offer', 'Keep offer', 'apiRespondToOffer'],
  ['WAITLIST', 'Decline waitlist', 'Keep invitation', 'apiRespondToWaitlist'],
])('%s decline needs confirmation; cancelling keeps the response open', async (kind, declineLabel, keepLabel, call) => {
  api.apiGetApplication.mockResolvedValue(envelope({}, { response: { kind, deadline: '2026-12-04T10:00:00Z' }, infoRequests: [] }));
  api[call].mockResolvedValue(envelope({ status: 'CLOSED', statusLabel: 'Closed', subStatusLabel: 'Declined by you' }));
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: declineLabel }));
  expect(api[call]).not.toHaveBeenCalled();
  expect(screen.getByTestId('renter-response-card')).toHaveTextContent('This cannot be undone.');
  fireEvent.click(screen.getByRole('button', { name: keepLabel }));
  expect(api[call]).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: declineLabel })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Accept/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: declineLabel }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decline' }));
  await waitFor(() => expect(api[call]).toHaveBeenCalledWith('app-1', false));
  await waitFor(() => expect(screen.queryByTestId('renter-response-card')).not.toBeInTheDocument());
});

test('waitlist accept stays one click', async () => {
  api.apiGetApplication.mockResolvedValue(envelope({}, { response: { kind: 'WAITLIST', deadline: '2026-12-04T10:00:00Z' }, infoRequests: [] }));
  api.apiRespondToWaitlist.mockResolvedValue(envelope({ subStatusLabel: 'On the waitlist' }));
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Accept waitlist' }));
  await waitFor(() => expect(api.apiRespondToWaitlist).toHaveBeenCalledWith('app-1', true));
});
