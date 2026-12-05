// PMS-driven sections. Their body ALWAYS comes from PMS data (data prop);
// owner content only supplies headings and eyebrows. Missing data is omitted
// or shown as an honest empty state — never invented. The existing
// Marketplace AvailableUnitsTable / floorPlanTiles are deliberately NOT reused:
// they pad thin data with sample rows, which a website must not show.
//
// Design System v2 — every size / weight / spacing is a v2 token (T2 · UI2 · SP2 · LAYOUT2 · SZ2):
// property list = v2 Landlord Property Details "Unit Inventory" (ONE card of AssetRows: photo · name · tag ·
// address · metrics · action); facts / units = v2 table look; aside = v2 card.

import React, { useMemo, useState } from 'react';
import { useWebsite, useSectionContent, useCapability } from '../WebsiteContext';
import {
  Band, Eyebrow, Text, SectionHead, Action, Card, Grid, Tag, EmptyNote, Initials, IconBox, CheckMark, CardHead, Heading,
} from '../primitives';
import { NEUTRAL, RADIUS, V, TEXT, SITE_TONE, space } from '../websiteTheme';
import { FS2, FW2, LAYOUT2, SP2, SZ2, T2, TONES2, UI2, pad } from '../../../constants';
import AssetRow from '../../ui/AssetRow';
import placeholderImage from '../../../assets/landlord/property-placeholder.jpg';
import { cardView } from '../propertyData';
import { Lightbox, amenityIcon } from '../../../pages/Marketplace/Detail/marketplaceDetailShared';

const VIDEO_BG = NEUTRAL.text;                  // behind a video before it loads
const GALLERY_H = SZ2.bento.h;       // = v2 PhotoBento gallery height
const GALLERY_H_SM = SZ2.bento.hSm;  // = v2 PhotoBento main photo on phones

// ─── Property list (= v2 Landlord Property Details "Unit Inventory") ─────────
// The SAME layout structure: ONE white card (a width container, un2-cq) with an AssetRow per property —
// photo · name · type tag · address · metrics · actions, rows split by hairlines. AssetRow itself adapts to
// the card's width (container queries, not the window), so full width and the narrow preview both follow the
// v2 rules: wide card → each metric its own column (spread) · narrower → inline "Label value" metrics ·
// < 560px → the button drops under the details.
// "2100.0-3100.0" → "2,100–3,100" (whole numbers get thousands separators; anything else is left as is)
const tidyRange = (value) => String(value).replace(/\d+(\.\d+)?/g, (m) => {
  const num = Number(m);
  return Number.isInteger(num) ? num.toLocaleString() : m;
}).replace(/\s*-\s*/g, '–');

function PropertyRows({ cards }) {
  const { navigate, spreadRows } = useWebsite();
  return (
    <Card style={{ padding: pad(SP2.xs, LAYOUT2.cardX) }}>
      <div className="un2-cq">
        {cards.map((card, i) => {
          const v = cardView(card);
          const facts = v.facts.filter(f => f.value !== null && f.value !== undefined && f.value !== '');
          // wide: label-over-value columns with the full labels.
          // small screens: ONE short facts line, value first ("2–3 beds · 2–3 baths · 2,100–3,100 sq ft") and the
          // price with its unit ("Rent From $5,002 / mo") — tidy numbers, so the row stays 2 short lines
          const metrics = spreadRows ? [
            ...facts.map(f => ({ label: f.label, value: f.value })),
            v.price && { label: v.priceUnit ? 'Monthly rent' : 'Price', value: v.price },
          ].filter(Boolean) : [
            facts.length > 0 && { label: '', value: facts.map(f => `${tidyRange(f.value)} ${f.label.toLowerCase()}`).join('  ·  ') },
            v.price && { label: v.priceUnit ? 'Rent' : 'Price', value: v.priceUnit ? `${v.price} / mo` : v.price },   // labels are AssetRow keys — keep them distinct
          ].filter(Boolean);
          return (
            <AssetRow
              key={card.id}
              first={i === 0}
              spread={spreadRows}   // small screens: AssetRow's standard row (address on its own line, cut with …) — no overflow
              image={v.image || placeholderImage}
              name={v.title}
              address={v.address}
              status={v.tag ? { tone: TONES2.primary, label: v.tag } : undefined}
              metrics={metrics}
              actions={<Action small onClick={() => navigate('PROPERTY_DETAILS', { propertyId: card.id })}>{spreadRows ? 'View Details' : 'View'}</Action>}
            />
          );
        })}
      </div>
    </Card>
  );
}

function propertiesState(data) {
  const p = (data && data.properties) || {};
  return { status: p.status || 'ready', items: p.items || [] };
}

// ─── FEATURED_PROPERTIES / PROPERTY_LIST ─────────────────────────────────────
export function FeaturedPropertiesSection({ section }) {
  const { data, layout } = useWebsite();
  const c = useSectionContent(section.section);
  const { status, items } = propertiesState(data);
  const featured = items.slice(0, layout === 'portfolio' ? 4 : 3);
  return (
    <Band>
      <SectionHead eyebrow={c.eyebrow} title={c.title || section.title} intro={c.intro}
        aside={c.button_label && items.length ? (
          <Action kind="soft" to="PROPERTIES" icon="ti-arrow-right">{`${c.button_label} (${items.length})`}</Action>
        ) : null} />
      <PropertyStatus status={status} count={items.length}>
        <PropertyRows cards={featured} />
      </PropertyStatus>
    </Band>
  );
}

export function PropertyListSection({ section }) {
  const { data, compact } = useWebsite();
  const c = useSectionContent(section.section);
  const searchable = useCapability('PROPERTY_SEARCH');
  const { status, items } = propertiesState(data);
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return items;
    return items.filter(it => [it.title, it.addressLine, it.city, it.state].filter(Boolean).join(' ').toLowerCase().includes(term));
  }, [items, q]);
  return (
    <Band>
      <SectionHead eyebrow={c.eyebrow} title={c.title || section.title} intro={c.intro}
        aside={items.length ? (
          // flat stat (= StatsRow item: round icon · caps label · figure), no card
          <div style={{ display: 'flex', alignItems: 'center', gap: SP2.md, flexShrink: 0 }}>
            <IconBox icon="ti-home-check" round />
            <div style={UI2.stack(SP2.xs)}>
              <div style={TEXT.label()}>Available now</div>
              <div style={TEXT.figure()}>{items.length}</div>
            </div>
          </div>
        ) : null} />
      {searchable && items.length > 0 && (
        <div style={{ display: 'flex', gap: SP2.sm, marginBottom: space('block', compact), flexDirection: compact ? 'column' : 'row' }}>
          {/* = v2 search field (UI2.searchField + UI2.searchInput) */}
          <label className="un2-focus-ring" style={{ ...UI2.searchField, flex: 1, width: 'auto' }}>
            <i className="ti ti-search" style={{ color: NEUTRAL.muted, fontSize: FS2.lg }} aria-hidden="true" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, street or city"
              aria-label="Search properties" style={UI2.searchInput} />
          </label>
          {q && <Action kind="soft" onClick={() => setQ('')}>Reset</Action>}
        </div>
      )}
      <PropertyStatus status={status} count={shown.length} filtered={Boolean(q)}>
        <PropertyRows cards={shown} />
      </PropertyStatus>
    </Band>
  );
}

function PropertyStatus({ status, count, filtered, children }) {
  if (status === 'loading') return <EmptyNote icon="ti-loader-2">Loading properties…</EmptyNote>;
  if (status === 'error') return <EmptyNote icon="ti-alert-circle">Properties could not be loaded.</EmptyNote>;
  if (!count) return <EmptyNote>{filtered ? 'No properties match your search.' : 'No properties are available right now.'}</EmptyNote>;
  return children;
}

// ─── PROPERTY DETAILS ────────────────────────────────────────────────────────
function useProperty() {
  const { data } = useWebsite();
  return (data && data.property) || { status: 'empty', item: null };
}

// Fixed page header for the Property Details page (PMS data, not a section) — = v2 detail header:
// Breadcrumb (regular) · T2.heroHeading title · address (meta) │ price (T2.kpiValue)
export function PropertyHeader() {
  const { compact, navigate } = useWebsite();
  const { status, item } = useProperty();
  if (status === 'loading') return <Band><EmptyNote icon="ti-loader-2">Loading property…</EmptyNote></Band>;
  if (status === 'error' || !item) {
    return (
      <Band>
        <EmptyNote icon="ti-home-off">This property is not available.</EmptyNote>
        <div style={{ textAlign: 'center', marginTop: SP2.xl }}><Action kind="soft" to="PROPERTIES">Back to Properties</Action></div>
      </Band>
    );
  }
  return (
    <Band style={{ paddingBottom: SP2.xl }}>
      <div style={{ ...TEXT.lead(), display: 'flex', alignItems: 'center', gap: SP2.sm, marginBottom: SP2.md }}>
        <button type="button" onClick={() => navigate('PROPERTIES')} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: V.accent }}>Properties</button>
        <i className="ti ti-chevron-right" style={{ fontSize: FS2.sm }} aria-hidden="true" />
        <span style={{ fontWeight: FW2.semibold, color: NEUTRAL.text }}>{item.title}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: compact ? 'column' : 'row', justifyContent: 'space-between', alignItems: compact ? 'flex-start' : 'flex-end', gap: SP2.md }}>
        <div style={UI2.stack(SP2.sm)}>
          <Heading as="h1" level="h1">{item.title}</Heading>
          {item.address && (
            <div style={{ ...UI2.text.label, display: 'flex', gap: SP2.xs, alignItems: 'center' }}>
              <i className="ti ti-map-pin" style={{ color: V.accent }} aria-hidden="true" />{item.address}
            </div>
          )}
        </div>
        {item.price && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: SP2.xs }}>
            <span style={TEXT.figure()}>{item.price}</span>
            <span style={TEXT.small()}>{item.priceUnit}</span>
          </div>
        )}
      </div>
    </Band>
  );
}

export function PropertyGallerySection() {
  const { compact } = useWebsite();
  const { item } = useProperty();
  const [open, setOpen] = useState(null);
  const videos = (item && item.videos) || [];
  if (!item || (!item.photos.length && !videos.length)) return null;
  // 2026-11-28: a tour video, when there is one, is the main tile (muted,
  // autoplay, with controls — same as the Marketplace detail hero); photos
  // follow. The lightbox walks videos then photos.
  const media = [
    ...videos.map(url => ({ type: 'video', url })),
    ...item.photos.map(url => ({ type: 'photo', url })),
  ];
  const [first, ...rest] = media;
  // = v2 PhotoBento: big photo on the left, 2 × 2 tiles on the right; the last tile shows "+N" when more remain
  const tiles = rest.slice(0, 4);
  const more = rest.length - tiles.length;
  const countLabel = [
    videos.length ? `${videos.length} video${videos.length === 1 ? '' : 's'}` : null,
    item.photos.length ? `${item.photos.length} photo${item.photos.length === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(' · ');
  const tile = { ...UI2.photoTile, padding: 0, border: 'none', cursor: 'zoom-in', display: 'block', width: '100%', height: '100%' };
  const media0 = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' };
  return (
    <Band style={{ paddingTop: 0, paddingBottom: SP2.xl }}>
      <div style={{ display: 'grid', gridTemplateColumns: compact || !tiles.length ? '1fr' : '1fr 1fr', gap: SP2.md, height: compact ? 'auto' : GALLERY_H }}>
        {first.type === 'video' ? (
          <div style={{ ...UI2.photoTile, background: VIDEO_BG, height: compact ? GALLERY_H_SM : '100%' }}>
            <video src={first.url} muted autoPlay loop playsInline controls style={media0} />
            <Tag style={{ position: 'absolute', top: SP2.md, left: SP2.md }}>{countLabel}</Tag>
            <button type="button" onClick={() => setOpen(0)} aria-label="Open gallery"
              style={{ ...UI2.photoTagGlass, position: 'absolute', top: SP2.md, right: SP2.md, cursor: 'zoom-in', gap: SP2.xs }}>
              <i className="ti ti-arrows-maximize" aria-hidden="true" /> Expand
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(0)} style={{ ...tile, height: compact ? GALLERY_H_SM : '100%' }}>
            <img src={first.url} alt={item.title} style={media0} />
            <Tag style={{ position: 'absolute', top: SP2.md, left: SP2.md }}>{countLabel}</Tag>
          </button>
        )}
        {!compact && tiles.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: tiles.length > 1 ? '1fr 1fr' : '1fr', gridTemplateRows: tiles.length > 2 ? '1fr 1fr' : '1fr', gap: SP2.md, minHeight: 0 }}>
            {tiles.map((m, i) => (
              <button key={m.url} type="button" onClick={() => setOpen(i + 1)} style={tile}>
                {m.type === 'video'
                  ? <video src={m.url} muted playsInline preload="metadata" style={{ ...media0, background: VIDEO_BG }} />
                  : <img src={m.url} alt="" loading="lazy" style={media0} />}
                {m.type === 'video' && <Tag style={{ position: 'absolute', top: SP2.sm, left: SP2.sm }}>Video</Tag>}
                {more > 0 && i === tiles.length - 1 && (
                  // = PhotoBento tile.more: navy scrim with a big count + caption
                  <span style={{ position: 'absolute', inset: 0, ...UI2.center, flexDirection: 'column', gap: SP2.xxs, background: NEUTRAL.glass, color: NEUTRAL.white }}>
                    <span style={{ ...TEXT.figure(), color: NEUTRAL.white }}>{`+${more}`}</span>
                    <span style={{ ...TEXT.small(), color: NEUTRAL.onDark }}>more</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      {open !== null && <Lightbox items={media} startIndex={open} onClose={() => setOpen(null)} />}
    </Band>
  );
}

// Facts = v2 StatGroup (fill): soft round icon · label (12 grey) · value (T2.statInline), split by hairlines, in one white card
const OVERVIEW_ICON = { Bedrooms: 'ti-bed', Bathrooms: 'ti-bath', Interior: 'ti-ruler-2', 'Security Deposit': 'ti-shield-lock', 'Lease Term': 'ti-calendar' };
export function PropertyOverviewSection() {
  const { compact } = useWebsite();
  const { item } = useProperty();
  if (!item || !item.facts.length) return null;
  const cols = compact ? 2 : item.facts.length;
  return (
    <Band style={{ paddingTop: 0, paddingBottom: 0 }}>
      <div style={{ borderTop: `1px solid ${NEUTRAL.border}`, borderBottom: `1px solid ${NEUTRAL.border}`, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, rowGap: SP2.lg, padding: pad(SP2.lg, 0) }}>
        {item.facts.map((f, i) => (
          <div key={f.label} style={{ display: 'flex', gap: SP2.md, alignItems: 'center', minWidth: 0, padding: pad(0, compact ? SP2.md : SP2.xl, 0, i % cols ? (compact ? SP2.md : SP2.xl) : 0), borderLeft: i % cols ? `1px solid ${NEUTRAL.border}` : 'none' }}>
            <div style={UI2.iconBox(SZ2.icon.md, SITE_TONE, { round: true })}><i className={`ti ${OVERVIEW_ICON[f.label] || 'ti-point'}`} aria-hidden="true" /></div>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...UI2.text.caption, color: NEUTRAL.muted, fontSize: FS2.xs }}>{f.label}</div>
              <div style={{ ...T2.statInline, marginTop: SP2.xxs, ...UI2.truncate }}>{f.value}</div>
            </div>
          </div>
        ))}
      </div>
    </Band>
  );
}

// Main-column block: OPEN on the page (no card) — eyebrow · title (T2.sectionTitle) · body; blocks split by
// a hairline. Only the sidebar (apply · leasing contact) keeps cards.
function DetailBlock({ eyebrow, title, children }) {
  return (
    <section style={{ paddingBottom: SP2.xxl, marginBottom: SP2.xxl, borderBottom: `1px solid ${NEUTRAL.border}` }}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Heading level="h3" as="h2" style={{ marginBottom: SP2.lg }}>{title}</Heading>
      {children}
    </section>
  );
}

export function PropertyDescriptionSection({ section }) {
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  if (!item || !item.description) return null;
  return <DetailBlock eyebrow={c.eyebrow} title={section.title}><Text muted>{item.description}</Text></DetailBlock>;
}

export function FloorPlanSection({ section }) {
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  const [open, setOpen] = useState(null);
  if (!item || !item.floorPlans.length) return null;
  return (
    <DetailBlock eyebrow={c.eyebrow} title={item.floorPlanName || section.title}>
      <Grid cols={Math.min(item.floorPlans.length, 2)} gap={SP2.md}>
        {item.floorPlans.map((url, i) => (
          <button key={url} type="button" onClick={() => setOpen(i)} style={{ border: 'none', background: V.panel, borderRadius: RADIUS.lg, padding: SP2.md, cursor: 'zoom-in' }}>
            <img src={url} alt={`Floor plan ${i + 1}`} style={{ width: '100%', display: 'block', borderRadius: RADIUS.md }} />
          </button>
        ))}
      </Grid>
      {open !== null && <Lightbox items={item.floorPlans.map(url => ({ type: 'photo', url }))} startIndex={open} onClose={() => setOpen(null)} />}
    </DetailBlock>
  );
}

export function AmenitiesSection({ section }) {
  const { compact, twoUp } = useWebsite();
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  if (!item || !item.amenities.length) return null;
  return (
    <DetailBlock eyebrow={c.eyebrow} title={section.title}>
      {/* open rows split by hairlines (= Service Areas districts) — no tinted tiles; 2 columns, 1 on phones */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${compact && !twoUp ? 1 : 2}, minmax(0, 1fr))`, columnGap: SP2.xxl, borderBottom: `1px solid ${NEUTRAL.border}` }}>
        {item.amenities.map(name => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', gap: SP2.md, padding: pad(SP2.sm, 0), borderTop: `1px solid ${NEUTRAL.border}`, minWidth: 0 }}>
            <div style={UI2.iconBox(SZ2.icon.sm, SITE_TONE, { round: true })}><i className={`ti ${amenityIcon(name)}`} aria-hidden="true" /></div>
            <span style={{ ...TEXT.title(), ...UI2.truncate }}>{name}</span>
          </div>
        ))}
      </div>
    </DetailBlock>
  );
}

export function IncludedServicesSection({ section }) {
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  if (!item || !item.highlights.length) return null;
  return (
    <DetailBlock eyebrow={c.eyebrow} title={section.title}>
      <Grid cols={2} gap={SP2.md}>
        {item.highlights.map((h, i) => (
          <div key={i} style={{ display: 'flex', gap: SP2.sm, alignItems: 'flex-start' }}>
            <CheckMark />
            <span style={TEXT.title()}>{h}</span>
          </div>
        ))}
      </Grid>
    </DetailBlock>
  );
}

// Units = v2 DataTable: soft grey header band (14 / 500) · 13px rows with faint separators
export function AvailableUnitsSection({ section }) {
  const { item } = useProperty();
  const { compact, actions } = useWebsite();
  const canApply = useCapability('APPLY_NOW');
  const applyUnit = canApply && actions && actions.apply ? (u) => actions.apply(item, u.id) : null;
  if (!item || !item.units.length) return null;
  const cols = compact ? '1fr auto' : '2fr 1fr 1fr 1fr 1.4fr';
  const row = { display: 'grid', gridTemplateColumns: cols, gap: SP2.md, alignItems: 'center' };
  return (
    <DetailBlock title={section.title}>
      {!compact && (
        <div style={{ ...row, ...UI2.table.headBand }}>
          {['Unit', 'Beds', 'Baths', 'Size'].map(h => <span key={h} style={UI2.table.th}>{h}</span>)}
          <span style={{ ...UI2.table.th, textAlign: 'right' }}>Rent</span>
        </div>
      )}
      {item.units.map((u, i) => (
        <div key={u.id} style={{ ...row, padding: UI2.table.rowPad, borderTop: i ? `1px solid ${UI2.table.rule}` : 'none', ...TEXT.body() }}>
          {compact ? (
            <span style={{ minWidth: 0 }}>
              <span style={{ ...TEXT.title(), display: 'block' }}>{u.label}</span>
              <span style={{ ...TEXT.meta(), display: 'block' }}>{[
                u.beds !== null && u.beds !== undefined ? `${u.beds} bd` : null,
                u.baths !== null && u.baths !== undefined ? `${u.baths} ba` : null,
                u.sqft ? `${Number(u.sqft).toLocaleString()} sq ft` : null,
              ].filter(Boolean).join('  ·  ')}</span>
            </span>
          ) : <span style={TEXT.title()}>{u.label}</span>}
          {!compact && <span>{u.beds !== null && u.beds !== undefined ? `${u.beds} bd` : ''}</span>}
          {!compact && <span>{u.baths !== null && u.baths !== undefined ? `${u.baths} ba` : ''}</span>}
          {!compact && <span>{u.sqft ? `${Number(u.sqft).toLocaleString()} sq ft` : ''}</span>}
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: SP2.md }}>
            <span style={TEXT.title()}>{u.price || ''}</span>
            {applyUnit && <Action small kind="soft" onClick={() => applyUnit(u)}>Apply</Action>}
          </span>
        </div>
      ))}
    </DetailBlock>
  );
}

// ─── Aside column ────────────────────────────────────────────────────────────
export function ApplyCtaSection({ section }) {
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  const canApply = useCapability('APPLY_NOW');
  const canTour = useCapability('TOUR_BOOKING');
  const { actions } = useWebsite();
  if (!item) return null;
  const onApply = actions && actions.apply ? () => actions.apply(item) : undefined;
  const rows = [
    item.applicationFee && { icon: 'ti-receipt', label: 'Application fee', value: item.applicationFee },
    item.leaseTerm && { icon: 'ti-calendar', label: 'Lease term', value: item.leaseTerm },
  ].filter(Boolean);
  return (
    <Card style={{ marginBottom: SP2.lg }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: SP2.md }}>
        <div style={UI2.stack(SP2.sm)}>
          <div style={TEXT.label()}>{item.priceUnit ? 'Monthly rent' : 'Price'}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: SP2.xs }}>
            <span style={TEXT.figure()}>{item.price || '—'}</span>
            <span style={TEXT.small()}>{item.priceUnit}</span>
          </div>
        </div>
        {item.deposit && (
          <div style={{ ...UI2.stack(SP2.sm), textAlign: 'right' }}>
            <div style={TEXT.label()}>Deposit</div>
            <div style={TEXT.figureSm()}>{item.deposit}</div>
          </div>
        )}
      </div>
      <div style={{ ...UI2.stack(SP2.sm), marginTop: SP2.xl }}>
        {canApply && <Action full icon="ti-bolt" onClick={onApply}>{c.button_label || 'Apply Now'}</Action>}
        {canApply && c.helper_text && <div style={{ ...TEXT.small(), textAlign: 'center' }}>{c.helper_text}</div>}
        {canTour && <Action kind="soft" full icon="ti-calendar-event">{c.tour_button_label || 'Schedule a Viewing'}</Action>}
      </div>
      {rows.length > 0 && (
        <div style={{ marginTop: SP2.xl }}>
          {rows.map((r, i) => (
            <div key={r.label} style={UI2.kvRow(i === 0)}>
              <span style={{ display: 'flex', gap: SP2.xs, alignItems: 'center' }}><i className={`ti ${r.icon}`} aria-hidden="true" /> {r.label}</span>
              <span style={UI2.kvVal}>{r.value}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function LeasingContactSection({ section }) {
  const { item } = useProperty();
  const c = useSectionContent(section.section);
  const contact = item && item.leadContact;
  if (!contact) return null;
  // = SectionCard with a ListRow (avatar · name · org) and icon detail rows
  const line = (icon, value) => value && (
    <div style={{ display: 'flex', gap: SP2.md, alignItems: 'center', ...TEXT.body(), color: NEUTRAL.text }}>
      <div style={UI2.iconBox(SZ2.icon.sm, SITE_TONE, { round: true })}><i className={`ti ${icon}`} aria-hidden="true" /></div>{value}
    </div>
  );
  return (
    <Card style={{ marginBottom: SP2.lg }}>
      <CardHead title={section.title} sub={c.eyebrow} />
      <div style={{ ...UI2.listRow, padding: pad(SP2.sm, 0) }}>
        {contact.photoUrl
          ? <img src={contact.photoUrl} alt={contact.name} style={{ width: SZ2.icon.lg, height: SZ2.icon.lg, borderRadius: RADIUS.round, objectFit: 'cover' }} />
          : <Initials name={contact.name} />}
        <div style={{ minWidth: 0 }}>
          <div style={TEXT.title()}>{contact.name}</div>
          {contact.orgName && <div style={TEXT.meta()}>{contact.orgName}</div>}
        </div>
      </div>
      <div style={{ ...UI2.stack(SP2.sm), marginTop: SP2.sm }}>
        {line('ti-phone', contact.phone)}
        {line('ti-at', contact.email)}
      </div>
    </Card>
  );
}

export function FairHousingNoticeSection({ section }) {
  const c = useSectionContent(section.section);
  if (!c.text) return null;
  return (
    <div style={{ ...UI2.tintRow, alignItems: 'flex-start', background: V.panel, ...TEXT.small() }}>
      <i className="ti ti-shield-check" style={{ fontSize: FS2.lg, color: V.accent }} aria-hidden="true" />
      <span>{c.text}</span>
    </div>
  );
}

