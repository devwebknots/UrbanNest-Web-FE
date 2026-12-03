// Leasing → Applications — grouping / filtering / sorting rules (pure functions).
import { applicantRows, toGroups, filterAndSortGroups, statusSummary } from '../applicationGrouping';

const app = (n, over = {}) => ({
  id: `app-${n}`, applicationNumber: `A1-${n}`, status: 'SUBMITTED', statusLabel: 'Submitted',
  sourceChannel: 'MARKETPLACE', sourceLabel: 'Marketplace', submittedAt: `2026-11-0${n}T10:00:00Z`,
  primaryApplicantId: `p${n}`, primaryApplicantName: `Applicant ${n}`, primaryApplicantStatusLabel: 'Submitted',
  coApplicants: [], ...over,
});

const APPS = [
  app(1),
  app(2, { coApplicants: [{ id: 'c2a', fullName: 'Co Two', applicantStatusLabel: 'In Progress' }] }),
  app(3, { sourceChannel: 'PM_DIRECT_LINK', sourceLabel: 'Direct PM Link', status: 'WITHDRAWN', statusLabel: 'Withdrawn',
    primaryApplicantNumber: 'A1-3-01',
    coApplicants: [{ id: 'c3a', applicantNumber: 'A1-3-02', fullName: 'Co Three A' }, { id: 'c3b', applicantNumber: 'A1-3-04', fullName: 'Co Three B' }] }),
];

test('one application = one group; primary first then co-applicants, numbered within the application', () => {
  const groups = toGroups(APPS);
  expect(groups).toHaveLength(3);                                      // three applications, not six applicants
  expect(groups.map((g) => g.applicants.length)).toEqual([1, 2, 3]);
  const rows = applicantRows(APPS[2]);
  expect(rows.map((r) => [r.seq, r.role, r.name])).toEqual([
    [1, 'PRIMARY', 'Applicant 3'], [2, 'CO_APPLICANT', 'Co Three A'], [3, 'CO_APPLICANT', 'Co Three B'],
  ]);
  expect(rows[0].statusLabel).toBe('Submitted');                       // applicant-level status stays per applicant
  expect(rows.map((r) => r.number)).toEqual(['A1-3-01', 'A1-3-02', 'A1-3-04']);   // permanent IDs, gaps kept
  expect(applicantRows(APPS[0])[0].number).toBe('');                   // unnumbered record → grid falls back to seq
});

test('search matches a permanent applicant number', () => {
  const out = filterAndSortGroups(toGroups(APPS), { query: 'a1-3-04' });
  expect(out.map((g) => g.app.id)).toEqual(['app-3']);
});

test('searching by a co-applicant name returns the whole application, never a split group', () => {
  const out = filterAndSortGroups(toGroups(APPS), { query: 'three b' });
  expect(out).toHaveLength(1);
  expect(out[0].applicants).toHaveLength(3);
  expect(filterAndSortGroups(toGroups(APPS), { query: 'a1-2' })[0].app.id).toBe('app-2');
});

test('filters by status / source / screening and sorts by submitted date', () => {
  const groups = toGroups(APPS, { 'app-1': { k: 'X' } });
  expect(filterAndSortGroups(groups, { status: 'WITHDRAWN' }).map((g) => g.app.id)).toEqual(['app-3']);
  expect(filterAndSortGroups(groups, { source: 'PM_DIRECT_LINK' }).map((g) => g.app.id)).toEqual(['app-3']);
  expect(filterAndSortGroups(groups, { screening: 'X' }, 'newest', (g) => g.screening?.k || '').map((g) => g.app.id)).toEqual(['app-1']);
  expect(filterAndSortGroups(groups, {}, 'newest').map((g) => g.app.id)).toEqual(['app-3', 'app-2', 'app-1']);
  expect(filterAndSortGroups(groups, {}, 'oldest').map((g) => g.app.id)).toEqual(['app-1', 'app-2', 'app-3']);
});

test('status summary counts applications by their real status', () => {
  expect(statusSummary(APPS)).toEqual([
    { code: 'SUBMITTED', label: 'Submitted', count: 2 }, { code: 'WITHDRAWN', label: 'Withdrawn', count: 1 },
  ]);
});
