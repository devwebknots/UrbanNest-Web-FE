// src/pages/PMPortal/Leasing/Applications/applicationGrouping.js
//
// Pure helpers for the Unit Applications grid. An APPLICATION is one group;
// its applicants are rows inside the group (primary first, then co-applicants
// in the order they were added — the order the API returns). Filtering and
// sorting always act on whole groups, so an application is never split and
// one applicant's row is never shown under another application.
//
// Everything shown comes from the API row (labels are UN Reference labels
// served by the backend); nothing here invents a status or a count.

// One application → its applicant rows.
export function applicantRows(app) {
  const rows = [];
  if (app.primaryApplicantId || app.primaryApplicantName) {
    rows.push({
      id: app.primaryApplicantId || `${app.id}-primary`,
      number: app.primaryApplicantNumber || '',
      name: app.primaryApplicantName,
      role: 'PRIMARY',
      statusLabel: app.primaryApplicantStatusLabel || '',
    });
  }
  (app.coApplicants || []).forEach((c) => {
    rows.push({ id: c.id, number: c.applicantNumber || '', name: c.fullName || c.email, role: 'CO_APPLICANT', statusLabel: c.applicantStatusLabel || '' });
  });
  // `number` is the permanent applicant ID (<application #>-NN); `seq` is only
  // the row position, kept as a fallback for a record the API sent unnumbered.
  return rows.map((r, i) => ({ ...r, seq: i + 1 }));
}

// Group shape the grid renders.
export function toGroups(applications, screeningByApp = {}) {
  return (applications || []).map((app) => ({
    app,
    applicants: applicantRows(app),
    screening: screeningByApp[app.id] || null,
  }));
}

const norm = (v) => String(v || '').trim().toLowerCase();

// filters: { query, status, screening, source }; sort: 'newest' | 'oldest'
// `screeningKey(group)` returns the screening-status key used by the screening filter.
export function filterAndSortGroups(groups, { query = '', status = '', screening = '', source = '' } = {}, sort = 'newest', screeningKey = () => '') {
  const q = norm(query);
  const out = groups.filter((g) => {
    if (status && g.app.status !== status) return false;
    if (source && g.app.sourceChannel !== source) return false;
    if (screening && screeningKey(g) !== screening) return false;
    if (!q) return true;
    if (norm(g.app.applicationNumber).includes(q)) return true;
    return g.applicants.some((a) => norm(a.name).includes(q) || norm(a.number).includes(q));
  });
  const time = (g) => {
    const t = Date.parse(g.app.submittedAt || g.app.createdAt || '');
    return Number.isNaN(t) ? 0 : t;
  };
  out.sort((a, b) => {
    const d = sort === 'oldest' ? time(a) - time(b) : time(b) - time(a);
    return d || String(a.app.applicationNumber).localeCompare(String(b.app.applicationNumber));
  });
  return out;
}

// Counts per application status for the unit summary (labels from the rows themselves).
export function statusSummary(applications) {
  const by = new Map();
  (applications || []).forEach((a) => {
    const cur = by.get(a.status) || { code: a.status, label: a.statusLabel || a.status, count: 0 };
    cur.count += 1;
    by.set(a.status, cur);
  });
  return [...by.values()];
}
