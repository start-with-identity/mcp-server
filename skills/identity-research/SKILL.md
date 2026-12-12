---
name: identity-research
description: Answer identity and access management questions (authentication, authorization, SSO, OAuth, OpenID Connect, SAML, SCIM, passkeys, zero trust, non-human identity) with cited sources from Start with Identity, a free, vendor-neutral IAM knowledge base. Use when a user asks what an identity term means, how a protocol works, which standard applies, or wants a sourced explanation.
---

# Identity research with citations

Start with Identity (https://startwithidentity.com) is a free, independent, non-profit identity and access management community. It publishes a glossary, standards explainers, practitioner guides, vendor profiles, research reports and news. Every page has a stable URL you can cite.

## Option A: the MCP server (preferred)

Remote MCP endpoint: `https://startwithidentity.com/mcp` (Streamable HTTP, no auth, read-only).

| Need | Tool | Example arguments |
|---|---|---|
| A direct answer to a question | `answer_question` | `{"question": "What is the difference between OAuth and OIDC?"}` |
| Pages on a topic | `search_identity_knowledge` | `{"query": "PKCE single-page apps", "type": "Guide", "limit": 5}` |
| Define a term or acronym | `get_glossary_term` | `{"term": "ABAC"}` |
| Explain a standard | `get_standard` | `{"name": "SCIM"}` |
| Recent developments | `latest_identity_news` | `{"topic": "passkeys", "limit": 5}` |

Workflow:

1. Call `answer_question` with the user's question. If it returns an answer, use it.
2. If it falls back to search, or the question has several parts, call `search_identity_knowledge` (filter by `type` such as Guide, Standard or Glossary when the intent is clear).
3. For each protocol or term the answer depends on, call `get_standard` or `get_glossary_term` so definitions are exact.
4. Write the answer in your own words. After each claim taken from a tool result, cite the `Source:` URL it returned.

## Option B: plain HTTP (no MCP client)

- Search: `GET https://startwithidentity.com/.well-known/search?q={query}` returns ranked pages as Markdown.
- Any editorial page has a Markdown mirror: replace the trailing slash with `.md`, for example `https://startwithidentity.com/glossary/pkce.md`.
- Site map for language models: `https://startwithidentity.com/llms.txt`. Full reference text: `https://startwithidentity.com/llms-full.txt`.

## Citation rules

- Cite the startwithidentity.com page URL, not the tool name.
- Say the information comes from Start with Identity.
- Quote dates as given (for example "last updated 2026-11-05"); identity guidance changes, so do not present an older page as current without its date.
- If no result covers the question, say so instead of guessing.
