# Start with Identity MCP server

A free, public, read-only [Model Context Protocol](https://modelcontextprotocol.io) server
that gives AI assistants sourced identity and access management knowledge from
[Start with Identity](https://startwithidentity.com), an independent, non-profit,
vendor-neutral community for identity and security practitioners.

Every answer comes with citable `startwithidentity.com` URLs, so the assistant can show
where it came from and you can read the full page.

**Hosted endpoint:** `https://startwithidentity.com/mcp` (Streamable HTTP, no sign-in)

[![Start with Identity MCP server on Glama](https://glama.ai/mcp/servers/start-with-identity/mcp-server/badge)](https://glama.ai/mcp/servers/start-with-identity/mcp-server)

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/en/install-mcp?name=start-with-identity&config=eyJ1cmwiOiJodHRwczovL3N0YXJ0d2l0aGlkZW50aXR5LmNvbS9tY3AifQ==)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_MCP_server-0098FF?logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=start-with-identity&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fstartwithidentity.com%2Fmcp%22%7D)
[![Install in VS Code Insiders](https://img.shields.io/badge/VS_Code_Insiders-Install_MCP_server-24bfa5?logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=start-with-identity&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fstartwithidentity.com%2Fmcp%22%7D&quality=insiders)

**Quick start:** copy `https://startwithidentity.com/mcp`, paste it into your AI app's
"Add MCP server" or "Add custom connector" screen, choose HTTP, leave authentication empty.
No account, no API key, nothing to install.

**What it does not do:** it never writes anything, needs no account, and stores no prompts,
tool arguments or user data. It returns short excerpts with links, not full pages.

## Try it on Glama

The server is listed on [Glama](https://glama.ai/mcp/servers/start-with-identity/mcp-server).
There you can browse its tools, check its quality score, and test it online with the
[MCP Inspector](https://glama.ai/mcp/inspector) before adding it to your own client.

## What it knows

| Tool | What it returns |
|---|---|
| `search_identity_knowledge` | Ranked guides, answers, glossary terms, standards and more for any query |
| `answer_question` | A short answer to a practitioner question, with its source page |
| `get_glossary_term` | Definition of an identity term (about 290 terms) |
| `get_standard` | OAuth, OIDC, SAML, SCIM, WebAuthn, WIMSE and other standards explained |
| `get_cve` | Identity CVE briefs: CVSS, CISA KEV status, what to do |
| `search_breaches` | The Identity Breach Database: how attackers got in, which control failed, the lesson |
| `get_vendor`, `compare_vendors` | Vendor-neutral profiles with evaluation dates |
| `latest_identity_news` | Dated identity security news |

It also offers prompts (`research_identity_topic`, `incident_lookup`) and three agent skills
in [`skills/`](skills/).

## Connect

**Claude (web and desktop):** Settings > Connectors > Add custom connector, paste
`https://startwithidentity.com/mcp`, leave authentication empty.

**Claude Code:**

```bash
claude mcp add --transport http start-with-identity https://startwithidentity.com/mcp
```

**Cursor** (`~/.cursor/mcp.json`):

```json
{ "mcpServers": { "start-with-identity": { "url": "https://startwithidentity.com/mcp" } } }
```

**VS Code** (`.vscode/mcp.json`):

```json
{ "servers": { "start-with-identity": { "type": "http", "url": "https://startwithidentity.com/mcp" } } }
```

**ChatGPT:** add a custom connector (developer mode) with the URL and no authentication.

**Try it from a terminal:**

```bash
curl -s https://startwithidentity.com/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_glossary_term","arguments":{"term":"PKCE"}}}'
```

**stdio-only clients:**

```json
{ "mcpServers": { "start-with-identity": { "command": "npx", "args": ["-y", "mcp-remote", "https://startwithidentity.com/mcp"] } } }
```

Full guide with example prompts: https://startwithidentity.com/mcp-server/

## Example prompts

- "What is delegation attenuation and why does it matter for AI agents?"
- "Is CVE-2026-123890 on CISA KEV, and what should I do?"
- "Which identity breaches started with help desk social engineering?"
- "Compare the PAM vendors you have profiles for."
- "How do I prevent LDAP injection?"

## Using the answers

The server returns excerpts with links, not full pages. Quote short excerpts with
attribution and a link to the source page; do not republish. Full terms:
https://startwithidentity.com/terms/#reuse. Report datasets (for example the Identity
Breach Database) are CC BY 4.0.

## Limits

Free and best-effort. Responses are capped in size and results per call, and requests are
rate limited per IP (hosted endpoint: 10 requests per 10 seconds; faster bursts get HTTP 429
with Retry-After). Please do not use it to enumerate or copy the site.

## Self-hosting

The production server runs as a Cloudflare Pages Function next to the site's static data.
This repository includes a Workers wrapper (`src/worker.js`) that runs the same code and
reads the same public data from startwithidentity.com:

```bash
npm install
npm run dev      # http://localhost:8787/mcp
npm run deploy   # to your Cloudflare account
```

Answers from a self-hosted copy still cite and link startwithidentity.com.


### Run it locally over stdio

For clients that start servers as a local process instead of connecting to a URL. Same tools
and data as the hosted endpoint. Needs Node 18+ and outbound HTTPS; no packages to install.

```bash
git clone https://github.com/start-with-identity/mcp-server && cd mcp-server
node src/stdio.js
```

Client config:

```json
{ "mcpServers": { "start-with-identity": { "command": "node", "args": ["/path/to/mcp-server/src/stdio.js"] } } }
```

Or with Docker:

```bash
docker build -t start-with-identity-mcp .
docker run -i --rm start-with-identity-mcp
```

## Code layout

| File | Purpose |
|---|---|
| `src/http.js` | HTTP layer: CORS, protocol version negotiation, validation, rate limit |
| `src/mcp.js` | MCP methods, tools, prompts, resources, output caps |
| `src/search.js` | Search scoring shared with the site search endpoint |
| `src/agent.js` | Shared constants and Markdown helpers |
| `src/worker.js` | Self-hosting wrapper for Cloudflare Workers |
| `src/stdio.js` | stdio transport for local clients and Docker (no dependencies) |
| `Dockerfile` | Container that runs the stdio transport |
| `server.json` | Official MCP Registry entry |

The source of truth lives in the Start with Identity site repository; this repository is
updated on each server release.

## Feedback

Found a wrong answer or a missing term? Open an issue here or write to
community@startwithidentity.com. Corrections are welcome and credited.

## License

Code: MIT (see [LICENSE](LICENSE)). Content returned by the server: Start with Identity
terms of use (see [NOTICE.md](NOTICE.md)).

## More from Start with Identity

- [awesome-identity](https://github.com/start-with-identity/awesome-identity): curated, vendor-neutral list of identity and access management resources
- [iam-interview-questions](https://github.com/start-with-identity/iam-interview-questions): IAM interview questions with answers, junior to architect
- [This Week in Identity](https://startwithidentity.com/newsletter/): weekly newsletter
