// src/pages/PMPortal/Leasing/Applications/PortfolioApplications.jsx
//
// Leasing → Applications, Screen 1 — portfolio view.
//
// Default: only the properties and units that have ACTIVE applications
// (submitted and not closed — the backend's activeApplications count).
// Filters: Property and Unit multi-selects listing EVERY property / unit the
// PM may manage leasing for (LEASING scope). A selected property shows its
// units with active applications; a selected unit is always shown. Anything
// selected without active applications says "No Active Applications".
//
// Unit card (reference design): photo with a glass tag SINGLE (01) /
// MULTIPLE (nn) = active applications · unit type · "Unit 402-B" ·
// "Total applications  05 Received" (all non-draft applications, closed
// included). The card opens the unit's applications (Screen 2).
// Data: GET received/portfolio/. Nothing hardcoded.

import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../../../../components/ui';
import { C2, F2, FS2, FW2, R2, SH2, SP2, T2, TONES2, UI2, pad } from '../../../../constants';
import { apiApplicationsPortfolio } from './applicationsApi';
import MultiSelectMenu from './MultiSelectMenu';

const NO_ACTIVE = 'No Active Applications';

const S = {
  section:  UI2.pageSection,
  toolbar:  { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap' },
  scope:    { ...T2.label, margin: 0 },
  tools:    { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  propHead: { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap', alignItems: 'flex-end' },
  propText: { ...UI2.stack(SP2.xxs), minWidth: 0 },
  propName: { ...T2.sectionTitle, fontSize: T2.pageTitle.fontSize, margin: 0 },
  propAddr: { ...T2.label, margin: 0 },
  propTot:  { ...T2.label },
  grid:     { display: 'grid', gap: SP2.xl, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' },
  card:     (clickable) => ({
    display: 'flex', flexDirection: 'column', padding: 0, border: 'none', textAlign: 'left', overflow: 'hidden',
    background: C2.white, borderRadius: R2.xxl, boxShadow: SH2.glass, fontFamily: F2.body,
    cursor: clickable ? 'pointer' : 'default', minWidth: 0,
  }),
  photo:    { position: 'relative', height: 200, background: C2.surfaceMuted, overflow: 'hidden', flexShrink: 0 },
  img:      { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  noPhoto:  { ...UI2.center, height: '100%', color: C2.textSubtle, fontSize: FS2.display },
  tag:      {
    position: 'absolute', top: SP2.lg, left: SP2.lg, padding: pad(SP2.xs, SP2.md), borderRadius: R2.pill,
    background: 'rgba(255,255,255,0.88)', color: C2.navy, fontSize: FS2.sm, fontWeight: FW2.semibold,
    letterSpacing: '0.04em', textTransform: 'uppercase', boxShadow: SH2.control, backdropFilter: 'blur(6px)',
  },
  body:     { ...UI2.stack(SP2.sm), padding: pad(SP2.xl, SP2.xxl, SP2.xxl) },
  eyebrow:  { ...T2.eyebrow, fontSize: FS2.xs, color: C2.textSecondary },
  title:    { fontFamily: F2.heading, fontSize: FS2.xxxl, fontWeight: FW2.regular, color: C2.navyDeep, margin: 0, ...UI2.truncate },
  totRow:   { display: 'flex', alignItems: 'flex-end', gap: SP2.xl, marginTop: SP2.md },
  totLbl:   { ...T2.body, color: C2.textSecondary, lineHeight: 1.35 },
  totVal:   { fontSize: FS2.xl, fontWeight: FW2.semibold, color: TONES2.success.fg, lineHeight: 1.35 },
  none:     { ...T2.body, color: C2.textSecondary, marginTop: SP2.md },
  noneProp: { ...UI2.card, ...T2.body, color: C2.textSecondary },
  error:    UI2.errorBanner,
};

const two = (n) => String(n).padStart(2, '0');
const plural = (n) => `${n} application${n === 1 ? '' : 's'}`;

function UnitCard({ property, unit, onOpen }) {
  const active = unit.activeApplications || 0;
  const clickable = unit.applicationsReceived > 0;
  const Tag = clickable ? 'button' : 'div';
  return (
    <Tag type={clickable ? 'button' : undefined} className={clickable ? 'un2-raise' : undefined} style={S.card(clickable)}
      data-testid={`unit-${unit.unitId}`} onClick={clickable ? () => onOpen(property, unit) : undefined}
      aria-label={clickable ? `Unit ${unit.unitNumber}, ${property.propertyName}: ${plural(active)} active, open applications` : undefined}>
      <div style={S.photo}>
        {unit.photoUrl
          ? <img src={unit.photoUrl} alt="" style={S.img} />
          : <div style={S.noPhoto}><i className="ti ti-door" aria-hidden="true" /></div>}
        {active > 0 && <span style={S.tag}>{active === 1 ? `Single (${two(active)})` : `Multiple (${two(active)})`}</span>}
      </div>
      <div style={S.body}>
        <span style={S.eyebrow}>{unit.unitTypeLabel || property.propertyName}</span>
        <h3 style={S.title}>Unit {unit.unitNumber}</h3>
        {active > 0 ? (
          <div style={S.totRow}>
            <span style={S.totLbl}>Total<br />applications</span>
            <span style={S.totVal} data-testid={`unit-received-${unit.unitId}`}>{two(unit.applicationsReceived)}<br />Received</span>
          </div>
        ) : <div style={S.none} data-testid={`unit-none-${unit.unitId}`}>{NO_ACTIVE}</div>}
      </div>
    </Tag>
  );
}

// Which properties / units to show for the current filters.
export function visiblePortfolio(portfolio, propIds, unitIds) {
  const props = new Set(propIds);
  const units = new Set(unitIds);
  const out = [];
  portfolio.forEach((p) => {
    const pickedHere = p.units.filter((u) => units.has(u.unitId));
    let shown;
    if (pickedHere.length) shown = pickedHere;                                   // selected units: always shown
    else if (props.has(p.propertyId)) shown = p.units.filter((u) => u.activeApplications > 0);
    else if (!props.size && !units.size) shown = p.units.filter((u) => u.activeApplications > 0);
    else return;                                                                 // filtered out
    if (!shown.length && !props.has(p.propertyId)) return;                      // default view: no active → hidden
    out.push({ ...p, shownUnits: shown });
  });
  return out;
}

export default function PortfolioApplications({ onOpenUnit }) {
  const [portfolio, setPortfolio] = useState(null);
  const [error, setError] = useState(null);
  const [propIds, setPropIds] = useState([]);
  const [unitIds, setUnitIds] = useState([]);

  const load = () => {
    setError(null);
    apiApplicationsPortfolio().then(setPortfolio).catch((e) => setError(e.message));
  };
  useEffect(() => { load(); }, []);

  const propOptions = useMemo(() => (portfolio || []).map((p) => ({ value: p.propertyId, label: p.propertyName })), [portfolio]);
  // Units grouped under their property; narrowed to the selected properties when any are selected.
  const unitOptions = useMemo(() => (portfolio || [])
    .filter((p) => !propIds.length || propIds.includes(p.propertyId))
    .flatMap((p) => p.units.map((u) => ({ value: u.unitId, label: `Unit ${u.unitNumber}`, group: p.propertyName }))),
  [portfolio, propIds]);
  const onProps = (ids) => {
    setPropIds(ids);
    if (ids.length && portfolio) {   // keep only units that still belong to a selected property
      const allowed = new Set(portfolio.filter((p) => ids.includes(p.propertyId)).flatMap((p) => p.units.map((u) => u.unitId)));
      setUnitIds((cur) => cur.filter((id) => allowed.has(id)));
    }
  };

  if (error) {
    return (
      <div role="alert" style={S.error}>
        <i className="ti ti-alert-circle" aria-hidden="true" /> {error} —{' '}
        <button type="button" style={UI2.btn.link} onClick={load}>Retry</button>
      </div>
    );
  }
  if (!portfolio) {
    return (
      <div style={UI2.stack(SP2.md)} aria-busy="true">
        {[0, 1].map((i) => <div key={i} className="un2-skel" style={UI2.skeleton('100%', 260)} />)}
      </div>
    );
  }

  const filtered = propIds.length > 0 || unitIds.length > 0;
  const shown = visiblePortfolio(portfolio, propIds, unitIds);

  return (
    <>
      <section style={S.section} aria-label="Portfolio filters">
        <div style={S.toolbar}>
          <p style={S.scope}>{filtered ? 'Showing your selection.' : 'Showing properties and units with active applications.'}</p>
          <div style={S.tools}>
            <MultiSelectMenu title="Properties" icon="ti-building" allLabel="All properties" options={propOptions}
              value={propIds} onChange={onProps} emptyText="No properties yet." />
            <MultiSelectMenu title="Units" icon="ti-door" allLabel="All units" options={unitOptions}
              value={unitIds} onChange={setUnitIds} emptyText="No units yet." />
          </div>
        </div>
      </section>

      {shown.length === 0 && (
        <div style={UI2.card}><EmptyState icon="ti-file-off" title={NO_ACTIVE}
          text={filtered ? 'Nothing in your selection has active applications.' : 'Applications awaiting a decision will appear here by unit.'} /></div>
      )}

      {shown.map((p) => (
        <section key={p.propertyId} style={S.section} aria-label={p.propertyName} data-testid={`property-${p.propertyId}`}>
          <div style={S.propHead}>
            <div style={S.propText}>
              <h2 style={S.propName}>{p.propertyName}</h2>
              {p.address && <p style={S.propAddr}>{p.address}</p>}
            </div>
            <span style={S.propTot}>{plural(p.activeApplications)} active</span>
          </div>
          {p.shownUnits.length === 0
            ? <div style={S.noneProp} data-testid={`property-none-${p.propertyId}`}>{NO_ACTIVE}</div>
            : (
              <div style={S.grid}>
                {p.shownUnits.map((u) => <UnitCard key={u.unitId} property={p} unit={u} onOpen={onOpenUnit} />)}
              </div>
            )}
        </section>
      ))}
    </>
  );
}

