import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { C2, R2, SH2, SP2, SZ2, ZI2, BLUR2, G2, UI2, pad } from '../../constants';
import { useModalChrome } from './Modal';

// ─── MediaViewer (Design System v2) ──────────────────────────────────────────
// ★ THE STANDARD photo / video pop-up of the VERSION 2 pages (user 2026-12-04; v1 pages keep theirs until redesigned): ONLY the media — no template, picture
// panel, title or white sheet. The photo or player takes its own shape, as large as the screen allows (no side bars);
// videos start playing. Close = ✕, Esc or click outside. Several items → ‹ › (also arrow keys) + "2 / 5".
// Never hand-build a lightbox.
//
//   {open !== null && <MediaViewer items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
//
// items: [{ url | file_url, type | file_type ('video' in any case = video, anything else = photo), name | label }]
// label is shown under the media; name is only the accessible name. onIndex is needed with more than one item.

const GAP = SP2.huge * 3;                         // room around the media (✕ · arrows · caption)
// fits the screen in the media's own shape (known once it has loaded)
const fit = (ratio) => (ratio
  ? { width: `min(calc(100vw - ${GAP}px), calc((100vh - ${GAP}px) * ${ratio}))`, aspectRatio: `${ratio}` }
  : { maxWidth: `calc(100vw - ${GAP}px)`, maxHeight: `calc(100vh - ${GAP}px)` });

const S = {
  scrim:   { position: 'fixed', inset: 0, zIndex: ZI2.viewer, ...UI2.center, padding: SP2.xxl, background: G2.modalScrim, backdropFilter: BLUR2.sm, WebkitBackdropFilter: BLUR2.sm, outline: 'none' },
  media:   { display: 'block', borderRadius: R2.xl, background: C2.navyDeep, boxShadow: SH2.modal, outline: 'none' },
  round:   { ...UI2.btn.icon(SZ2.control.lg), position: 'absolute', background: C2.white, color: C2.navy, boxShadow: SH2.control },
  close:   { top: SP2.lg, right: SP2.lg },
  arrow:   (side) => ({ top: '50%', marginTop: -SZ2.control.lg / 2, [side]: SP2.lg }),
  caption: { ...UI2.row(SP2.sm), position: 'absolute', bottom: SP2.lg, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap' },
  tag:     { ...UI2.photoTagGlass, padding: pad(SP2.xs, SP2.md) },
};

function Media({ url, video, name }) {
  const [ratio, setRatio] = useState(0);
  const style = { ...S.media, ...fit(ratio) };
  return video ? (
    <video src={url} controls autoPlay playsInline style={style}
      onLoadedMetadata={e => { const v = e.currentTarget; if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight); }} />
  ) : (
    <img src={url} alt={name} style={style}
      onLoad={e => { const i = e.currentTarget; if (i.naturalWidth && i.naturalHeight) setRatio(i.naturalWidth / i.naturalHeight); }} />
  );
}

export default function MediaViewer({ items, index = 0, onIndex, onClose }) {
  const ref = useRef(null);
  useModalChrome(onClose, ref);

  const count = items?.length || 0;
  const at = Math.min(Math.max(index, 0), Math.max(count - 1, 0));
  const many = count > 1 && !!onIndex;
  const go = (d) => onIndex((at + d + count) % count);

  useEffect(() => {
    if (!many) return undefined;
    const onKey = e => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const item = items?.[at];
  if (!item) return null;
  const url = item.url || item.file_url;
  const video = /video/i.test(item.type || item.file_type || '');
  const name = item.name || item.label || (video ? 'Video' : 'Photo');

  return createPortal(
    <div ref={ref} tabIndex={-1} className="un2-modal-scrim" style={S.scrim} role="dialog" aria-modal="true" aria-label={name}
      onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose?.(); }}>
      <button type="button" className="un2-btn" style={{ ...S.round, ...S.close }} onClick={onClose} aria-label="Close"><i className="ti ti-x" aria-hidden="true" /></button>
      {many && <button type="button" style={{ ...S.round, ...S.arrow('left') }} onClick={() => go(-1)} aria-label="Previous"><i className="ti ti-chevron-left" aria-hidden="true" /></button>}
      <Media key={url || at} url={url} video={video} name={name} />
      {many && <button type="button" style={{ ...S.round, ...S.arrow('right') }} onClick={() => go(1)} aria-label="Next"><i className="ti ti-chevron-right" aria-hidden="true" /></button>}
      {(item.label || many) && (
        <div style={S.caption}>
          {item.label && <span style={S.tag}>{item.label}</span>}
          {many && <span style={S.tag}>{at + 1} / {count}</span>}
        </div>
      )}
    </div>,
    document.body,
  );
}
