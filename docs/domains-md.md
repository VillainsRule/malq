# DOMAINS.md

The ledger of every temp-mail site ever looked at: which are implemented, which were rejected and
why. Scripts parse it, so keep the format exact.

## Layout (top to bottom)

1. Header.
2. `write reference:` — the owner's notes for hand-writing providers. **Don't edit.**
3. `to do:` — `- site.tld` lines: vetted sites waiting to be implemented. The webext inserts new
   ones at the top of this list. Remove a line when you implement (or reject) the site.
4. Code legend: `**ERROR CODES:**`, `**UNUSABLE CODES:**`, `**CHOICE CODES:**`,
   `**CAPTCHA CODES:**` — each `- code: description`. `[C]` marks codes that
   `tests/domainCheck.ts` can re-verify automatically.
5. `**DOMAIN TRACKER:**`
   - `Y site.tld` block: one line per live provider; must match a file in `impl/` exactly.
   - `N site.tld [code] (tag) (note)` blocks, one per first character, separated by blank lines.

New lines always go at the **end** of their block.

`(note)` is optional: leave it off unless it's genuinely needed. `[mirror]` and `[redirect]` still name
their target.

## Codes

Use only codes defined in the legend (or `[N domain(s)]` with N ≤ 5); `domainCleanup` warns on
anything else. Adding a new code means adding it to the legend in the right section.

Rough guide: dead/unreachable → ERROR codes; not a usable temp-mail service → UNUSABLE; works but
we chose not to (gmail-only, no domain choice, websocket) → CHOICE; any captcha or WAF → CAPTCHA.

**Minimum is 6 usable domains.** A site with fewer gets `[N domains]` (or `[1 domain]`).

## Template tags

`(laravel)`, `(laravel2)`, `(lwMessage)`, `(lwUpdate)`, `(surl)`, `(mail.tm)` after the code mark
which shared backend the site runs (see [templates.md](templates.md)). They matter because
`domainCount` can recount domains for tagged sites — when one reaches 6, it's a cheap new provider.

## Scripts

All write DOMAINS.md in place where noted; review `git diff DOMAINS.md` after running.

| Script | What it does |
|---|---|
| `bun tests/domainCleanup.ts` | Read-only consistency check: every impl file has a `Y` line and vice versa; no site in both Y and N; no unknown codes. Run before every commit. |
| `bun tests/domainCheck.ts` | Re-verifies every `[C]`-coded `N` line (still NXDOMAIN? still parked? still behind UAM?). Prints only sites that **changed** — those deserve a second look; they may have come back. This file may need to be edited for additional edge cases |
| `bun tests/domainCount.ts` | For `[N domains]` lines with a template tag, refetches and updates the count. **Writes.** |
| `bun tests/domainTag.ts` | For `[N domains]` lines, fingerprints the homepage and fills in the template tag, or retags as NXDOMAIN/serverr/UAM/WAF/parked/etc. **Writes.** |
| `bun tests/domainAudit.ts` | Runs every provider's `getDomains()` and writes `domains.txt`: every served domain → provider, warning on domains served by two providers. |
| `bun vet/NXDOMAIN.ts`, `bun vet/serverr.ts` | Bulk-vet a comma-separated list from the clipboard (`pbpaste`); print ready-to-paste `N` lines for dead ones and the remaining list. |
