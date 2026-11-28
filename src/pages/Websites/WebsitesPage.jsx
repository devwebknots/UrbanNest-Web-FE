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
import { SectionCard, DataTable, EmptyState, Modal } from '../../components/ui';
import { SP2, UI2, T2, TONES2 } from '../../constants';
import { billingApi, identityFor, websiteApi } from '../AccountBilling/accountApi';
import {
  Field, Notice, PAGE, Pill, PortalShell, Stat, errorText, formatDate, statusLabel, useBillingOptions,
} from '../AccountBilling/billingShared';
import { AddonPurchaseModal } from '../AccountBilling/AccountBillingPage';

export const MODULE_WEBSITE = 'MARKETING_WEBSITE';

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

  return (
    <Modal title="Create a website" subtitle="Choose one of UrbanNest's published templates." media={false} onClose={onClose}
      footer={<>
        <button type="button" style={UI2.btn.soft} onClick={onClose}>Cancel</button>
        <button type="button" style={UI2.btn.brand} disabled={busy || !templateId || (needsAnchor && !anchorId)} onClick={create}>Create website</button>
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
    </Modal>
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

  let body;
  if (authLoading) body = null;
  else if (!id) body = <Notice kind="warning">Websites are available to Property Manager and Landlord accounts.</Notice>;
  else if (error) body = <Notice kind="error">{error}</Notice>;
  else if (!allocation || !sites) body = <EmptyState icon="ti-loader" text="Loading websites…" />;
  else {
    body = (
      <div style={PAGE.stack}>
        {notice && <Notice kind={notice.kind} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        <SectionCard icon="ti-world" title="Website allocation"
          subtitle="Websites in draft, live or suspended use an allocation; archived websites don't."
          action={isOwner ? <button type="button" style={PAGE.btnSoft} onClick={buyMore}>Buy more websites</button> : null}>
          <div style={PAGE.stats}>
            <Stat label="Included in plan" value={allocation.included} />
            <Stat label="Purchased" value={allocation.purchased} />
            <Stat label="In use" value={allocation.consumed} />
            <Stat label="Available" value={allocation.available} tone={allocation.available > 0 ? TONES2.success : TONES2.warning} />
          </div>
          {!allocation.entitled && (
            <div style={{ marginTop: SP2.lg }}>
              <Notice kind="warning">Your account has no website allocation right now ({allocation.reason || 'not entitled'}). New websites can't be created until your subscription includes or you buy the Website service.</Notice>
            </div>
          )}
          {allocation.entitled && allocation.available < 1 && (
            <div style={{ marginTop: SP2.lg }}>
              <Notice kind="info">All your website allocations are in use. Archive a website or buy more to create another.</Notice>
            </div>
          )}
          {allocation.discrepancy > 0 && (
            <div style={{ marginTop: SP2.lg }}>
              <Notice kind="warning">You are using {allocation.discrepancy} more website(s) than your current entitlement. Existing websites are kept; archive one or buy more.</Notice>
            </div>
          )}
        </SectionCard>

        <SectionCard icon="ti-browser" title="Your websites"
          action={canAdd ? <button type="button" style={PAGE.btn} disabled={allocation.available < 1} onClick={() => setCreating(true)}>Create website</button> : null}>
          <DataTable rowKey={r => r.id}
            columns={[
              { key: 'name', label: 'Website', type: 'primary', render: r => r.site_name || `Website #${r.id}` },
              { key: 'status', label: 'Status', type: 'status', fit: true, render: r => (
                <div style={PAGE.row}>
                  <Pill>{statusLabel(options, 'website', r.status)}</Pill>
                  {r.effective_suspended && !r.archived_at && <Pill tone={TONES2.warning}>Suspended (subscription)</Pill>}
                </div>
              ) },
              { key: 'address', label: 'Public address', render: r => (r.slug && r.published_at && !r.archived_at
                ? <a href={`/site/${r.slug}`} target="_blank" rel="noopener noreferrer">/site/{r.slug}</a> : '—') },
              { key: 'updated', label: 'Updated', type: 'secondary', fit: true, render: r => formatDate(r.updated_at) },
              { key: 'actions', label: '', fit: true, render: r => (
                <div style={PAGE.row}>
                  {!r.archived_at && canEdit && <button type="button" style={PAGE.btnSoft} onClick={() => navigate(routes.edit(r.id))}>Edit &amp; publish</button>}
                  {!r.archived_at && canEdit && <button type="button" style={PAGE.btnOutline} disabled={busy === r.id} onClick={() => act(r, websiteApi.archive, 'Archive')}>Archive</button>}
                  {r.archived_at && canEdit && <button type="button" style={PAGE.btnOutline} disabled={busy === r.id} onClick={() => act(r, websiteApi.restore, 'Restore')}>Restore</button>}
                </div>
              ) },
            ]}
            rows={sites}
            empty={<EmptyState icon="ti-world" text="You have no websites yet." />} />
        </SectionCard>
      </div>
    );
  }

  return (
    <PortalShell portal={portal} navId={portal === 'landlord' ? 'website' : 'websites-manage'} title="Website">
      <div style={PAGE.stack}>
        <div style={PAGE.header}>
          <div style={UI2.stack(SP2.xs)}>
            <h1 style={PAGE.title}>Websites</h1>
            <p style={PAGE.sub}>Your own rental website. Your eligible UrbanNest listings appear on it automatically.</p>
          </div>
        </div>
        {body}
      </div>
      {creating && allocation && (
        <CreateModal id={id} allocation={allocation} onClose={() => setCreating(false)}
          onCreated={async (d) => { setCreating(false); await reload(); navigate(routes.edit(d.website.id)); }} />
      )}
      {buying && options && (
        <AddonPurchaseModal id={id} option={buying} methods={methods} options={options}
          onClose={() => setBuying(null)}
          onDone={async (n) => { setBuying(null); setNotice(n); await reload(); }} />
      )}
    </PortalShell>
  );
}
