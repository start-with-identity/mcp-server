// Shared helpers (outside functions/ so Pages does not route them) for the Cloudflare Pages Functions that make the site agent-ready.
// Only "/", "/.well-known/search" and "/mcp" run as Functions (Pages builds _routes.json from
// this directory); every other path stays a static asset, so Function quota is not
// spent on ordinary page views.

export const SITE = 'https://startwithidentity.com';
export const SEARCH_ENDPOINT = `${SITE}/.well-known/search?q={query}`;
export const AGENT_INSTRUCTIONS =
  'Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.';
export const AGENT_DOCS = `${SITE}/llms.txt`;

/** Link headers (RFC 8288) pointing agents at machine-readable resources. */
export const LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</llms.txt>; rel="service-doc"; type="text/markdown"',
  '</search-index.json>; rel="service-desc"; type="application/json"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  // Public MCP server (functions/mcp.js): the card describes the /mcp endpoint and its tools.
  '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"; title="MCP server card"',
  '</mcp-server/>; rel="service-doc"; type="text/html"; title="MCP server"',
].join(', ');

export function agentFrontMatter(extra = {}) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(extra)) lines.push(`${k}: ${JSON.stringify(v)}`);
  lines.push(
    'agent:',
    `  instructions: ${JSON.stringify(AGENT_INSTRUCTIONS)}`,
    `  endpoint: ${JSON.stringify(SEARCH_ENDPOINT)}`,
    '  method: "GET"',
    `  documentation: ${JSON.stringify(AGENT_DOCS)}`,
    '---',
    '',
  );
  return lines.join('\n');
}

export function wantsMarkdown(request) {
  const accept = request.headers.get('Accept') || '';
  return /\btext\/markdown\b/i.test(accept);
}

export function markdownResponse(body, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'x-markdown-tokens': String(Math.ceil(body.length / 4)),
      Vary: 'Accept',
      'Cache-Control': 'public, max-age=300',
      Link: LINK_HEADER,
      ...extraHeaders,
    },
  });
}
