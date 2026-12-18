# Daily maintenance runbook

The entry point for an unattended maintenance run. Follow it top to bottom; each step links to the
guide with the detail.

## 0. Preflight

1. `git status` must be clean and on `master`. If not, stop and report — never build on someone
   else's uncommitted work.
2. `git pull`, `bun i`.
3. `.env` needs `PROXY`, `RESEND_API_KEY`, `RESEND_SENDER_EMAIL`. `bun health` probes the proxy
   first and exits with code 2 if it's broken. A broken proxy is **not** a provider problem: rerun with
   `PROXY=` (direct) and say so in the report.

## 1. Health check

```
bun health                      # all providers, writes health.json
bun health tmail.ma laravel/1secemail.com   # a subset (basename or path under impl/)
```

Read `health.json`, not the console. Every provider has one result: `status` (`ok`/`warn`/`fail`),
the `stage` it reached, `error`, `warnings`. See [testing.md](testing.md) for what each stage means.

Sanity check before acting: if most providers fail at the same stage with the same error, the
problem is the environment (proxy, Resend quota, network), not the providers. Stop and report.

## 2. Triage each non-ok provider

| Result | Action |
|---|---|
| `warn` with `only N domains` | Site shrank below the 6-domain minimum → remove with `domains` code. |
| `warn` with `date off by Xh` | Fix the `toEST` offset ([fixing](fixing-a-provider.md#dates)). |
| `warn` with from/to/subject/body mismatch | Fix the parser. |
| `warn` with `class is X, should be Y` | Rename the class (see naming in [adding](adding-a-provider.md)). |
| `warn` with `never received mail` on one domain | Usually fine. Note it; drop that domain in `getDomains()` if it repeats across runs. |
| `fail` at `load` | Syntax/import error — fix. |
| `fail` at `domains`/`inbox`/`mail` | [Diagnose with curl](fixing-a-provider.md). Fix, or remove if it hits a discard reason. |
| `fail` at `send` | Resend problem (quota, bad key). Not the provider. Report. |

Do providers **one at a time**. After each fix, rerun `bun health <name>` until it's `ok`.

## 3. Fix or remove

- Fix: [fixing-a-provider.md](fixing-a-provider.md).
- Remove: [removing-a-provider.md](removing-a-provider.md). Allowed without asking when the site
  hits a discard reason (dead domain, captcha/PoW you can't avoid, IP-bound sessions, mail-fetch
  ratelimits, below 6 domains). A paid API key alone is not one: try
  [the web UI's calls](fixing-a-provider.md#paid-api-keys) first. A site that's merely flaky (one failed run) is not removed — rerun it
  later in the session first.

Time-box: if a fix isn't converging after a solid attempt and the cause isn't a discard reason, leave
the provider in place and list it in the report as "needs a human".

## 4. Optional: grow

If time remains, add providers from the DOMAINS.md `to do:` list or from discovery — see
[adding-a-provider.md](adding-a-provider.md) and [finding-sites.md](finding-sites.md).

## 5. Bookkeeping

1. `bun run check` must pass.
2. `bun tests/domainCleanup.ts` must print nothing (it cross-checks `impl/` against DOMAINS.md).
3. Add anything new you learned to [lessons.md](lessons.md) (one line each).
4. Commit to `master`, message in the house style:
   `+ newsite.com, - deadsite.com, fix othersite.com` (see `git log --oneline` for examples).

## 6. Report

End with a short report: counts from the health check, then one line per provider touched —
fixed (what was wrong), removed (code), added, or needs-a-human (what you tried).
