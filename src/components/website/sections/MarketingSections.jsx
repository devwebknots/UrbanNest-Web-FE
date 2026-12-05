// Owner-content sections: hero, key figures, personal introduction, CTA
// banner, numbered item cards (pillars, services, credentials, areas,
// resources) and the full profile. Text comes only from owner content
// (sample content in preview); the section title in the manifest is the
// fallback heading.
//
// Design System v2 — each section copies the recipe of the matching v2 component (values = v2 tokens):
//   Hero          = ProfileHero   light wash card · eyebrow pill · T2.heroHeading · T2.lead · photo feathered in on
//                                 the right (--un2-profile-hero-mask) · actions · check list split by hairlines
//   Key stats     = HeroStats / KpiStrip  caps label · T2.kpiValue, hairline split, ONE white container
//   Introduction  = SectionCard   photo tile │ eyebrow · name · role · text · StatsLine-style contact row · action
//   Item columns  = open on the page (LinedGrid: no cards, hairlines between) · eyebrow · title · body · footer
//   Service areas = ListRow       icon box · row title · meta, divided rows in one white card
//   About         = ProfileHero-style intro + highlight cards

import React from 'react';
import { useWebsite, useSectionContent, numberedItems } from '../WebsiteContext';
import {
  Band, Eyebrow, Heading, Text, SectionHead, Action, Picture, LinedGrid, Tag, IconBox, Initials, StatsRow, Banner, BannerArt, BannerText, CheckStrip,
} from '../primitives';
import { NEUTRAL, RADIUS, SHADOW, V, TEXT, space } from '../websiteTheme';
import { C2, FS2, SP2, SZ2, UI2, pad } from '../../../constants';


// ─── HERO (= ProfileHero) ────────────────────────────────────────────────────
export function HeroSection({ section }) {
  const { compact } = useWebsite();
  const c = useSectionContent(section.section);
  const features = numberedItems(c, 'feature', ['title', 'text']);
  const badge = (c.badge_title || c.badge_text) && (
    <div style={{
      ...UI2.card, background: NEUTRAL.white, borderRadius: RADIUS.lg, padding: pad(SP2.md, SP2.lg), boxShadow: SHADOW.lift,
      display: 'flex', gap: SP2.md, alignItems: 'center', maxWidth: SZ2.profileHeroContentMax / 2,
    }}>
      <IconBox icon="ti-rosette-discount-check" />
      <div style={{ ...UI2.stack(SP2.xxs), minWidth: 0 }}>
        <div style={TEXT.eyebrow()}>{c.badge_title}</div>
        <div style={TEXT.title()}>{c.badge_text}</div>
      </div>
    </div>
  );
  return (
    <Band style={{ paddingTop: space('block', compact) }}>
      {/* = ProfileHero (Landlord dashboard banner) surface — the shared Banner, content centred */}
      <Banner style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <BannerArt image={c.hero_image} />
        {!compact && c.image_caption && <Tag style={{ position: 'absolute', right: SP2.xl, top: SP2.xl, zIndex: 1 }}>{c.image_caption}</Tag>}
        {!compact && badge && <div style={{ position: 'absolute', right: SP2.xl, bottom: SP2.xl, zIndex: 1 }}>{badge}</div>}
        <BannerText>
          {compact && c.image_caption && <Tag tone="accent" style={{ marginBottom: SP2.md }}>{c.image_caption}</Tag>}
          <Eyebrow pill>{c.eyebrow}</Eyebrow>
          <Heading as="h1" level="display" style={{ margin: pad(SP2.lg, 0, SP2.xs) }}>{c.headline || section.title}</Heading>
          <Text level="lead">{c.subheadline}</Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: SP2.sm, marginTop: SP2.xxl }}>
            <Action to="PROPERTIES" icon="ti-arrow-up-right">{c.primary_button_label}</Action>
            <Action kind="soft" to="CONTACT">{c.secondary_button_label}</Action>
          </div>
          <CheckStrip items={features} style={{ marginTop: SP2.xxl }} />
          {/* phones: the badge is NOT a floating card — a flat row closing the hero, after a hairline (same as the feature strip) */}
          {compact && (c.badge_title || c.badge_text) && (
            <div style={{ display: 'flex', gap: SP2.md, alignItems: 'center', marginTop: SP2.xl, paddingTop: SP2.xl, borderTop: `1px solid ${NEUTRAL.border}` }}>
              <IconBox icon="ti-rosette-discount-check" />
              <div style={{ ...UI2.stack(SP2.xxs), minWidth: 0 }}>
                <div style={TEXT.eyebrow()}>{c.badge_title}</div>
                <div style={TEXT.title()}>{c.badge_text}</div>
              </div>
            </div>
          )}
        </BannerText>
      </Banner>
    </Band>
  );
}

// ─── KEY FIGURES (= HeroStats / KpiStrip) ────────────────────────────────────
// Kept as an export: other sections (value pillars) show their figures the same way.
export function FigureRow({ items }) {
  return <StatsRow items={items} />;
}

export function KeyStatsSection({ section }) {
  const c = useSectionContent(section.section);
  const items = numberedItems(c, 'stat', ['value', 'label']);
  if (!items.length) return null;
  return <Band style={{ paddingTop: 0 }}><FigureRow items={items} /></Band>;
}

// Person heading: eyebrow · name (T2.pageTitle) · role. Without a photo the initials avatar sits BESIDE the
// name (ListRow-style) and the badges follow as soft pills — never an empty photo-sized placeholder.
function PersonHead({ c, fallbackEyebrow }) {
  // eyebrow on its own line above · (avatar │) name + role · badges — each group on its own row
  return (
    <div>
      <Eyebrow>{c.eyebrow || fallbackEyebrow}</Eyebrow>
      <div style={{ display: 'flex', gap: SP2.md, alignItems: 'center', marginTop: SP2.xs }}>
        {!c.photo && <Initials name={c.name} />}
        <div style={{ minWidth: 0 }}>
          <Heading level="h2">{c.name}</Heading>
          {c.role && <div style={{ ...TEXT.title(), color: V.accent, marginTop: SP2.xxs }}>{c.role}</div>}
        </div>
      </div>
      {!c.photo && (c.photo_badge || c.experience_badge) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: SP2.xs, marginTop: SP2.lg }}>
          <Tag tone="accent">{c.photo_badge}</Tag>
          <Tag tone="accent">{c.experience_badge}</Tag>
        </div>
      )}
    </div>
  );
}

// ─── PERSONAL INTRODUCTION ("Meet Your Property Manager / Landlord") ─────────
export function IntroductionSection({ section }) {
  const { compact } = useWebsite();
  const c = useSectionContent(section.section);
  const contacts = [
    c.phone && { icon: 'ti-phone', label: 'Direct line', value: c.phone },
    c.email && { icon: 'ti-mail', label: 'Direct email', value: c.email },
  ].filter(Boolean);
  // Contact details as ONE tinted panel with divided rows (= ListRow): icon box · caps label · value
  const contactPanel = contacts.length > 0 && (
    <div style={{ background: V.panel, borderRadius: RADIUS.lg, padding: pad(SP2.xs, SP2.lg) }}>
      {contacts.map((ct, i) => (
        <div key={ct.label} style={{ ...UI2.listRow, padding: pad(SP2.md, 0), borderTop: i ? `1px solid ${NEUTRAL.field}` : 'none' }}>
          <div style={UI2.iconBox(SZ2.icon.md, { soft: NEUTRAL.white, strong: V.primary })}><i className={`ti ${ct.icon}`} aria-hidden="true" /></div>
          <div style={{ minWidth: 0 }}>
            <div style={TEXT.label()}>{ct.label}</div>
            <div style={{ ...TEXT.row(), marginTop: SP2.xxs, overflowWrap: 'anywhere' }}>{ct.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
  const button = c.button_label && <Action kind="soft" full={compact} to="ABOUT" icon="ti-arrow-right">{c.button_label}</Action>;
  const story = (
    <div style={{ minWidth: 0 }}>
      <PersonHead c={c} fallbackEyebrow={section.title} />
      <Text muted style={{ marginTop: SP2.lg }}>{c.introduction}</Text>
    </div>
  );

  // Layout uses the full card width at every size:
  //   wide + photo   photo │ story · contact panel · button
  //   wide, no photo story · button │ contact panel   (no empty right half)
  //   phones         story · contact panel · button, stacked
  let body;
  if (compact) {
    body = (
      <div style={UI2.stack(SP2.xl)}>
        {c.photo && (
          <Picture src={c.photo} alt={c.name} ratio="4 / 3" rounded={RADIUS.lg}>
            {(c.photo_badge || c.experience_badge) && (
              <div style={{ position: 'absolute', top: SP2.md, left: SP2.md, right: SP2.md, display: 'flex', flexWrap: 'wrap', gap: SP2.xs }}>
                <Tag>{c.photo_badge}</Tag>
                <Tag>{c.experience_badge}</Tag>
              </div>
            )}
          </Picture>
        )}
        {story}{contactPanel}{button}
      </div>
    );
  } else if (c.photo) {
    body = (
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 3fr', gap: SP2.huge, alignItems: 'center' }}>
        <Picture src={c.photo} alt={c.name} ratio="1 / 1" rounded={RADIUS.lg}>
          {(c.photo_badge || c.experience_badge) && (
            <div style={{ position: 'absolute', top: SP2.md, left: SP2.md, right: SP2.md, display: 'flex', flexWrap: 'wrap', gap: SP2.xs }}>
              <Tag>{c.photo_badge}</Tag>
              <Tag>{c.experience_badge}</Tag>
            </div>
          )}
        </Picture>
        <div style={UI2.stack(SP2.xl)}>{story}{contactPanel}{button && <div>{button}</div>}</div>
      </div>
    );
  } else {
    body = (
      <div style={{ display: 'grid', gridTemplateColumns: contactPanel ? '3fr 2fr' : '1fr', gap: SP2.huge, alignItems: 'center' }}>
        <div style={UI2.stack(SP2.xl)}>{story}{button && <div>{button}</div>}</div>
        {contactPanel}
      </div>
    );
  }
  return (
    <Band>
      {body}
    </Band>
  );
}

// ─── CTA BANNER ──────────────────────────────────────────────────────────────
// Every page: an open call-to-action strip between two hairlines — the banner surface is the Home hero's only.
export function CtaBannerSection({ section }) {
  const { compact, page } = useWebsite();
  const c = useSectionContent(section.section);
  const target = page === 'PROPERTIES' ? 'CONTACT' : 'PROPERTIES';
  // OPEN on the page (no banner / box): framed by a hairline above and below · text left │ button right;
  // phones: stacked, full-width button
  return (
    <Band style={{ paddingTop: 0 }}>
      <div style={{
        display: 'flex', flexDirection: compact ? 'column' : 'row', gap: compact ? SP2.lg : SP2.xxl,
        alignItems: compact ? 'stretch' : 'center', justifyContent: 'space-between',
        padding: pad(space('block', compact), 0), borderTop: `1px solid ${NEUTRAL.border}`, borderBottom: `1px solid ${NEUTRAL.border}`,
      }}>
        <div style={{ maxWidth: SZ2.heroContentMax, minWidth: 0 }}>
          <Eyebrow>{c.eyebrow}</Eyebrow>
          <Heading level="h2">{c.title || section.title}</Heading>
          <Text level="lead" style={{ marginTop: SP2.xs }}>{c.text}</Text>
        </div>
        <Action full={compact} to={target} icon="ti-arrow-right">{c.button_label}</Action>
      </div>
    </Band>
  );
}

// ─── NUMBERED ITEM CARDS (= SectionCard) ─────────────────────────────────────
// One component for every "heading + N cards" section. The per-section
// description below says which numbered fields make a card.
const ITEM_SECTIONS = {
  VALUE_PILLARS: { prefix: 'pillar', parts: ['label', 'title', 'text', 'footer'] },
  SERVICES_LIST: { prefix: 'service', parts: ['title', 'text', 'footer'], numbered: true, cols: 2 },
  CREDENTIALS: { prefix: 'credential', parts: ['title', 'issuer', 'text'], cols: 2, split: true },
  RESOURCE_LINKS: { prefix: 'card', parts: ['label', 'title', 'text', 'link_label', 'link_url'] },
};

export function ItemCardsSection({ section }) {
  const { compact } = useWebsite();
  const cfg = ITEM_SECTIONS[section.section];
  const c = useSectionContent(section.section);
  const items = numberedItems(c, cfg.prefix, cfg.parts);
  const stats = section.section === 'VALUE_PILLARS' ? numberedItems(c, 'stat', ['value', 'label']) : [];
  if (!items.length && !c.title && !section.title) return null;

  const cards = (
    <LinedGrid cols={cfg.cols || Math.min(items.length || 1, 3)}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: SP2.sm, height: '100%' }}>
          {/* card heading = title + text only (no icon box); label / number sit above as the caps eyebrow */}
          {(it.label || cfg.numbered) && (
            <div style={TEXT.eyebrow()}>{[cfg.numbered ? String(i + 1).padStart(2, '0') : null, it.label].filter(Boolean).join('  ·  ')}</div>
          )}
          <Heading level="h3" as="h3">{it.title}</Heading>
          {it.issuer && <div style={TEXT.eyebrow()}>{it.issuer}</div>}
          <Text muted>{it.text}</Text>
          {it.footer && (
            <div style={UI2.cardFoot}>
              <span style={{ ...TEXT.title(), color: V.accent }}>{it.footer}</span>
            </div>
          )}
          {it.link_label && <div style={UI2.cardFoot}><Action kind="link" href={it.link_url} icon="ti-arrow-up-right">{it.link_label}</Action></div>}
        </div>
      ))}
    </LinedGrid>
  );

  return (
    <Band>
      {cfg.split && !compact ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: SP2.huge, alignItems: 'center' }}>
          <SectionHead eyebrow={c.eyebrow} title={c.title || section.title} intro={c.intro} />
          {cards}
        </div>
      ) : (
        <>
          <SectionHead eyebrow={c.eyebrow} title={c.title || section.title} intro={c.intro} />
          {cards}
        </>
      )}
      {stats.length > 0 && <div style={{ marginTop: space('block', compact) }}><FigureRow items={stats} /></div>}
    </Band>
  );
}

// ─── SERVICE AREAS (districts = ListRow rows · property types = tinted tiles) ─
export function ServiceAreasSection({ section }) {
  const { compact, twoUp } = useWebsite();
  const c = useSectionContent(section.section);
  const districts = numberedItems(c, 'district', ['name', 'text']);
  const types = numberedItems(c, 'property_type', ['title', 'text']);
  if (!districts.length && !types.length) return null;
  const cols = compact && !twoUp ? 1 : 2;
  return (
    <Band>
      <SectionHead eyebrow={c.eyebrow} title={c.title || section.title} intro={c.intro} />
      {districts.length > 0 && (
        <div style={{ borderBottom: `1px solid ${NEUTRAL.border}` }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, columnGap: SP2.huge }}>
            {districts.map((d, i) => (
              <div key={i} style={{ ...UI2.listRow, padding: pad(SP2.md, 0), borderTop: `1px solid ${NEUTRAL.border}` }}>
                <IconBox icon="ti-map-pin" />
                <div style={{ minWidth: 0 }}>
                  <div style={TEXT.title()}>{d.name}</div>
                  <div style={TEXT.meta()}>{d.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {types.length > 0 && (
        <div style={{ marginTop: space('block', compact) }}>
          <LinedGrid cols={Math.min(types.length, 4)}>
            {types.map((t, i) => (
              <div key={i} style={UI2.stack(SP2.xxs)}>
                <div style={{ ...TEXT.eyebrow(), marginBottom: SP2.xs }}>{`Type ${String(i + 1).padStart(2, '0')}`}</div>
                <div style={TEXT.title()}>{t.title}</div>
                <div style={TEXT.meta()}>{t.text}</div>
              </div>
            ))}
          </LinedGrid>
        </div>
      )}
    </Band>
  );
}

// ─── FULL PROFILE (About Me) ─────────────────────────────────────────────────
// Pull quote: accent quote mark · Playfair italic (T2.quote — real quotations only). Not flush → after a hairline.
function Quote({ text, flush = false }) {
  return (
    <div style={flush ? null : { marginTop: SP2.xl, paddingTop: SP2.xl, borderTop: `1px solid ${NEUTRAL.border}` }}>
      <i className="ti ti-quote" style={{ fontSize: FS2.xxl, color: V.accent }} aria-hidden="true" />
      <p style={{ ...TEXT.quote(), margin: pad(SP2.xs, 0, 0) }}>{text}</p>
    </div>
  );
}

export function AboutProfileSection({ section }) {
  const { compact } = useWebsite();
  const c = useSectionContent(section.section);
  const highlights = numberedItems(c, 'highlight', ['title', 'text']);
  return (
    <>
      {/* OPEN page header (no banner / box), closed by a hairline:
            wide + photo    photo (4 : 5) │ identity · quote
            wide, no photo  identity (initials beside the name) │ quote, split by a vertical hairline
            phones          (photo 4 : 3) · identity · quote, stacked; quote after a hairline */}
      <Band style={{ paddingTop: space('block', compact) }}>
        <div style={{
          display: 'grid', alignItems: 'center', gap: compact ? SP2.xl : SP2.huge,
          gridTemplateColumns: compact ? '1fr' : (c.photo ? 'minmax(0, 2fr) minmax(0, 3fr)' : (c.quote ? 'minmax(0, 3fr) minmax(0, 2fr)' : '1fr')),
          paddingBottom: space('block', compact), borderBottom: `1px solid ${NEUTRAL.border}`,
        }}>
          {c.photo && <Picture src={c.photo} alt={c.name} ratio={compact ? '4 / 3' : '4 / 5'} rounded={RADIUS.lg} />}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: SP2.lg, rowGap: SP2.sm }}>
              <Eyebrow pill style={{ marginBottom: 0 }}>{[c.eyebrow, c.license_number].filter(Boolean).join('  ·  ')}</Eyebrow>
              {c.photo_badge && (
                <span style={{ ...UI2.row(SP2.sm), ...TEXT.small(), color: NEUTRAL.body }}>
                  <span className="un2-live-dot" style={UI2.dot(C2.success)} aria-hidden="true" />{c.photo_badge}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: SP2.md, alignItems: 'center', marginTop: SP2.lg }}>
              {!c.photo && <Initials name={c.name} />}
              <div style={{ minWidth: 0 }}>
                <Heading as="h1" level="display">{c.name || section.title}</Heading>
                {c.role && <div style={{ ...TEXT.title(), color: V.accent, marginTop: SP2.xxs }}>{c.role}</div>}
              </div>
            </div>
            {c.quote && (c.photo || compact) && <Quote text={c.quote} />}
          </div>
          {c.quote && !c.photo && !compact && (
            <div style={{ borderLeft: `1px solid ${NEUTRAL.border}`, paddingLeft: SP2.huge }}><Quote text={c.quote} flush /></div>
          )}
        </div>
      </Band>
      {(c.full_profile || highlights.length > 0) && (
        <Band>
          <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 2fr', gap: compact ? SP2.lg : SP2.huge }}>
            <div>
              <Eyebrow>{c.philosophy_eyebrow}</Eyebrow>
              <Heading level="h2">{c.philosophy_title}</Heading>
            </div>
            <div>
              <Text>{c.full_profile}</Text>
              <CheckStrip items={highlights} style={{ marginTop: SP2.xl }} />
            </div>
          </div>
        </Band>
      )}
    </>
  );
}
