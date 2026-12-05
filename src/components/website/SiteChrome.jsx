// Site header and footer, shared by every layout — Design System v2. The layout passes its variant
// ('community' | 'portfolio'); all text comes from site content and the navigation from the manifest's
// enabled pages. Every size / spacing / colour is a v2 token (websiteTheme.js).
//
//   Header  = v2 top bar (SZ2.topbar high, C2.backgroundGlass + hairline) · brand (T2.pageTitle name +
//             eyebrow tagline) · nav (13 / 500, current page = soft tinted pill) · phone · CTA · avatar
//   Footer  tinted band · brand + about + licence · Navigation · Contact (caps labels) · copyright line

import React, { useState } from 'react';
import { useWebsite, useSite, enabledPages } from './WebsiteContext';
import { Action, Picture } from './primitives';
import { NEUTRAL, RADIUS, MAX_WIDTH, V, TEXT, space } from './websiteTheme';
import { C2, F2, FS2, FW2, LH2, SP2, SZ2, UI2, pad } from '../../constants';

// Detail pages are reached from property cards, never from the menu.
const OFF_MENU = ['PROPERTY_DETAILS'];

function Brand({ site }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...UI2.sidebarBrand.name, color: NEUTRAL.text, ...UI2.truncate }}>{site.site_name}</div>
      {site.tagline && <div style={{ ...UI2.sidebarBrand.sub, color: NEUTRAL.subtle }}>{site.tagline}</div>}
    </div>
  );
}

export function SiteHeader({ variant }) {
  const { manifest, page, navigate, compact } = useWebsite();
  const site = useSite();
  const [open, setOpen] = useState(false);
  const pages = enabledPages(manifest).filter(p => !OFF_MENU.includes(p.page));
  const current = page === 'PROPERTY_DETAILS' ? 'PROPERTIES' : page;
  const x = space('gutter', compact);
  const links = pages.map(p => {
    const on = p.page === current;
    return (
      <button key={p.page} type="button" onClick={() => { setOpen(false); navigate(p.page); }}
        aria-current={on ? 'page' : undefined}
        style={compact ? {
          // phone menu: soft pill rows
          border: 'none', cursor: 'pointer', textAlign: 'left', borderRadius: RADIUS.md, minHeight: SZ2.control.lg,
          padding: pad(0, SP2.md), fontFamily: F2.body, fontSize: FS2.base, lineHeight: LH2.heading, fontWeight: on ? FW2.semibold : FW2.medium,
          background: on ? V.soft : 'transparent', color: on ? V.primary : NEUTRAL.text,
        } : {
          // = TabBar line tab: 13px, 600 when current with a 2px brand underline, 400 grey otherwise
          border: 'none', borderBottom: `2px solid ${on ? V.primary : 'transparent'}`, background: 'none', cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', height: SZ2.topbar, padding: pad(0, SP2.md), boxSizing: 'border-box',
          fontFamily: F2.body, fontSize: FS2.base, lineHeight: LH2.heading, fontWeight: on ? FW2.semibold : FW2.regular,
          color: on ? NEUTRAL.text : NEUTRAL.muted, whiteSpace: 'nowrap',
        }}>{p.title}</button>
    );
  });
  return (
    <header style={{
      background: C2.backgroundGlass, borderBottom: `1px solid ${C2.border}`, position: 'sticky', top: 0, zIndex: 5,
      backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
    }}>
      <div style={{ maxWidth: MAX_WIDTH, margin: '0 auto', minHeight: SZ2.topbar, padding: pad(0, x), boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: SP2.lg }}>
        <Brand site={site} />
        <div style={{ flex: 1 }} />
        {compact ? (
          <button type="button" aria-label="Menu" onClick={() => setOpen(!open)}
            style={UI2.btn.icon()}>
            <i className={`ti ${open ? 'ti-x' : 'ti-menu-2'}`} aria-hidden="true" />
          </button>
        ) : (
          <>
            <nav style={{ display: 'flex', gap: SP2.xs }}>{links}</nav>
            <div style={{ flex: 1 }} />
            {site.contact_phone && (
              <div style={{ textAlign: 'right' }}>
                {variant === 'portfolio' && <div style={TEXT.label()}>Direct line</div>}
                <div style={{ ...TEXT.row(), marginTop: SP2.xxs }}>{site.contact_phone}</div>
              </div>
            )}
            <Action small to="PROPERTIES">{site.header_cta_label}</Action>
            {site.header_avatar && <Picture src={site.header_avatar} alt="" height={SZ2.icon.md} ratio="1 / 1" rounded={RADIUS.round} />}
          </>
        )}
      </div>
      {compact && open && <nav style={{ ...UI2.stack(SP2.xs), padding: pad(0, x, SP2.md) }}>{links}</nav>}
    </header>
  );
}

export function SiteFooter() {
  const { manifest, navigate, compact } = useWebsite();
  const site = useSite();
  const pages = enabledPages(manifest).filter(p => !OFF_MENU.includes(p.page));
  const x = space('gutter', compact);
  const col = (title, children) => (
    <div>
      <div style={{ ...TEXT.label(), marginBottom: SP2.md }}>{title}</div>
      <div style={{ ...UI2.stack(SP2.sm), ...UI2.text.rowTitle, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
  return (
    <footer style={{ background: V.panel, marginTop: space('band', compact) }}>
      <div style={{ maxWidth: MAX_WIDTH, margin: '0 auto', padding: pad(space('band', compact), x), display: 'grid', gridTemplateColumns: compact ? 'minmax(0, 2fr) minmax(0, 3fr)' : '1.4fr 1fr 1.4fr', gap: compact ? SP2.xl : SP2.huge }}>
        <div style={compact ? { gridColumn: '1 / -1' } : undefined}>
          <Brand site={site} />
          {site.footer_about && <p style={{ ...TEXT.small(), margin: pad(SP2.md, 0, 0), maxWidth: compact ? 'none' : SZ2.heroContentMax / 2 }}>{site.footer_about}</p>}
          {site.license_note && <div style={{ ...TEXT.eyebrow(), marginTop: SP2.md }}>{site.license_note}</div>}
        </div>
        {col('Navigation', pages.map(p => (
          <button key={p.page} type="button" onClick={() => navigate(p.page)}
            style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit' }}>{p.title}</button>
        )))}
        {col('Contact', [
          site.contact_phone && <span key="p">{site.contact_phone}</span>,
          site.contact_email && <span key="e">{site.contact_email}</span>,
          site.footer_hours && <span key="h">{site.footer_hours}</span>,
          site.footer_address && <span key="a" style={{ whiteSpace: 'pre-line' }}>{site.footer_address}</span>,
        ])}
      </div>
      <div style={{ maxWidth: MAX_WIDTH, margin: '0 auto', padding: pad(0, x) }}>
        <div style={{ padding: pad(SP2.lg, 0, space('block', compact)), borderTop: `${SZ2.hairline}px solid ${NEUTRAL.border}`, display: 'flex', flexWrap: 'wrap', gap: SP2.md, justifyContent: 'space-between', ...UI2.text.caption }}>
          <span>{site.legal_name ? `© ${new Date().getFullYear()} ${site.legal_name}. All rights reserved.` : ''}</span>
          {site.footer_motto && <span style={{ color: V.accent, fontWeight: FW2.medium }}>{site.footer_motto}</span>}
        </div>
      </div>
    </footer>
  );
}
