/**
 * WebsiteEditorV2.jsx — Design System v2 look of the website editor (PM Portal)
 * Route: /pm-portal/marketing/websites/:siteId/edit  (data + Save / Publish stay in WebsiteEditorPage.jsx)
 *
 *   Breadcrumb  My Websites › <site name>
 *   DetailHeader (= PM Property / Unit detail): site name · address + status pill │ Save (soft) · Publish (brand)
 *   StatsLine   Pages · Personalised · Fields filled in (= Account Settings stats strip)
 *   Notices     flat tinted banners (no border)
 *   <Grid wideRight>  (preview keeps the wide column)
 *     Website details card — one block per page (titleLg heading, section rule between blocks), each content group
 *                            a divided list row (title · "n of m fields filled" · Complete · chevron) that opens its fields;
 *                            fields = VERSION 2 FORM STANDARD (FormField caps label · FIELD2 boxes)
 *     Preview card (sticky) — page picker (SelectField) · website (WebsiteRenderer) in a UI2.inset tint panel ·
 *                            UI2.cardFoot: address + Open website (TextLink)
 *   PageFooter
 *
 * Same behaviour as the v1 ContentForm (that file is shared with the UN Admin template editor, so it is
 * not touched): same groups, site-wide group open first, "n / m filled", template-default hints,
 * hidden pages marked, fieldset disabled when the user can't edit or the site is archived.
 */

import React, { useEffect } from 'react';
import { PMPageShell, Grid, PageFooter, PageWave, Breadcrumb } from '../../components/layout';
import { SectionCard, EmptyState, DetailHeader, StatsLine, FormField, SelectField, FIELD2, ExpandRow, ColorField, TextLink } from '../../components/ui';
import { C2, TONES2, R2, FS2, SP2, SZ2, T2, UI2 } from '../../constants';
import { WZ } from '../Landlord/Listing/listingWizardV2';   // shared v2 form-layout styles (body · rule · hint)
import WebsiteRenderer from '../../components/website/WebsiteRenderer';
import { withDefaults } from '../UNAdminPortal/Configurations/WebsiteTemplates/ContentForm';
import { savePreview, readPreview, previewPath } from '../../components/website/previewStore';

// banner tones — warnings use red (no amber in v2)
const BANNER = {
  error:   { tone: TONES2.error,   icon: 'ti-alert-circle' },
  warning: { tone: TONES2.error,   icon: 'ti-alert-triangle' },
  success: { tone: TONES2.success, icon: 'ti-circle-check' },
  info:    { tone: TONES2.primary, icon: 'ti-info-circle' },
};

// friendly placeholder per field type
const PLACEHOLDER = {
  EMAIL: 'name@example.com', URL: 'https://', PHONE: 'Phone number', IMAGE: 'Image web address (upload comes with websites)',
  LONG_TEXT: 'Write something…',
};


const S = {
  // heading: copy takes the row, actions stay on the right
  actions:  { ...UI2.row(SP2.sm), flexShrink: 0 },
  off:      { cursor: 'not-allowed' },   // unavailable: full look, no fade
  banners:  UI2.stack(SP2.sm),
  banner:   (t) => ({ ...UI2.tintRow, alignItems: 'flex-start', background: t.tint, color: t.fg, ...T2.body }),   // = the v2 notice strip (UI2.tintRow) in the message tone
  bannerX:  (t) => ({ ...UI2.btn.link, color: t.fg, padding: 0 }),

  layout:   { alignItems: 'start' },
  sticky:   { position: 'sticky', top: SP2.lg },

  // editor card
  body:     WZ.body,   // card body under the header line (= v2 form cards)
  // page blocks: WZ.rule between them (form section rule) · caps heading + hint → rows 8
  blockHead:     { ...UI2.stack(SP2.xxs), marginBottom: SP2.sm },
  blockTitleRow: UI2.row(SP2.md),
  grid:     UI2.stack(SP2.lg),   // one field per row (narrow form column) · form-standard 16 between fields
  fieldset: { border: 'none', padding: 0, margin: 0, minWidth: 0 },

  // preview card: page picker in the header · website in a tint panel · footer with the address + Open website
  picker:   { width: SZ2.searchSm },
  // "Open full preview" — small round icon button right after the card title (UI2.btn.icon, control.sm)
  titleRow: { ...UI2.row(SP2.xs), minWidth: 0 },
  openFull: { ...UI2.btn.icon(SZ2.control.sm), fontSize: FS2.lg, color: C2.textSecondary },
  frame:    { ...UI2.inset, padding: SP2.sm },                                     // tint panel (no border)
  viewport: { borderRadius: R2.md, overflow: 'hidden auto', background: C2.white,   // the website itself, scrolls inside
              maxHeight: `calc(100vh - ${SZ2.topbar * 5}px)`, minHeight: SZ2.textarea * 4 },
  foot:     { ...UI2.cardFoot, marginTop: SP2.lg },
  footTxt:  { ...UI2.truncate, minWidth: 0 },
};

function Banner({ kind = 'info', onClose, children }) {
  const b = BANNER[kind] || BANNER.info;
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} style={S.banner(b.tone)}>
      <i className={`ti ${b.icon}`} aria-hidden="true" style={{ marginTop: SP2.xxs }} />
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" style={S.bannerX(b.tone)}><i className="ti ti-x" aria-hidden="true" /></button>
      )}
    </div>
  );
}

// ── one field (VERSION 2 FORM STANDARD) ─────────────────────────────────────
function Field({ field, value, onChange }) {
  const common = { className: 'un2-focus-ring', value: value || '', onChange: e => onChange(e.target.value) };
  let control;
  if (field.type === 'LONG_TEXT') {
    control = <textarea style={FIELD2.textarea} {...common} placeholder={PLACEHOLDER.LONG_TEXT} />;
  } else if (field.type === 'COLOR') {
    control = <ColorField value={value} onChange={onChange} ariaLabel={field.label} />;
  } else {
    const htmlType = { EMAIL: 'email', URL: 'url', PHONE: 'tel' }[field.type] || 'text';
    control = <input type={htmlType} style={FIELD2.input} {...common} placeholder={PLACEHOLDER[field.type] || 'Enter text'} />;
  }
  return (
    // = Add Property / listing wizard fields: FormField spaces control → hint; hint = WZ.hint
    <FormField label={field.label}>
      {control}
      {field.default && value === field.default && <span style={WZ.hint}>Template default — edit to personalise</span>}
      {field.default && !value && <span style={WZ.hint}>Empty — the template default will be used</span>}
    </FormField>
  );
}

// ── one collapsible content group = a standard divided list row (UI2.listRow + un2-row-divided) ──
function Group({ title, fields, values, onChange, defaultOpen }) {
  if (!fields.length) return null;
  const filled = fields.filter(f => values[f.key]).length;
  const complete = filled === fields.length;
  return (
    <ExpandRow title={title} meta={`${filled} of ${fields.length} fields filled`} defaultOpen={defaultOpen}
      status={complete && <span style={UI2.statusPill(TONES2.success)}><span style={UI2.statusDot(TONES2.success)} aria-hidden="true" />Complete</span>}>
      <div style={S.grid}>
        {fields.map(f => <Field key={f.key} field={f} value={values[f.key]} onChange={v => onChange(f.key, v)} />)}
      </div>
    </ExpandRow>
  );
}

// one block per page: caps sub-heading (= PM My Profile / wizard group label) · meta (hint) · group rows;
// blocks split by the form rule (WZ.rule)
function Block({ first, title, meta, hidden, children }) {
  return (
    <div>
      {!first && <div style={WZ.rule} />}
      <div style={S.blockHead}>
        <div style={S.blockTitleRow}>
          <span style={UI2.capsLabel}>{title}</span>
          {hidden && <span style={UI2.statusPill(TONES2.neutral)}>Hidden</span>}
        </div>
        {meta && <span style={WZ.hint}>{meta}</span>}
      </div>
      <div>{children}</div>
    </div>
  );
}

// ── the content form (same content shape + behaviour as ContentForm with markDefaults) ──
function ContentFormV2({ structure, content, onChange }) {
  const site = content?.site || {};
  const pages = content?.pages || {};
  const setSite = (key, value) => onChange({ ...content, site: { ...site, [key]: value } });
  const setSection = (page, section, key, value) => onChange({
    ...content,
    pages: { ...pages, [page]: { ...(pages[page] || {}), [section]: { ...((pages[page] || {})[section] || {}), [key]: value } } },
  });

  return (
    <div>
      <Block first title="Site-wide" meta="Name, branding and contact details shown on every page">
        <Group title="Site-wide content" fields={structure?.site_fields || []} values={site} onChange={setSite} defaultOpen />
      </Block>
      {(structure?.pages || []).map(p => {
        const n = (p.sections || []).filter(s => (s.fields || []).length).length;
        return (
          <Block key={p.page} title={readable(p.title || p.page)} hidden={!p.enabled} meta={`${n} ${n === 1 ? 'section' : 'sections'}`}>
            {(p.sections || []).map(s => (
              <Group key={s.section}
                title={readable(s.title || s.section)}
                fields={s.fields || []}
                values={(pages[p.page] || {})[s.section] || {}}
                onChange={(key, value) => setSection(p.page, s.section, key, value)}
                defaultOpen={false} />
            ))}
          </Block>
        );
      })}
    </div>
  );
}

// a template CODE ("KEY_STATS", "HERO") as words ("Key Stats", "Hero") — real titles are left as typed
function readable(text) {
  const t = String(text || '');
  if (/[a-z]/.test(t)) return t;
  return t.toLowerCase().split(/[_\s]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
}

// every field the template defines + how many hold a value
function completion(structure, content) {
  let total = 0; let filled = 0;
  const count = (fields, values) => (fields || []).forEach(f => { total += 1; if ((values || {})[f.key]) filled += 1; });
  count(structure?.site_fields, content?.site);
  (structure?.pages || []).forEach(p => (p.sections || []).forEach(s => count(s.fields, content?.pages?.[p.page]?.[s.section])));
  return { total, filled, pct: total ? Math.round((filled / total) * 100) : 0 };
}

export default function WebsiteEditorV2({
  site, notice, onCloseNotice, onBack, statusText, canEdit, busy, dirty, onSave, onPublish,
  manifest, content, onContentChange, pages, currentPage, onPage, cards, authLoading,
}) {
  const siteName = (site && site.site_name) || 'Website';
  const archived = Boolean(site && site.archived_at);
  const liveLink = site && site.slug ? `/site/${site.slug}` : null;

  // Full-width preview in a new tab: hand the CURRENT state (unsaved edits included) over; once it is open,
  // keep it in step with every edit (previewStore — localStorage, nothing leaves the browser).
  // slug goes along so the preview tab can load the listings itself (they may still be loading here).
  const previewData = () => ({ manifest, content: withDefaults(content, manifest && manifest.structure), page: currentPage, cards, slug: site && site.slug });
  const openFullPreview = () => {
    if (!site || !manifest) return;
    savePreview(site.id, previewData());
    window.open(previewPath('pm', site.id), '_blank', 'noopener');
  };
  // Keep an opened preview in step — also after this page reloads (a stored preview = one was opened).
  useEffect(() => {
    if (site && manifest && readPreview(site.id)) savePreview(site.id, previewData());
  }, [content, manifest, cards]);   // eslint-disable-line react-hooks/exhaustive-deps

  const done = completion(manifest && manifest.structure, content);
  const saveOff = busy || !dirty;

  const shell = (children) => (
    <PMPageShell activeId="websites-manage" animate backdrop={<PageWave />} searchPlaceholder="Search properties, units, tenants…">
      <Breadcrumb regular items={[{ label: 'My Websites', onClick: onBack }, { label: siteName }]} />

      {/* ── HEADER: the standard v2 detail header (= PM Property / Unit detail) — name · address + status pill │ actions ── */}
      <DetailHeader
        title={siteName}
        // status = plain coloured word after the address (UI2.statusPill — no background), not a tinted badge
        meta={site ? (
          <>
            {liveLink || 'Website address is assigned when you publish'}
            <span style={{ ...UI2.statusPill(liveLink ? TONES2.success : TONES2.primary), marginLeft: SP2.md }}>{statusText}</span>
          </>
        ) : null}
        metaIcon={null}
        aside={site && canEdit && !archived && (
          <div style={S.actions}>
            <button type="button" className="un2-btn" style={saveOff ? { ...UI2.btn.soft, ...S.off } : UI2.btn.soft} disabled={saveOff} onClick={onSave}
              title={!dirty ? 'No unsaved changes' : undefined}>
              <i className="ti ti-device-floppy" style={UI2.btnIcon} aria-hidden="true" /> Save
            </button>
            <button type="button" className="un2-btn" style={busy ? { ...UI2.btn.brand, ...S.off } : UI2.btn.brand} disabled={busy} onClick={onPublish}>
              <i className="ti ti-rocket" style={UI2.btnIcon} aria-hidden="true" /> Publish
            </button>
          </div>
        )}
      />

      {/* ── summary = the Account Settings stats strip (ui/StatsLine — PM Transactions / Services / Integrations) ── */}
      {site && (
        <StatsLine ariaLabel="Website summary" stats={[
          { icon: 'ti-files',         label: 'Pages',            value: `${pages.length} ${pages.length === 1 ? 'Page' : 'Pages'}` },
          { icon: 'ti-chart-donut-3', label: 'Personalised',     value: `${done.pct}%` },
          { icon: 'ti-forms',         label: 'Fields filled in', value: `${done.filled} of ${done.total}` },
        ]} />
      )}
      {children}
      <PageFooter />
    </PMPageShell>
  );

  if (authLoading) return shell(null);
  if (!site) {
    return shell(notice
      ? <Banner kind={notice.kind}>{notice.text}</Banner>
      : <EmptyState icon="ti-loader" text="Loading website…" />);
  }

  const banners = [
    notice && <Banner key="n" kind={notice.kind} onClose={onCloseNotice}>{notice.text}</Banner>,
    site.effective_suspended && <Banner key="s" kind="warning">Your subscription is not active, so this website is not shown publicly and can't be published.</Banner>,
    archived && <Banner key="a" kind="info">This website is archived. Restore it from the websites list to edit or publish it.</Banner>,
  ].filter(Boolean);

  return shell(
    <>
      {banners.length > 0 && <div style={S.banners}>{banners}</div>}

      <Grid layout="wideRight" style={S.layout}>
        <SectionCard as="section" title="Website details"
          subtitle="Started for you from the template — nothing is mandatory; empty fields use the template default.">
          <div style={S.body}>
            <fieldset disabled={!canEdit || archived} style={S.fieldset}>
              <ContentFormV2 structure={manifest && manifest.structure} content={content} onChange={onContentChange} />
            </fieldset>
          </div>
        </SectionCard>

        <div style={S.sticky}>
          <SectionCard as="section"
            title={(
              <span style={S.titleRow}>
                Preview
                <button type="button" className="un2-btn" style={S.openFull} onClick={openFullPreview} disabled={!manifest}
                  title="Open full preview in a new tab" aria-label="Open full preview in a new tab">
                  <i className="ti ti-external-link" aria-hidden="true" />
                </button>
              </span>
            )}
            subtitle={site.slug ? 'Showing your live listings.' : 'Your eligible listings appear here once published.'}
            action={(
              <div style={S.picker}>
                <SelectField label="Preview page" value={currentPage || ''} onChange={onPage}
                  options={pages.map(p => ({ value: p.page, label: p.title || p.page }))} />
              </div>
            )}>
            <div style={S.body}>
              {/* the website sits in a soft tint panel (UI2.inset — boxes inside a card: tint, no border) */}
              <div style={S.frame}>
                <div style={S.viewport}>
                  <WebsiteRenderer manifest={manifest} content={withDefaults(content, manifest && manifest.structure)} page={currentPage} mode="preview"
                    data={{ properties: cards, property: { status: 'empty', item: null } }}
                    onNavigate={onPage} />
                </div>
              </div>
            </div>
            {/* card footer (UI2.cardFoot): address · Open website (TextLink) — the v1 live link */}
            <div style={S.foot}>
              <span style={S.footTxt}>{liveLink ? `Live at ${liveLink}` : 'Not published yet'}</span>
              {liveLink && <TextLink onClick={() => window.open(liveLink, '_blank', 'noopener,noreferrer')}>Open website</TextLink>}
            </div>
          </SectionCard>
        </div>
      </Grid>
    </>
  );
}
