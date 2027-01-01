# Lessons

Hard-won, one line each. Add to this when something cost you time.

- Auto-following redirects is the #1 bug source: `getSetCookie()` returns only the final hop's cookies, and sites hand out a fresh random session there.
- Bun `fetch` over `PROXY` can 407; if every response is an HTML error page, retry with `PROXY=` before blaming the provider. `bun health` checks this up front.
- Don't `encodeURIComponent` the `@` when a site's path/query rejects it silently.
- Some sites need browser-ish headers (`origin`, `referer`, Chrome `user-agent`) or return 403 / `browser_required`.
- Not every domain a site lists delivers mail; test another domain before blaming the provider.
- Don't run many providers in parallel through the proxy; keep `bun health --concurrency` low.
- Loose `<option value="...">` regexes catch language pickers (`en`, `vi`, ...) as domains — tighten them.
- Class names must match the filename: the API reports the provider as the class name, so a copy-pasted class mislabels it.
- Sites get rewritten: when a provider's endpoints 404 or return junk, re-read the site's current JS (`app.js`, `config.js`) — the new API is usually right there.
- Sites sharing one backend (cloudflare_temp_email, mail.tm-style `/accounts` + `/token`, laravel, Livewire) can reuse a template.
- Find endpoints from the site's own JS bundle/API docs (`/api/domains`, `/hidden/mailbox`); for obfuscated or SPA sites, click through in a browser and read the network requests.
- Moving a template provider into `removed/` means fixing its `_constructor` (and `Provider`) import paths.
- When only some listed domains deliver, compare their MX records; filtering on the site's own mail host is exact and survives domain changes.
- An API that 403s outside the browser may want a session cookie only issued to navigation requests (`sec-fetch-mode: navigate`).
- mohmal.com masks digits in subjects server-side (bodies are intact), so its `subject mismatch` warning is expected.
- A site can stop showing mail on every domain for a while and recover; re-probe later in the run before removing.
- Naive `YYYY-MM-DD HH:MM:SS` mail times are UTC: `new Date(s)` parses them as local time, so normalize with `replace(' ', 'T').replace(/Z?$/, 'Z')` (vfotp.com).
- Some listed domains have no MX record and never deliver; filter `getDomains()` with `dns.resolveMx` against the mail host (gomax2025.com, tmail.thangdeptrai.net).
- guerrillamail.com returns a plain-text "Could not load the settings" for some domains; only a subset of its domains work, so it fell under the 6-domain minimum.
- A site that moves to a new TLD with the same API is a rename, not a removal: `git mv` the file, rename the class, mark the old name `[redirect]` (disposemail.xyz → disposemail.app).
- sengare.art's message API returns 402 without the `X-Web-Token` header; the token is inlined in the homepage as `__ST_WT`.
- akses.email now serves domains/random only via `/internal/*` and returns `api_key_required` to non-browser clients even with the `av` cookie; left in place as needs-a-human.
- A bare mail domain may answer on `http://mail.<domain>`; a BananaCrumbs notice there means it belongs to tempmail.lol.
- TanStack Start sites call `/_serverFn/<hash>` and hashes change on deploy: read them from the current JS bundle (bansosmail.com).
- apex.abdelaziz.xyz serves a certificate for another name, so every request there needs `tls: { rejectUnauthorized: false }`.
- tempmails.cc: the guest mailbox cookie is only issued to navigation requests and allows 15 message opens, so take a fresh one per inbox.
- An API answering `invalid or missing API key` may only want a same-site `referer` or some other browsr cookie (xgmail.bond).
- cloudflare_temp_email's `/open_api/settings` can say anonymous creation is on while `/api/new_address` still 403s: try creating before writing a provider (karl.edu.eu.org).
- Year-less dates (aaa53nhanmaizzzz.com): use `getUTCFullYear()`, local year lags the server around New Year.
- Many listed domains can have no MX at all while the site still offers them; check `dig MX` before debugging a provider's mail parsing (tempmail.beer, ti.io.vn, tempinboxes.com).
- A create endpoint behind a rate-triggered captcha may have an open-by-name sibling without one (tmail.meofb.com `/api/mailboxes/open`).
- Signed APIs are often a plain HMAC with the key in the bundle: hook `crypto.subtle` in the browser to capture key and message (flashmail.biz.id).
- cloudflare_temp_email can force a username prefix (`prefix` in `/open_api/settings`) even with `enablePrefix: false`: compare the returned `address` with the requested one (inbox.jzqkwl.com).
