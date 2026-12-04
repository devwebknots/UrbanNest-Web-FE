// src/pages/Properties/AddProperty/AddPropertyV2.jsx
//
// ─────────────────────────────────────────────────────────────────────────────
// VERSION 2 look for the PM "Add New Property" page (/pm-portal/properties/add · /org-portal/properties/add),
// design Downloads/image 46.png. AddNewProperty.jsx keeps ALL state, validation, API calls and navigation —
// this file only renders. The Landlord route (/landlord-portal/add-property) still uses the v1 look.
//
//   AddPropertyHeader   title (T2.heroHeading) · subtitle (T2.lead) · house picture on the right (assets/pm/add-property-art.png,
//                       cropped from the design) · Property │ Unit pill tabs (TabBar pill) · sub-tabs (TabBar underline)
//   PrimaryInfoV2       <Grid wideLeft>
//                         left : Property Basics · Address Details (SectionCard + CornerArt, v2 form standard)
//                         right: Upload Property Image (main slot + 3 thumbs) · Upload Property Video · Location Preview
//   AddressSuggestField Street Address 01 with type-ahead address suggestions (free Photon / OpenStreetMap — demo; Google later),
//                       list styled as our FilterMenu dropdown (MENU_LIST); a pick fills street · city · state · zip · country
//   FOOT                footer button styles (Cancel = soft · main = brand)
//   useGeocode          the address → coordinates lookup the v1 LiveMap used (moved here verbatim, shared by both looks)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, memo } from 'react';
import { createPortal } from 'react-dom';
import { Grid } from '../../../components/layout';
import { TabBar, SectionCard, CornerArt, FormField, IconField, SelectField, ReadField, FIELD2, MENU_LIST, PanelModal, PanelSection, RadioPill, ChoiceCard, ChoiceTile, EmptyState, Checkbox, ProgressRing, TextLink, ListRow, MetricBar, MediaViewer } from '../../../components/ui';
import { LH2, C2, G2, R2, SH2, FS2, SP2, SZ2, LAYOUT2, pad, T2, UI2, TONES2, GSTOPS2 } from '../../../constants';
import headerArt from '../../../assets/pm/add-property-art.png';

// ── Address → coordinates (OpenStreetMap Nominatim), debounced 900ms — unchanged from the v1 LiveMap ──
export function useGeocode(address) {
  const [coords, setCoords] = useState(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  const seq = useRef(0);   // only the LATEST lookup may set the map
  // Fix (user 2026-12-03, map showed the picked address, then went blank):
  //  · an older lookup (sent while typing) that answered late overwrote the newer one → answers of older lookups are ignored
  //  · Nominatim often finds nothing for an exact street line ("36 Mill Street Northwest, …") → if the full address has no
  //    match, try again without the street (city, state, country) so the map still shows the area instead of going blank
  const geocode = useCallback(async q => {
    const id = ++seq.current;
    if (!q || q.length < 5) { setCoords(null); setLoading(false); return; }
    setLoading(true);
    const find = async query => {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`, { headers: { 'Accept-Language': 'en' } });
      const d = await r.json();
      return d?.[0] ? { lat: parseFloat(d[0].lat), lon: parseFloat(d[0].lon) } : null;
    };
    try {
      let hit = await find(q);
      const parts = q.split(', ');
      if (!hit && parts.length > 2 && id === seq.current) hit = await find(parts.slice(1).join(', '));
      if (id === seq.current) setCoords(hit);
    } catch {}
    if (id === seq.current) setLoading(false);
  }, []);
  useEffect(() => { clearTimeout(timer.current); timer.current = setTimeout(() => geocode(address), 900); return () => clearTimeout(timer.current); }, [address, geocode]);
  const src = coords ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lon - 0.012},${coords.lat - 0.012},${coords.lon + 0.012},${coords.lat + 0.012}&layer=mapnik&marker=${coords.lat},${coords.lon}` : null;
  return { coords, loading, src };
}

// ── Display copy of a picked photo ─────────────────────────────────────────────
// Camera photos are 3000–4000px / several MB; the gallery shows them ≈400px wide. The page shows a copy at most
// PREVIEW_MAX px on its long side (decoded once, light in memory); the ORIGINAL file is still what gets uploaded.
// Any failure (old browser, odd file) falls back to the original file — same as before.
const PREVIEW_MAX = 1280;
export async function makePreviewUrl(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, PREVIEW_MAX / Math.max(bmp.width, bmp.height));
    if (scale === 1) { bmp.close(); return URL.createObjectURL(file); }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise(res => canvas.toBlob(res, 'image/webp', 0.85));   // webp keeps PNG transparency
    return URL.createObjectURL(blob || file);
  } catch {
    return URL.createObjectURL(file);
  }
}

// ── Page-specific layout (tokens only) ──────────────────────────────────────
const S = {
  headBlock: UI2.pageHead.block,
  top:       { position: 'relative' },
  head:      { ...UI2.stack(SP2.xs), position: 'relative', zIndex: 1 },
  title:     { ...T2.heroHeading, margin: 0 },
  sub:       { ...T2.lead, margin: 0 },
  // house picture on the right of the header (out of the flow — the header keeps its height); left + bottom edges feathered
  headArt:   {
    position: 'absolute', right: 0, bottom: 0, height: SZ2.addPropertyArt, width: 'auto', pointerEvents: 'none', borderRadius: R2.xl,
    WebkitMaskImage: `${G2.heroImageMask}, ${G2.pageWaveMask}`, maskImage: `${G2.heroImageMask}, ${G2.pageWaveMask}`,
    WebkitMaskComposite: 'source-in', maskComposite: 'intersect',
  },
  mainTabs:  { ...UI2.pageHead.next, position: 'relative', zIndex: 1, width: 'fit-content', maxWidth: '100%' },   // Property │ Unit — pill bar as wide as its two tabs
  subTabs:   { marginTop: SP2.lg },

  col:       UI2.stack(LAYOUT2.gridGap),                     // stacked cards in one column
  fill:      { flex: 1 },                                    // last card of a column → both columns end on one line
  body:      { paddingTop: SP2.md },                         // card body under the header line
  fields:    { columnGap: SP2.lg, rowGap: SP2.lg },          // <Grid two> of form fields
  req:       { color: C2.errorDark, marginLeft: SP2.xxs },

  // upload slots — UI2.addTile (dashed = empty upload slot) / UI2.photoTile once a file is picked
  slotWrap:  { position: 'relative', minWidth: 0 },
  slot:      (h, drag) => ({ ...UI2.addTile(false), height: h, ...(drag ? { borderColor: C2.primary, background: C2.primaryTint } : {}) }),
  slotIcon:  UI2.addTileIcon,
  thumbIcon: { ...UI2.addTileIcon, fontSize: FS2.xl },          // small slot: same icon as the Edit Property photo slots
  small:     { borderRadius: R2.lg },                            // small slots + their photos: one radius step down, neater at this size
  slotTitle: { ...UI2.text.title, color: C2.primary },
  slotHint:  { ...UI2.text.meta, textAlign: 'center' },
  photo:     (h) => ({ ...UI2.photoTile, height: h, cursor: 'pointer' }),
  // picked video: its own first frame as the tile (no black box) · round white play button · name tag · click = MediaViewer
  video:     (h) => ({ ...UI2.photoTile, height: h, width: '100%', padding: 0, border: 'none', cursor: 'pointer', display: 'block' }),
  videoPlay: { ...UI2.carouselArrow(false), position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' },
  videoTag:  { position: 'absolute', left: SP2.sm, right: SP2.sm, bottom: SP2.sm, display: 'flex', pointerEvents: 'none' },
  videoName: { ...UI2.photoTagGlass, ...UI2.truncate, maxWidth: '100%', display: 'block', lineHeight: `${SZ2.photoTagSm}px` },
  remove:    { ...UI2.photoRemove, zIndex: 2 },                  // standard small white × on a photo
  hidden:    { display: 'none' },

  // Image gallery (design option E): 4:3 preview · round arrows · Cover + 1 / N glass tags │ square thumbs, selected = ring
  galPreview: { ...UI2.photoTile, aspectRatio: '4 / 3', cursor: 'pointer' },
  galEmpty:   (drag) => ({ ...UI2.addTile(false), aspectRatio: '4 / 3', height: 'auto', ...(drag ? { borderColor: C2.primary, background: C2.primaryTint } : {}) }),
  galArrow:   (side) => ({ ...UI2.carouselArrow(false), position: 'absolute', top: '50%', [side]: SP2.sm, transform: 'translateY(-50%)', zIndex: 2 }),
  galTags:    { position: 'absolute', left: SP2.sm, right: SP2.sm, bottom: SP2.sm, ...UI2.rowBetween(SP2.sm), pointerEvents: 'none' },
  galHidden:  { opacity: 0, pointerEvents: 'none' },   // preview images not selected: kept loaded, just not shown
  // thumb row (user 2026-12-03): 4:3 thumbs (square ones were too big) · SP2.md gap so the selected ring (SH2.thumbSelected) never touches a neighbour
  galThumbs:  { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: SP2.md, marginTop: SP2.md },
  galThumb:   (on) => ({ ...UI2.photoTile, aspectRatio: '4 / 3', borderRadius: R2.lg, padding: 0, border: 'none', cursor: 'pointer', ...(on ? { boxShadow: SH2.thumbSelected } : {}) }),
  galAdd:     { ...UI2.addTile(false), aspectRatio: '4 / 3', height: 'auto', borderRadius: R2.lg },
  galHint:    { ...UI2.text.meta, marginTop: SP2.md },

  // Location Preview — live map (or a note until the address is filled) + navy GPS band
  // Location Preview: the OpenStreetMap embed as before (same map, same controls) in a rounded photo frame;
  // coordinates on a light row under it (was a heavy navy band)
  map:       { ...UI2.photoTile, height: SZ2.mapPreview.h + SP2.huge, background: C2.surfaceMuted },
  mapFrame:  { border: 'none', display: 'block', width: '100%', height: '100%' },
  mapNote:   { ...UI2.center, ...UI2.stack(SP2.sm), alignItems: 'center', justifyContent: 'center', height: '100%', padding: pad(0, SP2.xl), textAlign: 'center' },
  mapPin:    { fontSize: FS2.xxl, color: C2.textMuted },
  gps:       { ...UI2.row(SP2.md), marginTop: SP2.md, padding: pad(SP2.sm, SP2.md), borderRadius: R2.lg, background: C2.primaryTint },
  gpsIcon:   UI2.iconBox(SZ2.icon.md, TONES2.primary, { round: true }),
  gpsLabel:  { ...T2.eyebrow, color: C2.textSecondary },
  gpsValue:  { ...UI2.text.title, color: C2.navyDeep, fontVariantNumeric: 'tabular-nums' },
};

// Footer buttons (AddNewProperty keeps the handlers) — light surface: secondary = soft, main = brand. Never faded.
export const FOOT = {
  bar:     { ...UI2.row(SP2.sm), justifyContent: 'flex-end', flexWrap: 'wrap' },
  note:    { ...UI2.row(SP2.xs), ...UI2.text.label, marginRight: 'auto' },
  cancel:  UI2.btn.soft,
  main:    (enabled = true) => ({ ...UI2.btn.brand, ...(enabled ? {} : { cursor: 'not-allowed' }) }),
  done:    UI2.btn.success,
  icon:    UI2.btnIcon,
  // tab content area between the sub-tabs and these buttons: grows to the free page height, so the buttons always sit at the
  // page bottom and a short tab (e.g. Unit Gallery with nothing uploaded) can stretch its cards — tall tabs are unchanged
  area:    { flex: 1, display: 'flex', flexDirection: 'column' },
};

// ── Header: title · subtitle · art │ Property / Unit pills │ sub-tabs ──────
export function AddPropertyHeader({ subtitle, mainTab, onMainTab, unitLocked, unitCount, tabs, subTab, onSubTab, subLabel }) {
  const mainTabs = [
    { id: 'property', label: 'Property', icon: 'ti-building' },
    unitLocked
      ? { id: 'unit', label: 'Unit', icon: 'ti-lock', count: 'Locked' }
      : { id: 'unit', label: 'Unit', icon: 'ti-home', count: unitCount > 0 ? unitCount : null },
  ];
  return (
    <section style={S.headBlock}>
      {/* title + Property │ Unit pills, the house picture on their right (ends on the pills' line, above the sub-tabs) */}
      <div style={S.top}>
        <img className="un2-hide-md" src={headerArt} alt="" style={S.headArt} aria-hidden="true" />
        <div style={S.head}>
          <h1 style={S.title}>Add New Property</h1>
          {subtitle && <p style={S.sub}>{subtitle}</p>}
        </div>
        <div style={S.mainTabs}>
          <TabBar ariaLabel="Property or unit" value={mainTab} onChange={onMainTab} tabs={mainTabs} />
        </div>
      </div>
      <div style={S.subTabs}>
        <TabBar variant="underline" ariaLabel="Form sections" value={subTab} onChange={onSubTab}
          tabs={tabs.map(t => ({ id: t, label: subLabel(t) }))} />
      </div>
    </section>
  );
}

// ── Upload slot: empty = dashed add tile (click or drop) · picked = photo / video tile + remove ──
// onFile(file) = one file (video) · onFiles(files) = image slots: several picked / dropped at once → AddNewProperty spreads them over the free slots
function UploadSlot({ onFile, onFiles, onRemove, preview, height, isVideo = false, isThumb = false, title, hint, accept, icon }) {
  const ref = useRef();
  const [drag, setDrag] = useState(false);
  const pick = () => ref.current.click();
  const take = list => {
    const files = Array.from(list || []);
    if (!files.length) return;
    if (onFiles) onFiles(files); else onFile(files[0]);
  };
  const input = (
    <input ref={ref} type="file" accept={accept || (isVideo ? 'video/mp4,video/quicktime' : 'image/jpeg,image/png')} style={S.hidden}
      multiple={!!onFiles} onChange={e => { take(e.target.files); e.target.value = ''; }} />
  );
  const dropProps = {
    onDragOver: e => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: e => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files); },
  };

  if (preview) {
    return (
      <div style={S.slotWrap}>
        {input}
        <div className="un2-zoom" style={{ ...S.photo(height), ...(isThumb ? S.small : {}) }} onClick={pick} title="Replace" {...dropProps}>
          <img src={preview} alt="" style={UI2.photoMedia} />
        </div>
        {onRemove && (
          <button type="button" style={S.remove} onClick={e => { e.stopPropagation(); onRemove(); }} title="Remove" aria-label="Remove">
            <i className="ti ti-x" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={S.slotWrap}>
      {input}
      <button type="button" className="un2-raise" style={{ ...S.slot(height, drag), ...(isThumb ? S.small : {}) }} onClick={pick} aria-label={title || 'Upload image'} {...dropProps}>
        {isThumb ? (
          <i className="ti ti-photo-plus" style={S.thumbIcon} aria-hidden="true" />
        ) : (
          <>
            <i className={`ti ${icon || (isVideo ? 'ti-video' : 'ti-cloud-upload')}`} style={S.slotIcon} aria-hidden="true" />
            <span style={S.slotTitle}>{title}</span>
            <span style={S.slotHint}>{hint}</span>
          </>
        )}
      </button>
    </div>
  );
}

// ── Image gallery (design option E) ──────────────────────────────────────────
// Two sizes, same parts + behaviour:
//   'md' (default) — Property "Upload Property Image": 4:3 preview, standard round arrows, gaps SP2.sm / SP2.md
//   'sm' (mini)    — narrow side columns (Unit "Floor Plan", user 2026-12-03): shorter 16:10 preview, one radius step down,
//                    arrows = the small white round button of the photo × (UI2.photoRemove). Thumb row keeps the SAME gaps +
//                    radius as 'md' — tighter gaps made the selected ring touch its neighbours ("tiles stick to each other")
const GAL = {
  md: { preview: S.galPreview, empty: S.galEmpty, arrow: S.galArrow, thumbs: S.galThumbs, thumb: S.galThumb, add: S.galAdd, hint: S.galHint },
  sm: {
    preview: { ...S.galPreview, aspectRatio: '16 / 10', borderRadius: R2.lg },
    empty:   (drag) => ({ ...S.galEmpty(drag), aspectRatio: '16 / 10', borderRadius: R2.lg }),
    arrow:   (side) => ({ ...UI2.photoRemove, top: '50%', right: 'auto', [side]: SP2.xs, transform: 'translateY(-50%)', zIndex: 2 }),
    thumbs:  S.galThumbs,
    thumb:   S.galThumb,
    add:     S.galAdd,
    hint:    S.galHint,
  },
};
// The 4 image slots AddNewProperty keeps (main = cover, thumb 1–3) shown as one gallery: the selected image large (4:3)
// with ‹ › arrows, Cover + 1 / N tags and ×; the images as square thumbs underneath (click = show it) + an add tile while
// there is room. Click the large image = replace it (several files: the rest go into the empty slots); drop = add.
const IMAGE_SLOTS = 4;
// memo: redraws only when its images change — not on every keystroke in the form (actions are stable, from AddNewProperty)
// optional texts / file types (Unit floor plan reuses it): title · hint · note (line under the thumbs) · accept · coverLabel
const ImageGallery = memo(function ImageGallery({ mainPrev, thumbPrevs, actions, title = 'Upload Main Image', hint = 'Select up to 4 images · JPG, PNG (Max 5MB)',
  note = 'JPG, PNG (Max 5MB)', accept = 'image/jpeg,image/png', coverLabel = 'Cover', size = 'md' }) {
  const G = GAL[size] || GAL.md;
  const prevs = [mainPrev, ...thumbPrevs];
  const filled = prevs.map((p, i) => (p ? i : null)).filter(i => i !== null);
  const [sel, setSel] = useState(0);
  const [drag, setDrag] = useState(false);
  const ref = useRef(null);
  const target = useRef(null);   // slot the next picked files start at
  const cur = filled.includes(sel) ? sel : filled[0];
  const pos = filled.indexOf(cur);
  const firstEmpty = prevs.findIndex(p => !p);

  const open = start => { target.current = start; ref.current.click(); };
  const take = (start, list) => { const files = Array.from(list || []); if (files.length) { actions.onImageFiles(start, files); setSel(start); } };
  const remove = slot => actions.onImageRemove(slot);
  const step = d => setSel(filled[(pos + d + filled.length) % filled.length]);
  const dropProps = start => ({
    onDragOver: e => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: e => { e.preventDefault(); setDrag(false); take(start, e.dataTransfer.files); },
  });

  const input = (
    <input ref={ref} type="file" multiple accept={accept} style={S.hidden}
      onChange={e => { take(target.current, e.target.files); e.target.value = ''; }} />
  );

  if (!filled.length) {
    return (
      <>
        {input}
        <button type="button" className="un2-raise" style={G.empty(drag)} onClick={() => open(0)} aria-label="Upload images" {...dropProps(0)}>
          <i className="ti ti-cloud-upload" style={S.slotIcon} aria-hidden="true" />
          <span style={S.slotTitle}>{title}</span>
          <span style={S.slotHint}>{hint}</span>
        </button>
      </>
    );
  }

  return (
    <>
      {input}
      <div style={S.slotWrap}>
        <div className="un2-zoom" style={G.preview} onClick={() => open(cur)} title="Replace" {...dropProps(firstEmpty >= 0 ? firstEmpty : cur)}>
          {/* every picked image stays mounted (decoded once) and only the selected one is visible → switching is
              instant; swapping one <img src> made the browser re-decode a full-size camera photo on every click */}
          {filled.map(i => (
            <img key={i} src={prevs[i]} alt="" decoding="async" aria-hidden={i !== cur}
              style={{ ...UI2.photoMedia, ...(i === cur ? {} : S.galHidden) }} />
          ))}
        </div>
        {filled.length > 1 && (
          <>
            <button type="button" style={G.arrow('left')} onClick={() => step(-1)} aria-label="Previous image"><i className="ti ti-chevron-left" aria-hidden="true" /></button>
            <button type="button" style={G.arrow('right')} onClick={() => step(1)} aria-label="Next image"><i className="ti ti-chevron-right" aria-hidden="true" /></button>
          </>
        )}
        <div style={S.galTags}>
          {cur === 0 ? <span style={UI2.photoTagGlass}>{coverLabel}</span> : <span />}
          <span style={UI2.photoTagGlass}>{pos + 1} / {filled.length}</span>
        </div>
        <button type="button" style={S.remove} onClick={() => remove(cur)} title="Remove" aria-label="Remove image">
          <i className="ti ti-x" aria-hidden="true" />
        </button>
      </div>
      <div style={G.thumbs}>
        {filled.map(i => (
          <button key={i} type="button" style={G.thumb(i === cur)} onClick={() => setSel(i)} aria-label={`Show image ${filled.indexOf(i) + 1}`} aria-pressed={i === cur}>
            <img src={prevs[i]} alt="" style={UI2.photoMedia} />
          </button>
        ))}
        {firstEmpty >= 0 && (
          <button type="button" className="un2-raise" style={G.add} onClick={() => open(firstEmpty)} aria-label="Add images" {...dropProps(firstEmpty)}>
            <i className="ti ti-plus" style={S.thumbIcon} aria-hidden="true" />
          </button>
        )}
      </div>
      <p style={G.hint}>{filled.length} of {IMAGE_SLOTS} images · {note}</p>
    </>
  );
});

// ── Video card (memo, same reason) ───────────────────────────────────────────
// Picked video = its own first frame (local preview URL, freed on change / leave) + play button; click = MediaViewer
const VideoCard = memo(function VideoCard({ videoPrev, videoFile, actions }) {
  const url = useMemo(() => (videoFile ? URL.createObjectURL(videoFile) : null), [videoFile]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { if (!url) setPlaying(false); }, [url]);
  return (
    <SectionCard title="Upload Property Video" subtitle="Add a walkthrough or promotional video" pattern={false}>
      <div style={S.body}>
        {videoPrev && url ? (
          <div style={S.slotWrap}>
            <button type="button" className="un2-zoom" style={S.video(SZ2.propertyCardPhoto)} onClick={() => setPlaying(true)} aria-label={`Play ${videoPrev}`}>
              <video src={`${url}#t=0.1`} muted playsInline preload="metadata" style={UI2.photoMedia} aria-hidden="true" />
              <span style={S.videoPlay} aria-hidden="true"><i className="ti ti-player-play-filled" /></span>
              <span style={S.videoTag}><span style={S.videoName}>{videoPrev}</span></span>
            </button>
            <button type="button" style={S.remove} onClick={actions.onVideoRemove} title="Remove" aria-label="Remove video">
              <i className="ti ti-x" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <UploadSlot isVideo height={SZ2.propertyCardPhoto} title="Upload Property Video" hint="Support: MP4, MOV (Max 50MB)" onFile={actions.onVideoFile} />
        )}
      </div>
      {playing && url && (
        <MediaViewer items={[{ url, type: 'video', name: videoPrev }]} onClose={() => setPlaying(false)} />
      )}
    </SectionCard>
  );
});

// ── Location Preview ─────────────────────────────────────────────────────────
// Map = the same OpenStreetMap embed (useGeocode → src) with its own zoom / drag / scroll; only the frame + coordinates row are restyled.
// memo: redraws only when the address changes
const LocationCard = memo(function LocationCard({ address }) {
  const { coords, loading, src } = useGeocode(address);
  const fmt = (v, pos, neg) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
  return (
    <SectionCard title="Location Preview" subtitle="Confirm the property location on the map" pattern={false} style={S.fill}>
      <div style={S.body}>
        <div style={S.map}>
          {loading && <div style={S.mapNote}><span style={UI2.text.label}>Finding location...</span></div>}
          {!loading && src && <iframe title="map" src={src} style={S.mapFrame} loading="lazy" />}
          {!loading && !src && (
            <div style={S.mapNote}>
              <i className="ti ti-map-pin" style={S.mapPin} aria-hidden="true" />
              <span style={UI2.text.meta}>Fill in address details to preview location</span>
            </div>
          )}
        </div>
        {coords && (
          <div style={S.gps}>
            <span style={S.gpsIcon}><i className="ti ti-gps" aria-hidden="true" /></span>
            <div style={UI2.minWidth0}>
              <div style={S.gpsLabel}>GPS Coordinates</div>
              <div style={S.gpsValue}>{fmt(coords.lat, 'N', 'S')}, {fmt(coords.lon, 'E', 'W')}</div>
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
});

// ── Form helpers (v2 form standard) ──────────────────────────────────────────
const Label = ({ children, required }) => <>{children}{required && <span style={S.req}>*</span>}</>;
const Err = ({ msg }) => (msg ? <span style={FIELD2.error}>{msg}</span> : null);
function TextIn({ value, onChange, placeholder, type = 'text', error, label }) {
  return (
    <input className="un2-focus-ring" type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      aria-label={label || placeholder} style={{ ...FIELD2.input, ...(error ? FIELD2.invalid : {}) }} />
  );
}

// ── Street address with suggestions ──────────────────────────────────────────
// DEMO: free OpenStreetMap search via Photon (photon.komoot.io — no key, built for type-ahead). Swap searchAddress()
// for the Google Places API later; the picked suggestion shape { street1, city, state, zip, countryCode } stays the same.
const SUGGEST_MIN = 3;          // characters before searching
const SUGGEST_DELAY = 350;      // ms after the last keystroke
const SUGGEST_LIMIT = 6;

async function searchAddress(q, signal) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${SUGGEST_LIMIT}&lang=en&layer=house&layer=street`;
  const r = await fetch(url, { signal });
  const d = await r.json();
  return (d.features || []).map(ft => {
    const p = ft.properties || {};
    const street1 = [p.housenumber, p.street || p.name].filter(Boolean).join(' ');
    return {
      street1,
      city: p.city || p.town || p.village || p.district || p.county || '',
      state: p.state || '',
      zip: p.postcode || '',
      countryCode: (p.countrycode || '').toUpperCase(),
      country: p.country || '',
    };
  }).filter(s => s.street1);
}

function AddressSuggestField({ value, onChange, onPick, placeholder, error, label }) {
  const ref = useRef(null);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const typed = useRef(false);   // only search while the user types (not after a pick / pre-fill)

  useEffect(() => {
    if (!typed.current || (value || '').trim().length < SUGGEST_MIN) { setItems([]); return undefined; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchAddress(value.trim(), ctrl.signal)
        .then(list => { setItems(list); setActive(-1); setOpen(list.length > 0); })
        .catch(() => {});
    }, SUGGEST_DELAY);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [value]);

  // list is position: fixed under the field (the card clips overflow) — placed like FilterMenu, closes on scroll / resize
  useLayoutEffect(() => {
    if (!open || !ref.current) return undefined;
    const r = ref.current.getBoundingClientRect();
    setPos({ top: r.bottom + SP2.xs, right: window.innerWidth - r.right, width: r.width });
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);

  const pick = s => { typed.current = false; setOpen(false); setItems([]); onPick(s); };
  const onKeyDown = e => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div ref={ref} style={S.slotWrap}>
      <input className="un2-focus-ring" value={value} placeholder={placeholder} aria-label={label} autoComplete="off"
        role="combobox" aria-expanded={open} aria-autocomplete="list"
        onChange={e => { typed.current = true; onChange(e.target.value); }}
        onFocus={() => { if (items.length) setOpen(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        style={{ ...FIELD2.input, ...(error ? FIELD2.invalid : {}) }} />
      {open && pos && createPortal(
        <div role="listbox" style={MENU_LIST.menu(pos)}>
          {items.map((s, i) => (
            <button key={`${s.street1}-${i}`} type="button" role="option" aria-selected={i === active}
              style={MENU_LIST.item(i === active, true)}
              onMouseDown={e => { e.preventDefault(); pick(s); }} onMouseEnter={() => setActive(i)}>
              <span style={MENU_LIST.tile(i === active)}><i className="ti ti-map-pin" aria-hidden="true" /></span>
              <span style={{ ...MENU_LIST.label, ...UI2.stack(0) }}>
                <span style={UI2.truncate}>{s.street1}</span>
                <span style={{ ...UI2.text.meta, ...UI2.truncate }}>{[s.city, s.state, s.zip, s.country].filter(Boolean).join(', ')}</span>
              </span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

// ── Basic tab ────────────────────────────────────────────────────────────────
// f = every field value + setter from AddNewProperty (unchanged state); o = option lists;
// media = { mainPrev, thumbPrevs, videoPrev, actions } — actions never change identity, so the memo cards skip redraws
export function PrimaryInfoV2({ f, o, errors, media, fullAddr }) {
  return (
    <Grid layout="wideLeft" as="div">
      {/* ── LEFT ── */}
      <div style={S.col}>
        <SectionCard title="Property Basics" subtitle="Core details about your property" pattern={false} decoration={<CornerArt />}>
          <Grid layout="two" as="div" style={{ ...S.fields, ...S.body }}>
            <FormField label={<Label required>Property Name</Label>}>
              <TextIn value={f.propName} onChange={f.setPropName} placeholder="e.g. Skyline Heights Plaza" error={errors.propName} label="Property name" />
              <Err msg={errors.propName} />
            </FormField>
            <FormField label={<Label required>Property Type</Label>}>
              <SelectField label="Property Type" options={o.propertyTypes} value={f.propType} onChange={f.setPropType} placeholder="Select Type" />
              <Err msg={errors.propType} />
            </FormField>
            <FormField label="Property Value (Est.)">
              <IconField icon="ti-currency-dollar" type="number" value={f.propValue} onChange={e => f.setPropValue(e.target.value)} placeholder="0.00" aria-label="Property value" />
            </FormField>
            <FormField label="Build In Year">
              <TextIn type="number" value={f.buildYear} onChange={f.setBuildYear} placeholder="YYYY" error={errors.buildYear} label="Build in year" />
              <Err msg={errors.buildYear} />
            </FormField>
            <FormField label={<Label required>Ownership Type</Label>}>
              <SelectField label="Ownership Type" options={o.ownershipTypes} value={f.ownerType} onChange={f.setOwnerType} placeholder="Select Ownership Type" />
              <Err msg={errors.ownerType} />
            </FormField>
            {o.showNodeSelector && (
              <FormField label={<Label required={o.nodeRequired}>Organisation Node</Label>}>
                {o.nodeOptions.length
                  ? <SelectField label="Organisation Node" options={o.nodeOptions} value={f.nodeId} onChange={f.setNodeId} placeholder="Select Node" />
                  : <ReadField placeholder="No active nodes" icon="ti-chevron-down" />}
                <Err msg={errors.node} />
              </FormField>
            )}
            <FormField label="Description" full>
              <textarea className="un2-focus-ring" style={FIELD2.textarea} value={f.desc} onChange={e => f.setDesc(e.target.value)} rows={3}
                placeholder="Detailed overview of the property's unique value propositions and structural highlights..." aria-label="Description" />
            </FormField>
          </Grid>
        </SectionCard>

        <SectionCard title="Address Details" subtitle="Location and address information" pattern={false} decoration={<CornerArt variant="hill" />} style={S.fill}>
          <Grid layout="two" as="div" style={{ ...S.fields, ...S.body }}>
            <FormField label={<Label required>Country</Label>}>
              <SelectField label="Country" options={o.countries} value={f.country} onChange={v => { f.setCountry(v); f.setState(''); }} placeholder="Select Country" />
              <Err msg={errors.country} />
            </FormField>
            <div />
            <FormField label={<Label required>Street Address 01</Label>}>
              <AddressSuggestField value={f.street1} onChange={f.setStreet1} onPick={f.onAddressPick} placeholder="Building No, Street Name" error={errors.street1} label="Street address 01" />
              <Err msg={errors.street1} />
            </FormField>
            <FormField label="Street Address 02">
              <TextIn value={f.street2} onChange={f.setStreet2} placeholder="Suite, Floor (Optional)" label="Street address 02" />
            </FormField>
            <FormField label="Landmark">
              <TextIn value={f.landmark} onChange={f.setLandmark} placeholder="Near Central Park" label="Landmark" />
            </FormField>
            <FormField label={<Label required>City</Label>}>
              <TextIn value={f.city} onChange={f.setCity} placeholder="New York" error={errors.city} label="City" />
              <Err msg={errors.city} />
            </FormField>
            <FormField label={<Label required>State</Label>}>
              {f.country
                ? <SelectField label="State" options={o.states} value={f.state} onChange={f.setState} placeholder="Select State" />
                : <ReadField placeholder="Select country first" icon="ti-chevron-down" />}
              <Err msg={errors.state} />
            </FormField>
            <FormField label={<Label required>Zipcode</Label>}>
              <TextIn value={f.zip} onChange={f.setZip} placeholder="10001" error={errors.zip} label="Zipcode" />
              <Err msg={errors.zip} />
            </FormField>
          </Grid>
        </SectionCard>
      </div>

      {/* ── RIGHT ── */}
      <div style={S.col}>
        <SectionCard title="Upload Property Image" subtitle="Add high-quality images of your property" pattern={false}>
          <div style={S.body}>
            <ImageGallery mainPrev={media.mainPrev} thumbPrevs={media.thumbPrevs} actions={media.actions} />
          </div>
        </SectionCard>

        <VideoCard videoPrev={media.videoPrev} videoFile={media.videoFile} actions={media.actions} />

        <LocationCard address={fullAddr} />
      </div>
    </Grid>
  );
}

// ── Amenities tab (design Downloads/image 48.png) ────────────────────────────
// Same behaviour as the v1 AmenitiesTab in AddNewProperty.jsx (kept for the Landlord look): search + clear · click a tile = select /
// unselect (unselect also drops its access tick, and any change resets "generated") · Amenities Access lists the selected ones ·
// Generate Access ticks them all and turns green · after that the ticks can be changed and the All / Specific Units mode shows.
// Only the look is v2: white tiles with icon · ✓ box · name (selected = light blue), navy-headed access card with ticked rows.
const AM = {
  search:     { ...UI2.toolbar.search, flexShrink: 0 },
  searchIcon: UI2.toolbar.searchIcon,
  searchIn:   UI2.searchInput,
  clear:      { ...UI2.center, padding: 0, border: 'none', background: 'none', color: C2.textMuted, cursor: 'pointer', fontSize: FS2.sm },

  // left: amenity picker — ChoiceCard (the bigger ChoiceTile, option D: icon │ name │ ✓, fixed height) in a <Grid three>
  tiles:      { gap: SP2.md, paddingTop: SP2.md },
  noMatch:    { ...UI2.empty, ...UI2.stack(SP2.sm), alignItems: 'center' },

  // right: Amenities Access — the standard SectionCard (title · description · count pill), same as the left card; the access list =
  // the SMALL choice tile (ChoiceTile) two across — the compact twin of the big tiles on the left
  // (option F) the access card is as tall as its content; a small "About access" card under it fills the rest of the column
  col:        { ...UI2.stack(LAYOUT2.gridGap), minWidth: 0 },
  accCount:   UI2.pill(TONES2.primary),
  accBody:    { ...UI2.stack(SP2.lg), paddingTop: SP2.md },
  accTiles:   { gap: SP2.sm },
  generate:   (done) => ({ ...(done ? UI2.btn.success : UI2.btn.brand), width: '100%', height: SZ2.control.lg, justifyContent: 'center' }),
  btnIcon:    { fontSize: FS2.lg },
  ok:         { ...UI2.stepForm.note(TONES2.success), alignItems: 'flex-start' },
  mode:       { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap' },
  modeLabel:  T2.label,
  modePills:  { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  // "About access" card: blue info note · short ✓ points (T2.label text, brand-blue ✓)
  about:      { flex: 1 },
  aboutBody:  { ...UI2.stack(SP2.md), paddingTop: SP2.md },
  point:      { ...UI2.row(SP2.sm), ...T2.label, alignItems: 'flex-start' },
  pointIcon:  { fontSize: FS2.md, color: C2.primary, flexShrink: 0, marginTop: SP2.xxs },
  info:       { ...UI2.stepForm.note(TONES2.primary), alignItems: 'flex-start' },
  noteIcon:   UI2.stepForm.noteIcon,
  emptyIcon:  { fontSize: FS2.xxl, color: C2.textMuted },   // search "no match" icon (left card)
};

const ACCESS_POINTS = [
  'After generating, untick any amenity tenants shouldn’t use.',
  'Access applies to All Units by default; switch to Specific Units if needed.',
];

export function AmenitiesV2({ selectedAmenities, setSelectedAmenities, propertyAmenities }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [generated, setGenerated]     = useState(false);
  const [accessMode, setAccessMode]   = useState('all');
  const [accessChecked, setAccessChecked] = useState(new Set());

  const filtered = searchQuery.trim()
    ? propertyAmenities.filter(a => a.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : propertyAmenities;
  const selectedList = propertyAmenities.filter(a => selectedAmenities.has(a.id));
  const selectedCount = selectedList.length;

  function toggleAmenity(id) {
    setSelectedAmenities(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); setAccessChecked(ac => { const n = new Set(ac); n.delete(id); return n; }); }
      else next.add(id);
      return next;
    });
    setGenerated(false);
  }
  const toggleAccess = id => setAccessChecked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const search = (
    <label className="un2-focus-ring" style={AM.search}>
      <i className="ti ti-search" style={AM.searchIcon} aria-hidden="true" />
      <input style={AM.searchIn} type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
        placeholder="Search amenities..." aria-label="Search amenities" />
      {searchQuery && (
        <button type="button" style={AM.clear} onClick={() => setSearchQuery('')} aria-label="Clear search"><i className="ti ti-x" aria-hidden="true" /></button>
      )}
    </label>
  );

  return (
    <Grid layout="wideLeft" as="div">
      {/* ── LEFT: pick amenities ── */}
      <SectionCard title="Amenities" subtitle="Select the amenities this property offers." pattern={false} action={search}>
        {filtered.length > 0 ? (
          <Grid layout="three" as="div" style={AM.tiles}>
            {filtered.map(a => (
              <ChoiceCard key={a.id} icon={a.icon} label={a.label} selected={selectedAmenities.has(a.id)} onClick={() => toggleAmenity(a.id)} />
            ))}
          </Grid>
        ) : (
          <div style={AM.noMatch}>
            <i className="ti ti-search-off" style={AM.emptyIcon} aria-hidden="true" />
            No amenities match "{searchQuery}"
          </div>
        )}
      </SectionCard>

      {/* ── RIGHT: Amenities Access ── */}
      <div style={AM.col}>
        <SectionCard title="Amenities Access" subtitle="Choose which of the selected amenities to grant access for tenants." pattern={false}
          action={<span style={AM.accCount}>{selectedCount} Selected</span>}>
          <div style={AM.accBody}>
            {selectedCount > 0 ? (
              <>
                <Grid layout="two" as="div" style={AM.accTiles}>
                  {selectedList.map(a => (
                    <ChoiceTile key={a.id} icon={a.icon} label={a.label} selected={accessChecked.has(a.id)}
                      onClick={generated ? () => toggleAccess(a.id) : () => {}} />
                  ))}
                </Grid>
                <button type="button" className="un2-btn" style={AM.generate(generated)}
                  onClick={() => { setAccessChecked(new Set(selectedAmenities)); setGenerated(true); }}>
                  <i className={`ti ${generated ? 'ti-circle-check' : 'ti-key'}`} style={AM.btnIcon} aria-hidden="true" />
                  {generated ? 'Access Generated' : 'Generate Access'}
                </button>
                {generated && (
                  <>
                    <div style={AM.ok}>
                      <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
                      <span>Access generated for <strong>All Units</strong> by default.</span>
                    </div>
                    <div style={AM.mode}>
                      <span style={AM.modeLabel}>Access mode</span>
                      <div style={AM.modePills} role="radiogroup" aria-label="Access mode">
                        {[{ id: 'all', label: 'All Units' }, { id: 'specific', label: 'Specific Units' }].map(m => (
                          <RadioPill key={m.id} label={m.label} on={accessMode === m.id} onClick={() => setAccessMode(m.id)} />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </>
            ) : (
              // nothing selected yet: the standard EmptyState (round icon · title · line), as on the Bank Accounts pages
              <EmptyState icon="ti-key" title="No amenities selected yet"
                text="Select amenities from the left to add them here and grant tenants access." />
            )}
          </div>
        </SectionCard>
        <SectionCard title="About access" pattern={false} style={AM.about}>
          <div style={AM.aboutBody}>
            <div style={AM.info}>
              <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
              <span>Only amenities selected on the left are shown here. Property amenities apply building-wide; unit-level amenities are configured in the Unit tab.</span>
            </div>
            {ACCESS_POINTS.map(t => (
              <div key={t} style={AM.point}><i className="ti ti-check" style={AM.pointIcon} aria-hidden="true" /><span>{t}</span></div>
            ))}
          </div>
        </SectionCard>
      </div>
    </Grid>
  );
}

// ── Ownership tab (no design reference — built from our own v2 pieces) ───────
// Same behaviour as the v1 OwnershipTab / SelfCard / StakeholderCard / NewStakeholderForm in AddNewProperty.jsx (kept for the
// Landlord look): "I own this property" toggle · stakeholder list (open / close, edit / save, view, delete) · new stakeholder form ·
// invite expiry · equity summary (total %, remaining, must be 100%) · ownership guide. Every state change and rule is unchanged.
//   LEFT   SectionCard "Property Ownership" (invite expiry on the right) → step-1 toggle row · stakeholder list · add tile / form
//   RIGHT  SectionCard "Equity Summary" (ProgressRing, as on PM Subscription) · SectionCard "Ownership Guide" (✓ points, as About access)
const INVOLVEMENT_OPTIONS = [{ value: 'active', label: 'Active' }, { value: 'passive', label: 'Passive' }];
const OWNER_STATUS = {
  verified: { tone: TONES2.success, icon: 'ti-circle-check', label: 'Verified' },
  pending:  { tone: TONES2.primary, icon: 'ti-clock',        label: 'Pending' },
  expired:  { tone: TONES2.error,   icon: 'ti-clock-x',      label: 'Expired' },
};
const OWNER_GUIDE = [
  { icon: 'ti-circle-check', text: 'Active owners sign leases and approve expenses above threshold.' },
  { icon: 'ti-eye',          text: 'Passive owners receive financial reports only.' },
  { icon: 'ti-mail',         text: 'Invited owners have 7 days to verify their identity.' },
];

// Every style below is a shared one (UI2 / T2 / FIELD2 / this file's S + AM), only arranged; no own font sizes, weights or spacing.
const OW = {
  fields:    S.fields,                                                    // <Grid two> of form fields — same as the Basic tab
  body:      AM.accBody,                                                  // card body under the header line — same as the Amenities cards
  // invite expiry (card header, right): compact field, as wide as a large control
  expiry:    { ...UI2.row(SP2.sm), ...T2.label },
  expiryIn:  { ...FIELD2.inputSm, width: SZ2.control.lg },
  // step 1 — "I own this property": a selectable row (selected = the app's light selection blue + blue ✓, like ChoiceTile)
  capsLabel: { ...UI2.capsLabel, margin: 0 },
  selfRow:   (on) => ({ ...UI2.tintRow, width: '100%', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
               background: on ? C2.chipBlueHover : C2.background, transition: 'background 0.15s ease' }),
  selfText:  { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  selfCheck: { fontSize: FS2.xl, color: C2.primaryLight, flexShrink: 0 },
  // stakeholder list
  listHead:  { ...UI2.rowBetween(SP2.md) },
  listTitle: { ...UI2.row(SP2.sm) },
  count:     UI2.pill(TONES2.neutral),
  addLink:   UI2.btn.link,
  list:      UI2.stack(SP2.sm),
  owner:     UI2.inset,                                                   // recessed panel inside a card (shared)
  ownerHead: UI2.row(LAYOUT2.rowGap),
  ownerText: { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  nameRow:   { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  you:       UI2.pill(TONES2.success),
  status:    (tone) => ({ ...UI2.pill(tone), flexShrink: 0 }),
  chevron:   { ...UI2.btn.icon(SZ2.control.md), flexShrink: 0 },
  ownerBody: { ...UI2.stepForm.foot, ...UI2.stack(SP2.lg), alignItems: 'stretch', marginTop: SP2.md },   // hairline + spacing of the shared form footer
  radios:    { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  checks:    UI2.stack(SP2.sm),
  hint:      UI2.text.meta,                                               // FormField already spaces it under the field
  foot:      UI2.stepForm.foot,                                           // shared form footer: hairline · buttons
  footEnd:   UI2.stepForm.footActs,
  delete:    { ...UI2.btn.link, color: C2.errorDark },                    // red text link — same as "Remove" on PM Cart / Landlord Profile
  // empty list: the standard dashed "Add …" tile — same icon + title as the Basic tab's upload slot (S.slotIcon / S.slotTitle)
  addTile:   { ...UI2.addTile(false), minHeight: SZ2.emptyMin },
  addIcon:   S.slotIcon,
  addTitle:  S.slotTitle,
  // new stakeholder form: recessed panel inside the card
  form:      { ...UI2.inset, ...UI2.stack(SP2.lg) },
  formTitle: UI2.text.titleLg,
  // right: equity summary — ring number = the shared stat value (T2.statValue), caption = T2.eyebrow
  ring:      { ...UI2.stack(SP2.xxs), alignItems: 'center' },
  ringVal:   T2.statValue,
  ringCap:   T2.eyebrow,
  ringWrap:  UI2.center,
  sumRows:   UI2.stack(SP2.sm),
  sumRow:    { ...UI2.rowBetween(SP2.md) },
  sumLabel:  T2.label,
  sumVal:    (color) => ({ ...UI2.text.title, ...(color ? { color } : {}) }),
  note:      (tone) => ({ ...UI2.stepForm.note(tone), alignItems: 'flex-start' }),
  guide:     { flex: 1 },
};

// Ownership % · Role · Involvement · Involvement type · Maintenance threshold — the fields both the owner row and the new form show.
// `edit` false → read-only (v1: inputs disabled, dropdown disabled, radios / checks inactive).
function OwnerFields({ data, onPatch, onInvolvement, edit, roleOptions, rolePlaceholder, thresholdPlaceholder, thresholdIcon }) {
  const isPassive = (data.involvement || 'active') === 'passive';
  const t = data.involvementType || {};
  const roleLabel = roleOptions.find(o => o.value === data.ownershipRole)?.label;
  return (
    <Grid layout="two" as="div" style={OW.fields}>
      <FormField label="Ownership %">
        <IconField icon="ti-percentage" type="number" value={data.ownershipPct || ''} placeholder="0.00" disabled={!edit}
          onChange={e => onPatch({ ownershipPct: e.target.value })} aria-label="Ownership percentage" />
      </FormField>
      <FormField label="Ownership Role">
        {edit
          ? <SelectField label="Ownership role" value={data.ownershipRole} options={roleOptions} placeholder={rolePlaceholder} onChange={v => onPatch({ ownershipRole: v })} />
          : <ReadField value={roleLabel} placeholder={rolePlaceholder} />}
      </FormField>
      <FormField label="Involvement">
        <div style={OW.radios} role="radiogroup" aria-label="Involvement">
          {INVOLVEMENT_OPTIONS.map(o => (
            <RadioPill key={o.value} label={o.label} on={(data.involvement || 'active') === o.value} disabled={!edit} onClick={() => edit && onInvolvement(o.value)} />
          ))}
        </div>
      </FormField>
      <FormField label="Involvement Type">
        <div style={OW.checks}>
          {[['leaseSig', 'Lease Signatory', false], ['maintenance', 'Maintenance', true], ['infoOnly', 'Information Only', false]].map(([k, label, dflt]) => (
            <Checkbox key={k} label={label} checked={t[k] ?? dflt} disabled={isPassive || !edit}
              onChange={() => edit && onPatch({ involvementType: { ...t, [k]: !(t[k] ?? dflt) } })} />
          ))}
        </div>
      </FormField>
      <FormField label="Maintenance Threshold">
        <IconField icon={thresholdIcon} type="number" value={data.maintenanceThreshold || ''} placeholder={thresholdPlaceholder} disabled={!edit}
          onChange={e => onPatch({ maintenanceThreshold: e.target.value })} aria-label="Maintenance threshold" />
        <span style={OW.hint}>Approval required for expenses exceeding this amount.</span>
      </FormField>
    </Grid>
  );
}

function OwnerRow({ owner, onUpdate, onRemove, isSelf = false, isSaved = false, roleOptions }) {
  const [open, setOpen]         = useState(!isSaved);
  const [editMode, setEditMode] = useState(!isSaved);
  const displayName = owner.firstName && owner.lastName ? `${owner.firstName} ${owner.lastName}` : owner.firstName || 'Owner';
  const subInfo = `${isSelf ? 'Internal Account' : (owner.inUN ? 'UrbanNest Account' : 'External')}${owner.ownershipPct ? ` · ${owner.ownershipPct}% stake` : ''}`;
  const st = OWNER_STATUS[owner.status] || OWNER_STATUS.pending;
  const initials = (displayName[0] || 'O').toUpperCase() + (owner.lastName?.[0] || '').toUpperCase();
  function handleInvolvementChange(v) {
    if (v === 'passive') onUpdate({ involvement: v, involvementType: { leaseSig: false, maintenance: false, infoOnly: true } });
    else onUpdate({ involvement: v, involvementType: { leaseSig: true, maintenance: true, infoOnly: false } });
  }
  return (
    <div style={OW.owner}>
      <div style={OW.ownerHead}>
        <span style={UI2.avatar(SZ2.icon.md, isSelf ? TONES2.success : TONES2.primary)} aria-hidden="true">{initials}</span>
        <div style={OW.ownerText}>
          <div style={OW.nameRow}><span style={UI2.text.title}>{displayName}</span>{isSelf && <span style={OW.you}>You</span>}</div>
          <span style={UI2.text.meta}>{subInfo}</span>
        </div>
        <span style={OW.status(st.tone)}><i className={`ti ${st.icon}`} aria-hidden="true" />{st.label}</span>
        <button type="button" className="un2-btn" style={OW.chevron} onClick={() => setOpen(o => !o)} aria-expanded={open}
          aria-label={open ? `Collapse ${displayName}` : `Expand ${displayName}`}>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div style={OW.ownerBody}>
          <OwnerFields data={{ ...owner, ownershipRole: owner.ownershipRole || 'individual_owner' }} onPatch={onUpdate} onInvolvement={handleInvolvementChange}
            edit={editMode} roleOptions={roleOptions} rolePlaceholder="Individual Owner" thresholdPlaceholder="5,000" thresholdIcon="ti-currency-dollar" />
          {isSaved ? (
            <div style={OW.foot}>
              <button type="button" style={OW.delete} onClick={onRemove}><i className="ti ti-trash" aria-hidden="true" />Delete</button>
              <div style={OW.footEnd}>
                <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => setOpen(false)}>View</button>
                <button type="button" className="un2-btn" style={UI2.btn.brand}
                  onClick={() => { if (editMode) { setEditMode(false); setOpen(false); } else setEditMode(true); }}>
                  {editMode ? 'Save Owner' : 'Edit Owner'}
                </button>
              </div>
            </div>
          ) : (
            <div style={OW.foot}>
              <div style={OW.footEnd}>
                <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onRemove}>Cancel</button>
                <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={() => { setEditMode(false); setOpen(false); }}>Add Owner</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NewOwnerForm({ onAdd, onCancel, roleOptions }) {
  const [form, setForm] = useState({
    search: '', firstName: '', lastName: '', email: '', phone: '',
    ownershipRole: '', ownershipPct: '',
    involvement: 'active',
    involvementType: { leaseSig: false, maintenance: true, infoOnly: false },
    maintenanceThreshold: '500',
  });
  const upd = patch => setForm(f => ({ ...f, ...patch }));
  function handleInvolvementChange(v) {
    if (v === 'passive') upd({ involvement: v, involvementType: { leaseSig: false, maintenance: false, infoOnly: true } });
    else upd({ involvement: v, involvementType: { leaseSig: false, maintenance: true, infoOnly: false } });
  }
  const text = (key, label, type = 'text') => (
    <FormField label={label}>
      <input className="un2-focus-ring" type={type} value={form[key]} onChange={e => upd({ [key]: e.target.value })} aria-label={label} style={FIELD2.input} />
    </FormField>
  );
  return (
    <div style={OW.form}>
      <span style={OW.formTitle}>New Stakeholder</span>
      <IconField icon="ti-search" value={form.search} onChange={e => upd({ search: e.target.value })} placeholder="Search by name, email or phone" aria-label="Search stakeholders" />
      <Grid layout="two" as="div" style={OW.fields}>
        {text('firstName', 'First Name')}
        {text('lastName', 'Last Name')}
        {text('email', 'Email', 'email')}
        {text('phone', 'Phone Number', 'tel')}
      </Grid>
      <OwnerFields data={form} onPatch={upd} onInvolvement={handleInvolvementChange} edit roleOptions={roleOptions}
        rolePlaceholder="Select Role" thresholdPlaceholder="500" thresholdIcon="ti-currency-dollar" />
      <div style={OW.foot}>
        <div style={OW.footEnd}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onCancel}>Cancel</button>
          <button type="button" className="un2-btn" style={UI2.btn.brand}
            onClick={() => { if (!form.firstName || !form.email) return; onAdd({ ...form, inUN: false, status: 'pending', id: Math.random().toString(36).slice(2) }); }}>
            Add Owner
          </button>
        </div>
      </div>
    </div>
  );
}

export function OwnershipV2({ selfUser, owners, setOwners, selfOwner, setSelfOwner, roleOptions }) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [expiryDays, setExpiryDays]   = useState('7');
  const [savedIds, setSavedIds]       = useState(new Set());
  const [selfSaved, setSelfSaved]     = useState(false);

  const totalPct = owners.reduce((s, o) => s + (parseFloat(o.ownershipPct) || 0), 0) + (selfOwner ? parseFloat(selfOwner.ownershipPct) || 0 : 0);
  const pctOk    = totalPct === 100;
  const ownerCount = owners.length + (selfOwner ? 1 : 0);
  const ringPct  = Math.round(Math.min(totalPct, 100));

  function addOwner(data) { const newId = Math.random().toString(36).slice(2); setOwners(prev => [...prev, { ...data, id: newId }]); setSavedIds(prev => new Set([...prev, newId])); setShowNewForm(false); }
  function updateOwner(id, patch) { setOwners(prev => prev.map(o => o.id === id ? { ...o, ...patch } : o)); }
  function removeOwner(id) { setOwners(prev => prev.filter(o => o.id !== id)); setSavedIds(prev => { const n = new Set(prev); n.delete(id); return n; }); }
  function toggleSelf() {
    if (selfOwner) { setSelfOwner(null); setSelfSaved(false); }
    else setSelfOwner({ firstName: selfUser.firstName, lastName: selfUser.lastName, email: selfUser.email, inUN: true, status: 'verified', ownershipPct: '', ownershipRole: 'individual_owner', involvement: 'active', involvementType: { leaseSig: true, maintenance: true, infoOnly: false }, maintenanceThreshold: '5000', id: 'self' });
  }

  const expiry = (
    <label style={OW.expiry}>
      Invite expiry
      <input className="un2-focus-ring" type="number" min="1" max="30" value={expiryDays} onChange={e => setExpiryDays(e.target.value)} style={OW.expiryIn} aria-label="Invite expiry in days" />
      days
    </label>
  );

  return (
    <Grid layout="wideLeft" as="div">
      {/* ── LEFT: owners ── */}
      <SectionCard title="Property Ownership" subtitle="Add all owners to distribute legal equity." pattern={false} action={expiry}>
        <div style={OW.body}>
          <h4 style={OW.capsLabel}>Step 1 — Do you own this property?</h4>
          <button type="button" role="checkbox" aria-checked={!!selfOwner} style={OW.selfRow(!!selfOwner)} onClick={toggleSelf}>
            <span style={UI2.avatar(SZ2.icon.md, selfOwner ? TONES2.primary : TONES2.neutral)} aria-hidden="true"><i className="ti ti-user-check" /></span>
            <span style={OW.selfText}>
              <span style={UI2.text.title}>I own this property</span>
              <span style={UI2.text.meta}>{selfOwner ? 'Click to remove yourself as owner' : 'Click to select yourself as owner'}</span>
            </span>
            {selfOwner && <i className="ti ti-circle-check-filled" style={OW.selfCheck} aria-hidden="true" />}
          </button>

          <div style={OW.listHead}>
            <div style={OW.listTitle}><h4 style={OW.capsLabel}>Stakeholder List</h4><span style={OW.count}>{ownerCount} added</span></div>
            {ownerCount > 0 && !showNewForm && (
              <button type="button" style={OW.addLink} onClick={() => setShowNewForm(true)}><i className="ti ti-plus" aria-hidden="true" />Add Stakeholder</button>
            )}
          </div>

          {(selfOwner || owners.length > 0) && (
            <div style={OW.list}>
              {selfOwner && (
                <OwnerRow owner={selfOwner} onUpdate={patch => setSelfOwner(o => ({ ...o, ...patch }))} onRemove={() => { setSelfOwner(null); setSelfSaved(false); }}
                  isSelf isSaved={selfSaved} roleOptions={roleOptions} />
              )}
              {owners.map(o => (
                <OwnerRow key={o.id} owner={o} onUpdate={patch => updateOwner(o.id, patch)} onRemove={() => removeOwner(o.id)} isSaved={savedIds.has(o.id)} roleOptions={roleOptions} />
              ))}
            </div>
          )}

          {ownerCount === 0 && !showNewForm && (
            <button type="button" className="un2-raise" style={OW.addTile} onClick={() => setShowNewForm(true)}>
              <span style={OW.addIcon} aria-hidden="true"><i className="ti ti-user-plus" /></span>
              <span style={OW.addTitle}>Add Stakeholder</span>
              <span style={UI2.text.meta}>Invite partners or entities to share property equity</span>
            </button>
          )}

          {showNewForm && <NewOwnerForm onAdd={addOwner} onCancel={() => setShowNewForm(false)} roleOptions={roleOptions} />}
        </div>
      </SectionCard>

      {/* ── RIGHT: equity summary · guide ── */}
      <div style={AM.col}>
        <SectionCard title="Equity Summary" subtitle="Ownership must total 100%." pattern={false}>
          <div style={OW.body}>
            <div style={OW.ringWrap}>
              <ProgressRing value={ringPct} gradient={pctOk ? GSTOPS2.success : GSTOPS2.primary} track={pctOk ? C2.successLight : C2.chipBlue} ariaLabel="Ownership allocated">
                <div style={OW.ring}><span style={OW.ringVal}>{ringPct}%</span><span style={OW.ringCap}>Allocated</span></div>
              </ProgressRing>
            </div>
            <div style={OW.sumRows}>
              <div style={OW.sumRow}><span style={OW.sumLabel}>Requirement</span><span style={OW.sumVal()}>100%</span></div>
              <div style={OW.sumRow}><span style={OW.sumLabel}>Remaining</span><span style={OW.sumVal(pctOk ? TONES2.success.fg : TONES2.error.fg)}>{Math.max(0, 100 - totalPct)}%</span></div>
            </div>
            {pctOk ? (
              <div style={OW.note(TONES2.success)}><i className="ti ti-circle-check" style={AM.noteIcon} aria-hidden="true" /><span>Ownership fully allocated</span></div>
            ) : (
              <div style={OW.note(TONES2.error)}><i className="ti ti-alert-circle" style={AM.noteIcon} aria-hidden="true" /><span>Ownership must equal 100% before the property can be published.</span></div>
            )}
          </div>
        </SectionCard>
        <SectionCard title="Ownership Guide" subtitle="Add all legal entities who have a stake in this property." pattern={false} style={OW.guide}>
          <div style={OW.body}>
            {OWNER_GUIDE.map(g => (
              <div key={g.text} style={AM.point}><i className={`ti ${g.icon}`} style={AM.pointIcon} aria-hidden="true" /><span>{g.text}</span></div>
            ))}
            <TextLink onClick={() => { window.location.hash = ''; }}>Full Documentation</TextLink>
          </div>
        </SectionCard>
      </div>
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// BANK ACCOUNT TAB (v2) — same state / rules as v1 BankAccountTab in AddNewProperty.jsx; look only.
// Layout = the PM Bank Accounts master–detail look (list card │ detail card) in <Grid steps>, list column = SZ2.bankList so
// every account name + note fits on ONE line (240px cut them, 40% left empty space — user 2026-12-03)
//   left  white list card — caps section label · ListRow per account (hover rows, selected = primaryWash) · MetricBar progress
//   right SectionCard (title · description · Saved pill) — TabBar underline Select Existing / Add New · standard form fields ·
//         reserve extras · optional-account note + Skip · skipped EmptyState · shared form footer (Cancel · Save Changes)
// The account lists / texts stay in AddNewProperty.jsx and come in as `bank` (no import cycle).
// ═════════════════════════════════════════════════════════════════════════════
// icons the loaded Tabler set doesn't have (they showed as an empty box) → nearest existing icon; v2 only, v1 list untouched
const BANK_ICON_FIX = { 'ti-safe': 'ti-pig-money' };
// short one-line card descriptions (user 2026-12-03: "make it simple and short") — v2 only; v1 keeps ACCOUNT_DESCRIPTIONS
const BANK_SHORT_DESC = {
  prop_operating:   'Day-to-day property expenses and operating income.',
  prop_reserve:     'Funds for repairs, capital costs and emergencies.',
  pm_operating:     'Management fees, admin costs and vendor payments.',
  pm_trust:         'Client funds, kept separate from PM operating funds.',
  rent:             'Where tenants pay their rent.',
  security:         'Holds tenant security deposits in escrow.',
  owner_settlement: 'Where collected rent is paid out to the owner.',
};
const BANK_MODES = [{ id: 'existing', label: 'Select Existing' }, { id: 'new', label: 'Add New Account' }];
const BANK_STATUS = {
  saved:   { tone: TONES2.success, icon: 'ti-circle-check' },
  skipped: { tone: TONES2.neutral, icon: 'ti-circle-dashed' },
  todo:    { tone: TONES2.primary, icon: null },
};

const BK = {
  grid:      { '--un2-steps-w': `${SZ2.bankList}px` },                       // standard list │ detail grid, list column sized to the names
  listCard:  { ...UI2.card, ...UI2.stack(SP2.md), alignSelf: 'start' },        // = PM Bank Accounts list card
  listTitle: { ...UI2.cardTitle, margin: 0 },
  section:   { ...UI2.capsLabel, margin: 0 },
  group:     UI2.stack(SP2.xs),
  rowSel:    { background: C2.primaryWash, borderRadius: R2.lg },               // = PM Bank Accounts selected row
  rowIcon:   (tone) => UI2.iconBox(SZ2.icon.md, tone),
  rowDone:   (tone) => ({ ...UI2.chevron, color: tone.fg }),
  body:      AM.accBody,
  fields:    S.fields,
  pill:      UI2.pill(TONES2.success),
  headActs:  { ...UI2.row(SP2.sm), flexShrink: 0 },                              // card header right: Saved pill · small Cancel · Save
  reserve:   { ...UI2.stepForm.foot, ...UI2.stack(SP2.lg), alignItems: 'stretch' },   // hairline above the reserve extras
  radios:    { ...UI2.row(SP2.sm), flexWrap: 'wrap' },
  hint:      UI2.text.meta,
  topUp:     { ...UI2.inset, ...UI2.stack(SP2.lg) },                           // recessed panel = Ownership new-stakeholder form
  topUpTitle:UI2.text.titleLg,
  note:      (tone) => ({ ...UI2.stepForm.note(tone), alignItems: 'flex-start' }),
  noteText:  { flex: 1, minWidth: 0 },
  noteRow:   { ...UI2.rowBetween(SP2.md), flexWrap: 'wrap' },
  file:      { ...UI2.tintRow },
  fileText:  { ...UI2.stack(SP2.xxs), flex: 1, minWidth: 0 },
  fileName:  { ...UI2.text.title, ...UI2.truncate },
  fileX:     UI2.btn.icon(SZ2.control.sm),
  upload:    { ...UI2.addTile(false), ...UI2.row(SP2.md), flexDirection: 'row', justifyContent: 'flex-start', height: 'auto',
               padding: pad(SP2.md, SP2.lg), textAlign: 'left' },               // = PM Bank Accounts "Add another account" row
  uploadText:{ ...UI2.stack(SP2.xxs), minWidth: 0 },
  secure:    { ...UI2.row(SP2.sm), ...UI2.text.meta },
};

function BankVoidedCheck({ fileName, onFile, onRemove }) {
  const ref = useRef();
  if (fileName) {
    return (
      <div style={BK.file}>
        <span style={UI2.iconBox(SZ2.icon.md, TONES2.success)} aria-hidden="true"><i className="ti ti-file-check" /></span>
        <span style={BK.fileText}><span style={BK.fileName} title={fileName}>{fileName}</span><span style={UI2.text.meta}>Voided check uploaded</span></span>
        <button type="button" className="un2-btn" style={BK.fileX} onClick={onRemove} aria-label="Remove voided check"><i className="ti ti-x" aria-hidden="true" /></button>
      </div>
    );
  }
  return (
    <button type="button" className="un2-raise" style={BK.upload} onClick={() => ref.current.click()}>
      <input ref={ref} type="file" accept="image/jpeg,image/png,application/pdf" style={S.hidden}
        onChange={e => { if (e.target.files[0]) { onFile(e.target.files[0]); e.target.value = ''; } }} />
      <i className="ti ti-upload" style={S.slotIcon} aria-hidden="true" />
      <span style={BK.uploadText}><span style={S.slotTitle}>Upload Voided Check</span><span style={UI2.text.meta}>JPG, PNG or PDF — Max 5MB</span></span>
    </button>
  );
}

function BankExisting({ existingId, onChange, bank }) {
  const sel = bank.existing.find(a => a.value === existingId);
  return (
    <Grid layout="two" as="div" style={BK.fields}>
      <FormField label="Existing Account *" full>
        <SelectField label="Existing account" value={existingId} options={bank.existing} placeholder="Select an account…" onChange={onChange} />
      </FormField>
      {sel && (<>
        <FormField label="Bank Name"><ReadField value={sel.bank} /></FormField>
        <FormField label="Account Nickname"><ReadField value={sel.nickname} /></FormField>
        <FormField label="Account Number"><ReadField value={sel.number} /></FormField>
        <FormField label="Routing / IFSC"><ReadField value={sel.routing} /></FormField>
        <FormField label="Account Type"><ReadField value={sel.type.charAt(0).toUpperCase() + sel.type.slice(1)} /></FormField>
        <FormField label="Legal Owner Name"><ReadField value={sel.owner} /></FormField>
      </>)}
    </Grid>
  );
}

function BankNew({ data, onChange, bank, nicknamePlaceholder = 'e.g. Main Op Account' }) {
  const upd = patch => onChange({ ...data, ...patch });
  const text = (key, label, placeholder, type = 'text') => (
    <FormField label={label}>
      <input className="un2-focus-ring" type={type} value={data[key] || ''} placeholder={placeholder} onChange={e => upd({ [key]: e.target.value })} aria-label={label.replace(' *', '')} style={FIELD2.input} />
    </FormField>
  );
  return (
    <Grid layout="two" as="div" style={BK.fields}>
      {text('bankName', 'Bank Name *', 'e.g. Chase Manhattan')}
      {text('nickname', 'Account Nickname *', nicknamePlaceholder)}
      {text('accountNumber', 'Account Number *', 'Enter account number', 'password')}
      {text('routing', 'Routing / IFSC Number *', 'e.g. 021000021')}
      <FormField label="Account Type">
        <SelectField label="Account type" value={data.accountType} options={bank.typeOptions.filter(o => o.value)} placeholder="Select type…" onChange={v => upd({ accountType: v })} />
      </FormField>
      {text('owner', 'Owner', 'Legal owner name')}
      <FormField label="Voided Check" full>
        <BankVoidedCheck fileName={data.voidedCheckName} onFile={f => upd({ voidedCheck: f, voidedCheckName: f.name })} onRemove={() => upd({ voidedCheck: null, voidedCheckName: '' })} />
      </FormField>
    </Grid>
  );
}

function BankReserve({ extras, onChange, bank }) {
  const upd = patch => onChange({ ...extras, ...patch });
  const topUpNewData = {
    bankName: extras.topUpBankName, nickname: extras.topUpNickname,
    accountNumber: extras.topUpAccountNumber, routing: extras.topUpRouting,
    accountType: extras.topUpAccountType, owner: extras.topUpOwner,
    voidedCheck: extras.topUpVoidedCheck, voidedCheckName: extras.topUpVoidedCheckName,
  };
  const updateTopUpNew = patch => upd({
    topUpBankName: patch.bankName ?? extras.topUpBankName,
    topUpNickname: patch.nickname ?? extras.topUpNickname,
    topUpAccountNumber: patch.accountNumber ?? extras.topUpAccountNumber,
    topUpRouting: patch.routing ?? extras.topUpRouting,
    topUpAccountType: patch.accountType ?? extras.topUpAccountType,
    topUpOwner: patch.owner ?? extras.topUpOwner,
    topUpVoidedCheck: patch.voidedCheck ?? extras.topUpVoidedCheck,
    topUpVoidedCheckName: patch.voidedCheckName ?? extras.topUpVoidedCheckName,
  });
  return (
    <div style={BK.reserve}>
      <Grid layout="two" as="div" style={BK.fields}>
        <FormField label="Minimum Threshold Amount">
          <IconField icon="ti-currency-dollar" type="number" value={extras.minThreshold} placeholder="0.00" onChange={e => upd({ minThreshold: e.target.value })} aria-label="Minimum threshold amount" />
          <span style={BK.hint}>Auto-refill triggers when balance falls below this amount.</span>
        </FormField>
        <FormField label="Top Up">
          <div style={BK.radios} role="radiogroup" aria-label="Top up">
            {[['manual', 'Manual'], ['auto', 'Auto']].map(([v, l]) => <RadioPill key={v} label={l} on={extras.topUp === v} onClick={() => upd({ topUp: v })} />)}
          </div>
          <span style={BK.hint}>{extras.topUp === 'auto' ? 'Funds will be automatically transferred from the source account.' : 'You will manually transfer funds when the balance runs low.'}</span>
        </FormField>
      </Grid>
      {extras.topUp === 'auto' && (
        <div style={BK.topUp}>
          <span style={BK.topUpTitle}>Top Up From Account</span>
          <TabBar variant="underline" tabs={BANK_MODES} value={extras.topUpMode} onChange={v => upd({ topUpMode: v })} ariaLabel="Top up account source" />
          {extras.topUpMode === 'existing'
            ? <BankExisting existingId={extras.topUpExistingId} onChange={v => upd({ topUpExistingId: v })} bank={bank} />
            : <BankNew data={topUpNewData} onChange={updateTopUpNew} bank={bank} />}
        </div>
      )}
    </div>
  );
}

function BankAccountPanel({ categoryId, accountData, onChange, onSaved, reserveExtras, onReserveExtrasChange, bank }) {
  const isReserve  = categoryId === 'prop_reserve';
  const isOptional = categoryId === 'prop_reserve' || categoryId === 'owner_settlement';
  const meta = bank.categories.flatMap(s => s.items).find(i => i.id === categoryId) || { label: '', icon: 'ti-building-bank' };
  const canSave = accountData.mode === 'existing'
    ? Boolean(accountData.existingId)
    : Boolean((accountData.bankName || '').trim() && (accountData.accountNumber || '').trim() && (accountData.routing || '').trim());
  function handleSave() { if (!canSave) return; onChange({ ...accountData, saved: true }); if (onSaved) onSaved(); }
  function handleCancel() { onChange({ ...accountData, saved: false }); }

  // option B (user 2026-12-03): the account's own Cancel · Save Changes sit SMALL (UI2.btnSm) in the card header, so they never
  // stack above the page's Cancel · Save Property; the footer keeps only the encryption note
  const headActions = (
    <div style={BK.headActs}>
      {accountData.saved && <span style={BK.pill}><i className="ti ti-circle-check" aria-hidden="true" />Saved</span>}
      {!accountData.skipped && (<>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...UI2.btnSm }} onClick={handleCancel}>Cancel</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...UI2.btnSm, ...(canSave ? {} : { cursor: 'not-allowed' }) }} onClick={handleSave}
          aria-disabled={!canSave} title={canSave ? undefined : 'Fill in the required fields first'}>Save Changes</button>
      </>)}
    </div>
  );
  return (
    <SectionCard title={meta.label} subtitle={BANK_SHORT_DESC[categoryId] || bank.descriptions[categoryId] || ''} pattern={false} action={headActions}>
      <div style={BK.body}>
        {accountData.skipped ? (
          <EmptyState icon="ti-circle-dashed" title="This account has been skipped.">
            <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => onChange({ ...accountData, skipped: false })}>Set up this account</button>
          </EmptyState>
        ) : (<>
          <TabBar variant="underline" tabs={BANK_MODES} value={accountData.mode} onChange={v => onChange({ ...accountData, mode: v, saved: false })} ariaLabel="Account source" />
          {accountData.mode === 'existing'
            ? <BankExisting existingId={accountData.existingId} onChange={v => onChange({ ...accountData, existingId: v })} bank={bank} />
            : <BankNew data={accountData} onChange={d => onChange({ ...accountData, ...d })} bank={bank} />}
          {isReserve && <BankReserve extras={reserveExtras} onChange={onReserveExtrasChange} bank={bank} />}
          {isOptional && !accountData.saved && (
            <div style={BK.note(TONES2.primary)}>
              <i className="ti ti-info-circle" style={AM.noteIcon} aria-hidden="true" />
              <div style={{ ...BK.noteRow, ...BK.noteText }}>
                <span>{categoryId === 'owner_settlement'
                  ? 'This account is optional. The property owner will provide it after accepting their ownership invite via the Landlord Portal.'
                  : 'This account is optional. You can skip it and manage reserves at the property level instead.'}</span>
                <button type="button" style={UI2.btn.link} onClick={() => { onChange({ ...accountData, skipped: true }); if (onSaved) onSaved(); }}>Skip this account</button>
              </div>
            </div>
          )}
          <div style={UI2.stepForm.foot}>
            <span style={BK.secure}><i className="ti ti-lock" aria-hidden="true" />Account details are encrypted at rest. Banking credentials are never stored in plain text.</span>
          </div>
        </>)}
      </div>
    </SectionCard>
  );
}

export function BankAccountV2({ accounts, setAccounts, reserveExtras, setReserveExtras, activeId, setActiveId, bank }) {
  const allIds = bank.categories.flatMap(s => s.items.map(i => i.id));
  const savedCount = Object.values(accounts).filter(a => a.saved).length;
  const totalCount = allIds.length;
  const pct = Math.round((savedCount / totalCount) * 100);
  function updateAccount(id, data) { setAccounts(prev => ({ ...prev, [id]: data })); }
  function advanceToNext(currentId) { const idx = allIds.indexOf(currentId); if (idx < allIds.length - 1) setActiveId(allIds[idx + 1]); }

  return (
    <Grid layout="steps" as="div" style={BK.grid}>
      {/* ── LEFT: account list ── */}
      <section style={BK.listCard}>
        <h2 style={BK.listTitle}>Bank Accounts</h2>
        {bank.categories.map(section => (
          <div key={section.section} style={BK.group}>
            <h4 style={BK.section}>{section.section}</h4>
            {section.items.map(item => {
              const a = accounts[item.id] || {};
              const st = a.saved ? BANK_STATUS.saved : a.skipped ? BANK_STATUS.skipped : BANK_STATUS.todo;
              return (
                <ListRow key={item.id} variant="hover" onClick={() => setActiveId(item.id)}
                  style={activeId === item.id ? BK.rowSel : undefined}
                  leading={<span style={BK.rowIcon(st.tone)} aria-hidden="true"><i className={`ti ${BANK_ICON_FIX[item.icon] || item.icon}`} /></span>}
                  title={item.label} meta={a.skipped ? 'Skipped' : item.sub}
                  trailing={st.icon ? <i className={`ti ${st.icon}`} style={BK.rowDone(st.tone)} aria-hidden="true" /> : <i className="ti ti-chevron-right" style={UI2.chevron} aria-hidden="true" />} />
              );
            })}
          </div>
        ))}
        <MetricBar label={`${savedCount} of ${totalCount} configured`} value={`${pct}%`} pct={pct} tone={savedCount === totalCount ? TONES2.success : TONES2.primary} />
      </section>

      {/* ── RIGHT: the selected account ── */}
      <BankAccountPanel key={activeId} categoryId={activeId} accountData={accounts[activeId]} bank={bank}
        onChange={data => updateAccount(activeId, data)} onSaved={() => advanceToNext(activeId)}
        reserveExtras={reserveExtras} onReserveExtrasChange={setReserveExtras} />
    </Grid>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// SAVE PROPERTY pop-up (v2) — the standard PanelModal, layout 'glass' + compact (user's option D, then "same size as the old
//   pop-up" + "left image and logo mandatory", 2026-12-03): glass panel (art · logo) │ ✓ icon · title · message · question · two equal buttons
// Same text + same two choices as v1 SavePropertyModal; ✕ / Esc / outside click = "No Units Yet" (the property is already saved).
// ═════════════════════════════════════════════════════════════════════════════
const SV = {
  btnIcon: { fontSize: FS2.sm },
  btn:     { ...UI2.btnSm, width: 'auto' },   // standard SMALL button at its own width, centred — never stretched over the picture
  stack:   UI2.stack(SP2.md),
  note:    { ...UI2.row(SP2.md), padding: SP2.md, borderRadius: R2.lg, background: C2.primaryTint, textAlign: 'left' },
  noteIcon: UI2.iconBox(SZ2.icon.md, TONES2.primary),
  noteText: { ...UI2.text.label, lineHeight: LH2.body },
};

export function SavePropertyV2({ propName, onAddUnit, onNoUnits, isLandlord }) {
  return (
    <PanelModal layout="photo" compact centered icon="ti-check" title="Property Saved Successfully" onClose={onNoUnits}
      footer={<>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.soft, ...SV.btn }} onClick={onNoUnits}>No Units Yet</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...SV.btn }} onClick={onAddUnit}><i className="ti ti-plus" style={SV.btnIcon} aria-hidden="true" />Add Unit</button>
      </>}>
      <PanelSection>
        <div style={SV.stack}>
          <p style={UI2.popup.text}>
            <span style={UI2.strong}>{propName || 'Your property'}</span>{' '}
            {isLandlord ? 'is now live on UrbanNest.' : 'has been registered.'}
          </p>
          {!isLandlord && (
            <div style={SV.note}>
              <span style={SV.noteIcon}><i className="ti ti-mail-check" aria-hidden="true" /></span>
              <span style={SV.noteText}>An ownership verification email has been sent to the property owner.</span>
            </div>
          )}
          <p style={UI2.popup.rowTitle}>Would you like to add units now?</p>
        </div>
      </PanelSection>
    </PanelModal>
  );
}

// ── Shared with the Unit tab (UnitTabsV2.jsx): the SAME styles + pieces, so unit and property look identical ──
export { S as ADD_S, AM, OW, BK, UploadSlot, ImageGallery, OwnerFields, BankVoidedCheck, BankExisting, BankNew, OWNER_STATUS, BANK_MODES, BANK_STATUS, BANK_ICON_FIX };
