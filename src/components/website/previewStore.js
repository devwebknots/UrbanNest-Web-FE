// previewStore — hands the editor's CURRENT website (unsaved changes included) to the full-width preview tab.
// The editor writes { manifest, content, page, cards } to localStorage; the preview tab reads it and listens
// for the 'storage' event, so it follows every edit live while both tabs are open. Nothing is sent anywhere.

const key = (siteId) => `un-website-preview:${siteId}`;

export function savePreview(siteId, payload) {
  try { window.localStorage.setItem(key(siteId), JSON.stringify({ ...payload, savedAt: Date.now() })); } catch (e) { /* storage full / blocked: preview just won't update */ }
}

export function readPreview(siteId) {
  try { return JSON.parse(window.localStorage.getItem(key(siteId)) || 'null'); } catch (e) { return null; }
}

// Calls onChange(payload) whenever the editor writes a new version. Returns the unsubscribe function.
export function watchPreview(siteId, onChange) {
  const handler = (e) => { if (e.key === key(siteId)) onChange(readPreview(siteId)); };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export const previewPath = (portal, siteId) => (portal === 'landlord'
  ? `/landlord-portal/website/${siteId}/preview`
  : `/pm-portal/marketing/websites/${siteId}/preview`);
