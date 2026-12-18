# Fixing a provider

Start from the `stage` and `error` that `bun health <name>` reports, then reproduce with curl. Don't
guess from the TypeScript — check what the site actually does today.

## 1. Is the site still there?

```
curl -sD- -o /dev/null https://site.tld/
```

- DNS failure, connection refused, 5xx, parked page, redirect to another site, Cloudflare
  "Just a moment" / "Attention Required!" → it's dead or walled. Go to
  [removing-a-provider.md](removing-a-provider.md) with the matching code.
- 200 → the site changed. Continue.

## 2. Replay the flow with real cookie continuity

```
curl -s -c jar -b jar -D- https://site.tld/ -o page.html
grep -o 'csrf[^"]*" content="[^"]*"' page.html
curl -s -c jar -b jar https://site.tld/api/... -H 'x-csrf-token: ...'
```

- **Never auto-follow redirects** (`-L` / default `fetch`). `getSetCookie()` then only returns the
  last hop's cookies, and many sites hand out a fresh random session there. Use
  `redirect: 'manual'` in code and loop over hops yourself (see `laravel/_constructor.ts`).
- If the flow works in curl, the bug is in parsing — diff the response shape against the type cast
  in the provider.
- Grep inline `<script>` for endpoints, API keys, poll intervals — most of these sites are
  server-rendered and it's all in the HTML.
- For SPAs or obfuscated JS, open the site in a browser, create an inbox, and read the network tab.

## Common causes

| Symptom | Likely cause |
|---|---|
| Every response is an HTML error page / `407` | Proxy, not the site. Retry with `PROXY=`. |
| 403 / `browser_required` | Needs `origin`, `referer`, Chrome `user-agent`; or try `wafFetch`. |
| Cloudflare challenge in code but not in your browser | Try `wafFetch` (low-protection WAF only). UAM/turnstile → remove. |
| Mail never arrives, no errors | That domain doesn't deliver — try another (`bun health` does this once automatically). Or the session wasn't actually bound: check cookies across redirects. |
| Address rejected silently | Don't `encodeURIComponent` the `@` if the site doesn't expect it. |
| `getDomains` returns junk | Selector/regex matching other `<option>`s. Tighten it. |
| Livewire site breaks | Component names or methods changed; re-read `wire:initial-data` / `$wire.` calls in the HTML. See [templates.md](templates.md). |

## Paid API keys

If the API starts demanding a paid key (e.g. `402 API_KEY_REQUIRED`), don't remove the provider.
Use the calls the free web UI makes: read its inline JS and replay them, including any page token
or cookie it sends (see `sengare.art.ts`). Remove with `signup` only if there is no way to automate
the site without signing up or paying, i.e. the web UI needs it too.

## Dates

`bun health` reports `date off by Xh`; `bun inbox` prints `mail date must be shifted by X`.

- ISO strings with a zone or epoch numbers: `new Date(x).getTime()` (epoch seconds → `* 1000`).
- Naive strings (`2026-11-28 14:03:00`): `toEST(new Date(x).getTime(), utcOffset)` where
  `utcOffset` is the site's zone. If the report says off by `+N` hours, adjust the offset by `N`
  and retest. Template providers expose this as a `utcOffset` field.

## When to stop and remove instead

Discard reasons: captcha of any kind including PoW, sessions bound to IP, ratelimits on fetching
mail, fewer than 6 domains, the site is dead/parked/walled. Don't spend effort working around these.
