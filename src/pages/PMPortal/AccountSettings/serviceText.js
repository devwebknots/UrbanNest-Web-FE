// serviceText.js — short service descriptions. Single source: PM Services · Landlord Settings Services.
// Short descriptions are never cut off with "…" (user 2026-12-01): a long one is reduced to its opening phrase — up to the last
// sentence / comma / joining word that fits. The full text stays in the tooltip and in the details pop-up.
const BREAKS = /[.;:,](?=\s)|\s[–—-](?=\s)|\s(?=(?:with|for|and|through|by|from|using|including|across|while)\s)/gi;
export const BRIEF = { row: 105, photo: 140, card: 105 };   // characters: list row (3 lines) · selected photo · card (4 lines) — longer, user 2026-12-01
export function brief(text, max) {
  const full = String(text || '').replace(/\s+/g, ' ').trim();
  if (full.length <= max) return full;
  let end = 0;
  for (const m of full.matchAll(BREAKS)) { if (m.index <= max) end = m.index; }
  if (end < max * 0.55) end = full.lastIndexOf(' ', max);   // no usable break → whole words
  return full.slice(0, end > 0 ? end : max)
    .replace(/(?:[\s,;:–—-]|\s(?:and|or|of|the|a|an|to|in|on|with|for|by))+$/i, '');
}
