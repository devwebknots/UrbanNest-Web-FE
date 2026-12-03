import React, { useLayoutEffect, useRef, useState } from 'react';
import { C2, G2, R2, SH2, F2, FS2, FW2, LH2, T2, SP2, SZ2, MOTION2, pad, UI2 } from '../../constants';
import sidebarBuilding from '../../assets/landlord/sidebar-building.jpg';
import brandLogo from '../../assets/brand/urban-nest-logo.png';

// ─── NavF — Landlord Portal Left Navigation (Design System v2) ───────────────
// Reusable across all Landlord portal pages. All values come from constants.
// Usage:
//   import NavF from '../../components/layout/NavF';
//   <NavF activePage="dashboard" />
//   <NavF activePage="dashboard" badges={{ maintenance: 2 }} />
//
// activePage values:
//   'dashboard' | 'properties' | 'listings' | 'leases' | 'finances' |
//   'maintenance' | 'tenants' | 'documents' | 'calendar' |
//   'reports' | 'analytics' | 'insights' | 'settings'
//
// badges (optional): { [navId]: number } — renders a white count pill when > 0.
// sub (optional, Landlord Settings only): { parent: navId, items: [{ id, label, icon }], active, onSelect(id) } — the parent item
// becomes an open group with its sub-pages, same look as the PM sidebar (NavPM). Without it nothing changes.

// sidebar scroll kept while moving between sub-pages (= NavPM); used with `sub` only
let savedSubScroll = 0;

const NAV_MAIN = [
  { id: 'dashboard',   label: 'Dashboard',   icon: 'ti-layout-grid',      route: '/landlord-portal/dashboard' },
  { id: 'properties',  label: 'Properties',  icon: 'ti-building',         route: '/landlord-portal/portfolio' },
  // Landlord Portal's lean version of the PM Portal's Listings Overview.
  { id: 'listings',    label: 'Listings',    icon: 'ti-list-details',     route: '/landlord-portal/listings' },
  { id: 'leases',      label: 'Leases',      icon: 'ti-file-text',        route: '/landlord-portal/leases' },
  { id: 'finances',    label: 'Finances',    icon: 'ti-file-dollar',      route: '/landlord-portal/finances' },
  { id: 'maintenance', label: 'Maintenance', icon: 'ti-tool',             route: '/landlord-portal/maintenance' },
  { id: 'tenants',     label: 'Tenants',     icon: 'ti-users',            route: '/landlord-portal/tenants' },
  { id: 'documents',   label: 'Documents',   icon: 'ti-files',            route: '/landlord-portal/documents' },
  // Phase 5 (Neyora) Step 3 — opens LandlordCalendarPage.jsx (Neyora Calendar widget).
  { id: 'calendar',    label: 'Calendar',    icon: 'ti-calendar',         route: '/landlord-portal/calendar' },
  // Phase 3 Stage 3.5 — the Website service and billing & payments.
  { id: 'website',     label: 'Website',     icon: 'ti-world',            route: '/landlord-portal/website' },
  { id: 'billing',     label: 'Billing',     icon: 'ti-receipt-2',        route: '/landlord-portal/billing' },
];

const NAV_BOTTOM = [
  { id: 'reports',   label: 'Reports',   icon: 'ti-chart-bar',  route: '/landlord-portal/reports' },
  { id: 'analytics', label: 'Analytics', icon: 'ti-chart-line', route: '/landlord-portal/analytics' },
  { id: 'insights',  label: 'Insights',  icon: 'ti-bulb',       route: '/landlord-portal/insights', dot: true },
  { id: 'settings',  label: 'Settings',  icon: 'ti-settings',   route: '/landlord-portal/settings' },
];

const S = {
  nav: {
    width: SZ2.sidebar, minWidth: SZ2.sidebar, height: '100vh', flexShrink: 0,
    display: 'flex', flexDirection: 'column', background: G2.sidebar, fontFamily: F2.body,
    overflowY: 'auto', overflowX: 'hidden',
  },
  logo:     UI2.sidebarBrand.logo,   // shared brand block (constants/components.js)
  logoMark: UI2.sidebarBrand.mark,
  logoName: UI2.sidebarBrand.name,
  logoSub:  UI2.sidebarBrand.sub,
  // position + zIndex keep nav items above the promo photo, which bleeds up behind them
  list:     { position: 'relative', zIndex: 1, padding: pad(0, SP2.md), display: 'flex', flexDirection: 'column', gap: SP2.xxs },
  item: (active, hovered) => ({
    ...UI2.row(SP2.md),
    width: '100%',
    minHeight: SZ2.control.md,
    padding: pad(SP2.xs, SP2.md),
    border: 'none',
    borderRadius: R2.lg,
    textAlign: 'left',
    fontFamily: F2.body,
    fontSize: FS2.base,
    fontWeight: active ? FW2.semibold : FW2.medium,
    color: active || hovered ? C2.white : C2.sidebarText,
    background: active ? G2.primaryButton : hovered ? C2.sidebarHover : 'transparent',
    boxShadow: active ? SH2.primary : 'none',
    cursor: 'pointer',
    userSelect: 'none',
    transition: `background ${MOTION2.fast}, color ${MOTION2.fast}`,
  }),
  icon:    { fontSize: FS2.lg, width: SP2.xl, flexShrink: 0, lineHeight: LH2.none },
  // sub-pages (sub prop) — same values as NavPM's groups
  group:     { fontWeight: FW2.semibold, color: C2.white, background: C2.sidebarHover },
  chevron:   (open) => ({ marginLeft: 'auto', fontSize: FS2.sm, color: C2.sidebarTextMuted, transition: `transform ${MOTION2.fast}`, transform: open ? 'rotate(180deg)' : 'none' }),
  children:  {
    display: 'flex', flexDirection: 'column', gap: SP2.xxs,
    margin: pad(SP2.xxs, 0, SP2.xs, SP2.xl), paddingLeft: SP2.sm,
    borderLeft: `${SZ2.hairline}px solid ${C2.sidebarDivider}`,
  },
  child: (active, hovered) => ({
    ...UI2.row(SP2.sm),
    width: '100%', minHeight: SZ2.control.sm, padding: pad(SP2.xs, SP2.md),
    border: 'none', borderRadius: R2.md, textAlign: 'left',
    fontFamily: F2.body, fontSize: FS2.base,
    fontWeight: active ? FW2.semibold : FW2.regular,
    color: active || hovered ? C2.white : C2.sidebarText,
    background: active ? G2.primaryButton : hovered ? C2.sidebarHover : 'transparent',
    boxShadow: active ? SH2.primary : 'none',
    cursor: 'pointer', userSelect: 'none',
    transition: `background ${MOTION2.fast}, color ${MOTION2.fast}`,
  }),
  childIcon: { fontSize: FS2.md, flexShrink: 0, lineHeight: LH2.none },
  badge:   { ...UI2.countBadge, marginLeft: 'auto' },
  dot:     { ...UI2.dot(C2.success), marginLeft: 'auto', boxShadow: SH2.dotSuccess },
  divider: { height: SZ2.hairline, background: C2.sidebarDivider, margin: pad(SP2.md, SP2.xl) },
  sectionLabel: { ...T2.eyebrow, position: 'relative', zIndex: 1, color: C2.sidebarTextMuted, padding: pad(0, SP2.xl + SP2.xxs, SP2.sm) },
  // Promo: the photo is shown whole at its natural aspect (full sidebar width, no zoom).
  // It bleeds up behind the nav (masked to transparent → no seam) and its base slides under
  // the copy, which sits on a frosted glass panel whose blur fades in.
  // Promo — shared building photo + frosted copy panel (UI2.sidebarPromo, constants/components.js)
  promo:      UI2.sidebarPromo.wrap,
  promoPhoto: UI2.sidebarPromo.photo(sidebarBuilding),
  promoCopy:  UI2.sidebarPromo.copy,
  promoGlass: UI2.sidebarPromo.glass,
  promoTitle: UI2.sidebarPromo.title,
  promoText:  UI2.sidebarPromo.text,
  addBtn:     { ...UI2.btn.primary, position: 'relative', width: '100%', minHeight: SZ2.control.lg, borderRadius: R2.pill },   // type comes from the shared button style
};

// Same house mark as the mobile app (UrbanNestMobile/src/assets/images/brand/urban_nest_logo.png)
function LogoMark() {
  return <img src={brandLogo} alt="" aria-hidden="true" style={S.logoMark} />;
}

export default function NavF({ activePage = 'dashboard', badges = {}, sub = null }) {
  const [hovered, setHovered] = useState(null);
  const [subOpen, setSubOpen] = useState(true);
  const navRef = useRef(null);
  const hasSub = !!sub;
  const subActive = sub ? sub.active : null;
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el || !hasSub) return;
    el.scrollTop = savedSubScroll;
    const current = el.querySelector('[aria-current="page"]');
    if (current) {
      const n = el.getBoundingClientRect(), c = current.getBoundingClientRect();
      if (c.top < n.top || c.bottom > n.bottom) current.scrollIntoView({ block: 'nearest' });
    }
  }, [hasSub, subActive]);

  const go = (route) => { if (route) window.location.href = route; };

  const renderGroup = (item) => (
    <div key={item.id}>
      <button type="button" style={{ ...S.item(false, false), ...S.group }} onClick={() => setSubOpen(o => !o)} aria-expanded={subOpen}>
        <i className={`ti ${item.icon}`} style={S.icon} aria-hidden="true" />
        {item.label}
        <i className="ti ti-chevron-down" style={S.chevron(subOpen)} aria-hidden="true" />
      </button>
      {subOpen && (
        <div style={S.children}>
          {sub.items.map(c => {
            const on = c.id === sub.active;
            return (
              <button
                key={c.id}
                type="button"
                style={S.child(on, hovered === `sub-${c.id}`)}
                onClick={() => sub.onSelect(c.id)}
                onMouseEnter={() => setHovered(`sub-${c.id}`)}
                onMouseLeave={() => setHovered(null)}
                aria-current={on ? 'page' : undefined}
              >
                <i className={`ti ${c.icon}`} style={S.childIcon} aria-hidden="true" />
                {c.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderItem = (item) => {
    if (sub && sub.parent === item.id) return renderGroup(item);
    const active = activePage === item.id;
    const count = Number(badges[item.id]) || 0;
    return (
      <button
        key={item.id}
        type="button"
        style={S.item(active, hovered === item.id)}
        onClick={() => go(item.route)}
        onMouseEnter={() => setHovered(item.id)}
        onMouseLeave={() => setHovered(null)}
        aria-current={active ? 'page' : undefined}
      >
        <i className={`ti ${item.icon}`} style={S.icon} aria-hidden="true" />
        {item.label}
        {count > 0 && <span style={S.badge}>{count > 99 ? '99+' : count}</span>}
        {item.dot && !count && <span style={S.dot} aria-hidden="true" />}
      </button>
    );
  };

  return (
    <nav ref={navRef} className="un2-scroll-hidden" style={S.nav} aria-label="Landlord navigation"
      onScroll={hasSub ? e => { savedSubScroll = e.currentTarget.scrollTop; } : undefined}>
      {/* Logo */}
      <div style={S.logo} onClick={() => go('/landlord-portal/dashboard')}>
        <LogoMark />
        <div>
          <div style={S.logoName}>UrbanNest</div>
          <div style={S.logoSub}>Estate Management</div>
        </div>
      </div>

      {/* Main nav */}
      <div style={S.list}>{NAV_MAIN.map(renderItem)}</div>

      <div style={S.divider} />

      {/* Insights & tools */}
      <div style={S.sectionLabel}>Insights &amp; Tools</div>
      <div style={S.list}>{NAV_BOTTOM.map(renderItem)}</div>

      {/* Promo + Add property */}
      <div style={{ flex: 1, minHeight: SP2.xxl }} />
      <div style={S.promo}>
        <div style={S.promoPhoto} aria-hidden="true" />
        <div style={S.promoCopy}>
          <div style={S.promoGlass} aria-hidden="true" />
          <div style={S.promoTitle}>Manage Your<br />Portfolio Effortlessly</div>
          <div style={S.promoText}>Leases, maintenance, finances and more — all in one place.</div>
          <button
            type="button"
            className="un2-btn"
            style={S.addBtn}
            onClick={() => go('/landlord-portal/add-property')}
          >
            <i className="ti ti-plus" style={{ fontSize: FS2.md }} aria-hidden="true" />
            Add new property
          </button>
        </div>
      </div>
    </nav>
  );
}
