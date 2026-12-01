import React from 'react';
import { SP2, SZ2, TONES2, UI2, pad } from '../../constants';

// ─── FormattedText (Design System v2) ────────────────────────────────────────
// Lays out long PLAIN text from the backend (hard-wrapped lines, blank lines between blocks) — every word is kept, only
// the layout changes:
//   ALL-CAPS line                          → section heading (UI2.cardTitle — Playfair 16, shown in title case), hairline above
//   short line above a paragraph           → item: tick tile · title (UI2.text.titleLg) · description (T2.label)
//   "Label: text" starting a block / sentence → the same item row (title = the label)
//   lines starting with - • * or 1.        → bullet rows
//   anything else                          → paragraph (T2.body), wrapped lines joined back together
//
//   <FormattedText text={service.long_description} />
//
// Props: text. Text without any line breaks is simply one paragraph.

const BULLET = /^([-•*–]|[0-9]+[.)]) +/;
const CAPS = line => line.length <= 60 && /[A-Z]{3}/.test(line) && !/[a-z]/.test(line);
const startsFresh = line => /^[A-Z0-9(“"]/.test(line) || BULLET.test(line);
// a title: short, starts with a capital, no closing punctuation, and what follows starts a new sentence
const isTitle = (line, prev, next) => line.length <= 52 && /^[A-Z0-9]/.test(line) && !/[.,;:!?—–-]$/.test(line) && !BULLET.test(line)
  && (!prev || /[.!?:)]$/.test(prev)) && (!next || startsFresh(next));

// display only: CORE CAPABILITIES → Core Capabilities; short forms stay in capitals
const KEEP = new Set(['UN', 'PM', 'PMS', 'AI', 'API', 'APIS', 'ID', 'IP', 'PDF', 'SMS', 'ACH', 'US', 'UI', 'MLS', 'HOA', 'KPI', 'FAQ']);
const SMALL = new Set(['AND', 'OF', 'FOR', 'THE', 'TO', 'IN', 'ON', 'WITH', 'OR', 'A', 'AN', 'BY']);
const titleCase = text => text.split(' ').map((w, i) => {
  const bare = w.replace(/[^A-Z0-9]/g, '');
  if (KEEP.has(bare)) return w;
  const low = w.toLowerCase();
  return i > 0 && SMALL.has(bare) ? low : low.replace(/[a-z]/, ch => ch.toUpperCase());
}).join(' ');

// "Independent PM: Full access …" → [label, text]; the label is a few words without other punctuation
const LABELLED = /^([A-Z][A-Za-z0-9&/()' -]{1,38}): +(.+)$/;

function parse(text) {
  const out = [];
  let item = null;   // current titled item
  let para = null;   // paragraph being joined
  const put = node => { (item ? item.children : out).push(node); };
  String(text || '').split('\r\n').join('\n').split(/\n[ \t]*\n/).forEach(block => {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    item = null;
    para = null;
    lines.forEach((line, i) => {
      const prev = lines[i - 1];
      const next = lines[i + 1];
      if (CAPS(line)) { item = null; para = null; out.push({ type: 'section', text: line }); return; }
      // a lone line in its own block is a title only when it is clearly one (short); otherwise it is a paragraph
      const afterCaps = prev && CAPS(prev) ? undefined : prev;
      if (lines.length > 1 && next && isTitle(line, afterCaps, next)) {
        item = { type: 'item', text: line, children: [] };
        out.push(item);
        para = null;
        return;
      }
      if (BULLET.test(line)) { para = { type: 'bullet', text: line.replace(BULLET, '') }; put(para); return; }
      const labelled = (i === 0 || CAPS(prev) || /[.!?)]$/.test(prev)) && LABELLED.exec(line);
      // inside a titled item's own text ("… Phase 1: manual …") a label stays part of the sentence
      if (labelled && (!item || item.labelled)) {
        item = { type: 'item', text: labelled[1], children: [], labelled: true };
        out.push(item);
        para = { type: 'para', text: labelled[2] };
        put(para);
        return;
      }
      if (para) { para.text += ' ' + line; return; }
      para = { type: 'para', text: line };
      put(para);
    });
  });
  return out;
}

const S = {
  wrap:    { display: 'flex', flexDirection: 'column' },
  // text + spacing = UI2.popup (the pop-up standard)
  para:    (top) => ({ ...UI2.popup.text, margin: pad(top, 0, 0) }),
  section: (first) => ({
    ...UI2.popup.sectionTitle,
    ...(first ? {} : UI2.popup.divider),
  }),
  item:    (top) => ({ ...UI2.popup.row, marginTop: top }),
  tick:    { ...UI2.iconBox(SZ2.icon.xs, TONES2.primary, { round: true }), marginTop: -SP2.xxs / 2 },
  body:    UI2.popup.rowBody,
  title:   UI2.popup.rowTitle,
  desc:    UI2.popup.rowText,
  bullet:  { display: 'flex', alignItems: 'baseline', gap: SP2.sm },
  dot:     { ...UI2.statusDot(TONES2.primary), width: SP2.xs, height: SP2.xs, alignSelf: 'flex-start', marginTop: SP2.sm },
};

// the gap above goes on the whole row, so a bullet's dot stays level with its text
const Line = ({ node, style: { margin, ...style } }) => (node.type === 'bullet'
  ? <div style={{ ...S.bullet, margin }}><span style={S.dot} aria-hidden="true" /><p style={{ ...style, margin: 0, flex: 1, minWidth: 0 }}>{node.text}</p></div>
  : <p style={{ ...style, margin }}>{node.text}</p>);

export default function FormattedText({ text }) {
  return (
    <div style={S.wrap}>
      {parse(text).map((n, i, all) => {
        const prev = all[i - 1];
        const top = !prev ? 0 : prev.type === 'section' ? UI2.popup.contentGap : UI2.popup.rowGap;
        if (n.type === 'section') return <h3 key={i} style={S.section(i === 0)}>{titleCase(n.text)}</h3>;
        if (n.type === 'item') {
          return (
            <div key={i} style={S.item(top)}>
              <span style={S.tick} aria-hidden="true"><i className="ti ti-check" /></span>
              <div style={S.body}>
                <h4 style={S.title}>{n.text}</h4>
                {n.children.map((c, k) => <Line key={k} node={c} style={S.desc} />)}
              </div>
            </div>
          );
        }
        return <Line key={i} node={n} style={S.para(prev && prev.type === 'bullet' && n.type === 'bullet' ? SP2.xs : top)} />;
      })}
    </div>
  );
}
