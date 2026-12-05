// WebsitesPage.jsx — Phase 3 Stage 3.5: the Website service in the PM and
// Landlord portals.
//
// Routes: /pm-portal/marketing/websites   (Org PM, Independent PM, Org staff
//                                          with MARKETING_WEBSITE)
//         /landlord-portal/website        (Landlord)
//
// Wired to the existing Stage 3.4 endpoints (allocation, list, create,
// archive, restore) and the Stage 3.5 publish route:
//   - allocation card: included / purchased / consumed / available
//     (+ discrepancy) exactly as the backend computes it; nothing is
//     recalculated here. "Buy more" opens the existing add-on purchase for the
//     Website service (account owners only, A12).
//   - create: an eligible published template (never preselected) and, when
//     the template's purpose needs one (configured anchor rule, returned by
//     the allocation endpoint), the property the website is for.
//   - archive / restore / publish / edit; effective suspension shown.
// Permissions: the backend decides. For Org staff the buttons follow the
// effective MARKETING_WEBSITE permission map (can()).

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { SectionCard, DataTable, EmptyState, HeroStats, PanelModal } from '../../components/ui';
import { PMPageShell, Breadcrumb, PageFooter, ImageBackdrop } from '../../components/layout';
import { C2, SP2, SZ2, UI2, T2, TONES2, ACCENT2, accentTone } from '../../constants';
import backdropArt from '../../assets/landlord/wizard-backdrop.jpg';   // soft blue wave lines (= PM Listings / Approvals)
import { billingApi, identityFor, websiteApi } from '../AccountBilling/accountApi';
import {
  Field, Notice, PAGE, PortalShell, errorText, formatDate, statusLabel, useBillingOptions,
} from '../AccountBilling/billingShared';
import { AddonPurchaseModal } from '../AccountBilling/AccountBillingPage';

export const MODULE_WEBSITE = 'MARKETING_WEBSITE';

// ── Page layout (Design System v2) — the PM list-page pattern (PM Listings / Approvals are the reference):
//   Breadcrumb (regular) · open header block: title + subtitle │ Buy more · Create website, HeroStats under it
//   (allocation) · allocation notices · "Your websites" SectionCard (DataTable) · PageFooter.
//   Every look is a v2 token / component; nothing typed here. No yellow: allocation warnings use the red tone.
const S = {
  headBlock: UI2.pageHead.block,
  headRow:   UI2.pageHead.row,
  head:      UI2.pageHead.copy,
  title:     UI2.pageHead.title,
  sub:       UI2.pageHead.sub,
  statsGap:  UI2.pageHead.stats,
  headActions: { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  notices:   UI2.stack(SP2.sm),
  cellRow:   { ...UI2.row(SP2.sm), flexWrap: 'nowrap', justifyContent: 'flex-end' },   // right-aligned → Archive / Restore line up in every row
  rowBtn:    { ...UI2.btn.soft, ...UI2.btnSm },
  rowBtnOut: { ...UI2.btn.outline, ...UI2.btnSmStd },   // fixed standard width (= row buttons on PM Listings)
  link:      { ...UI2.btn.link, textDecoration: 'none' },
};

// Website status → v2 status word (dot + coloured word, = PM Listings). Archived grey · suspended red ·
// live / published green · anything else (draft) brand blue.
const ARCHIVED = { ...TONES2.neutral, strong: C2.primary };   // archived: dot in the link blue (C2.primary), word stays grey
function siteTone(r) {
  if (r.archived_at) return ARCHIVED;
  if (r.effective_suspended || /SUSPEND/i.test(r.status || '')) return TONES2.error;
  if (/LIVE|PUBLISH/i.test(r.status || '') || r.published_at) return TONES2.success;
  return TONES2.primary;
}
function StatusWord({ tone, children }) {
  return <span style={UI2.statusPill(tone)}><span style={UI2.statusDot(tone)} />{children}</span>;
}

export function websiteRoutes(portal) {
  const base = portal === 'landlord' ? '/landlord-portal/website' : '/pm-portal/marketing/websites';
  return { list: base, edit: (siteId) => `${base}/${siteId}/edit` };
}

function CreateModal({ id, allocation, onClose, onCreated }) {
  const [templates, setTemplates] = useState(null);
  const [properties, setProperties] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [anchorId, setAnchorId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    websiteApi.templates(id).then(setTemplates).catch(e => setError(errorText(e)));
  }, [id]);
  const template = (templates || []).find(t => String(t.id) === String(templateId));
  const needsAnchor = template && (allocation.anchor_required_purposes || []).includes(template.purpose);
  useEffect(() => {
    if (needsAnchor && properties.length === 0) websiteApi.properties().then(setProperties).catch(() => setProperties([]));
  }, [needsAnchor, properties.length]);

  const create = async () => {
    setBusy(true); setError(null);
    try {
      const res = await websiteApi.create(id, Number(templateId), needsAnchor ? Number(anchorId) : null);
      onCreated(res.data);
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };

  // = the v2 pop-up (PanelModal, layout "photo" — the same template as PM Bank Accounts → Assign Bank Account:
  //   daytime building + round white edge, logo │ icon + title on the white side; height follows the content)
  //   Same content as before: title · subtitle · template choices · property field · Cancel / Create.
  return (
    <PanelModal layout="photo" icon="ti-world" width={SZ2.panelModal.sm.minW} title="Create a website" subtitle="Choose one of UrbanNest's published templates." onClose={onClose}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose}>Cancel</button>
        <button type="button" className="un2-btn" style={UI2.btn.brand} disabled={busy || !templateId || (needsAnchor && !anchorId)} onClick={create}>Create website</button>
      </>}>
      <div style={UI2.stack(SP2.md)}>
        {error && <Notice kind="error">{error}</Notice>}
        {templates && templates.length === 0 && <Notice kind="info">No website templates are available for your account yet.</Notice>}
        {(templates || []).map(t => (
          <label key={t.id} style={{ ...UI2.card, ...UI2.row(SP2.md), cursor: 'pointer', padding: SP2.lg,
            outline: String(templateId) === String(t.id) ? `2px solid ${TONES2.primary.strong}` : 'none' }}>
            <input type="radio" name="template" checked={String(templateId) === String(t.id)}
              onChange={() => { setTemplateId(t.id); setAnchorId(''); }} />
            <div style={UI2.stack(SP2.xxs)}>
              <span style={UI2.text.title}>{t.name}</span>
              {t.description && <span style={T2.caption}>{t.description}</span>}
            </div>
          </label>
        ))}
        {needsAnchor && (
          <Field label="Property this website is for" hint="Each property can have one active website.">
            <select style={PAGE.input} value={anchorId} onChange={e => setAnchorId(e.target.value)}>
              <option value="">Select a property</option>
              {properties.map(p => <option key={p.id} value={p.id}>{p.name || [p.street1, p.city].filter(Boolean).join(', ')}</option>)}
            </select>
          </Field>
        )}
      </div>
    </PanelModal>
  );
}

export default function WebsitesPage({ portal = 'pm' }) {
  const { user, authLoading, can } = useAuth();
  const navigate = useNavigate();
  const id = useMemo(() => identityFor(user, portal), [user, portal]);
  const routes = websiteRoutes(portal);
  const { options } = useBillingOptions();
  const [allocation, setAllocation] = useState(null);
  const [sites, setSites] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [creating, setCreating] = useState(false);
  const [buying, setBuying] = useState(null);
  const [methods, setMethods] = useState([]);
  const [busy, setBusy] = useState(null);

  const reload = useCallback(async () => {
    if (!id) return;
    try {
      const [a, s] = await Promise.all([websiteApi.allocation(id), websiteApi.list(id)]);
      setAllocation(a); setSites(s); setError(null);
    } catch (e) { setError(errorText(e)); }
  }, [id]);
  useEffect(() => { reload(); }, [reload]);

  const canAdd = !id || !id.isStaff || can(MODULE_WEBSITE, 'add');
  const canEdit = !id || !id.isStaff || can(MODULE_WEBSITE, 'edit');
  const isOwner = allocation ? allocation.is_owner : false;

  const act = async (site, fn, verb) => {
    setBusy(site.id); setNotice(null);
    try { const res = await fn(id, site.id); setNotice({ kind: 'success', text: res.data.detail || `${verb} done.` }); await reload(); }
    catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
    finally { setBusy(null); }
  };

  const buyMore = async () => {
    setNotice(null);
    try {
      const overview = await billingApi.overview(id);
      const option = (overview.addon_options || []).find(o => o.service_id === allocation.service_id);
      if (!option) {
        setNotice({ kind: 'warning', text: 'Additional websites are not offered as an add-on on your current plan.' });
        return;
      }
      setMethods(overview.payment_methods || []);
      setBuying(option);
    } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
  };

  const ready = id && !error && allocation && sites;
  const notices = ready ? [
    !allocation.entitled && { kind: 'error', text: `Your account has no website allocation right now (${allocation.reason || 'not entitled'}). New websites can't be created until your subscription includes or you buy the Website service.` },
    allocation.entitled && allocation.available < 1 && { kind: 'info', text: 'All your website allocations are in use. Archive a website or buy more to create another.' },
    allocation.discrepancy > 0 && { kind: 'error', text: `You are using ${allocation.discrepancy} more website(s) than your current entitlement. Existing websites are kept; archive one or buy more.` },
  ].filter(Boolean) : [];

  let body = null;
  if (authLoading) body = null;
  else if (!id) body = <Notice kind="info">Websites are available to Property Manager and Landlord accounts.</Notice>;
  else if (error) body = <Notice kind="error">{error}</Notice>;
  else if (!ready) body = <EmptyState icon="ti-loader" text="Loading websites…" />;
  else {
    body = (
      <SectionCard as="section" title="Your websites"
        subtitle="Websites in draft, live or suspended use an allocation; archived websites don't.">
        <DataTable rowKey={r => r.id}
          columns={[
            { key: 'name', label: 'Website', type: 'primary', render: r => r.site_name || `Website #${r.id}` },
            { key: 'status', label: 'Status', type: 'status', fit: true, render: r => (
              <StatusWord tone={siteTone(r)}>
                {r.effective_suspended && !r.archived_at ? 'Suspended (subscription)' : statusLabel(options, 'website', r.status)}
              </StatusWord>
            ) },
            { key: 'address', label: 'Public address', render: r => (r.slug && r.published_at && !r.archived_at
              ? <a href={`/site/${r.slug}`} target="_blank" rel="noopener noreferrer" style={S.link}>/site/{r.slug}</a> : '—') },
            { key: 'updated', label: 'Updated', type: 'secondary', fit: true, render: r => formatDate(r.updated_at) },
            { key: 'actions', label: 'Actions', fit: true, render: r => (
              <div style={S.cellRow}>
                {!r.archived_at && canEdit && <button type="button" className="un2-btn" style={S.rowBtn} onClick={() => navigate(routes.edit(r.id))}>Edit &amp; publish</button>}
                {!r.archived_at && canEdit && <button type="button" className="un2-btn" style={S.rowBtnOut} disabled={busy === r.id} onClick={() => act(r, websiteApi.archive, 'Archive')}>Archive</button>}
                {r.archived_at && canEdit && <button type="button" className="un2-btn" style={S.rowBtnOut} disabled={busy === r.id} onClick={() => act(r, websiteApi.restore, 'Restore')}>Restore</button>}
              </div>
            ) },
          ]}
          rows={sites}
          empty={<EmptyState icon="ti-world" text="You have no websites yet." />} />
      </SectionCard>
    );
  }

  const stats = ready ? [
    { icon: 'ti-package', tone: TONES2.primary, label: 'Included in plan', value: allocation.included },
    { icon: 'ti-shopping-cart', tone: TONES2.primary, label: 'Purchased', value: allocation.purchased },
    { icon: 'ti-world', tone: accentTone(ACCENT2.teal), label: 'In use', value: allocation.consumed },
    { icon: 'ti-circle-check', tone: allocation.available > 0 ? TONES2.success : TONES2.error, label: 'Available', value: allocation.available },
  ] : [];

  const content = (
    <>
      {portal !== 'landlord' && (
        <Breadcrumb regular items={[
          { label: 'PM Portal', href: '/pm-portal/dashboard/my-dashboard' },
          { label: 'Websites' },
          { label: 'My Websites' },
        ]} />
      )}

      {/* ── Header block (= PM Listings): title · subtitle │ actions, allocation stats SP2.xxl below ── */}
      <section style={S.headBlock}>
        <div style={S.headRow}>
          <div style={S.head}>
            <h1 style={S.title}>Websites</h1>
            <p style={S.sub}>Your own rental website. Your eligible UrbanNest listings appear on it automatically.</p>
          </div>
          {ready && (isOwner || canAdd) && (
            <div style={S.headActions}>
              {/* white: secondary action on the page artwork (= PM Listings "Export Inventory") */}
              {isOwner && <button type="button" className="un2-btn" style={UI2.btn.light} onClick={buyMore}>Buy more websites</button>}
              {canAdd && (
                <button type="button" className="un2-btn" style={UI2.btn.brand} disabled={allocation.available < 1} onClick={() => setCreating(true)}>
                  <i className="ti ti-plus" style={UI2.btnIcon} aria-hidden="true" /> Create website
                </button>
              )}
            </div>
          )}
        </div>
        {stats.length > 0 && <HeroStats size="sm" stats={stats} style={S.statsGap} />}
      </section>

      {(notice || notices.length > 0) && (
        <div style={S.notices}>
          {notice && <Notice kind={notice.kind === 'warning' ? 'error' : notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
          {notices.map(n => <Notice key={n.text} kind={n.kind}>{n.text}</Notice>)}
        </div>
      )}

      {body}
    </>
  );

  const modals = (
    <>
      {creating && allocation && (
        <CreateModal id={id} allocation={allocation} onClose={() => setCreating(false)}
          onCreated={async (d) => { setCreating(false); await reload(); navigate(routes.edit(d.website.id)); }} />
      )}
      {buying && options && (
        <AddonPurchaseModal id={id} option={buying} methods={methods} options={options}
          onClose={() => setBuying(null)}
          onDone={async (n) => { setBuying(null); setNotice(n); await reload(); }} />
      )}
    </>
  );

  // Landlord Portal keeps its own (v1) navigation frame; the PM Portal uses the v2 PMPageShell.
  if (portal === 'landlord') {
    return (
      <PortalShell portal={portal} navId="website" title="Website">
        <div style={PAGE.stack}>{content}</div>
        {modals}
      </PortalShell>
    );
  }
  return (
    <PMPageShell activeId="websites-manage" animate backdrop={<ImageBackdrop image={backdropArt} />}>
      {content}
      <PageFooter />
      {modals}
    </PMPageShell>
  );
}
