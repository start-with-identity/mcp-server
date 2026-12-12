// Self-hosting entry point (Cloudflare Workers). The production server runs as a
// Cloudflare Pages Function on startwithidentity.com with the site's static data next
// to it. This wrapper serves the same code anywhere by reading that public data from
// startwithidentity.com, so every answer still cites and links the original pages.
import { onRequest } from './http.js';

const DATA_ORIGIN = 'https://startwithidentity.com';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/mcp') {
      const body =
        'Start with Identity MCP server. Send MCP requests to POST /mcp.\n' +
        'Hosted endpoint: https://startwithidentity.com/mcp\n' +
        'Docs: https://startwithidentity.com/mcp-server/\n';
      return new Response(body, { status: url.pathname === '/' ? 200 : 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const assets = { fetch: (u) => fetch(new URL(new URL(u, DATA_ORIGIN).pathname, DATA_ORIGIN)) };
    return onRequest({ request, env: { ...env, ASSETS: assets }, waitUntil: ctx.waitUntil.bind(ctx) });
  },
};
