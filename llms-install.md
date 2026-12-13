# Installing the Start with Identity MCP server (for AI agents)

This is a hosted, remote MCP server. There is nothing to clone, build or install, and no API key.

- URL: `https://startwithidentity.com/mcp`
- Transport: Streamable HTTP
- Authentication: none

## Cline

Add this to `cline_mcp_settings.json` (Cline: MCP Servers, Installed, Configure MCP Servers):

```json
{
  "mcpServers": {
    "start-with-identity": {
      "type": "streamableHttp",
      "url": "https://startwithidentity.com/mcp",
      "disabled": false
    }
  }
}
```

## Any other client

Use the same URL with the client's HTTP (or "Streamable HTTP") server option. Clients that only
support stdio can bridge it:

```json
{ "mcpServers": { "start-with-identity": { "command": "npx", "args": ["-y", "mcp-remote", "https://startwithidentity.com/mcp"] } } }
```

## Check it works

Ask: "Using Start with Identity, what is PKCE? Cite the source." The answer should include a
`https://startwithidentity.com/glossary/pkce/` link. Or from a terminal:

```bash
curl -s https://startwithidentity.com/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Self-hosting (optional, for developers): see the "Self-hosting" section of README.md.
