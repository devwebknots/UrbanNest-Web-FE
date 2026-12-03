// src/pages/PMPortal/Leasing/Applications/UnitApplications.jsx
//
// Leasing → Applications, Screen 2 — the applications received on ONE unit.
//
// Grid: one group per application (Application #, Source, Submitted,
// Application Status, Screening Status and Actions span the group's rows);
// inside it one row per applicant (Applicant #, name, role, that applicant's
// own status). Application-level status is never repeated as an applicant
// status. Search / filters / sort act on whole applications
// (applicationGrouping.js), so grouping is never broken.
//
// Data (all existing contracts, LEASING scope on the server):
//   received/?unit_id=      applications on this unit (non-draft)
//   received/portfolio/     property / unit names (also when nothing matched)
//   /pm/screening/listings/ each application's screening status, score, rank
// Labels: intake references (application status, source, applicant role) and
// screening references (execution status, CHECK_PROGRESS) — UN Reference.
//
// Actions: eye = View Application drawer · play = Processing Details drawer.
// "Screen all eligible" starts screening for every eligible application on the
// unit through the existing listing initiation endpoint (nothing automatic).

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState, FilterMenu, filterTrigger, ActionTray } from '../../../../components/ui';
import { C2, R2, SP2, SZ2, T2, TONES2, UI2, pad } from '../../../../constants';
import { useIntakeReferences } from '../../../ApplicationIntake/useIntakeReferences';
import { useScreeningReferences, makeLabeler } from '../../../UNAdminPortal/Configurations/Screening/screeningReferences';
import { apiScreeningListings, apiInitiateListing } from '../../Approvals/screeningApi';
import { apiApplicationsPortfolio, apiUnitApplications } from './applicationsApi';
import { toGroups, filterAndSortGroups, statusSummary } from './applicationGrouping';
import ApplicationDrawer from './ApplicationDrawer';
import ProcessingDetailsDrawer from './ProcessingDetailsDrawer';
import ApplicationInvitations from './ApplicationInvitations';

const NOT_STARTED = 'NOT_STARTED';   // CHECK_PROGRESS code used for "screening not started yet"
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest submitted first' },
  { value: 'oldest', label: 'Oldest submitted first' },
];

const S = {
  section:  UI2.pageSection,
  secHead:  { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap' },
  secTitle: { ...T2.sectionTitle, margin: 0 },
  tools:    UI2.toolbar.tools,
  search:   UI2.toolbar.search,
  searchIcon: UI2.toolbar.searchIcon,
  input:    UI2.searchInput,
  menuWrap: UI2.toolbar.menuWrap,
  toolBtn:  UI2.toolbar.button,
  summary:  { ...UI2.row(SP2.lg), flexWrap: 'wrap' },
  sumItem:  { ...UI2.stack(SP2.xxs) },
  sumLbl:   T2.kpiLabel,
  sumVal:   T2.statInline,
  panel:    { ...UI2.card, overflowX: 'auto' },
  table:    { width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 980 },
  th:       { ...UI2.table.th, textAlign: 'left', padding: pad(SP2.sm, SP2.md), background: C2.background },
  thFirst:  { borderRadius: pad(R2.md, 0, 0, R2.md) },
  thLast:   { borderRadius: pad(0, R2.md, R2.md, 0) },
  td:       (groupStart, odd) => ({
    ...UI2.table.text, padding: pad(SP2.sm, SP2.md), verticalAlign: 'top',
    borderTop: groupStart ? `2px solid ${C2.border}` : `${SZ2.hairline}px dashed ${C2.divider}`,
    background: odd ? C2.surfaceMuted : 'transparent',
  }),
  appNo:    { ...T2.bodyBold },
  meta:     { ...UI2.text.meta },
  role:     (primary) => UI2.pill(primary ? TONES2.primary : TONES2.neutral),
  pill:     (tone) => UI2.statusPill(tone),
  dot:      (tone) => UI2.statusDot(tone),
  actions:  { ...UI2.row(SP2.xs) },
  act:      UI2.btn.rowIcon(TONES2.primary),
  screenAll:{ ...UI2.btn.brand, ...UI2.btnSm },
  notice:   { ...T2.label, color: TONES2.success.fg },
  error:    UI2.errorBanner,
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');

export default function UnitApplications({ unitId, onBreadcrumb }) {
  const [apps, setApps] = useState(null);
  const [unitInfo, setUnitInfo] = useState(null);
  const [screenRows, setScreenRows] = useState({});
  const [screenListings, setScreenListings] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ query: '', status: '', screening: '', source: '' });
  const [sort, setSort] = useState('newest');
  const [viewApp, setViewApp] = useState(null);
  const [processApp, setProcessApp] = useState(null);

  const country = apps?.[0]?.countryCode;
  const refs = useIntakeReferences(country);
  const scrRefs = useScreeningReferences();
  const sLabel = useMemo(() => makeLabeler(scrRefs), [scrRefs]);

  const loadScreening = useCallback(() => apiScreeningListings()
    .then((listings) => {
      const by = {};
      listings.forEach((l) => (l.applications || []).forEach((a) => { by[a.id] = a; }));
      setScreenRows(by);
      setScreenListings(listings);
    })
    .catch(() => { setScreenRows({}); setScreenListings([]); }), []);

  const load = useCallback(() => {
    setError(null);
    Promise.all([apiUnitApplications(unitId), apiApplicationsPortfolio()])
      .then(([list, portfolio]) => {
        setApps(list);
        const prop = portfolio.find((p) => p.units.some((u) => String(u.unitId) === String(unitId)));
        const unit = prop?.units.find((u) => String(u.unitId) === String(unitId));
        setUnitInfo(prop && unit ? { propertyName: prop.propertyName, propertyId: prop.propertyId, unitNumber: unit.unitNumber } : null);
      })
      .catch((e) => setError(e.message));
    loadScreening();
  }, [unitId, loadScreening]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => { if (unitInfo && onBreadcrumb) onBreadcrumb(unitInfo); }, [unitInfo, onBreadcrumb]);

  // Screening status of one application: execution status, else "Yet to Start" if eligible, else not applicable.
  const screeningOf = useCallback((row) => {
    if (row?.screening) {
      return { key: row.screening.status, label: row.screening.statusLabel, score: row.screening.applicationScore, rank: row.rank,
        tone: row.screening.applicationScore !== null && row.screening.applicationScore !== undefined ? TONES2.success : TONES2.primary,
        unresolved: row.screening.unresolvedCount, review: row.screening.requiresPmReview };
    }
    if (row?.eligible) return { key: NOT_STARTED, label: sLabel('CHECK_PROGRESS', NOT_STARTED), tone: TONES2.neutral };
    return { key: '', label: null, reason: row?.ineligibleReason || null, tone: TONES2.neutral };
  }, [sLabel]);

  const groups = useMemo(() => toGroups(apps || [], screenRows), [apps, screenRows]);
  const shown = useMemo(
    () => filterAndSortGroups(groups, filters, sort, (g) => screeningOf(g.screening).key),
    [groups, filters, sort, screeningOf],
  );

  // Filter options — from UN Reference, limited to values that can occur.
  const statusOptions = statusSummary(apps || []).map((s) => ({ value: s.code, label: s.label }));
  const sourceOptions = useMemo(() => {
    const seen = new Map();
    (apps || []).forEach((a) => { if (a.sourceChannel) seen.set(a.sourceChannel, a.sourceLabel || a.sourceChannel); });
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [apps]);
  const screeningOptions = useMemo(() => {
    const seen = new Map();
    groups.forEach((g) => { const s = screeningOf(g.screening); if (s.key) seen.set(s.key, s.label); });
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [groups, screeningOf]);

  // "Screen all eligible" — every listing of this unit that has eligible, unscreened applications.
  const unitListingIds = useMemo(() => new Set((apps || []).map((a) => a.listingSummary?.listingId)), [apps]);
  const eligibleCount = groups.filter((g) => g.screening?.eligible && !g.screening?.screening).length;
  const screenAll = async () => {
    setBusy(true); setError(null); setNotice(null);
    try {
      let started = 0;
      const failed = [];
      for (const l of screenListings.filter((x) => unitListingIds.has(x.id) && x.eligibleApplications > 0)) {
        // eslint-disable-next-line no-await-in-loop
        const res = await apiInitiateListing(l.id);
        started += res?.counts?.initiated || 0;
        (res?.summary?.FAILED || []).forEach((f) => failed.push(`${f.applicationNumber}: ${f.reason}`));
      }
      setNotice(`Screening started for ${started} application${started === 1 ? '' : 's'}.`);
      if (failed.length) setError(`Could not start screening for ${failed.join('; ')}`);
      await loadScreening();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = statusSummary(apps || []);
  const label = (opts, v, all) => opts.find((o) => o.value === v)?.label || all;

  return (
    <>
      {error && (
        <div role="alert" style={S.error}>
          <i className="ti ti-alert-circle" aria-hidden="true" /> {error} —{' '}
          <button type="button" style={UI2.btn.link} onClick={load}>Retry</button>
        </div>
      )}

      <section style={S.section} aria-label="Unit applications summary">
        <div style={S.secHead}>
          <div style={S.summary}>
            <div style={S.sumItem}><span style={S.sumLbl}>Applications received</span><span style={S.sumVal} data-testid="unit-total">{apps ? apps.length : '—'}</span></div>
            {summary.map((s) => (
              <div key={s.code} style={S.sumItem}><span style={S.sumLbl}>{s.label}</span><span style={S.sumVal}>{s.count}</span></div>
            ))}
          </div>
          {eligibleCount > 0 && (
            <button type="button" className="un2-btn" style={S.screenAll} disabled={busy} onClick={screenAll}>
              <i className="ti ti-player-play" style={UI2.btnIcon} aria-hidden="true" /> Screen all eligible ({eligibleCount})
            </button>
          )}
        </div>
        {notice && <div role="status" style={S.notice}>{notice}</div>}
      </section>

      <section style={S.section} aria-label="Applications">
        <div style={S.secHead}>
          <h2 style={S.secTitle}>Applications</h2>
          <div className="un2-tray-tools" style={S.tools}>
            <label className="un2-focus-ring un2-tray-search" style={S.search}>
              <i className="ti ti-search" style={S.searchIcon} aria-hidden="true" />
              <input style={S.input} type="search" placeholder="Application #, applicant # or name" value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })} aria-label="Search applications" />
            </label>
            <ActionTray compact label="Options">
              <div style={S.menuWrap}>
                <FilterMenu title="Application status" allLabel="All statuses" ariaLabel="Filter by application status" itemIcon="ti-circle-dot" allIcon="ti-list"
                  options={statusOptions} value={filters.status || null} onChange={(v) => setFilters({ ...filters, status: v || '' })}
                  triggerStyle={S.toolBtn} trigger={filterTrigger('ti-filter', label(statusOptions, filters.status, 'All statuses'), !!filters.status)} />
              </div>
              <div style={S.menuWrap}>
                <FilterMenu title="Screening status" allLabel="All screening" ariaLabel="Filter by screening status" itemIcon="ti-shield-check" allIcon="ti-list"
                  options={screeningOptions} value={filters.screening || null} onChange={(v) => setFilters({ ...filters, screening: v || '' })}
                  triggerStyle={S.toolBtn} trigger={filterTrigger('ti-shield-check', label(screeningOptions, filters.screening, 'All screening'), !!filters.screening)} />
              </div>
              <div style={S.menuWrap}>
                <FilterMenu title="Source" allLabel="All sources" ariaLabel="Filter by source" itemIcon="ti-world" allIcon="ti-list"
                  options={sourceOptions} value={filters.source || null} onChange={(v) => setFilters({ ...filters, source: v || '' })}
                  triggerStyle={S.toolBtn} trigger={filterTrigger('ti-world', label(sourceOptions, filters.source, 'All sources'), !!filters.source)} />
              </div>
              <div style={S.menuWrap}>
                <FilterMenu title="Sort" ariaLabel="Sort by submitted date" showAll={false}
                  options={SORT_OPTIONS} value={sort} onChange={(v) => setSort(v || 'newest')}
                  triggerStyle={S.toolBtn} trigger={filterTrigger('ti-arrows-sort', label(SORT_OPTIONS, sort, ''), false)} />
              </div>
            </ActionTray>
          </div>
        </div>

        <div style={S.panel}>
          {!apps && !error && (
            <div style={UI2.stack(SP2.md)} aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="un2-skel" style={UI2.skeleton('100%', SZ2.field)} />)}
            </div>
          )}
          {apps && apps.length === 0 && <EmptyState icon="ti-file-off" title="No applications yet" text="Applications submitted for this unit will appear here." />}
          {apps && apps.length > 0 && shown.length === 0 && <EmptyState icon="ti-filter-off" text="No applications match your search or filters." />}
          {shown.length > 0 && (
            <table style={S.table} aria-label="Applications grouped by application">
              <thead>
                <tr>
                  {['Application #', 'Applicant #', 'Applicant name', 'Applicant role', 'Source', 'Submitted', 'Application status', 'Screening status', 'Actions']
                    .map((h, i, arr) => <th key={h} scope="col" style={{ ...S.th, ...(i === 0 ? S.thFirst : {}), ...(i === arr.length - 1 ? S.thLast : {}) }}>{h}</th>)}
                </tr>
              </thead>
              {shown.map((g, gi) => {
                const scr = screeningOf(g.screening);
                const span = Math.max(1, g.applicants.length);
                const odd = gi % 2 === 1;
                const appCells = <td rowSpan={span} style={S.td(true, odd)}><span style={S.appNo}>{g.app.applicationNumber}</span></td>;
                const groupCells = (
                  <>
                    <td rowSpan={span} style={S.td(true, odd)}>{g.app.sourceLabel}</td>
                    <td rowSpan={span} style={S.td(true, odd)}>{fmtDate(g.app.submittedAt)}</td>
                    <td rowSpan={span} style={S.td(true, odd)}>
                      {/* Main status as the pill, the PM's sub-status label (exact position) under it — both from the API. */}
                      <span style={S.pill(TONES2.primary)}><span style={S.dot(TONES2.primary)} />{g.app.statusLabel}</span>
                      {g.app.subStatusLabel && <div style={S.meta} data-testid={`sub-status-${g.app.id}`}>{g.app.subStatusLabel}</div>}
                    </td>
                    <td rowSpan={span} style={S.td(true, odd)} data-testid={`screening-${g.app.id}`}>
                      {scr.label
                        ? <span style={S.pill(scr.tone)}><span style={S.dot(scr.tone)} />{scr.label}</span>
                        : <span style={S.meta} title={scr.reason || ''}>—</span>}
                      {scr.score !== null && scr.score !== undefined && (
                        <div style={S.meta}>Score {scr.score}{scr.rank ? ` · Rank ${scr.rank}` : ''}</div>
                      )}
                      {scr.review && <div style={{ ...S.meta, color: TONES2.warning.fg }}>Needs your review</div>}
                    </td>
                    <td rowSpan={span} style={S.td(true, odd)}>
                      <div style={S.actions}>
                        <button type="button" style={S.act} title="View Application" aria-label={`View Application ${g.app.applicationNumber}`}
                          onClick={() => setViewApp(g.app.id)}><i className="ti ti-eye" aria-hidden="true" /></button>
                        <button type="button" style={S.act} title="Processing Details" aria-label={`Processing Details ${g.app.applicationNumber}`}
                          onClick={() => setProcessApp(g.app.id)}><i className="ti ti-player-play" aria-hidden="true" /></button>
                      </div>
                    </td>
                  </>
                );
                const rows = g.applicants.length ? g.applicants : [{ id: `${g.app.id}-none`, seq: '—', number: '', name: '—', role: '' }];
                return (
                  <tbody key={g.app.id} data-testid={`group-${g.app.id}`}>
                    {rows.map((a, i) => (
                      <tr key={a.id} data-testid={`applicant-row-${a.id}`}>
                        {i === 0 && appCells}
                        <td style={S.td(i === 0, odd)} data-testid={`applicant-number-${a.id}`}>{a.number || a.seq}</td>
                        <td style={S.td(i === 0, odd)}>
                          <div>{a.name}</div>
                          {a.statusLabel && <div style={S.meta}>{a.statusLabel}</div>}
                        </td>
                        <td style={S.td(i === 0, odd)}>
                          {a.role && <span style={S.role(a.role === refs.rules.primaryApplicantType)}>{refs.statusLabel('APPLICANT_TYPE', a.role)}</span>}
                        </td>
                        {i === 0 && groupCells}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          )}
        </div>
      </section>

      <ApplicationInvitations unitId={unitId} onOpenApplication={setViewApp} />

      {viewApp && <ApplicationDrawer applicationId={viewApp} onClose={() => setViewApp(null)} />}
      {processApp && (
        <ProcessingDetailsDrawer applicationId={processApp} onClose={() => setProcessApp(null)}
          onChanged={() => { loadScreening(); apiUnitApplications(unitId).then(setApps).catch(() => {}); }} />
      )}
    </>
  );
}
