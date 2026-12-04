// src/pages/Landlord/Listing/listingWizardV2.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// VERSION 2 frame + shared layout styles for the Landlord "Create Listing" wizard (Design System v2).
// The v1 equivalent is listingWizardShared.jsx (ListingPageShell / ListingFooter / LS) — still used by the
// steps that haven't been redesigned yet. Redesigned steps (1 Property, 2 Unit) use this file so every step
// has the identical frame:
//
//   <WizardPage propertyName="LL01" unitLabel="Unit 013" current={2} subtitle="…optional…">
//     <Grid layout="wideLeft"> … cards … </Grid>
//     <WizardFooter … />
//   </WizardPage>
//
//   WizardPage  PageShell (+ ImageBackdrop waves) · Breadcrumb · header (Create Listing 24px · subtitle │
//               Listing Status pill) · StepBar
//   AiAssist    "AI Assist" soft button — disabled with a tooltip until AI Assist is wired up
//   WZ          page-layout styles shared by the steps (tokens only)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { PageShell, Breadcrumb, ImageBackdrop } from '../../../components/layout';
import { StepBar, FIELD2, SelectField, TextLink } from '../../../components/ui';
import { C2, TONES2, FS2, SP2, SZ2, R2, SH2, LAYOUT2, T2, UI2, LH2 } from '../../../constants';
import { STEPS } from './listingWizardShared';
import backdropArt from '../../../assets/landlord/wizard-backdrop.jpg';   // Downloads/image 86.png — waves behind the header

export const WZ = {
  col:       UI2.stack(LAYOUT2.gridGap),                                   // stacked cards in one column
  // last card of a column stretches to the column's height → both columns end on the same line
  fill:      { flex: 1 },
  body:      { paddingTop: SP2.md },                                       // card body under the header line
  fields:    { columnGap: SP2.lg, rowGap: SP2.lg },                        // <Grid two> of form fields
  tiles:     { gap: SP2.sm },                                              // <Grid three> of amenity tiles
  // "Listing Status: Draft" — white pill on the wave art (grey dot · dark semibold text · soft shadow)
  statusPill:  UI2.statusChip(TONES2.neutral),                               // standard v2 status chip
  statusLabel: UI2.statusChipLabel,                                         // "Listing Status:" 500 · "Draft" stays semibold
  aiBtn:     { ...UI2.btn.soft, ...UI2.btnSm, opacity: 0.5, cursor: 'not-allowed' },
  rule:      { ...UI2.divider, margin: `${SP2.lg}px 0` },
  hint:      { ...UI2.text.meta, marginTop: SP2.xxs },
  strong:    { ...UI2.text.title },
  group:     { ...UI2.capsLabel, display: 'block', marginBottom: SP2.sm },  // caps label above a radio / checkbox group
  radios:    { ...UI2.row(SP2.md), flexWrap: 'wrap' },
  checks:    { display: 'flex', flexWrap: 'wrap', columnGap: SP2.xl, rowGap: SP2.sm },
  stateBox:  { ...UI2.empty },
  // listing media tiles (Step 2 photos · videos · floor plan) — selected = raised + blue ✓ badge
  photoTile: (on, url) => ({
    ...UI2.photoTile, aspectRatio: `${SZ2.thumb.w} / ${SZ2.thumb.h}`, width: '100%', padding: 0, border: 'none', cursor: 'pointer',
    ...UI2.center, borderRadius: R2.lg,
    ...(url ? { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
    boxShadow: on ? SH2.controlHover : UI2.photoTile.boxShadow,   // selected = raised (our hover-lift shadow, visible on the white card) + blue ✓ badge, no ring
  }),
  photoIcon: { fontSize: FS2.xxl, color: C2.textSecondary },
  photoCheck:{ ...UI2.checkBadge, position: 'absolute', top: SP2.sm, right: SP2.sm },   // standard selected-tick badge (UI2.checkBadge)
  upload:    { ...UI2.addTile(false), aspectRatio: `${SZ2.thumb.w} / ${SZ2.thumb.h}`, height: 'auto', opacity: 0.6, cursor: 'not-allowed', borderRadius: R2.lg },
  video:     { ...UI2.photoTile, ...UI2.center, aspectRatio: `${SZ2.thumb.w} / ${SZ2.thumb.h}`, borderRadius: R2.lg, background: C2.navyDeep, color: C2.white, fontSize: FS2.xxl },
  plan:      { ...UI2.photoTile, ...UI2.center, aspectRatio: `${SZ2.thumb.w} / ${SZ2.thumb.h}`, borderRadius: R2.lg, color: C2.textSecondary, fontSize: FS2.xxl },
  rowBetween:{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP2.lg },   // text │ switch
  typeRadios:{ ...UI2.row(SP2.md), flexWrap: 'wrap', paddingTop: SP2.md },  // radio pills as a card body
  // Location block — Playfair title + the zip code beside it in plain Inter with a pin icon (Playfair's digits are old-style / uneven)
  hoodRow:   { ...UI2.row(SP2.sm), alignItems: 'baseline', flexWrap: 'wrap' },   // baseline: the small zip sits on the title's text line
  hood:      { ...T2.sectionTitle, margin: 0 },
  zipTag:    { ...UI2.pill(TONES2.primary), gap: SP2.xs, padding: 0, background: 'none', fontVariantNumeric: 'tabular-nums' },   // pill text style, without the box
  areas:     { ...UI2.text.title, marginTop: SP2.sm },
  // PM location block: the Playfair title is the only heading → caps label + plain sans note under it
  areasLabel:{ ...UI2.capsLabel, display: 'block', marginTop: SP2.lg, marginBottom: SP2.xs },
  areasNote: { ...UI2.text.label, fontSize: FS2.xs, margin: 0 },   // small enough to stay on one line in the side column
  mapGap:    { marginTop: SP2.md },
  mapChips:  { display: 'flex', flexWrap: 'wrap', gap: SP2.sm, marginTop: SP2.md },
  title:     { ...T2.sectionTitle, margin: 0 },
  // Page header — title = the standard page/hero title (Playfair 24 semibold, same as the Dashboard / Portfolio /
  // Listings banners) · subtitle = T2.label · status pill on the right of the title line
  head:      { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: SP2.lg, flexWrap: 'wrap' },
  pageTitle: { ...T2.heroHeading, margin: 0 },
  pageSub:   { ...UI2.text.label, marginTop: SP2.sm },
  // the wizard's money value (Step 3 promotion cost · Step 4 total due): the v2 Playfair 400 style (T2.lead) at value size
  amount:    { ...T2.lead, fontSize: FS2.xxl, lineHeight: LH2.none, color: C2.navyDeep },
  // "Changed for this listing" tag beside a field label · "NEW" tag
  changed:   { ...UI2.pill(TONES2.primary), marginLeft: SP2.sm, textTransform: 'none', letterSpacing: 0 },
  labelWrap: { display: 'inline-flex', alignItems: 'center' },
  newTag:    { ...UI2.pill(TONES2.primary) },
  // Step 2 — side-by-side groups · Photos & Media
  pair:      { columnGap: SP2.lg, rowGap: SP2.lg },                        // <Grid two> of side-by-side groups
  labelRow:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: SP2.sm, marginBottom: SP2.sm },
  subtle:    { ...UI2.text.label },
  mediaGap:  { marginTop: SP2.lg },
  // Step 1 — Schools / Restaurants / Transportation groups (PoiGroup)
  poi:       { marginTop: SP2.lg },
  poiHead:   { ...UI2.row(SP2.sm), ...UI2.capsLabel },
  poiIcon:   { fontSize: FS2.lg, color: C2.textSecondary },
  poiItem:   { ...UI2.row(SP2.sm), justifyContent: 'space-between', padding: `${SP2.xs}px 0` },
  poiName:   { ...UI2.text.rowTitle, minWidth: 0, ...UI2.truncate },
  poiDist:   { ...UI2.text.label, flexShrink: 0 },
  poiX:      { ...UI2.btn.icon(SZ2.control.sm), fontSize: FS2.md, color: C2.textSecondary },
  poiAdd:    { ...UI2.row(SP2.sm), marginTop: SP2.sm },
  poiIn:     (grow) => ({ ...FIELD2.inputSm, flex: grow, minWidth: 0 }),
};

// AI Assist isn't wired to anything yet → visibly disabled with a tooltip (same behaviour as the v1 AiAssistButton)
export function AiAssist({ solid = false }) {   // solid = no fade (PM pages); cursor + tooltip still say unavailable
  return (
    <button type="button" style={solid ? { ...WZ.aiBtn, opacity: 1 } : WZ.aiBtn} disabled title="AI Assist isn't available yet — coming soon">
      <i className="ti ti-sparkles" style={UI2.btnIcon} aria-hidden="true" /> AI Assist
    </button>
  );
}

// Standard field (FIELD2.input, 36px) + added chips listed under it (Enter adds) — Nearby Landmarks, Listing Highlights
export function ChipInput({ items, draft, onDraft, onAdd, onRemove, placeholder, label }) {
  return (
    <div style={FIELD2.chipField}>
      <input
        className="un2-focus-ring"
        style={FIELD2.input}
        placeholder={placeholder}
        value={draft}
        onChange={e => onDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onAdd(); } }}
        aria-label={label || placeholder}
      />
      {items.length > 0 && (
        <div style={FIELD2.chipList}>
          {items.map((l, i) => (
            <span key={i} style={FIELD2.chip}>
              {l}
              <button type="button" style={FIELD2.chipX} onClick={() => onRemove(i)} aria-label={`Remove ${l}`}><i className="ti ti-x" aria-hidden="true" /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Wizard header (title · subtitle │ Listing Status pill) + stepper — used by WizardPage and the PM portal frame (PMWizardPage)
export function WizardHeader({ title, subtitle, current, steps = STEPS }) {
  return (
    <>
      <section style={WZ.head}>
        <div style={UI2.minWidth0}>
          <h1 style={WZ.pageTitle}>{title}</h1>
          <div style={WZ.pageSub}>{subtitle}</div>
        </div>
        <span style={WZ.statusPill}><span style={UI2.statusDot(TONES2.neutral)} /><span><span style={WZ.statusLabel}>Listing Status:</span> Draft</span></span>
      </section>
      <StepBar steps={steps} current={current} />
    </>
  );
}

// PageShell + wave backdrop + breadcrumb + "Create Listing" header (status pill) + stepper
export const DEFAULT_SUB = 'Define what is being offered and ensure information for prospects is correct.';

// map preview pins kept clear of the map's top edge (the default top pin touches it)
export const MAP_PINS = [
  { x: '22%', y: '32%' }, { x: '68%', y: '40%' }, { x: '34%', y: '72%' }, { x: '48%', y: '56%', active: true },
];

export function WizardPage({ propertyName, unitLabel, current, steps = STEPS, title = 'Create Listing', subtitle = DEFAULT_SUB, children }) {
  return (
    <PageShell animate backdrop={<ImageBackdrop image={backdropArt} />} activePage="listings" title="UrbanNest Landlord">
      <Breadcrumb regular items={[
        { label: 'Properties', href: '/landlord-portal/portfolio' },
        { label: propertyName || '…', onClick: () => window.history.back() },
        { label: unitLabel },
      ]} />
      <WizardHeader title={title} subtitle={subtitle} current={current} steps={steps} />
      {children}
    </PageShell>
  );
}

// money / text input in the standard field box
export function Field({ value, onChange, placeholder, type = 'text', label, ...rest }) {
  return (
    <input className="un2-focus-ring" style={FIELD2.input} type={type} placeholder={placeholder} value={value}
      onChange={e => onChange(e.target.value)} aria-label={label || placeholder} {...rest} />
  );
}

// Dropdown with a "Custom…" escape hatch — the backend fields are freeform strings, so a stored value that
// isn't one of the fetched option codes is never silently dropped (same behaviour as before, v2 SelectField).
export function DropdownOrCustom({ value, onChange, options, placeholder = 'Select…', customPlaceholder = 'Enter custom value', type = 'text', label }) {
  const optionValues = options.map(o => o.value);
  const isCustom = !!value && !optionValues.includes(value);
  const [customMode, setCustomMode] = useState(isCustom);
  useEffect(() => { if (!isCustom) setCustomMode(false); }, [isCustom]);

  const ddOptions = [...options, { value: '__custom__', label: 'Custom…' }];

  return (
    <>
      <SelectField
        label={label}
        options={ddOptions}
        value={customMode ? '__custom__' : value}
        placeholder={placeholder}
        onChange={v => {
          if (v === '__custom__') { setCustomMode(true); onChange(''); }
          else { setCustomMode(false); onChange(v ?? ''); }
        }}
      />
      {customMode && (
        <input
          className="un2-focus-ring"
          style={FIELD2.input}
          type={type}
          placeholder={customPlaceholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          aria-label={customPlaceholder}
        />
      )}
    </>
  );
}

// one group of nearby places: list + add row (Enter or "+ Add")
export function PoiGroup({ icon, label, items, onAdd, onRemove }) {
  const [nameDraft, setNameDraft] = useState('');
  const [subDraft, setSubDraft] = useState('');
  const [distDraft, setDistDraft] = useState('');

  const submit = () => {
    const name = nameDraft.trim();
    if (!name) return;
    onAdd({ name, sub: subDraft.trim(), distance: distDraft.trim() });
    setNameDraft('');
    setSubDraft('');
    setDistDraft('');
  };
  const onDraftKeyDown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };

  return (
    <div style={WZ.poi}>
      <div style={WZ.poiHead}><i className={`ti ${icon}`} style={WZ.poiIcon} aria-hidden="true" />{label}</div>
      {(!items || items.length === 0) && <p style={WZ.hint}>None added yet</p>}
      {(items || []).map((it, i) => (
        <div key={i} style={WZ.poiItem}>
          <span style={WZ.poiName}>{it.name}{it.sub && <span style={UI2.text.meta}> · {it.sub}</span>}</span>
          <span style={UI2.row(SP2.xs)}>
            {it.distance && <span style={WZ.poiDist}>{it.distance}</span>}
            <button type="button" style={WZ.poiX} onClick={() => onRemove(i)} aria-label={`Remove ${it.name}`}><i className="ti ti-x" aria-hidden="true" /></button>
          </span>
        </div>
      ))}
      <div style={WZ.poiAdd}>
        <input className="un2-focus-ring" style={WZ.poiIn(2)} placeholder="Name" value={nameDraft} onChange={e => setNameDraft(e.target.value)} onKeyDown={onDraftKeyDown} aria-label={`${label} name`} />
        <input className="un2-focus-ring" style={WZ.poiIn(2)} placeholder="Type (optional)" value={subDraft} onChange={e => setSubDraft(e.target.value)} onKeyDown={onDraftKeyDown} aria-label={`${label} type`} />
        <input className="un2-focus-ring" style={WZ.poiIn(1.4)} placeholder="Distance" value={distDraft} onChange={e => setDistDraft(e.target.value)} onKeyDown={onDraftKeyDown} aria-label={`${label} distance`} />
        <TextLink arrow={false} onClick={submit}>+ Add</TextLink>
      </div>
    </div>
  );
}
