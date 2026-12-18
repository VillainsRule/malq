# malq

Temp-mail aggregator. Each provider (`src/providers/impl/<site.tld>.ts`) scrapes one disposable-mail
site behind the `ProviderImpl` interface (`src/providers/Provider.ts`): `getDomains()`,
`createInbox(address)`, `getMail(address)`. `src/main.ts` autoloads every file in `impl/` by filename.

## Docs — read the one for your task before starting

| Task | Read |
|---|---|
| Scheduled / unattended maintenance run | [docs/maintenance.md](docs/maintenance.md) |
| Add a provider | [docs/adding-a-provider.md](docs/adding-a-provider.md), then [docs/templates.md](docs/templates.md) |
| Fix a broken provider | [docs/fixing-a-provider.md](docs/fixing-a-provider.md) |
| Remove a provider | [docs/removing-a-provider.md](docs/removing-a-provider.md) |
| Edit DOMAINS.md / run domain scripts | [docs/domains-md.md](docs/domains-md.md) |
| Find and vet new sites | [docs/finding-sites.md](docs/finding-sites.md) |
| Run tests / read results | [docs/testing.md](docs/testing.md) |
| `fish`, `wafFetch`, `CookieJar`, `toEST` | [docs/helpers.md](docs/helpers.md) |
| Past mistakes worth knowing | [docs/lessons.md](docs/lessons.md) |

## Commands

- `bun health [names...]` — check providers in parallel; results in `health.json`.
- `bun inbox <name>` — interactive single-provider test; polls forever, kill it yourself.
- `bun run check` — typecheck. `bun tests/domainCleanup.ts` — DOMAINS.md consistency.

## Rules

- If I ask you to add a provider, it works — work through the errors.
- Sites CAN be scrapped. Discard reasons: ratelimits fetching mail, sessions tied to IP, any captcha you can't avoid (including PoW), fewer than 6 usable domains, site dead/parked/walled.
- A paid API key is not a discard reason: use whatever the free web UI calls instead. `signup` is only for sites with no way to automate them without signing up or paying.
- One provider at a time, start to finish.
- Always update DOMAINS.md when adding or removing a provider. New entries go at the end of their blank-line-separated block. Never edit its `write reference:` section.
- Learned something non-obvious? Add one line to [docs/lessons.md](docs/lessons.md), or fix the
  relevant doc. Keep docs short and true to the code.
- You may never add yourself as a co-author on any commit; I am the only author of the repository.