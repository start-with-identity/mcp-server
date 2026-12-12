---
name: identity-incident-lookup
description: Look up identity-related CVEs (SSO, SAML, OAuth, Kerberos and Active Directory, identity providers, PAM, secrets managers) and identity-driven breaches with CISA KEV status, the failed identity control, and what to do, citing Start with Identity briefs and the Identity Breach Database. Use for vulnerability triage, incident summaries, threat actor questions, and "has this happened before" research.
---

# Identity CVE and breach lookup

Start with Identity keeps two sourced datasets for identity security work:

- An identity CVE catalog: practitioner briefs with CVSS, CISA Known Exploited Vulnerabilities (KEV) status, what broke and what to do.
- The Identity Breach Database: breaches since 2021 where identity was the way in, classified by initial access vector, failed identity control, MFA status and non-human identity involvement.

## With the MCP server

Endpoint: `https://startwithidentity.com/mcp` (Streamable HTTP, no auth, read-only).

### A CVE ID

1. `get_cve` with `{"cve_id": "CVE-2026-123890"}`.
2. Report: product, CVSS and severity, KEV status (and date added), status, the "What to do" steps, and the brief URL.
3. If the CVE is not in the catalog, the tool says so and gives the NVD link. Do not invent identity context for it.
4. For the technique behind it, call `search_identity_knowledge` with the technique name and `"type": "Technique"`.

### A company, actor or technique

1. `search_breaches` with any mix of filters:
   - `{"query": "Snowflake"}` for a victim or incident name
   - `{"actor": "Scattered Spider"}` for a threat actor
   - `{"technique": "help-desk-social-engineering"}` or `{"technique": "mfa-fatigue"}` for an initial access vector or technique
   - `{"year": 2025}` to limit by year
2. Each record includes initial access, the failed identity control, MFA status, a summary, the identity lesson and the incident URL.
3. For patterns ("how often does help desk social engineering lead to a breach"), use the filtered `total` count and say it is a count of records in the database, not of all breaches.

### Recent events

`latest_identity_news` with `{"topic": "kev"}` or a vendor name returns dated news posts with URLs.

## Without MCP

- CVE catalog JSON: `https://startwithidentity.com/data/reports/identity-cves-2026.json`
- Breach database JSON (CC BY 4.0): `https://startwithidentity.com/data/reports/identity-breaches.json`; incident pages are `https://startwithidentity.com/breaches/incidents/{id}/`
- Search: `https://startwithidentity.com/.well-known/search?q={query}`

## Rules

- Cite the brief or incident URL for every fact you use, and say it is from Start with Identity.
- Give dates (disclosed, KEV added, last updated). Security facts age fast.
- Keep attribution of actors exactly as the record states it, including qualifiers such as "claimed" or "per Microsoft".
