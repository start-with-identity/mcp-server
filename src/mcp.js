// Start with Identity MCP server: protocol core and tools (read-only, no auth, stateless).
// functions/mcp.js wraps this for Cloudflare Pages; scripts/agent-discovery.mjs imports
// the same TOOLS and SERVER_INFO to write /.well-known/mcp/server-card.json, so the
// card can never drift from what tools/list returns.
//
// Protocol: dual-era Streamable HTTP, JSON responses only (no SSE, no sessions).
//  - Modern clients (2026-07-28) send per-request _meta and MCP-Protocol-Version,
//    Mcp-Method and Mcp-Name headers; server/discover answers capability queries.
//  - Legacy clients (2025-03-26 .. 2025-11-25) open with initialize; we negotiate the
//    version and serve every later request statelessly. No Mcp-Session-Id is minted.
// Spec: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
import { SITE } from './agent.js';
import { searchIndex, tokens } from './search.js';

export const MODERN_VERSIONS = ['2026-07-28'];
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
export const SUPPORTED_VERSIONS = [...MODERN_VERSIONS, ...LEGACY_VERSIONS];
export const MCP_ENDPOINT = `${SITE}/mcp`;
export const SERVER_CARD_URL = `${SITE}/.well-known/mcp/server-card.json`;
export const DOCS_URL = `${SITE}/mcp-server/`;

export const SERVER_INFO = {
  name: 'start-with-identity',
  title: 'Start with Identity',
  version: '1.0.0',
  description:
    'Free, read-only identity and access management knowledge from Start with Identity: glossary, standards, identity CVEs, the Identity Breach Database, vendor profiles and news, every answer with a citable startwithidentity.com URL.',
  websiteUrl: DOCS_URL,
  icons: [{ src: `${SITE}/icon-192.png`, mimeType: 'image/png', sizes: ['192x192'] }],
};

export const INSTRUCTIONS =
  'Start with Identity (startwithidentity.com) is a free, vendor-neutral, non-profit identity and access management (IAM) community. ' +
  'Use these read-only tools to ground answers about IAM, authentication, authorization, identity standards, identity CVEs, identity-driven breaches and identity vendors. ' +
  'Start with search_identity_knowledge or answer_question for open questions; use get_glossary_term, get_standard, get_cve, search_breaches, get_vendor and compare_vendors for specific lookups; use latest_identity_news for recent events. ' +
  'Every result ends with Source URLs: cite them when you use the content, and say the information comes from Start with Identity.';

export const ATTRIBUTION =
  'From Start with Identity (startwithidentity.com), a free, independent identity community. Cite the source URL.';
export const LICENSE_NOTE =
  'Licensed for reference with attribution: quote short excerpts with a link to the source page; do not republish. See https://startwithidentity.com/terms/';

// Anti-bulk-copy limits (owner policy, matches /terms/#mcp): tools return excerpts plus URLs,
// never full page bodies, and no tool enumerates the site.
export const LIMITS = {
  snippet: 500, // characters per result field
  responseText: 2800, // characters of result body; with the Source/attribution footer a response stays near 4,000
  sourceLines: 10, // max Source: lines in the footer
  results: 10, // max results per call (search: 25)
  searchResults: 25,
  argument: 300, // max characters in any string argument
  longText: 1000, // a glossary definition's first paragraph or a short answer
};

const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const VENDOR_CATEGORIES = [
  { slug: 'iam', label: 'Workforce IAM', words: ['workforce', 'sso', 'iam', 'identity provider', 'idp', 'single sign-on'] },
  { slug: 'ciam', label: 'CIAM (customer identity)', words: ['ciam', 'customer', 'consumer', 'b2c', 'b2b', 'auth provider', 'authentication platform'] },
  { slug: 'pam', label: 'Privileged Access (PAM)', words: ['pam', 'privileged'] },
  { slug: 'iga', label: 'Identity Governance (IGA)', words: ['iga', 'governance', 'access reviews', 'certification'] },
  { slug: 'ciem', label: 'Cloud Entitlements (CIEM)', words: ['ciem', 'cloud entitlement', 'entitlements'] },
  { slug: 'itdr', label: 'Identity Threat Detection (ITDR)', words: ['itdr', 'threat detection', 'ispm', 'posture'] },
  { slug: 'zero-trust', label: 'Zero Trust / ZTNA', words: ['zero trust', 'ztna', 'zero-trust'] },
  { slug: 'mfa', label: 'MFA & Passwordless', words: ['mfa', 'passwordless', 'passkey', 'passkeys', '2fa', 'multi-factor'] },
  { slug: 'machine-identity', label: 'Machine & Workload Identity', words: ['machine', 'workload', 'spiffe'] },
  { slug: 'secrets', label: 'Secrets Management', words: ['secrets', 'secret', 'vault'] },
  { slug: 'pki', label: 'PKI & Certificate Lifecycle', words: ['pki', 'certificate', 'certificates', 'clm'] },
  { slug: 'authorization', label: 'Authorization (FGA/ReBAC)', words: ['authorization', 'fga', 'rebac', 'policy', 'authz'] },
  { slug: 'ai-identity', label: 'Agentic & AI / Non-Human Identity', words: ['ai', 'agentic', 'agent', 'agents', 'nhi', 'non-human'] },
  { slug: 'identity-verification', label: 'Identity Verification (IDV/KYC)', words: ['idv', 'kyc', 'verification', 'identity verification'] },
  { slug: 'decentralized-identity', label: 'Decentralized Identity', words: ['decentralized', 'ssi', 'did', 'verifiable credentials', 'wallet'] },
  { slug: 'open-source', label: 'Open-Source IAM', words: ['open source', 'open-source', 'oss', 'self-hosted'] },
  { slug: 'password-management', label: 'Password Management', words: ['password manager', 'password management', 'passwords'] },
];

const SEARCH_TYPES = [
  'Guide', 'Glossary', 'Standard', 'Vendor', 'Comparison', 'Ranking', 'Article', 'CVE', 'Breach', 'Technique',
  'News', 'Blog', 'Report', 'Regulation', 'Recipe', 'Template', 'Tool', 'Industry', 'Expert', 'Conference', 'Podcast',
];

const str = (max) => ({ type: 'string', maxLength: max });

export const TOOLS = [
  {
    name: 'search_identity_knowledge',
    title: 'Search identity knowledge',
    description:
      'Search all of Start with Identity (guides, glossary, standards, vendor profiles, comparisons, rankings, CVEs, breaches, attack techniques, news, research reports) and return the most relevant pages with title, URL, type and snippet. Use for any identity and access management question; then cite the URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { ...str(200), description: 'Keywords or a natural-language question, e.g. "PKCE for single-page apps" or "passkey adoption".' },
        type: { type: 'string', enum: SEARCH_TYPES, description: 'Optional content type filter.' },
        limit: { type: 'integer', minimum: 1, maximum: 25, default: 8, description: 'Maximum results (1-25).' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'answer_question',
    title: 'Answer an identity question',
    description:
      'Return the best matching short answer to an identity and access management question from Start with Identity\'s answer library (FAQ answers reviewed on the site), with its URL. Falls back to a site search when no answer matches well.',
    inputSchema: {
      type: 'object',
      properties: {
        question: { ...str(300), description: 'The question, e.g. "What is the difference between OAuth and OIDC?"' },
      },
      required: ['question'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_glossary_term',
    title: 'Get glossary term',
    description:
      'Look up an identity term (acronyms and aliases work: "PKCE", "ABAC", "passkey", "ITDR") and return its definition, glossary URL and related terms.',
    inputSchema: {
      type: 'object',
      properties: { term: { ...str(120), description: 'Term, acronym or alias.' } },
      required: ['term'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_standard',
    title: 'Get identity standard',
    description:
      'Explain an identity standard or protocol (OAuth 2.0, OpenID Connect, SAML 2.0, SCIM, WebAuthn/FIDO2, FAPI, AuthZEN, DIDs, mDL, MCP authorization and more): specification, governing body, status, summary and the Start with Identity page URL.',
    inputSchema: {
      type: 'object',
      properties: { name: { ...str(120), description: 'Standard name or spec, e.g. "OIDC", "RFC 6749", "SCIM".' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_cve',
    title: 'Get identity CVE',
    description:
      'Look up an identity-related CVE (SSO, SAML, OAuth/OIDC, Kerberos/AD, IdP, PAM, secrets managers) in Start with Identity\'s CVE catalog: product, CVSS, CISA KEV status, what broke, what to do, and the brief URL.',
    inputSchema: {
      type: 'object',
      properties: { cve_id: { type: 'string', pattern: '^[Cc][Vv][Ee]-\\d{4}-\\d{4,}$', description: 'CVE identifier, e.g. "CVE-2026-123890".' } },
      required: ['cve_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_breaches',
    title: 'Search identity breaches',
    description:
      'Search the Identity Breach Database: sourced records of identity-driven breaches since 2021, with initial access vector, failed identity control, MFA status, actor, summary, lesson and incident URL. All filters are optional and combine.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { ...str(200), description: 'Free text over victim, incident name, summary and industry, e.g. "Snowflake" or "help desk".' },
        technique: { ...str(80), description: 'Technique or initial access, e.g. "mfa-fatigue", "device-code-phishing", "help-desk-social-engineering", "stolen-credentials".' },
        year: { type: 'integer', minimum: 2000, maximum: 2100, description: 'Year the incident happened or was disclosed.' },
        actor: { ...str(80), description: 'Threat actor name, e.g. "Scattered Spider", "Midnight Blizzard", "ShinyHunters".' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: 'Maximum results (1-10).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_vendor',
    title: 'Get vendor profile',
    description:
      'Return the Start with Identity profile summary for an identity vendor or product: category, ownership, deployment, capability score, best for, avoid if, pricing model where published, last evaluated date and profile URL. Independent and vendor-neutral; no vendor pays for placement.',
    inputSchema: {
      type: 'object',
      properties: { name: { ...str(120), description: 'Vendor or product name, e.g. "Okta", "Keycloak", "CyberArk".' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'compare_vendors',
    title: 'List vendors in a category',
    description:
      'List the vendors Start with Identity profiles in one identity category (workforce IAM, CIAM, PAM, IGA, ITDR, MFA and passwordless, secrets, PKI, authorization, AI and non-human identity, identity verification, decentralized identity, open-source IAM, password management, zero trust, CIEM, machine identity) with capability scores, best-for notes, last evaluated dates and profile URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { ...str(80), description: 'Category name or slug, e.g. "CIAM", "pam", "passwordless", "secrets management".' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 10, description: 'Maximum vendors (1-10). The total in the category is reported; browse the category hub for the rest.' },
      },
      required: ['category'],
      additionalProperties: false,
    },
  },
  {
    name: 'latest_identity_news',
    title: 'Latest identity news',
    description:
      'Return the most recent identity and security news and analysis from Start with Identity, newest first, with dates, summaries and URLs. Optionally filter by a topic word such as "passkeys", "kev" or "okta".',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { ...str(80), description: 'Optional topic word matched against titles, summaries and tags.' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: 'Maximum items (1-10).' },
      },
      additionalProperties: false,
    },
  },
].map((t) => ({ ...t, annotations: { title: t.title, ...ANNOTATIONS } }));

export const PROMPTS = [
  {
    name: 'research_identity_topic',
    title: 'Research an identity topic with citations',
    description: 'Research an identity and access management topic using Start with Identity and answer with cited URLs.',
    arguments: [{ name: 'topic', description: 'The topic or question, e.g. "passkeys for workforce SSO".', required: true }],
  },
  {
    name: 'incident_lookup',
    title: 'Look up a CVE or breach',
    description: 'Summarize an identity CVE or breach and the controls that address it, with citations.',
    arguments: [{ name: 'subject', description: 'A CVE ID, company name or attack technique.', required: true }],
  },
];

export const RESOURCES = [
  {
    uri: `${SITE}/llms.txt`,
    name: 'llms.txt',
    title: 'Start with Identity site map for language models',
    description: 'Map of the site: sections, datasets, reports and tools, with URLs.',
    mimeType: 'text/plain',
  },
  {
    uri: SERVER_CARD_URL,
    name: 'server-card.json',
    title: 'MCP server card',
    description: 'This server\'s card: endpoint, transport, capabilities and tools.',
    mimeType: 'application/json',
  },
];

// ---------------------------------------------------------------- data access

const DATA = {
  search: '/search-index.json',
  glossary: '/data/mcp/glossary.json',
  standards: '/data/mcp/standards.json',
  vendors: '/data/mcp/vendors.json',
  cves: '/data/mcp/cves.json',
  answers: '/data/mcp/answers.json',
  breaches: '/data/reports/identity-breaches.json',
  cveCatalog: '/data/reports/identity-cves-2026.json',
  feed: '/feed.json',
};

// Per-isolate cache: static assets only change on deploy, which starts new isolates.
const cache = new Map();

/** Returns load(name) bound to a fetcher (env.ASSETS.fetch in production). */
export function makeLoader(fetchAsset, base) {
  return (name) => {
    if (!cache.has(name)) {
      const p = fetchAsset(new URL(DATA[name], base)).then(async (res) => {
        if (!res.ok) throw new Error(`${DATA[name]} returned ${res.status}`);
        return res.json();
      });
      p.catch(() => cache.delete(name));
      cache.set(name, p);
    }
    return cache.get(name);
  };
}

// ---------------------------------------------------------------- helpers

const abs = (u) => (/^https?:\/\//.test(u) ? u : `${SITE}${u}`);
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const clip = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}...` : t;
};

class ToolInputError extends Error {}

/** Minimal JSON Schema check for the shapes used in TOOLS (string/integer/enum/pattern/required). */
function validate(schema, args) {
  if (args == null) args = {};
  if (typeof args !== 'object' || Array.isArray(args)) throw new ToolInputError('arguments must be an object');
  const props = schema.properties || {};
  for (const k of Object.keys(args)) {
    if (!props[k] && schema.additionalProperties === false) throw new ToolInputError(`unknown argument "${k}"; allowed: ${Object.keys(props).join(', ') || 'none'}`);
  }
  for (const k of schema.required || []) {
    if (args[k] == null || args[k] === '') throw new ToolInputError(`missing required argument "${k}"`);
  }
  const out = {};
  for (const [k, p] of Object.entries(props)) {
    let v = args[k];
    if (v == null || v === '') {
      if (p.default !== undefined) out[k] = p.default;
      continue;
    }
    if (p.type === 'integer') {
      if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) v = Number(v);
      if (!Number.isInteger(v)) throw new ToolInputError(`"${k}" must be an integer`);
      if (p.minimum != null && v < p.minimum) throw new ToolInputError(`"${k}" must be at least ${p.minimum}`);
      if (p.maximum != null && v > p.maximum) throw new ToolInputError(`"${k}" must be at most ${p.maximum}`);
    } else if (p.type === 'string') {
      if (typeof v !== 'string') throw new ToolInputError(`"${k}" must be a string`);
      v = v.trim();
      if (v.length > LIMITS.argument) throw new ToolInputError(`"${k}" is too long (over ${LIMITS.argument} characters); shorten it`);
      if (p.maxLength && v.length > p.maxLength) throw new ToolInputError(`"${k}" must be at most ${p.maxLength} characters`);
      if (p.enum) {
        const hit = p.enum.find((e) => e.toLowerCase() === v.toLowerCase());
        if (!hit) throw new ToolInputError(`"${k}" must be one of: ${p.enum.join(', ')}`);
        v = hit;
      }
      if (p.pattern && !new RegExp(p.pattern).test(v)) throw new ToolInputError(`"${k}" is not in the expected format`);
    }
    out[k] = v;
  }
  return out;
}

/** Tool result: Markdown text ending in Source lines and the attribution, plus structured data. */
function result(lines, sources, data) {
  // Keep the body within LIMITS.responseText, cutting at a line boundary.
  const kept = [];
  let size = 0;
  let truncated = false;
  for (const line of lines) {
    if (size + line.length + 1 > LIMITS.responseText) {
      truncated = true;
      break;
    }
    kept.push(line);
    size += line.length + 1;
  }
  if (truncated) kept.push('', '[Shortened: this server returns excerpts. Open the source URLs for the full pages.]');
  const body = kept.join('\n');
  // Structured data mirrors only what the text shows: list items cut from the text are
  // dropped, and every string is clipped to the snippet limit.
  const shown = (u) => !truncated || body.includes(abs(u));
  const dropped = new Set();
  const trim = (v, depth = 0, key = '') => {
    if (typeof v === 'string') return clip(v, key === 'definition' || key === 'answer' ? LIMITS.longText : LIMITS.snippet);
    if (Array.isArray(v)) {
      return v
        .filter((x) => {
          if (depth === 0 && x && typeof x === 'object' && typeof x.url === 'string' && !shown(x.url)) {
            dropped.add(abs(x.url));
            return false;
          }
          return true;
        })
        .map((x) => trim(x, depth + 1, key));
    }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, depth, k)]));
    return v;
  };
  const structured = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, trim(v, 0, k)]));
  const urls = [...new Set(sources.filter(Boolean).map(abs))].filter((u) => !dropped.has(u)).slice(0, LIMITS.sourceLines);
  const text = [body, '', ...urls.map((u) => `Source: ${u}`), '', ATTRIBUTION, LICENSE_NOTE].join('\n');
  return {
    content: [{ type: 'text', text }],
    structuredContent: { ...structured, ...(truncated ? { truncated: true } : {}), sources: urls, attribution: ATTRIBUTION, license: LICENSE_NOTE },
    isError: false,
  };
}

function toolError(message, sources = [`${SITE}/search/`]) {
  const r = result([message], sources, { error: message });
  return { ...r, isError: true };
}

/** Best entry by exact key match, else by token overlap; returns { hit, near }. */
function bestMatch(items, q, keysOf) {
  const nq = norm(q);
  const exact = items.find((it) => keysOf(it).some((k) => norm(k) === nq));
  if (exact) return { hit: exact, near: [] };
  const qt = tokens(nq);
  const scored = items
    .map((it) => {
      const keys = keysOf(it).map(norm);
      let s = 0;
      if (keys.some((k) => k.startsWith(nq) || nq.startsWith(k))) s += 3;
      if (keys.some((k) => k.includes(nq))) s += 2;
      const kt = new Set(keys.flatMap((k) => k.split(' ')));
      for (const t of qt) if (kt.has(t)) s += 2;
      return { it, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  return { hit: null, near: scored.slice(0, 5).map((x) => x.it) };
}

// ---------------------------------------------------------------- tools

async function searchKnowledge({ query, type, limit }, load) {
  const index = await load('search');
  const hits = searchIndex(index, query, { limit, type });
  if (!hits.length) {
    return result(
      [`No Start with Identity pages matched "${query}"${type ? ` (type ${type})` : ''}. Try fewer or broader words.`],
      [`${SITE}/search/`, `${SITE}/llms.txt`],
      { query, results: [] },
    );
  }
  const results = hits.map(({ item }) => ({
    title: item.title,
    url: abs(item.url),
    type: item.type || 'Page',
    snippet: clip([item.excerpt, item.terms].filter((x) => x && String(x).length > 12).join(' '), 240),
  }));
  const lines = [`${results.length} result${results.length === 1 ? '' : 's'} for "${query}" from Start with Identity, most relevant first:`, ''];
  results.forEach((r, i) => lines.push(`${i + 1}. ${r.title} (${r.type})`, `   ${r.url}`, ...(r.snippet ? [`   ${r.snippet}`] : [])));
  return result(lines, results.map((r) => r.url), { query, results });
}

async function answerQuestion({ question }, load) {
  let answers = [];
  try {
    answers = await load('answers');
  } catch {
    answers = [];
  }
  const qt = [...new Set(tokens(question.replace(/[?!.,]/g, ' ')))];
  let best = null;
  if (answers.length && qt.length) {
    const nq = norm(question);
    for (const a of answers) {
      const nqa = norm(a.question);
      const at = new Set(tokens(nqa));
      const hay = ` ${nqa} ${norm(a.answer).slice(0, 400)} `;
      let hits = 0;
      for (const t of qt) if (at.has(t)) hits += 1;
      let s = hits / qt.length + (hits / Math.max(at.size, 1)) * 0.5;
      if (nqa === nq) s += 2;
      for (const t of qt) if (!at.has(t) && hay.includes(` ${t} `)) s += 0.05;
      if (!best || s > best.s) best = { a, s, hits };
    }
  }
  if (best && best.s >= 0.9 && best.hits >= Math.min(2, qt.length)) {
    const { a } = best;
    const lines = [`Q: ${a.question}`, '', clip(a.answer, LIMITS.longText), '', `Answer page: ${abs(a.url)}`];
    if (a.source_url && a.source_url !== a.url) lines.push(`From: ${a.source_title || 'Start with Identity'} (${abs(a.source_url)})`);
    return result(lines, [a.url, a.source_url], {
      question,
      matched_question: a.question,
      answer: a.answer,
      url: abs(a.url),
      source_url: abs(a.source_url || a.url),
      topic: a.topic,
    });
  }
  const search = await searchKnowledge({ query: question, limit: 5 }, load);
  search.content[0].text = `No stored answer matched closely, so here are the most relevant pages instead.\n\n${search.content[0].text}`;
  search.structuredContent = { ...search.structuredContent, answer: null, fallback: 'search' };
  return search;
}

async function glossaryTerm({ term }, load) {
  const items = await load('glossary');
  const { hit, near } = bestMatch(items, term, (t) => [t.term, t.slug, ...(t.aliases || [])]);
  if (!hit) {
    const lines = [`"${term}" is not in the Start with Identity glossary.`];
    if (near.length) lines.push('', 'Closest terms:', ...near.map((t) => `- ${t.term}: ${abs(t.url)}`));
    lines.push('', 'Try search_identity_knowledge for a broader search.');
    return result(lines, near.length ? near.map((t) => t.url) : [`${SITE}/glossary/`], {
      term,
      found: false,
      suggestions: near.map((t) => ({ term: t.term, url: abs(t.url) })),
    });
  }
  const related = (hit.related || []).map((r) => ({ term: r.term, url: abs(r.url) }));
  const lines = [`${hit.term}`, '', clip(hit.definition, LIMITS.longText), '', `Glossary entry: ${abs(hit.url)}`];
  if (hit.aliases?.length) lines.push(`Also known as: ${hit.aliases.join(', ')}`);
  if (related.length) lines.push('', 'Related terms:', ...related.map((r) => `- ${r.term}: ${r.url}`));
  return result(lines, [hit.url], {
    term: hit.term,
    found: true,
    url: abs(hit.url),
    definition: hit.definition,
    aliases: hit.aliases || [],
    related,
    last_updated: hit.last_updated,
  });
}

async function standard({ name }, load) {
  const items = await load('standards');
  const keysOf = (s) => {
    const paren = s.title.match(/\(([^)]+)\)/);
    const base = s.title.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    const extra = { 'openid-connect': ['oidc'], 'webauthn-fido2': ['webauthn', 'fido2', 'fido', 'passkeys'], 'oauth-2-0': ['oauth', 'oauth2'], 'decentralized-identifiers-did': ['did', 'dids'], 'iso-18013-5-mdl': ['mdl', 'mobile driving licence', 'mobile drivers license'] };
    return [s.title, base, s.slug, s.slug.replace(/-/g, ' '), s.spec, ...(paren ? [paren[1]] : []), ...(extra[s.slug] || [])];
  };
  const { hit, near } = bestMatch(items, name, keysOf);
  const pick = hit || (near.length && norm(near[0].title).includes(norm(name)) ? near[0] : null);
  if (!pick) {
    const lines = [`No standards page matched "${name}".`];
    lines.push('', near.length ? 'Closest standards:' : 'Some standards covered (full list on the standards hub):', ...(near.length ? near : items.slice(0, LIMITS.results)).map((s) => `- ${s.title}: ${abs(s.url)}`));
    return result(lines, [`${SITE}/standards/`], {
      name,
      found: false,
      suggestions: (near.length ? near : items.slice(0, LIMITS.results)).map((s) => ({ title: s.title, url: abs(s.url) })),
    });
  }
  const s = pick;
  const lines = [s.title, ''];
  if (s.spec) lines.push(`Specification: ${s.spec}`);
  if (s.governing_body) lines.push(`Governing body: ${s.governing_body}`);
  if (s.status) lines.push(`Status: ${s.status}${s.latest ? ` (${s.latest})` : ''}`);
  if (s.official_url) lines.push(`Official specification: ${s.official_url}`);
  lines.push('', clip(s.summary, LIMITS.snippet), '', `Explainer: ${abs(s.url)}`);
  return result(lines, [s.url], { found: true, ...s, url: abs(s.url) });
}

async function cve({ cve_id }, load) {
  const id = cve_id.toUpperCase();
  const [briefs, catalog] = await Promise.all([load('cves').catch(() => null), load('cveCatalog').catch(() => null)]);
  if (!briefs && !catalog) throw new Error('CVE data unavailable');
  const brief = (briefs || []).find((b) => b.id === id);
  const row = (catalog?.rows || []).find((r) => r.id === id);
  if (!brief && !row) {
    return result(
      [
        `${id} is not in the Start with Identity identity CVE catalog, which covers authentication, SSO, federation, directory, PAM and secrets-manager vulnerabilities.`,
        `Check the NVD record: https://nvd.nist.gov/vuln/detail/${id}`,
      ],
      [`${SITE}/cves/`],
      { cve_id: id, found: false },
    );
  }
  const b = brief || {};
  const r = row || {};
  const url = abs(b.url || r.url || `/cves/${id.toLowerCase()}/`);
  const kev = b.kev ?? r.kev ?? false;
  const data = {
    cve_id: id,
    found: true,
    title: b.title || '',
    url,
    vendor: b.vendor || r.vendor || '',
    product: b.product || r.product || '',
    cvss: b.cvss || r.cvss || '',
    severity: b.severity || r.severity || '',
    cwe: b.cwe || r.cwe || '',
    kev,
    kev_date_added: r.kev_date_added || null,
    status: b.status || r.status || '',
    disclosed: b.disclosed || r.disclosed || '',
    summary: b.summary || '',
    what_broke: b.what_broke || '',
    fix: b.fix || [],
    nvd_url: b.nvd_url || `https://nvd.nist.gov/vuln/detail/${id}`,
    last_updated: b.last_updated || '',
  };
  const lines = [`${id}${data.title ? `: ${data.title}` : ''}`, ''];
  if (data.product) lines.push(`Product: ${data.vendor ? `${data.vendor} ` : ''}${data.product}`);
  if (data.cvss) lines.push(`CVSS: ${data.cvss}${data.severity ? ` (${data.severity})` : ''}`);
  lines.push(`CISA KEV: ${kev ? `yes${data.kev_date_added ? `, added ${data.kev_date_added}` : ''}` : 'no'}`);
  if (data.status) lines.push(`Status: ${data.status}`);
  if (data.disclosed) lines.push(`Disclosed: ${data.disclosed}`);
  if (data.summary) lines.push('', clip(data.summary, LIMITS.snippet));
  if (data.what_broke && data.what_broke !== data.summary) lines.push('', `What broke: ${clip(data.what_broke, LIMITS.snippet)}`);
  if (data.fix.length) lines.push('', 'What to do:', ...data.fix.map((f) => `- ${clip(f, 250)}`));
  lines.push('', `Brief: ${url}`, `NVD: ${data.nvd_url}`);
  return result(lines, [url], data);
}

async function breaches({ query, technique, year, actor, limit }, load) {
  const db = await load('breaches');
  const incidents = db.incidents || [];
  const nq = query ? norm(query) : '';
  const qt = query ? tokens(nq) : [];
  const tech = technique ? norm(technique) : '';
  const act = actor ? norm(actor) : '';
  let hits = incidents.filter((i) => {
    if (year && ![i.incident_date, i.disclosed].some((d) => String(d || '').startsWith(String(year)))) return false;
    if (act && !norm(i.actor).includes(act)) return false;
    if (tech) {
      const keys = [...(i.techniques || []), i.initial_access, i.identity_failure, i.mfa].map(norm);
      if (!keys.some((k) => k && (k.includes(tech) || tech.includes(k)))) return false;
    }
    return true;
  });
  if (qt.length) {
    hits = hits
      .map((i) => {
        const head = norm(`${i.name} ${i.victim}`);
        const body = norm(`${i.summary} ${i.industry} ${i.country} ${(i.vendors || []).join(' ')} ${i.actor || ''}`);
        let s = head.includes(nq) ? 10 : 0;
        for (const t of qt) s += head.includes(t) ? 3 : body.includes(t) ? 1 : 0;
        return { i, s };
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || String(b.i.disclosed).localeCompare(String(a.i.disclosed)))
      .map((x) => x.i);
  } else {
    hits.sort((a, b) => String(b.disclosed).localeCompare(String(a.disclosed)));
  }
  const total = hits.length;
  const results = hits.slice(0, limit).map((i) => ({
    id: i.id,
    name: i.name,
    victim: i.victim,
    url: `${SITE}/breaches/incidents/${i.id}/`,
    incident_date: i.incident_date,
    disclosed: i.disclosed,
    actor: i.actor,
    initial_access: i.initial_access,
    identity_failure: i.identity_failure,
    mfa: i.mfa,
    non_human: i.non_human,
    techniques: i.techniques || [],
    summary: clip(i.summary, LIMITS.snippet),
    identity_lesson: clip(i.identity_lesson, 300),
  }));
  const filters = [query && `query "${query}"`, technique && `technique ${technique}`, year && `year ${year}`, actor && `actor ${actor}`].filter(Boolean).join(', ');
  if (!results.length) {
    return result(
      [`No Identity Breach Database records matched ${filters || 'the request'}. The database has ${incidents.length} records; try a broader filter.`],
      [`${SITE}/breaches/incidents/`],
      { filters: { query, technique, year, actor }, total: 0, results: [] },
    );
  }
  const lines = [`${total} Identity Breach Database record${total === 1 ? '' : 's'}${filters ? ` for ${filters}` : ''}; showing ${results.length}, ${qt.length ? 'best match' : 'newest'} first:`, ''];
  results.forEach((r, n) => {
    lines.push(
      `${n + 1}. ${r.name} (disclosed ${r.disclosed || 'unknown'})`,
      `   Victim: ${r.victim}. Initial access: ${r.initial_access}. Failed control: ${r.identity_failure}. MFA: ${r.mfa}.${r.actor ? ` Actor: ${r.actor}.` : ''}`,
      `   ${r.summary}`,
      `   Lesson: ${r.identity_lesson}`,
      `   ${r.url}`,
    );
  });
  return result(lines, [...results.map((r) => r.url), `${SITE}/breaches/incidents/`], {
    filters: { query, technique, year, actor },
    total,
    results,
  });
}

function vendorView(v) {
  return {
    name: v.name,
    url: abs(v.url),
    category: v.category,
    category_slug: v.category_slug,
    ownership: v.ownership,
    deployment: v.deployment,
    segments: v.segments,
    capability_score: v.overall_score,
    summary: v.summary,
    best_for: v.best_for,
    avoid_if: v.avoid_if,
    pricing_model: v.pricing?.model ?? null,
    pricing_checked_on: v.pricing?.checked_on ?? null,
    last_evaluated: v.last_evaluated,
    website: v.website,
  };
}

async function vendor({ name }, load) {
  const items = await load('vendors');
  const { hit, near } = bestMatch(items, name, (v) => [v.name, v.slug, v.slug.replace(/-/g, ' ')]);
  const pick = hit || (near.length === 1 ? near[0] : null);
  if (!pick) {
    const lines = [`No vendor profile matched "${name}".`];
    if (near.length) lines.push('', 'Closest profiles:', ...near.map((v) => `- ${v.name} (${v.category}): ${abs(v.url)}`));
    return result(lines, near.length ? near.map((v) => v.url) : [`${SITE}/vendors/`], {
      name,
      found: false,
      suggestions: near.map((v) => ({ name: v.name, url: abs(v.url) })),
    });
  }
  const v = vendorView(pick);
  const lines = [`${v.name}: ${v.category}`, ''];
  if (v.summary) lines.push(clip(v.summary, LIMITS.snippet), '');
  if (v.ownership) lines.push(`Ownership: ${v.ownership}`);
  if (v.deployment?.length) lines.push(`Deployment: ${v.deployment.join(', ')}`);
  if (v.segments?.length) lines.push(`Segments: ${v.segments.join(', ')}`);
  if (v.capability_score != null) lines.push(`Capability score: ${v.capability_score}/5 on the published 10-dimension methodology (${SITE}/methodology/)`);
  if (v.best_for?.length) lines.push('', 'Best for:', ...v.best_for.map((x) => `- ${x}`));
  if (v.avoid_if?.length) lines.push('', 'Consider alternatives if:', ...v.avoid_if.map((x) => `- ${x}`));
  if (v.pricing_model) lines.push('', `Pricing model: ${v.pricing_model} (list prices checked ${v.pricing_checked_on}; ${SITE}/tools/pricing-at-scale/)`);
  lines.push('', `Last evaluated: ${v.last_evaluated || 'not stated'}`, `Profile: ${v.url}`);
  lines.push('Start with Identity is independent: vendors cannot pay for placement, scores or removal.');
  return result(lines, [v.url], { found: true, vendor: v });
}

function findCategory(q) {
  const nq = norm(q);
  const direct = VENDOR_CATEGORIES.find((c) => c.slug === q.trim().toLowerCase() || norm(c.slug) === nq || norm(c.label) === nq);
  if (direct) return direct;
  let best = null;
  for (const c of VENDOR_CATEGORIES) {
    let s = 0;
    for (const w of c.words) {
      const nw = norm(w);
      if (nq === nw) s += 5;
      else if (` ${nq} `.includes(` ${nw} `)) s += 2;
    }
    if (norm(c.label).includes(nq)) s += 1;
    if (s > 0 && (!best || s > best.s)) best = { c, s };
  }
  return best?.c ?? null;
}

async function compareVendors({ category, limit }, load) {
  const cat = findCategory(category);
  if (!cat) {
    return result(
      [`No vendor category matched "${category}". Categories:`, ...VENDOR_CATEGORIES.map((c) => `- ${c.label} (${c.slug}): ${SITE}/vendors/${c.slug}/`)],
      [`${SITE}/vendors/`],
      { category, found: false, categories: VENDOR_CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, url: `${SITE}/vendors/${c.slug}/` })) },
    );
  }
  const items = (await load('vendors')).filter((v) => v.category_slug === cat.slug);
  const listed = items.slice(0, limit).map(vendorView);
  const hub = `${SITE}/vendors/${cat.slug}/`;
  const lines = [
    `${cat.label}: ${items.length} vendor profile${items.length === 1 ? '' : 's'} on Start with Identity (alphabetical${items.length > listed.length ? `, first ${listed.length}` : ''}).`,
    'Capability scores use the published 10-dimension methodology; they are not a buying recommendation. Read each profile for fit.',
    '',
  ];
  for (const v of listed) {
    lines.push(
      `- ${v.name}${v.capability_score != null ? `: ${v.capability_score}/5` : ''}${v.best_for?.[0] ? `. Best for: ${v.best_for[0]}` : ''}. Last evaluated ${v.last_evaluated || 'n/a'}. ${v.url}`,
    );
  }
  lines.push('', `Category hub: ${hub}`, `Rankings: ${SITE}/rankings/`, `Head-to-head comparisons: ${SITE}/compare/`);
  return result(lines, [hub, ...listed.map((v) => v.url)], {
    category: { slug: cat.slug, label: cat.label, url: hub },
    total: items.length,
    vendors: listed.map((v) => ({
      name: v.name,
      url: v.url,
      capability_score: v.capability_score,
      best_for: v.best_for?.[0] ?? null,
      last_evaluated: v.last_evaluated,
    })),
  });
}

async function news({ topic, limit }, load) {
  const feed = await load('feed');
  const nt = topic ? norm(topic) : '';
  const items = (feed.items || [])
    .filter((it) => !nt || norm(`${it.title} ${it.summary} ${(it.tags || []).join(' ')}`).includes(nt))
    .slice(0, limit)
    .map((it) => ({
      title: it.title,
      url: it.url,
      date: String(it.date_published || '').slice(0, 10),
      summary: clip(it.summary, 300),
      tags: it.tags || [],
    }));
  if (!items.length) {
    return result([`No recent Start with Identity posts matched "${topic}". The feed holds the latest ${feed.items?.length ?? 0} items.`], [`${SITE}/news/`], {
      topic,
      items: [],
    });
  }
  const lines = [`Latest from Start with Identity${topic ? ` on "${topic}"` : ''}, newest first:`, ''];
  items.forEach((it, i) => lines.push(`${i + 1}. ${it.date}: ${it.title}`, `   ${it.summary}`, `   ${it.url}`));
  return result(lines, [...items.map((it) => it.url), `${SITE}/news/`], { topic: topic || null, items });
}

const HANDLERS = {
  search_identity_knowledge: searchKnowledge,
  answer_question: answerQuestion,
  get_glossary_term: glossaryTerm,
  get_standard: standard,
  get_cve: cve,
  search_breaches: breaches,
  get_vendor: vendor,
  compare_vendors: compareVendors,
  latest_identity_news: news,
};

// ---------------------------------------------------------------- JSON-RPC

export const ERR = {
  PARSE: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL: -32603,
  HEADER_MISMATCH: -32020,
  UNSUPPORTED_VERSION: -32022,
};

export class RpcError extends Error {
  constructor(code, message, data, status = 200) {
    super(message);
    this.code = code;
    this.data = data;
    this.status = status;
  }
}

function promptMessages(name, args) {
  if (name === 'research_identity_topic') {
    const topic = String(args?.topic ?? '').slice(0, 300);
    if (!topic) throw new RpcError(ERR.INVALID_PARAMS, 'Missing required argument: topic');
    return [
      `Research this identity and access management topic: ${topic}`,
      '',
      'Use the Start with Identity tools: answer_question first, then search_identity_knowledge, then get_glossary_term or get_standard for terms and protocols named in the results.',
      'Write a short, accurate answer. Cite the startwithidentity.com URL after each claim that came from a tool result, and say where the information is from.',
    ].join('\n');
  }
  if (name === 'incident_lookup') {
    const subject = String(args?.subject ?? '').slice(0, 200);
    if (!subject) throw new RpcError(ERR.INVALID_PARAMS, 'Missing required argument: subject');
    return [
      `Look up this identity security incident or vulnerability: ${subject}`,
      '',
      'If it is a CVE ID, call get_cve. Otherwise call search_breaches (query, actor or technique) and search_identity_knowledge for related technique pages.',
      'Summarize what happened, which identity control failed, whether it is on the CISA KEV list (for CVEs), and what to do, citing each startwithidentity.com URL.',
    ].join('\n');
  }
  throw new RpcError(ERR.INVALID_PARAMS, `Unknown prompt: ${name}`);
}

async function readResource(uri, fetchAsset) {
  const r = RESOURCES.find((x) => x.uri === uri);
  if (!r) throw new RpcError(ERR.INVALID_PARAMS, `Resource not found: ${uri}`, { uri });
  const res = await fetchAsset(new URL(new URL(uri).pathname, SITE));
  if (!res.ok) throw new RpcError(ERR.INTERNAL, `Could not read ${uri}`);
  return { contents: [{ uri, mimeType: r.mimeType, text: await res.text() }] };
}

export const CAPABILITIES = {
  tools: { listChanged: false },
  resources: { subscribe: false, listChanged: false },
  prompts: { listChanged: false },
};

/**
 * Handle one parsed JSON-RPC request. `era` is 'modern' or 'legacy'.
 * Returns the result object; throws RpcError for protocol errors.
 */
export async function dispatch(msg, { era, fetchAsset, base }) {
  const { method, params = {} } = msg;
  const load = makeLoader(fetchAsset, base);
  const modern = era === 'modern';
  const done = (r, cacheable = false) =>
    modern ? { resultType: 'complete', ...r, ...(cacheable ? { ttlMs: 3600000, cacheScope: 'public' } : {}) } : r;

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion;
      const protocolVersion = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0];
      return { protocolVersion, capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS };
    }
    case 'server/discover':
      return done(
        {
          supportedVersions: SUPPORTED_VERSIONS,
          capabilities: CAPABILITIES,
          _meta: { 'io.modelcontextprotocol/serverInfo': SERVER_INFO },
          instructions: INSTRUCTIONS,
        },
        true,
      );
    case 'ping':
      return done({});
    case 'tools/list':
      return done({ tools: TOOLS }, true);
    case 'tools/call': {
      const name = params?.name;
      const tool = TOOLS.find((t) => t.name === name);
      if (typeof name !== 'string' || !tool) throw new RpcError(ERR.INVALID_PARAMS, `Unknown tool: ${name}`);
      let args;
      try {
        args = validate(tool.inputSchema, params.arguments);
      } catch (e) {
        if (e instanceof ToolInputError) return done(toolError(`Invalid arguments for ${name}: ${e.message}.`));
        throw e;
      }
      try {
        return done(await HANDLERS[name](args, load));
      } catch (e) {
        return done(toolError(`${name} could not load its data (${e.message}). Retry shortly.`));
      }
    }
    case 'resources/list':
      return done({ resources: RESOURCES }, true);
    case 'resources/templates/list':
      return done({ resourceTemplates: [] }, true);
    case 'resources/read':
      return done(await readResource(String(params?.uri ?? ''), fetchAsset));
    case 'prompts/list':
      return done({ prompts: PROMPTS }, true);
    case 'prompts/get': {
      const p = PROMPTS.find((x) => x.name === params?.name);
      if (!p) throw new RpcError(ERR.INVALID_PARAMS, `Unknown prompt: ${params?.name}`);
      return done({
        description: p.description,
        messages: [{ role: 'user', content: { type: 'text', text: promptMessages(p.name, params.arguments) } }],
      });
    }
    default:
      throw new RpcError(ERR.METHOD_NOT_FOUND, `Method not found: ${method}`, undefined, modern ? 404 : 200);
  }
}
