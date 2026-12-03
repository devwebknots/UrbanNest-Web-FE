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

test('information request: shows the check, the request and the deadline; responds with text', async () => {
  const req = { id: 'r1', checkName: 'Income Check', requestText: 'Upload two payslips', deadline: '2026-12-04T10:00:00Z',
    status: 'OPEN', statusLabel: 'Awaiting Response', canRespond: true, respondedAt: null, responseText: '' };
  api.apiGetApplication.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Additional information requested' },
    { response: null, infoRequests: [req] }));
  api.apiRespondToInfoRequest.mockResolvedValue(envelope({ status: 'SCREENING', subStatusLabel: 'Screening in progress' },
    { response: null, infoRequests: [{ ...req, status: 'RESPONDED', statusLabel: 'Responded', canRespond: false, respondedAt: '2026-12-02T10:00:00Z' }] }));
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
});
