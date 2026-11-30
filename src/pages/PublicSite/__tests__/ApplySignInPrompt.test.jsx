// 2026-11-28 — Apply on a PM website asks the visitor to sign in / sign up.
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ApplySignInPrompt, applyTargetLabel } from '../PublicSitePage';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));

let mockAuth = { user: null, clearAuth: jest.fn() };
jest.mock('../../../context/AuthContext', () => ({ useAuth: () => mockAuth }));

const PATH = '/marketplace/property-listing/12/apply?site=test-site&unit=7';

beforeEach(() => { mockNavigate.mockReset(); mockAuth = { user: null, clearAuth: jest.fn() }; });

test('label names the property and the chosen unit', () => {
  const item = { title: 'IDP02', units: [{ id: 7, label: 'Unit A2' }] };
  expect(applyTargetLabel(item, 7)).toBe('IDP02 – Unit A2');
  expect(applyTargetLabel(item, null)).toBe('IDP02');
});

test('signed out: message, then Sign in / Create account keep the way back to the application', () => {
  render(<ApplySignInPrompt target="IDP02 – Unit A2" path={PATH} onClose={jest.fn()} />);
  expect(screen.getByText(/Sign in or create a free UrbanNest account to apply for/)).toBeInTheDocument();
  expect(screen.getByText('IDP02 – Unit A2')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Sign in'));
  expect(mockNavigate).toHaveBeenLastCalledWith('/login', { state: { postLoginRedirect: PATH } });
  fireEvent.click(screen.getByText('Create account'));
  expect(mockNavigate).toHaveBeenLastCalledWith('/signup', { state: { postLoginRedirect: PATH } });
  expect(mockAuth.clearAuth).not.toHaveBeenCalled();
});

test('signed in: continue as that user, or sign out and use a different account', () => {
  mockAuth = { user: { first_name: 'Test', last_name: 'User36', email: 'testuser36@urbannest.com' }, clearAuth: jest.fn() };
  render(<ApplySignInPrompt target="IDP02 – Unit A2" path={PATH} onClose={jest.fn()} />);
  expect(screen.getByText(/You are signed in as/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('Continue as Test User36'));
  expect(mockNavigate).toHaveBeenLastCalledWith(PATH);
  fireEvent.click(screen.getByText('Use a different account'));
  expect(mockAuth.clearAuth).toHaveBeenCalled();
  expect(mockNavigate).toHaveBeenLastCalledWith('/login', { state: { postLoginRedirect: PATH } });
});
