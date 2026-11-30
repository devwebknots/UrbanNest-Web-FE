// src/pages/UNAdminPortal/Configurations/Screening/screeningReferences.js
//
// Application Screening — the TENANT_SCREENING UN Reference labels
// (evaluation outcomes, classifications, check/execution statuses, methods,
// applicant scope) served by GET /api/pm/screening/references/. Every
// screening screen reads labels from here, never from a hardcoded list:
// UN Admin's and the PM's Screening Configuration grids and the PM
// screening workspace. Fetched once per page load and shared.
import { useEffect, useState } from 'react';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api';

// Configuration-document structure (not vocabulary): which classification
// reference list each Tab 1 scenario-grid category uses.
export const CLASSIFICATION_REF_TYPE_BY_CATEGORY = {
  identity_fraud: 'IDENTITY_CLASSIFICATION',
  credit_risk: 'CREDIT_CLASSIFICATION',
  income_financial: 'INCOME_CLASSIFICATION',
  rental_history_eviction: 'RENTAL_CLASSIFICATION',
  criminal_background: 'CRIMINAL_CLASSIFICATION',
  employment_verification_rules: 'EMPLOYMENT_CLASSIFICATION',
};

let cache = null;
let pending = null;

export function loadScreeningReferences() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch(`${API_BASE}/pm/screening/references/`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => { cache = body; pending = null; return body; })
      .catch(() => { pending = null; return null; });
  }
  return pending;
}

// For tests only.
export function _resetScreeningReferences() { cache = null; pending = null; }

export function useScreeningReferences() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    let alive = true;
    if (!cache) loadScreeningReferences().then((d) => { if (alive && d) setData(d); });
    return () => { alive = false; };
  }, []);
  return data;
}

// label(refType, code) → the UN Reference label, or the code itself until
// the references have loaded (never a duplicated hardcoded label).
export function makeLabeler(data) {
  const refs = (data && data.references) || {};
  return (refType, code) => {
    if (!code) return '';
    const row = (refs[refType] || []).find((r) => r.code === code);
    return row ? row.label : code;
  };
}

export function useReferenceLabel() {
  return makeLabeler(useScreeningReferences());
}
