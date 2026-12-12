// Shared scoring for the site's build-time search index (/search-index.json).
// Used by functions/.well-known/search.js (Search for Agents) and by the MCP
// server's search tool (cloudflare/mcp.js), so both rank pages the same way.

export const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'is', 'what', 'how', 'with', 'on', 'vs', 'best']);

export function tokens(s) {
  return String(s || '')
    .toLowerCase()
    .split(/[^a-z0-9.+-]+/)
    .filter((t) => t && !STOP.has(t));
}

export function score(item, qTokens, qPhrase) {
  const title = String(item.title || '').toLowerCase();
  const hay = `${title} ${String(item.excerpt || '').toLowerCase()} ${String(item.terms || '').toLowerCase()}`;
  let s = 0;
  if (qPhrase && title.includes(qPhrase)) s += 12;
  if (qPhrase && hay.includes(qPhrase)) s += 4;
  for (const t of qTokens) {
    if (title.split(/[^a-z0-9.+-]+/).includes(t)) s += 5;
    else if (title.includes(t)) s += 3;
    if (hay.includes(t)) s += 1;
  }
  return s;
}

/** Rank index items for a query; optional `type` keeps one content type (case-insensitive). */
export function searchIndex(index, q, { limit = 10, type } = {}) {
  const qTokens = tokens(q);
  const qPhrase = String(q || '').trim().toLowerCase();
  const want = type ? String(type).toLowerCase() : null;
  return index
    .filter((item) => !want || String(item.type || '').toLowerCase() === want)
    .map((item) => ({ item, s: score(item, qTokens, qPhrase) }))
    .filter((h) => h.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit);
}
