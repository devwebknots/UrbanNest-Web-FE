// WebsiteEditorPage.jsx — Phase 3 Stage 3.5: configure and publish one
// website (identity, branding, contact details, page content).
//
// Routes: /pm-portal/marketing/websites/:siteId/edit
//         /landlord-portal/website/:siteId/edit
//
// The form is the Phase 2 ContentForm, generated from the website's OWN
// template snapshot (the fields UN Admin defined: website name, colours,
// logo, contact details, page texts…); nothing here is template-specific.
// The preview is the shared WebsiteRenderer. Listings are never edited here:
// they come from the account's eligible UrbanNest listings.
//
//   Save     PATCH /api/websites/sites/<id>/  (validated on the server)
//   Publish  POST  /api/websites/sites/<id>/publish/ — the PM / Landlord
//            decides when the site goes live; UrbanNest assigns the
//            /site/<slug> address and serves it. Missing required fields are
//            listed by the backend.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { SectionCard, EmptyState } from '../../components/ui';
import { C2, SP2, UI2, T2, R2 } from '../../constants';
import WebsiteRenderer from '../../components/website/WebsiteRenderer';
import { enabledPages } from '../../components/website/WebsiteContext';
import ContentForm, { withDefaults } from '../UNAdminPortal/Configurations/WebsiteTemplates/ContentForm';
import { identityFor, publicSiteApi, websiteApi } from '../AccountBilling/accountApi';
import { Notice, PAGE, Pill, PortalShell, errorText, statusLabel, useBillingOptions } from '../AccountBilling/billingShared';
import { MODULE_WEBSITE, websiteRoutes } from './WebsitesPage';
import WebsiteEditorV2 from './WebsiteEditorV2';

const NO_REFS = { field_types: [], pages: [], sections: [] };

export default function WebsiteEditorPage({ portal = 'pm' }) {
  const { siteId } = useParams();
  const { user, authLoading, can } = useAuth();
  const navigate = useNavigate();
  const id = useMemo(() => identityFor(user, portal), [user, portal]);
  const routes = websiteRoutes(portal);
  const { options } = useBillingOptions();
  const [site, setSite] = useState(null);
  const [content, setContent] = useState({});
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(null);
  const [cards, setCards] = useState({ status: 'empty', items: [] });

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const w = await websiteApi.get(id, siteId);
      setSite(w); setContent(w.content || {}); setDirty(false);
    } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); }
  }, [id, siteId]);
  useEffect(() => { load(); }, [load]);

  // A live website previews its real listings (the public, scoped endpoint).
  useEffect(() => {
    if (!site || !site.slug) return;
    publicSiteApi.listings(site.slug).then(items => setCards({ status: 'ready', items }))
      .catch(() => setCards({ status: 'empty', items: [] }));
  }, [site]);

  const manifest = site ? site.template_snapshot : null;
  const pages = enabledPages(manifest);
  const currentPage = page || (pages[0] && pages[0].page);
  const canEdit = !id || !id.isStaff || can(MODULE_WEBSITE, 'edit');

  const save = async () => {
    setBusy(true); setNotice(null);
    try {
      const res = await websiteApi.update(id, siteId, content);
      setSite(res.data.website); setContent(res.data.website.content || {}); setDirty(false);
      setNotice({ kind: 'success', text: res.data.detail });
      return true;
    } catch (e) { setNotice({ kind: 'error', text: errorText(e) }); return false; }
    finally { setBusy(false); }
  };
  const publish = async () => {
    if (dirty && !(await save())) return;
    setBusy(true); setNotice(null);
    try {
      const res = await websiteApi.publish(id, siteId);
      setSite(res.data.website);
      setNotice({ kind: 'success', text: `${res.data.detail} Your website address is /site/${res.data.website.slug}.` });
    } catch (e) { setNotice({ kind: e.status === 400 || e.status === 409 ? 'warning' : 'error', text: errorText(e) }); }
    finally { setBusy(false); }
  };

  // PM Portal: Design System v2 look (WebsiteEditorV2.jsx) — same data, Save and Publish
  if (portal === 'pm') {
    return (
      <WebsiteEditorV2
        site={site} notice={notice} onCloseNotice={() => setNotice(null)} onBack={() => navigate(routes.list)}
        statusText={site ? statusLabel(options, 'website', site.status) : ''}
        canEdit={canEdit} busy={busy} dirty={dirty} onSave={save} onPublish={publish}
        manifest={manifest} content={content} onContentChange={(c) => { setContent(c); setDirty(true); }}
        pages={pages} currentPage={currentPage} onPage={setPage} cards={cards} authLoading={authLoading} />
    );
  }

  let body;
  if (authLoading) body = null;
  else if (!site) body = notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : <EmptyState icon="ti-loader" text="Loading website…" />;
  else {
    const archived = Boolean(site.archived_at);
    const liveLink = site.slug ? `/site/${site.slug}` : null;
    body = (
      <div style={PAGE.stack}>
        {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        {site.effective_suspended && <Notice kind="warning">Your subscription is not active, so this website is not shown publicly and can't be published.</Notice>}
        {archived && <Notice kind="info">This website is archived. Restore it from the websites list to edit or publish it.</Notice>}
        <div style={{ ...PAGE.row, justifyContent: 'space-between' }}>
          <div style={PAGE.row}>
            <Pill>{statusLabel(options, 'website', site.status)}</Pill>
            {liveLink && <a href={liveLink} target="_blank" rel="noopener noreferrer" style={T2.body}>{liveLink} <i className="ti ti-external-link" /></a>}
          </div>
          {canEdit && !archived && (
            <div style={PAGE.row}>
              <button type="button" style={PAGE.btnOutline} disabled={busy || !dirty} onClick={save}>Save</button>
              <button type="button" style={PAGE.btn} disabled={busy} onClick={publish}>Publish</button>
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 2fr) minmax(0, 3fr)', gap: SP2.xl, alignItems: 'start' }}>
          <SectionCard icon="ti-forms" title="Website details"
            subtitle="Name, branding, contact details and page texts — started for you from the template and your account details; change anything. Nothing is mandatory: anything left empty goes live with the template's default. Your listings are added automatically.">
            <fieldset disabled={!canEdit || archived} style={{ border: 'none', padding: 0, margin: 0 }}>
              <ContentForm structure={manifest && manifest.structure} content={content} refs={NO_REFS} markDefaults
                onChange={(c) => { setContent(c); setDirty(true); }} />
            </fieldset>
          </SectionCard>
          <SectionCard icon="ti-eye" title="Preview"
            subtitle={site.slug ? 'Showing your live listings.' : 'Your eligible listings appear here once the website is published.'}
            action={(
              <select style={{ ...UI2.select, width: 200 }} value={currentPage || ''} onChange={e => setPage(e.target.value)} aria-label="Preview page">
                {pages.map(p => <option key={p.page} value={p.page}>{p.title || p.page}</option>)}
              </select>
            )}>
            <div style={{ border: `1px solid ${C2.cardBorder}`, borderRadius: R2.lg, overflow: 'hidden', maxHeight: 900, overflowY: 'auto' }}>
              <WebsiteRenderer manifest={manifest} content={withDefaults(content, manifest && manifest.structure)} page={currentPage} mode="preview"
                data={{ properties: cards, property: { status: 'empty', item: null } }}
                onNavigate={(to) => setPage(to)} />
            </div>
          </SectionCard>
        </div>
      </div>
    );
  }

  return (
    <PortalShell portal={portal} navId={portal === 'landlord' ? 'website' : 'websites-manage'} title="Website">
      <div style={PAGE.stack}>
        <div style={PAGE.header}>
          <div style={UI2.stack(SP2.xs)}>
            <button type="button" style={{ ...UI2.btn.link, alignSelf: 'flex-start' }} onClick={() => navigate(routes.list)}>
              <i className="ti ti-arrow-left" /> All websites
            </button>
            <h1 style={PAGE.title}>{(site && site.site_name) || 'Website'}</h1>
          </div>
        </div>
        {body}
      </div>
    </PortalShell>
  );
}
