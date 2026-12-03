# Shared templates

Many temp-mail sites are the same open-source/commercial script on a different domain. Each family
has a `_constructor.ts` base class under `src/providers/impl/<family>/`; a site in that family is a
tiny subclass. Always check for a family match before writing a custom provider.

## Fingerprints

Fetch the homepage and grep (these are what `tests/domainTag.ts` uses):

| Homepage contains | Family | Dir |
|---|---|---|
| `limit_error = ` | laravel | `impl/laravel/` |
| `function cookieExists(name) {` | laravel2 (laravel, `/change` flow) | `impl/laravel/` |
| `wire:initial-data="` | Livewire v2 → lwMessage | `impl/lwMessage/` |
| `$wire.setDomain` (no `wire:initial-data`) | Livewire v3 → lwUpdate | `impl/lwUpdateDomain/` |
| `var gasmurl = ` | surl (emailfake/generator.email clones) | `impl/surlV2/` |
| `/accounts` + `/token` API | mail.tm-style | none yet — write against the API |

## laravel

```ts
import laravelCommons from './_constructor';

export default class _1secemail$com extends laravelCommons {
    domain = '1secemail.com';
    messageEndpoint = 'get_messages';
    domainPage = '/';
    utcOffset = 6;
}
```

Knobs: `messageEndpoint`, `domainPage` (page with the `<option>` domain list), `utcOffset`,
`ignoredEmails` (welcome-mail senders to drop). The base handles form vs JSON variants and manual
redirect hops.

## lwMessage (Livewire v2)

```ts
import lwMessageCommons from './_constructor';

export default class txen$de extends lwMessageCommons {
    domainsPath = '/';
    initialPath = '/';
    refetchPath = '/mailbox';

    constructor() {
        super('txen.de', true);
    }
}
```

Second constructor arg = route through `wafFetch`. Other knobs: `password` (site-wide password
gate), `ignoredEmails`, `ignoredDomains`. Uses `src/util/livewire/LWMessage.ts`.

## lwUpdateDomain (Livewire v3)

```ts
export default class tmail$ma extends lwUpdateDomainCommons {
    constructor() {
        super('tmail.ma', false);
    }
}
```

Uses `src/util/livewire/LWUpdate.ts`. Livewire sites break when the owner renames components
(`frontend.actions`, `frontend.app`) or methods — check the HTML for the current names.

## surlV2

```ts
export default class generator$email extends surlV2Commons {
    host = 'generator.email';
}
```

The older `surl` family is in `removed/uam-surl/` (went behind Cloudflare UAM).

## Removing a template member

Move just that file to `removed/` and fix its import path — see
[removing-a-provider.md](removing-a-provider.md).
