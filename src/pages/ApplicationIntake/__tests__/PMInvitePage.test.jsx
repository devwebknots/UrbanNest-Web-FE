// PM Direct Application Link — recipient landing page.
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PMInvitePage from '../PMInvitePage';
import * as api from '../applicationIntakeApi';
import { useAuth } from '../../../context/AuthContext';

jest.mock('../applicationIntakeApi');
jest.mock('../../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../Stage1_ApplicantHousehold', () => () => <div>STAGE 1 — Applicant &amp; Household</div>);
jest.mock('../Stage2_RentalFinancial', () => () => <div>STAGE 2</div>);
jest.mock('../Stage3_PropertyDocuments', () => () => <div>STAGE 3</div>);
jest.mock('../Stage4_ReviewConsentSubmit', () => () => <div>STAGE 4</div>);

const preview = {
  invitationStatus: 'SENT', invitationStatusLabel: 'Sent', invitedEmail: 'riya@example.com', recipientName: 'Riya',
  expiresAt: '2026-12-06T00:00:00Z', inviterName: 'Pat PM', organizationName: 'Acme Homes', roleLabel: 'Primary Applicant',
  accountExists: true, signedIn: false, emailMatches: false, acceptedByYou: false, applicationId: null,
  listingSummary: { listingId: 99, propertyName: 'Elm House', unitNumber: '1A', address: '1 Elm St, Austin', country: 'US', monthlyRent: '1500.00', kind: 'listing' },
};
const envelope = {
  household_application: { id: 'app-1', status: 'DRAFT', sourceChannel: 'PM_DIRECT_LINK', listingSummary: preview.listingSummary },
  applicant: { id: 'ap-1', role: 'PRIMARY', employment: {}, consents: {} },
};

function renderAt(user) {
  useAuth.mockReturnValue({ user, authLoading: false, clearAuth: jest.fn() });
  return render(
    <MemoryRouter initialEntries={['/marketplace/application/pm-invite/tok123']}>
      <Routes><Route path="/marketplace/application/pm-invite/:token/*" element={<PMInvitePage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  window.localStorage.clear();
});

test('invalid / expired link explains and offers nothing else', async () => {
  const err = new Error('This invitation link has expired. Ask the property manager to resend it.');
  err.status = 410;
  api.apiGetPMInvitePreview.mockRejectedValue(err);
  renderAt(null);
  expect(await screen.findByText(/can't be used/i)).toBeInTheDocument();
  expect(screen.getByText(/has expired/i)).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

test('signed out: property preview and sign in, nothing accepted', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue(preview);
  renderAt(null);
  expect(await screen.findByText('Elm House', { exact: false })).toBeInTheDocument();
  expect(screen.getByText(/Acme Homes/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sign in to continue/i })).toBeInTheDocument();
  expect(api.apiContinuePMInvite).not.toHaveBeenCalled();
  expect(api.apiAcceptPMInvite).not.toHaveBeenCalled();
});

test('signed out, no account: create-account path', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue({ ...preview, accountExists: false });
  renderAt(null);
  fireEvent.click(await screen.findByRole('button', { name: /^continue$/i }));
  expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
});

test('signed in as someone else: never attached, asked to switch', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue({ ...preview, signedIn: true });
  renderAt({ email: 'other@example.com' });
  expect(await screen.findByText(/different account/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sign out and continue as riya@example.com/i })).toBeInTheDocument();
  expect(api.apiAcceptPMInvite).not.toHaveBeenCalled();
});

test('the invited person: Start → OPENED → accept → the existing intake stage 1', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue({ ...preview, signedIn: true, emailMatches: true });
  api.apiContinuePMInvite.mockResolvedValue({ invitationStatus: 'OPENED' });
  api.apiAcceptPMInvite.mockResolvedValue(envelope);
  renderAt({ email: 'riya@example.com' });
  fireEvent.click(await screen.findByRole('button', { name: /start application/i }));
  expect(await screen.findByText(/STAGE 1/)).toBeInTheDocument();
  expect(api.apiContinuePMInvite).toHaveBeenCalledWith('tok123');
  expect(api.apiAcceptPMInvite).toHaveBeenCalledWith('tok123');
  expect(api.apiStartApplication).not.toHaveBeenCalled();
});

test('already accepted by this account: straight back into the application', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue({ ...preview, invitationStatus: 'ACCEPTED', signedIn: true, emailMatches: true, acceptedByYou: true, applicationId: 'app-1' });
  api.apiAcceptPMInvite.mockResolvedValue(envelope);
  renderAt({ email: 'riya@example.com' });
  expect(await screen.findByText(/STAGE 1/)).toBeInTheDocument();
  expect(api.apiContinuePMInvite).not.toHaveBeenCalled();
});

test('server refuses acceptance (email not verified): explains and offers verification', async () => {
  api.apiGetPMInvitePreview.mockResolvedValue({ ...preview, signedIn: true, emailMatches: true });
  api.apiContinuePMInvite.mockResolvedValue({ invitationStatus: 'OPENED' });
  const err = new Error('Please verify riya@example.com before starting this application.');
  err.status = 403; err.body = { code: 'email_not_verified' };
  api.apiAcceptPMInvite.mockRejectedValue(err);
  renderAt({ email: 'riya@example.com' });
  fireEvent.click(await screen.findByRole('button', { name: /start application/i }));
  expect(await screen.findByRole('button', { name: /verify my email/i })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText(/STAGE 1/)).toBeNull());
});
