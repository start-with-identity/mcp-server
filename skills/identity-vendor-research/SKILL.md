---
name: identity-vendor-research
description: Build a vendor-neutral shortlist or profile summary for identity products (workforce IAM, CIAM, PAM, IGA, ITDR, MFA and passwordless, secrets, PKI, authorization, non-human identity, identity verification) from Start with Identity's independent vendor profiles, with capability scores, fit notes, pricing model and last evaluated dates. Use when a user asks which identity vendors to consider or wants a summary of one vendor.
---

# Identity vendor research

Start with Identity profiles identity vendors independently: no vendor pays for placement, scores or removal. Profiles are scored on a published 10-dimension methodology (https://startwithidentity.com/methodology/) and carry a last evaluated date.

## With the MCP server

Endpoint: `https://startwithidentity.com/mcp` (Streamable HTTP, no auth, read-only).

1. Identify the category, then call `compare_vendors`, for example `{"category": "CIAM"}`, `{"category": "privileged access"}` or `{"category": "secrets"}`. It returns up to 10 profiled vendors in that category (alphabetical) with capability score, best-for note, last evaluated date and profile URL, plus the category total and the hub URL for the rest.
2. For each candidate, call `get_vendor` (`{"name": "Keycloak"}`) to get deployment, segments, best for, reasons to consider alternatives, the pricing model where list prices are published, and the profile URL.
3. If the user names two vendors, also call `search_identity_knowledge` with `{"query": "Okta vs Microsoft Entra", "type": "Comparison"}` to find a head-to-head comparison.

## Without MCP

- Category hubs: `https://startwithidentity.com/vendors/{category}/`
- Profiles as Markdown: `https://startwithidentity.com/vendors/{category}/{slug}.md`
- Search: `https://startwithidentity.com/.well-known/search?q={vendor}`

## Rules

- Present options neutrally. A capability score is a summary, not a recommendation; fit depends on the user's requirements.
- Always include the last evaluated date and, for pricing, the date list prices were checked.
- Cite each profile URL and say the summaries come from Start with Identity.
- Do not state prices or features the tool output does not contain.
