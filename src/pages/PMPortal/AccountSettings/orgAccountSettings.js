// orgAccountSettings.js — Organizational PM support for the PM Portal's
// Account Settings tabs (Phase 3 Stage 3.5 addition, approved by Joe on
// 2026-11-28).
//
// The Independent PM tabs (PMProfileView, PMBankAccountsTab,
// PMSubscriptionPage) keep their own code paths. When the signed-in PM is an
// Organizational PM (owner or staff), those tabs render the Org variants,
// which call:
//   GET/PATCH /api/pm/org-profile/          company profile (owner edits)
//   GET       /api/pm/org-profile/access/   owner / staff read access
//   /api/pm/bank-accounts/*?persona=ORGANIZATIONAL_PM
//   /api/account/billing/… (Stage 3.5 billing endpoints, unchanged)
// The account is always resolved on the server.

import { useMemo } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { ApiError, identityFor, request } from '../../AccountBilling/accountApi';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';

export const ORG_PERSONA = 'ORGANIZATIONAL_PM';

// { ready, isOrg, identity } — `ready` is false until the signed-in user is
// known, so a tab never starts the wrong persona's requests.
export function useOrgPM() {
  const { user, authLoading } = useAuth();
  // Stable object per user, so screens can use it as an effect dependency.
  const identity = useMemo(() => (user ? identityFor(user, 'pm') : null), [user]);
  return {
    ready: !authLoading,
    isOrg: !!identity && identity.persona === ORG_PERSONA,
    identity,
    user,
  };
}

export const orgProfileApi = {
  get: () => request('/pm/org-profile/').then(r => r.data),
  access: () => request('/pm/org-profile/access/').then(r => r.data),
  // JSON for text fields; multipart when a new brand logo is attached.
  update: async (fields, logoFile) => {
    if (!logoFile) return request('/pm/org-profile/', { method: 'PATCH', body: fields }).then(r => r.data);
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v === null || v === undefined ? '' : String(v)));
    form.append('brand_logo', logoFile);
    const token = localStorage.getItem('access_token');
    const res = await fetch(`${API_BASE}/pm/org-profile/`, {
      method: 'PATCH', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
    if (!res.ok) throw new ApiError(res.status, data);
    return data;
  },
};
