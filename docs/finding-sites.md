# Finding new sites

Pipeline: **discover** candidate domains → **vet** them into DOMAINS.md as `Y` (to-do) or `N` →
**implement** from `to do:` ([adding-a-provider.md](adding-a-provider.md)).

## Discover — `vectors/`

Each script scrapes a public disposable-email list and prints domains that aren't in DOMAINS.md yet
(`new domains found: a.com, b.com, ...`). Each has an `IGNORE_LIST` at the top for permanent noise.

| Script | Source | Notes |
|---|---|---|
| `bun vectors/mxcheck.ts` | mxcheck.dev | plain fetch |
| `bun vectors/smtpedia.ts` | smtpedia.com | plain fetch |
| `bun vectors/veille.ts` | veille.io | plain fetch |
| `bun vectors/browserinfo.ts` | deviceandbrowserinfo.com | plain fetch |
| `bun vectors/checkmail.ts` | check-mail.org | paginated |
| `bun vectors/bouncecheck.ts` | bouncecheck.email | paginated |
| `bun vectors/fakefilter.ts` | 7c/fakefilter (GitHub) | one JSON file |
| `bun vectors/stopreg.ts` | stopreg.com | launches a browser (CDP) to pass Cloudflare |
| `bun vectors/addrly.ts` | addrly.io | launches a browser (CDP) to pass Cloudflare |
| `bun vectors/usercheck.ts` | usercheck.com | launches a browser; heavily ratelimited |
| `bun tests/vect.ts` | all of the above except addrly | runs them in sequence |

**usercheck, stopreg and addrly are not sustainable unattended** — they need a real browser and usercheck
ratelimits constantly. In automation, run the plain-fetch vectors; skip usercheck/stopreg/addrly unless asked.

## Vet

Most candidates are dead or useless. Cheapest first:

1. `vet/NXDOMAIN.ts` then `vet/serverr.ts` — copy the comma-separated list to the clipboard, run,
   paste the printed `N` lines into DOMAINS.md (end of each letter block) and carry the "remaining
   domains" forward.
2. For the rest, open each homepage and decide: works and ≥6 domains → `- site.tld` in `to do:`;
   otherwise an `N` line with the right code (see [domains-md.md](domains-md.md)). Check the
   fingerprints in [templates.md](templates.md) and add the family tag.
3. The `webext/` side panel (`bun webext` + load the unpacked extension) is the manual tool for
   this step: it walks a list of domains in a browser tab and records Y/N verdicts straight into
   DOMAINS.md. It's for a human at the keyboard.
4. `bun tests/domainTag.ts` and `bun tests/domainCount.ts` keep `[N domains]` lines current —
   tagged sites that grow to 6+ domains become easy providers.

Also periodically run `bun tests/domainCheck.ts`: a dead site that comes back to life is a candidate.
