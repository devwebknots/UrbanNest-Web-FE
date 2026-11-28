// PublicSitePage.jsx — Phase 3 Stage 3.5: the public PM / Landlord website
// at /site/<slug> (no login).
//
// The live container around the shared WebsiteRenderer (Website Builder
// Phase 2 contract): the manifest and owner content come from the published
// website, the listing data from the website-scoped public endpoints — the
// existing Marketplace card / detail payloads, already filtered on the server
// to this account's eligible listings. Nothing is copied; listing changes show
// on the next page load.
//
// Apply opens the existing UrbanNest Application Intake for the selected
// listing / unit, with ?site=<slug> so the application is recorded as coming
// from this website (the backend re-checks the website and the listing).
// The page and the selected property live in the URL (?page=…&property=…),
// so links and the browser's Back button work.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import WebsiteRenderer from '../../components/website/WebsiteRenderer';
import { enabledPages } from '../../components/website/WebsiteContext';
import { detailView } from '../../components/website/propertyData';
import { publicSiteApi } from '../AccountBilling/accountApi';
import { Modal } from '../../components/ui';
import { UI2, T2, SP2 } from '../../constants';
import { useAuth } from '../../context/AuthContext';

// The app's global stylesheet locks page scrolling (body overflow hidden;
// every portal screen scrolls inside its own container). The public site
// therefore scrolls inside this full-height container.
const SCROLLER = { height: '100vh', overflowY: 'auto', WebkitOverflowScrolling: 'touch' };

const CENTER = {
  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
  gap: 8, fontFamily: "'Inter', sans-serif", color: '#475569', background: '#F8FAFC', padding: 24, textAlign: 'center',
};

export function applyPath(item, slug, unitId) {
  const m = /^real(group)?-(\d+)$/.exec(String(item && item.id));
  if (!m) return null;
  const kind = m[1] ? 'property-listing' : 'listing';
  const qs = new URLSearchParams({ site: slug });
  if (unitId) qs.set('unit', unitId);
  return `/marketplace/${kind}/${m[2]}/apply?${qs.toString()}`;
}

// What the visitor is applying for, for the sign-in prompt:
// "IDP02 – FLR 2" (the unit label when a unit was chosen).
export function applyTargetLabel(item, unitId) {
  const title = (item && item.title) || 'this home';
  const unit = unitId && item && Array.isArray(item.units)
    ? item.units.find(u => String(u.id) === String(unitId)) : null;
  return unit && unit.label ? `${title} – ${unit.label}` : title;
}

// 2026-11-28 (Joe): Apply on a PM website first asks the visitor to sign in
// or create a free UrbanNest account; afterwards the existing flow returns
// them to the application, pre-filled with THEIR details (postLoginRedirect,
// carried through sign-up and verification). Someone already signed in sees
// who they would apply as, and can switch account first.
export function ApplySignInPrompt({ target, path, onClose }) {
  const navigate = useNavigate();
  const { user, clearAuth } = useAuth();
  const go = (to) => navigate(to, { state: { postLoginRedirect: path } });
  const fresh = (to) => { if (user) clearAuth(); go(to); };
  const name = user ? ([user.first_name, user.last_name].filter(Boolean).join(' ') || user.email) : null;
  return (
    <Modal title="Apply for this home" media={false} onClose={onClose}
      footer={user ? (
        <>
          <button type="button" style={UI2.btn.soft} onClick={() => fresh('/login')}>Use a different account</button>
          <button type="button" style={UI2.btn.brand} onClick={() => navigate(path)}>Continue as {name}</button>
        </>
      ) : (
        <>
          <button type="button" style={UI2.btn.soft} onClick={() => fresh('/signup')}>Create account</button>
          <button type="button" style={UI2.btn.brand} onClick={() => fresh('/login')}>Sign in</button>
        </>
      )}>
      <div style={UI2.stack(SP2.md)}>
        <p style={{ ...T2.body, margin: 0 }}>
          Sign in or create a free UrbanNest account to apply for <b>{target}</b>.
        </p>
        {user ? (
          <p style={{ ...T2.caption, margin: 0 }}>
            You are signed in as <b>{name}</b>{user.email && name !== user.email ? ` (${user.email})` : ''}. Your application will use these details.
          </p>
        ) : (
          <p style={{ ...T2.caption, margin: 0 }}>
            After you sign in, or create and verify your account, you will go straight to the application with your details filled in.
          </p>
        )}
      </div>
    </Modal>
  );
}

export default function PublicSitePage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [site, setSite] = useState(null);
  const [state, setState] = useState('loading');   // loading | ready | missing | error
  const [properties, setProperties] = useState({ status: 'loading', items: [] });
  const scrollerRef = useRef(null);
  const [property, setProperty] = useState({ status: 'empty', item: null });
  const propertyId = params.get('property');

  useEffect(() => {
    let alive = true;
    setState('loading');
    publicSiteApi.site(slug)
      .then(s => { if (alive) { setSite(s); setState('ready'); } })
      .catch(e => { if (alive) setState(e.status === 404 ? 'missing' : 'error'); });
    publicSiteApi.listings(slug)
      .then(items => { if (alive) setProperties({ status: 'ready', items }); })
      .catch(() => { if (alive) setProperties({ status: 'error', items: [] }); });
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    let alive = true;
    if (!propertyId) { setProperty({ status: 'empty', item: null }); return undefined; }
    setProperty({ status: 'loading', item: null });
    publicSiteApi.detail(slug, propertyId)
      .then(d => { if (alive) setProperty({ status: 'ready', item: detailView(d) }); })
      .catch(() => { if (alive) setProperty({ status: 'error', item: null }); });
    return () => { alive = false; };
  }, [slug, propertyId]);

  useEffect(() => {
    const name = site && site.content && site.content.site && site.content.site.site_name;
    if (name) document.title = name;
  }, [site]);

  const pages = enabledPages(site && site.manifest);
  const page = params.get('page') || (pages[0] && pages[0].page);

  const onNavigate = useCallback((to, extra) => {
    const next = new URLSearchParams();
    next.set('page', to);
    if (extra && extra.propertyId) next.set('property', extra.propertyId);
    else if (to === 'PROPERTY_DETAILS' && propertyId) next.set('property', propertyId);
    setParams(next);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [setParams, propertyId]);

  const [applyPrompt, setApplyPrompt] = useState(null);   // { path, target }
  const actions = useMemo(() => ({
    apply: (item, unitId) => {
      const path = applyPath(item, slug, unitId);
      if (path) setApplyPrompt({ path, target: applyTargetLabel(item, unitId) });
    },
  }), [slug]);

  if (state === 'loading') return <div style={CENTER}>Loading…</div>;
  if (state === 'missing') {
    return (
      <div style={CENTER}>
        <div style={{ fontSize: 22, fontWeight: 600, color: '#0F172A' }}>This website is not available</div>
        <div>The address may be wrong, or the website is not published.</div>
      </div>
    );
  }
  if (state === 'error') return <div style={CENTER}>The website could not be loaded. Please try again.</div>;

  return (
    <div ref={scrollerRef} style={SCROLLER}>
      <WebsiteRenderer manifest={site.manifest} content={site.content} page={page} mode="live"
        data={{ properties, property }} onNavigate={onNavigate} actions={actions} />
      {applyPrompt && (
        <ApplySignInPrompt target={applyPrompt.target} path={applyPrompt.path} onClose={() => setApplyPrompt(null)} />
      )}
    </div>
  );
}
