# Removing a provider

Removed providers are kept, not deleted — sites come back, and the code is a head start.

## Steps

1. Pick the reason code from the DOMAINS.md legend (see [domains-md.md](domains-md.md#codes)).
   Confirm it with evidence (curl output, the captcha in the HTML, etc.) — not just one failed run.
2. Move the file, prefixing the lowercase code:

   ```
   mv src/providers/impl/site.tld.ts src/providers/removed/broken-site.tld.ts
   ```

   - For too few domains use `domains-`; for `nosel` move into `src/providers/removed/nosel/`.
   - Template provider (`impl/laravel/site.tld.ts`): move it the same way and change its import to
     `'../impl/laravel/_constructor'`. `bun run check` typechecks `removed/` too.
   - A whole template family dying together: move the directory, e.g. `removed/uam-surl/`.
3. DOMAINS.md:
   - delete the `Y site.tld` line
   - add `N site.tld [code]` at the **end** of the block for its first character (blocks are
     separated by blank lines and grouped by first letter/digit). Add a short `(note)` when the code
     alone doesn't explain it, e.g. `N tempmail.ai [broken] (paid custom addresses)`.
   - for too few domains: `N site.tld [4 domains]`, plus the template tag if any:
     `N site.tld [4 domains] (laravel)`.
4. `bun run check` and `bun tests/domainCleanup.ts` both clean.
5. Commit with the others in the run: `- site.tld`.

## Codes used as file prefixes so far

`broken`, `serverr`, `uam`, `captcha` (any captcha type), `badmail`, `gmail`, `websocket`,
`domains`, `nosel/`. `possible-postinbox.org.ts` predates this scheme — leave it alone.
