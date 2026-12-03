# Helpers

## `fish` — `@/util/util`

`fetch` that adds `proxy: process.env.PROXY`. The default for every request. Same API as `fetch`,
plus `tls: { rejectUnauthorized: false }` for bad certs. Pass `redirect: 'manual'` whenever cookies
matter.

## `wafFetch` — `@/util/waf/fetch`

Raw HTTP/2 with a full current-Chrome header set, for sites behind a low-protection Cloudflare/WAF
config. Not a challenge solver — UAM, turnstile and captchas still block it.

Differences from `fetch`: `text()` and `json()` are **sync**; cookies are `res.cookies` (string array,
feed to `CookieJar`); `headers` is a plain object; options are `method`, `headers`, `body`,
`timeout` (default 5000ms), `noProxy`. It never follows redirects.

## `CookieJar` — `@/util/CookieJar`

```ts
$jar = new CookieJar();
this.$jar.addSetCookie(res.headers.getSetCookie());
this.$jar.addSetCookie(wafRes.cookies);
headers: { cookie: this.$jar.getCookie() }
```

Dedupes by name, last write wins. Use it whenever more than one response sets cookies.

## `toEST` — `@/util/util`

`toEST(ms, utcOffset)` reinterprets a timestamp parsed from a naive string in the site's zone
(`utcOffset` hours) into the project's EST-based `date`. Only needed for naive strings; ISO/epoch
values go straight through `new Date(x).getTime()`. See [fixing-a-provider.md](fixing-a-provider.md#dates).

## HTML

`node-html-parser` (`import { parse } from 'node-html-parser'`) for markup. Regex only for values
embedded in `<script>` (tokens, API keys, Livewire data).

## Livewire clients — `@/util/livewire/`

`LWMessage` (v2) and `LWUpdate` (v3) wrap the Livewire wire protocol; used by the template
constructors. See [templates.md](templates.md).
