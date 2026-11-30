// PM Direct Application Link — Invite Application button + modal.
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InviteApplicationButton from '../InviteApplication';
import * as api from '../applicationIntakeApi';

jest.mock('../applicationIntakeApi');

const single = {
  canInvite: true, leasingEnabled: true, leasingMessage: '', placement: 'PROPERTY',
  propertyId: 7, propertyName: 'Elm House', units: [{ unitId: 11, unitNumber: '1A', eligible: true, listingId: 99 }],
};
const multi = {
  ...single, placement: 'UNIT', propertyName: 'Oak Towers',
  units: [
    { unitId: 21, unitNumber: 'A1', eligible: true, listingId: 201 },
    { unitId: 22, unitNumber: 'A2', eligible: false, listingId: null },
  ],
};
const label = /invite application/i;

afterEach(() => jest.resetAllMocks());

describe('placement', () => {
  test('single-unit property: shown at property level only', () => {
    const { rerender } = render(<InviteApplicationButton eligibility={single} level="PROPERTY" />);
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    rerender(<InviteApplicationButton eligibility={single} level="UNIT" unitId={11} />);
    expect(screen.queryByRole('button', { name: label })).toBeNull();
  });

  test('multi-unit property: shown per eligible unit, never at property level', () => {
    const { rerender } = render(<InviteApplicationButton eligibility={multi} level="UNIT" unitId={21} />);
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    rerender(<InviteApplicationButton eligibility={multi} level="UNIT" unitId={22} />);
    expect(screen.queryByRole('button', { name: label })).toBeNull();   // no active listing
    rerender(<InviteApplicationButton eligibility={multi} level="PROPERTY" />);
    expect(screen.queryByRole('button', { name: label })).toBeNull();
  });

  test('no permission or still loading: nothing', () => {
    const { rerender } = render(<InviteApplicationButton eligibility={{ canInvite: false }} level="PROPERTY" />);
    expect(screen.queryByRole('button', { name: label })).toBeNull();
    rerender(<InviteApplicationButton eligibility={null} level="PROPERTY" />);
    expect(screen.queryByRole('button', { name: label })).toBeNull();
  });

  test('Leasing not enabled: disabled with the reason', () => {
    render(<InviteApplicationButton eligibility={{ ...single, leasingEnabled: false, leasingMessage: 'Leasing is not enabled on your plan.' }} level="PROPERTY" />);
    const btn = screen.getByRole('button', { name: label });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', 'Leasing is not enabled on your plan.');
  });
});

describe('modal', () => {
  const open = (elig = single, props = { level: 'PROPERTY' }) => {
    render(<InviteApplicationButton eligibility={elig} {...props} />);
    fireEvent.click(screen.getByRole('button', { name: label }));
  };

  test('shows property and unit read-only; email is required', async () => {
    open();
    expect(screen.getByText('Elm House')).toBeInTheDocument();
    expect(screen.getByText('Unit 1A')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(await screen.findByText(/enter the prospective tenant's email/i)).toBeInTheDocument();
    expect(api.apiCreatePMInvitation).not.toHaveBeenCalled();
  });

  test('sends for the bound unit and confirms only after the server does', async () => {
    let resolve;
    api.apiCreatePMInvitation.mockReturnValue(new Promise((r) => { resolve = r; }));
    open(multi, { level: 'UNIT', unitId: 21 });
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), { target: { value: 'riya@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Full name'), { target: { value: 'Riya' } });
    fireEvent.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(api.apiCreatePMInvitation).toHaveBeenCalledWith({ unitId: 21, email: 'riya@example.com', name: 'Riya' });
    expect(screen.queryByText(/invitation sent/i)).toBeNull();
    resolve({ id: 'x', email: 'riya@example.com', propertyName: 'Oak Towers', unitNumber: 'A1', expiresAt: '2026-12-06T00:00:00Z' });
    expect(await screen.findByText(/invitation sent to/i)).toBeInTheDocument();
  });

  test('a failure is shown and never reported as sent', async () => {
    const err = new Error('The invitation email could not be sent, so no invitation was created. Please try again.');
    err.status = 502; err.body = { code: 'email_failed' };
    api.apiCreatePMInvitation.mockRejectedValue(err);
    open();
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), { target: { value: 'riya@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(await screen.findByText(/could not be sent/i)).toBeInTheDocument();
    expect(screen.queryByText(/invitation sent to/i)).toBeNull();
  });

  test('already invited: offers Resend for the existing invitation', async () => {
    const err = new Error('riya@example.com already has an open invitation for this unit. You can resend it instead.');
    err.status = 409; err.body = { code: 'already_invited', invitation: { id: 'inv-1' } };
    api.apiCreatePMInvitation.mockRejectedValue(err);
    api.apiResendPMInvitation.mockResolvedValue({ id: 'inv-1', email: 'riya@example.com', propertyName: 'Elm House', unitNumber: '1A', expiresAt: '2026-12-06T00:00:00Z' });
    open();
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), { target: { value: 'riya@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send invitation/i }));
    fireEvent.click(await screen.findByRole('button', { name: /resend invitation/i }));
    await waitFor(() => expect(api.apiResendPMInvitation).toHaveBeenCalledWith('inv-1'));
    expect(await screen.findByText(/invitation sent to/i)).toBeInTheDocument();
  });

  test('clicks inside never reach a clickable parent row', () => {
    const rowClick = jest.fn();
    render(<div onClick={rowClick}><InviteApplicationButton eligibility={single} level="PROPERTY" /></div>);
    fireEvent.click(screen.getByRole('button', { name: label }));
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(rowClick).not.toHaveBeenCalled();
  });
});
