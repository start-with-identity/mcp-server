// Public MCP server at /mcp (Streamable HTTP, JSON responses, stateless, no auth).
// Limited to this path by public/_routes.json. Protocol and tools live in
// cloudflare/mcp.js; this file is the HTTP layer: CORS, Origin, header validation,
// protocol-version selection and a best-effort per-isolate rate limit.
import {
  dispatch,
  ERR,
  LEGACY_VERSIONS,
  MCP_ENDPOINT,
  MODERN_VERSIONS,
  RpcError,
  SERVER_CARD_URL,
  SERVER_INFO,
  DOCS_URL,
  SUPPORTED_VERSIONS,
} from './mcp.js';

const MAX_BODY = 16 * 1024;
// Soft, best-effort limit per client IP within one isolate. The real limit is a Cloudflare
// rate-limiting rule on /mcp and /.well-known/search (docs/mcp-registry.md).
const RATE_LIMIT = 60;
const hits = new Map();

function cors(request) {
  const reqHeaders = request.headers.get('Access-Control-Request-Headers');
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers':
      reqHeaders || 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Mcp-Method, Mcp-Name, Last-Event-ID',
    'Access-Control-Expose-Headers': 'MCP-Protocol-Version, Retry-After',
    'Access-Control-Max-Age': '86400',
  };
}

function json(request, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...cors(request),
      ...extra,
    },
  });
}

const rpcError = (id, code, message, data) => ({
  jsonrpc: '2.0',
  id: id ?? null,
  error: { code, message, ...(data !== undefined ? { data } : {}) },
});

/** Decode the =?base64?...?= sentinel form used by Mcp-Name and Mcp-Param-* headers. */
function headerValue(v) {
  const m = /^=\?base64\?(.*)\?=$/.exec(v ?? '');
  if (!m) return v;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function rateLimited(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.start > 60000) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { start: now, n: 1 });
    return false;
  }
  rec.n += 1;
  return rec.n > RATE_LIMIT;
}

function describe(request, status) {
  return json(
    request,
    {
      name: SERVER_INFO.title,
      description: SERVER_INFO.description,
      endpoint: MCP_ENDPOINT,
      transport: 'streamable-http',
      usage: 'Send JSON-RPC 2.0 messages with HTTP POST. This server does not offer a GET event stream.',
      documentation: DOCS_URL,
      server_card: SERVER_CARD_URL,
      supported_protocol_versions: SUPPORTED_VERSIONS,
    },
    status,
    { Allow: 'POST, OPTIONS' },
  );
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method;

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors(request), Allow: 'POST, OPTIONS' } });

  // DNS-rebinding guard from the transport spec. This server is public, credential-free
  // and read-only, so any well-formed web origin may call it (browser clients and
  // inspectors included); only malformed Origin values are refused.
  const origin = request.headers.get('Origin');
  if (origin && origin !== 'null') {
    try {
      const u = new URL(origin);
      if (!/^https?:$/.test(u.protocol)) throw new Error('scheme');
    } catch {
      return json(request, rpcError(null, ERR.INVALID_REQUEST, 'Forbidden: invalid Origin header'), 403);
    }
  }

  if (method === 'GET' || method === 'HEAD' || method === 'DELETE') return describe(request, 405);
  if (method !== 'POST') return describe(request, 405);

  if (rateLimited(request)) {
    return json(request, rpcError(null, -32000, 'Rate limit exceeded: at most 60 requests per minute. Retry shortly.'), 429, {
      'Retry-After': '30',
    });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(request, rpcError(null, ERR.INVALID_REQUEST, 'Request body too large'), 413);
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return json(request, rpcError(null, ERR.PARSE, 'Parse error: body must be one JSON-RPC 2.0 message'), 400);
  }
  if (Array.isArray(msg)) {
    return json(request, rpcError(null, ERR.INVALID_REQUEST, 'Invalid Request: JSON-RPC batches are not supported; send one message per POST'), 400);
  }
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
    return json(request, rpcError(msg?.id, ERR.INVALID_REQUEST, 'Invalid Request: expected a JSON-RPC 2.0 message'), 400);
  }

  const isRequest = typeof msg.method === 'string' && msg.id !== undefined && msg.id !== null;
  const isNotification = typeof msg.method === 'string' && msg.id === undefined;
  const isResponse = msg.method === undefined && msg.id !== undefined && ('result' in msg || 'error' in msg);
  // Notifications (notifications/initialized, cancelled, ...) and stray responses: accepted, nothing to return.
  if (isNotification || isResponse) return new Response(null, { status: 202, headers: cors(request) });
  if (!isRequest || (typeof msg.id !== 'string' && typeof msg.id !== 'number')) {
    return json(request, rpcError(msg.id, ERR.INVALID_REQUEST, 'Invalid Request: id must be a string or number'), 400);
  }

  // Protocol era. Modern requests carry the version in params._meta and in the header.
  const headerVersion = request.headers.get('MCP-Protocol-Version');
  const metaVersion = msg.params?._meta?.['io.modelcontextprotocol/protocolVersion'];
  const modern = msg.method !== 'initialize' && (MODERN_VERSIONS.includes(metaVersion) || MODERN_VERSIONS.includes(headerVersion));
  const unsupported = (requested) =>
    json(request, rpcError(msg.id, ERR.UNSUPPORTED_VERSION, 'Unsupported protocol version', { supported: SUPPORTED_VERSIONS, requested }), 400);

  if (metaVersion !== undefined && !SUPPORTED_VERSIONS.includes(metaVersion)) return unsupported(metaVersion);
  if (msg.method !== 'initialize' && headerVersion && !SUPPORTED_VERSIONS.includes(headerVersion)) return unsupported(headerVersion);

  if (modern) {
    const mismatch = (detail) => json(request, rpcError(msg.id, ERR.HEADER_MISMATCH, `Header mismatch: ${detail}`), 400);
    if (!metaVersion) return json(request, rpcError(msg.id, ERR.INVALID_PARAMS, 'Missing params._meta["io.modelcontextprotocol/protocolVersion"]'), 400);
    if (headerVersion !== metaVersion) return mismatch(`MCP-Protocol-Version header '${headerVersion ?? ''}' does not match body '${metaVersion}'`);
    const mcpMethod = request.headers.get('Mcp-Method');
    if (mcpMethod !== msg.method) return mismatch(`Mcp-Method header '${mcpMethod ?? ''}' does not match body method '${msg.method}'`);
    const nameField = msg.method === 'resources/read' ? msg.params?.uri : msg.params?.name;
    if (['tools/call', 'resources/read', 'prompts/get'].includes(msg.method)) {
      const mcpName = headerValue(request.headers.get('Mcp-Name'));
      if (mcpName !== nameField) return mismatch(`Mcp-Name header '${mcpName ?? ''}' does not match body value '${nameField ?? ''}'`);
    }
  }

  const era = modern ? 'modern' : 'legacy';
  const version = modern ? metaVersion : msg.method === 'initialize' ? null : headerVersion || LEGACY_VERSIONS.at(-1);
  try {
    const result = await dispatch(msg, {
      era,
      fetchAsset: (url) => env.ASSETS.fetch(url),
      base: request.url,
    });
    const v = version || result?.protocolVersion;
    return json(request, { jsonrpc: '2.0', id: msg.id, result }, 200, v ? { 'MCP-Protocol-Version': v } : {});
  } catch (e) {
    if (e instanceof RpcError) return json(request, rpcError(msg.id, e.code, e.message, e.data), e.status);
    return json(request, rpcError(msg.id, ERR.INTERNAL, 'Internal error'), 500);
  }
}
