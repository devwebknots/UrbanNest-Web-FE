// Contact sections: details, enquiry form, location and the paired
// details + form block. Owner content only. In preview mode the form is
// fully inert: inputs are disabled and nothing is sent (decision D6's email
// delivery is a later phase).
//
// Design System v2 — every size / weight / spacing is a v2 token. Detail lines = UI2.iconBox · caps label ·
// value; the enquiry form IS the v2 form (ui/FormField + FIELD2.input / FIELD2.textarea + FIELD2.grid);
// white v2 cards (SectionCard padding), tinted panels.

import React from 'react';
import { useWebsite, useSectionContent, numberedItems } from '../WebsiteContext';
import { Band, Eyebrow, Heading, Text, Action, Card, IconBox, CardHead, Tag, PREVIEW_NOTE } from '../primitives';
import { NEUTRAL, RADIUS, V, TEXT, space } from '../websiteTheme';
import { LH2, SP2, T2, UI2, pad } from '../../../constants';
import FormField, { FIELD2 } from '../../ui/FormField';

// = the v2 details list (UI2.detail — PM Subscription & Billing "Commercial Entity Info"): round icon box ·
// caps label → value 14 / 400 · any further lines as grey 12 sub lines · hairline between rows, first row flush.
function DetailLine({ icon, label, value, first }) {
  const [line, ...rest] = String(value).split('\n');
  return (
    <div className="un2-row-divided" style={UI2.detail.row(first)}>
      <IconBox icon={icon} round />
      <div style={UI2.detail.body}>
        <span style={UI2.capsLabel}>{label}</span>
        <span style={UI2.detail.value}>{line}</span>
        {rest.length > 0 && <span style={{ ...T2.label, lineHeight: LH2.body, whiteSpace: 'pre-line' }}>{rest.join('\n')}</span>}
      </div>
    </div>
  );
}

function DetailsBody({ c, showDirectory = false }) {
  const departments = showDirectory ? numberedItems(c, 'department', ['label', 'phone', 'email', 'note']) : [];
  const offices = showDirectory ? numberedItems(c, 'office', ['label', 'address']) : [];
  const lines = [
    { icon: 'ti-phone', label: 'Telephone', value: c.phone },
    { icon: 'ti-at', label: 'Email', value: c.email },
    { icon: 'ti-map-pin', label: 'Office', value: c.address },
    { icon: 'ti-clock', label: 'Office hours', value: c.office_hours },
  ].filter(l => l.value);
  return (
    <div style={UI2.stack(SP2.lg)}>
      {c.company_name && <Heading level="h3" as="div">{c.company_name}</Heading>}
      {c.response_note && (
        <div style={{ ...UI2.tintRow, background: V.soft, ...TEXT.small(), color: V.primary }}>
          <i className="ti ti-bolt" style={{ color: V.accent }} aria-hidden="true" />{c.response_note}
        </div>
      )}
      {lines.length > 0 && <div>{lines.map((l, i) => <DetailLine key={l.label} {...l} first={i === 0} />)}</div>}
      {departments.length > 0 && (
        <div style={{ borderTop: `1px solid ${NEUTRAL.border}`, paddingTop: SP2.lg, ...UI2.stack(SP2.md) }}>
          {departments.map((d, i) => (
            <div key={i} style={UI2.stack(SP2.xxs)}>
              <div style={TEXT.label()}>{d.label}</div>
              {d.phone && <div style={TEXT.row()}>{d.phone}</div>}
              {d.email && <div style={{ ...TEXT.small(), color: V.accent }}>{d.email}</div>}
              {d.note && <div style={TEXT.meta()}>{d.note}</div>}
            </div>
          ))}
        </div>
      )}
      {offices.length > 0 && (
        <div style={UI2.stack(SP2.sm)}>
          {offices.map((o, i) => (
            <div key={i} style={{ background: V.panel, borderRadius: RADIUS.md, padding: pad(SP2.md, SP2.lg), ...UI2.stack(SP2.xxs) }}>
              <div style={TEXT.eyebrow()}>{o.label}</div>
              <div style={{ ...TEXT.body(), color: NEUTRAL.text }}>{o.address}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// = the v2 form field (FormField label + FIELD2 box)
function Field({ label, multiline, placeholder, required, full }) {
  const { mode } = useWebsite();
  const inert = mode === 'preview';
  return (
    // wrapped in a <label> (display: contents keeps the FIELD2 grid) so clicking the label focuses the field
    // and screen readers read it with the field — as the original form did
    <label style={{ display: 'contents' }}>
      <FormField label={`${label}${required ? ' *' : ''}`} full={full}>
      {multiline
        ? <textarea className="un2-focus-ring" rows={4} placeholder={placeholder} disabled={inert} style={FIELD2.textarea} />
        : <input className="un2-focus-ring" placeholder={placeholder} disabled={inert} style={FIELD2.input} />}
      </FormField>
    </label>
  );
}

function EnquiryForm({ c, sectionTitle }) {
  const { compact, mode, data, page } = useWebsite();
  // The property reference appears only on the Contact page (as in the design).
  const property = page === 'CONTACT' && data && data.property && data.property.item;
  return (
    <div style={UI2.stack(SP2.lg)}>
      {/* = SectionCard header: title · intro as subtitle · eyebrow as a tag on the right */}
      <CardHead title={c.title || sectionTitle} sub={c.intro} aside={c.eyebrow ? <Tag tone="accent">{c.eyebrow}</Tag> : null} />
      <div style={{ ...FIELD2.grid, ...(compact ? { gridTemplateColumns: '1fr' } : null) }}>
        <Field label="Your name" required placeholder="Full name" />
        <Field label="Email address" required placeholder="name@example.com" />
        <Field label="Phone number" placeholder="Optional" full />
        {property && <Field label="Property" placeholder={property.title} full />}
        <Field label="Message" required multiline placeholder="How can we help?" full />
      </div>
      <div style={{ ...UI2.cardFoot, flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'center' }}>
        <span style={{ ...TEXT.small(), display: 'flex', gap: SP2.xs, alignItems: 'center' }}>
          <i className="ti ti-lock" aria-hidden="true" /> {mode === 'preview' ? PREVIEW_NOTE : c.privacy_note}
        </span>
        <Action icon="ti-send">{c.button_label || 'Send'}</Action>
      </div>
    </div>
  );
}

// CONTACT_DETAILS on its own.
export function ContactDetailsSection({ section }) {
  const { compact } = useWebsite();
  const c = useSectionContent(section.section);
  return (
    <Band>
      <Eyebrow pill>{c.eyebrow}</Eyebrow>
      <Heading as="h1" level="h1">{c.title || section.title}</Heading>
      <Text level="lead" style={{ marginTop: SP2.sm, marginBottom: space('block', compact) }}>{c.intro}</Text>
      <Card><DetailsBody c={c} showDirectory /></Card>
    </Band>
  );
}

// CONTACT_FORM on its own.
export function ContactFormSection({ section }) {
  const c = useSectionContent(section.section);
  return <Band><Card pattern><EnquiryForm c={c} sectionTitle={section.title} /></Card></Band>;
}

// CONTACT_DETAILS immediately followed by CONTACT_FORM: one block.
// = v2 page-with-form layout, never a big coloured box: details OPEN on the page (left, 5 / 12) · the enquiry
// form in ONE standard white card (right, 7 / 12, SectionCard padding). Phones: stacked.
// Contact page: the heading is the page title (h1, display); elsewhere a section title (h2).
export function ContactPair({ details, form }) {
  const { compact, page } = useWebsite();
  const { content } = useWebsite();
  const d = content?.pages?.[page]?.[details.section] || {};
  const f = content?.pages?.[page]?.[form.section] || {};
  const onContact = page === 'CONTACT';
  return (
    <Band>
      <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '5fr 7fr', gap: compact ? SP2.xl : SP2.huge, alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <Eyebrow pill={onContact}>{d.eyebrow}</Eyebrow>
          <Heading as={onContact ? 'h1' : 'h2'} level={onContact ? 'display' : 'h2'} style={{ marginTop: onContact ? SP2.sm : 0 }}>{d.title || details.title}</Heading>
          <Text level="lead" style={{ marginTop: SP2.xs, marginBottom: SP2.xl }}>{d.intro}</Text>
          <DetailsBody c={d} showDirectory={onContact} />
        </div>
        <Card pattern><EnquiryForm c={f} sectionTitle={form.title} /></Card>
      </div>
    </Band>
  );
}

// LOCATION: office address with a maps link (no third-party map embed).
export function LocationSection({ section }) {
  const { content, page } = useWebsite();
  const c = useSectionContent(section.section);
  const address = content?.pages?.[page]?.CONTACT_DETAILS?.address || content?.site?.footer_address;
  if (!address) return null;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.replace(/\n/g, ', '))}`;
  return (
    <Band style={{ paddingTop: 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: SP2.lg, alignItems: 'center', justifyContent: 'space-between', padding: pad(SP2.lg, 0), borderTop: `1px solid ${NEUTRAL.border}`, borderBottom: `1px solid ${NEUTRAL.border}` }}>
        <div style={{ display: 'flex', gap: SP2.md, alignItems: 'center' }}>
          <IconBox icon="ti-map-2" />
          <div style={UI2.stack(SP2.xxs)}>
            <div style={TEXT.label()}>{c.caption || section.title}</div>
            <div style={{ ...TEXT.row(), whiteSpace: 'pre-line' }}>{address}</div>
          </div>
        </div>
        <Action kind="soft" small href={mapsUrl} icon="ti-external-link">Open in Maps</Action>
      </div>
    </Band>
  );
}
