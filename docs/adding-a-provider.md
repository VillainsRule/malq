# Adding a provider

## Before writing code

1. Confirm the site is worth it (a site that fails any of these goes in DOMAINS.md as `N`, see
   [domains-md.md](domains-md.md)):
   - at least **6** usable domains (not VIP/premium/paid, not IDN, not login-gated)
   - you can pick the domain and the username (otherwise `nosel`)
   - no captcha/PoW/turnstile in the inbox flow, no forced signup or payment (a paid API key is fine if the free web UI works without it), mail not tied to IP
   - mail can be polled every few seconds without ratelimits
2. Check if it's a known template — see [templates.md](templates.md). If so, the provider is 3–8
   lines.
3. Otherwise, read the example providers:
   - `src/providers/impl/anonymmail.net.ts` — CSRF token + cookies
   - `src/providers/impl/cheapluxurymail.xyz.ts` — JSON API, register then poll
   - `src/providers/impl/gomax2025.com.ts` — API key scraped from inline script, bodies in list
   - `src/providers/impl/tempmail.io.vn.ts` — list then fetch each body, cached in `bodies`
4. Find the real endpoints: grep the page's inline `<script>` and JS bundle; for SPAs, click through
   in a browser and read the network requests. See [fixing-a-provider.md](fixing-a-provider.md) for
   curl technique — it applies equally here.

## Writing it

Create `src/providers/impl/<site.tld>.ts` (or `impl/<template>/<site.tld>.ts`). It's autoloaded by
filename; nothing registers it. Files/dirs containing `_` are skipped.

```ts
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class example$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> { ... }
    async createInbox(address: string): Promise<void> { ... }
    async getMail(address: string): Promise<Mail[]> { ... }
}
```

- **Class name** = filename with `.` and `-` turned into `$`, prefixed with `_` if it starts with a
  digit: `temp-mail.lol.ts` → `temp$mail$lol`, `1secemail.com.ts` → `_1secemail$com`. The API reports
  it as the provider name, so a copy-pasted class mislabels the provider.
- `getDomains()` returns usable domains only. Filter junk: a loose `<option value=` regex often also
  catches language pickers (`en`, `vi`, …).
- `createInbox(address)` does session setup; if none is needed, the body is `void 0;` and the parameter name is changed to `_address` so that IDEs don't complain.
- `getMail(address)` returns every mail in the inbox, newest or oldest first is fine. If bodies need a
  second request, fetch only ids missing from `bodies` and cache them.
- `Mail.date` is ms since epoch, EST-normalized — see [helpers.md](helpers.md#toest).
- Filter site-generated welcome mails (see `ignoredEmails` in templates).

Style: 4-space indent, single quotes, no comments, `fish` for HTTP unless the site needs
`wafFetch`. Helpers are in [helpers.md](helpers.md).

## Finishing

1. `bun health <name>` until `ok`. Then `bun run check`.
2. DOMAINS.md: add `Y <site>` at the **end** of the `Y` block, and remove the site from `to do:` if
   it was there.
3. Commit: `+ site.com` (or batch: `+ a.com, b.com, 3 more`).

Add sites one at a time — finish one before starting the next.
