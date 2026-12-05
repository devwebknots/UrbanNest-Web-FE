// WebsitePreviewPage — the website at full screen width in its own tab (opened from the editor's Preview
// card, "Open full preview" icon). Shows the editor's current state, unsaved changes included, and follows
// every edit live (components/website/previewStore). Preview mode: apply / booking / form actions stay inert.
// A small floating v2 glass pill marks it as a preview; nothing else is added around the website.

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import WebsiteRenderer from '../../components/website/WebsiteRenderer';
import { readPreview, watchPreview } from '../../components/website/previewStore';
import { EmptyState } from '../../components/ui';
import { publicSiteApi } from '../AccountBilling/accountApi';
import { C2, SP2, UI2, pad } from '../../constants';

const S = {
  // the app locks body scrolling (index.css body overflow hidden) — like PublicSitePage, the site scrolls in its own
  // full-height container (the website's sticky header sticks to it)
  page:  { height: '100vh', overflowY: 'auto', WebkitOverflowScrolling: 'touch', background: C2.pageBg },
  empty: { minHeight: '100vh', ...UI2.center, padding: SP2.xxl },
  // floating "Preview" marker — the standard glass photo tag, bottom-left, never over the header
  badge: { ...UI2.photoTagGlass, position: 'fixed', left: SP2.lg, bottom: SP2.lg, zIndex: 20, gap: SP2.xs, padding: pad(0, SP2.md) },
};

export default function WebsitePreviewPage() {
  const { siteId } = useParams();
  const [snap, setSnap] = useState(() => readPreview(siteId));
  const [page, setPage] = useState(() => (snap && snap.page) || null);
  const scroller = useRef(null);

  useEffect(() => watchPreview(siteId, (next) => {
    setSnap(next);
  }), [siteId]);

  // Listings: load them here too (same call as the editor), so the tab never depends on whether the editor
  // had finished loading them when the preview was opened. Only a published site (slug) has listings.
  const slug = snap && snap.slug;
  const [listings, setListings] = useState(null);
  useEffect(() => {
    if (!slug) { setListings(null); return undefined; }
    let live = true;
    setListings({ status: 'loading', items: [] });
    publicSiteApi.listings(slug)
      .then(items => { if (live) setListings({ status: 'ready', items }); })
      .catch(() => { if (live) setListings(null); });   // fall back to what the editor handed over
    return () => { live = false; };
  }, [slug]);
  const properties = (listings && listings.status === 'ready') ? listings : ((snap && snap.cards) || listings || { status: 'empty', items: [] });

  useEffect(() => {
    const name = snap && snap.content && snap.content.site && snap.content.site.site_name;
    document.title = name ? `Preview — ${name}` : 'Website preview';
  }, [snap]);

  if (!snap || !snap.manifest) {
    return (
      <div style={S.empty}>
        <EmptyState icon="ti-browser-off" text="Open the full preview from the website editor's Preview card." />
      </div>
    );
  }

  return (
    <div ref={scroller} style={S.page}>
      <WebsiteRenderer manifest={snap.manifest} content={snap.content} page={page || snap.page} mode="preview"
        data={{ properties, property: { status: 'empty', item: null } }}
        onNavigate={(to) => { setPage(to); if (scroller.current) scroller.current.scrollTop = 0; }} />
      <span style={S.badge}><i className="ti ti-eye" aria-hidden="true" /> Preview — not published</span>
    </div>
  );
}
