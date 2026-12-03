# Testing

| Command | Use |
|---|---|
| `bun health [names...]` | Structured check of every (or named) provider. **Default for agents.** |
| `bun inbox <name>` | Interactive: creates an address, sends one mail, polls every 3s forever. Kill it yourself. |
| `bun send <address>` | Send a single Resend test mail to any address. |
| `bun run check` | Typecheck the whole repo (including `src/providers/removed/`). |
| `bun tests/resend.ts` | Old sequential all-provider check. Superseded by `bun health`. |

`<name>` is the filename without `.ts`; for template providers `bun health` also accepts the path
(`laravel/1secemail.com`) while `bun inbox` needs it (`bun inbox laravel/1secemail.com`).

## `bun health`

Flags: `--concurrency=4` (providers in parallel), `--wait=60` (seconds to wait for mail),
`--out=health.json`. Keep concurrency modest — many parallel sessions through the rotating proxy
cause spurious failures. Resend sends are serialized internally.

Per provider it runs these stages; `stage` in the result is the last one reached:

1. `load` — import and construct the class. Also checks the class name matches the filename.
2. `domains` — `getDomains()`; warns on junk entries (non-domains) or fewer than 6 domains.
3. `inbox` — `createInbox()` then one `getMail()` (empty inbox must not throw).
4. `send` — Resend mails a unique token to the address.
5. `mail` — polls `getMail()` until a message containing the token appears. If nothing ever arrives
   (and getMail didn't error), it retries once on a different domain, since some listed domains don't
   deliver.
6. `validate` — checks `from` (sender domain), `to`, exact `subject`, `body` contains the token, and
   `date` within 30 min of send time (otherwise reports the offset in hours).

Exit code 2 means the proxy is broken; nothing was tested.

## Reading `bun inbox` output

It prints the domain list, the address, then the mail array every 3s. If `date` is off it prints
`mail date must be shifted by X` — that's the hour delta to fold into `toEST`'s offset.
