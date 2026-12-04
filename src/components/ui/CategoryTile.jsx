import React, { useState } from 'react';
import { C2, G2, R2, SH2, F2, FS2, FW2, LH2, T2, SP2, SZ2, UI2, pad } from '../../constants';
import MetricBar from './MetricBar';

// ─── CategoryTile (Design System v2) ─────────────────────────────────────────
// Photo-led tile for a portfolio CATEGORY (PM All Properties): the photo fills the tile, a navy shade rises from
// the bottom and the copy sits on it in white — glass tags on top · Playfair name · description · two figures ·
// thin progress bar · "View Portfolio →". The whole tile is the button. Put tiles in <Grid layout="three">.
//
//   <CategoryTile image={src} fallbackImage={placeholder} tag="Residential" count="4 properties"
//     title="Apartment" description="…" stats={[{ value: 48, label: 'Units' }, { value: '75%', label: 'Active' }]}
//     bar={{ label: 'Active properties', value: '75%', pct: 75, tone: TONES2.success }} onClick={open} />
//
//   <CategoryTile loading />   ← skeleton while data loads
//
// Props: image · fallbackImage · tag · count · title · description · stats [{ value, label }] ·
//        bar ({ label, value, pct, tone }) · actionLabel ('View Portfolio') · onClick · loading

const S = {
  tile:  {
    position: 'relative', display: 'block', width: '100%', height: SZ2.categoryTile, padding: 0, border: 'none', overflow: 'hidden',
    borderRadius: R2.xxl, background: C2.navyDeep, boxShadow: SH2.card, cursor: 'pointer', textAlign: 'left', fontFamily: F2.body,
  },
  shade: { position: 'absolute', inset: 0, background: G2.categoryShade, pointerEvents: 'none' },
  top:   { position: 'absolute', top: SP2.lg, left: SP2.lg, right: SP2.lg, ...UI2.rowBetween(SP2.sm) },
  tag:   { ...UI2.photoTagGlass, padding: pad(0, SP2.md) },
  copy:  { position: 'absolute', left: SP2.xl, right: SP2.xl, bottom: SP2.xl, ...UI2.stack(SP2.md), color: C2.white, textShadow: C2.photoGlassText },
  title: { ...T2.sectionTitle, fontSize: FS2.xxl, color: C2.white, margin: 0 },
  desc:  { ...UI2.text.meta, color: C2.onDark.textSoft, margin: 0, ...UI2.clamp(2) },
  stats: { ...UI2.row(SP2.xl) },
  stat:  { ...UI2.stack(SP2.xxs) },
  val:   { fontSize: FS2.xl, fontWeight: FW2.semibold, lineHeight: LH2.none, color: C2.white },
  lbl:   { ...T2.eyebrow, color: C2.onDark.textMuted },
  sep:   { width: SZ2.hairline, alignSelf: 'stretch', background: C2.onDark.divider },
  foot:  { ...UI2.rowBetween(SP2.sm), paddingTop: SP2.md, borderTop: `${SZ2.hairline}px solid ${C2.onDark.divider}` },
  link:  { ...UI2.row(SP2.xs), fontSize: FS2.base, fontWeight: FW2.medium, color: C2.white },
  arrow: { ...UI2.center, width: SZ2.control.md, height: SZ2.control.md, borderRadius: R2.round, background: C2.white, color: C2.navy, fontSize: FS2.lg, textShadow: 'none', boxShadow: SH2.control },
};

export default function CategoryTile({ image, fallbackImage, tag, count, title, description, stats = [], bar, actionLabel = 'View Portfolio', onClick, loading = false }) {
  const [broken, setBroken] = useState(false);
  if (loading) return <div className="un2-skel" style={{ ...S.tile, cursor: 'default' }} />;
  const src = image && !broken ? image : fallbackImage;
  return (
    <button type="button" className="un2-zoom un2-hover-lift un2-link-arrow" style={S.tile} onClick={onClick} aria-label={`${actionLabel}: ${title}`}>
      {src && <img src={src} alt="" style={UI2.photoMedia} onError={() => setBroken(true)} />}
      <span style={S.shade} aria-hidden="true" />

      {(tag || count) && (
        <div style={S.top}>
          {tag ? <span style={S.tag}>{tag}</span> : <span />}
          {count && <span style={S.tag}>{count}</span>}
        </div>
      )}

      <div style={S.copy}>
        <div style={UI2.stack(SP2.xs)}>
          <h3 style={S.title}>{title}</h3>
          {description && <p style={S.desc}>{description}</p>}
        </div>
        {stats.length > 0 && (
          <div style={S.stats}>
            {stats.map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <span style={S.sep} aria-hidden="true" />}
                <div style={S.stat}><span style={S.val}>{s.value}</span><span style={S.lbl}>{s.label}</span></div>
              </React.Fragment>
            ))}
          </div>
        )}
        {bar && <MetricBar dark valueTone {...bar} />}
        <div style={S.foot}>
          <span style={S.link}>{actionLabel}</span>
          <span style={S.arrow} aria-hidden="true"><i className="ti ti-arrow-right" /></span>
        </div>
      </div>
    </button>
  );
}
