import fs from 'node:fs';
import path from 'node:path';

import type { Mail, ProviderImpl } from '@/providers/Provider';

type Stage = 'load' | 'domains' | 'inbox' | 'send' | 'mail' | 'validate';

interface Result {
    provider: string;
    file: string;
    status: 'ok' | 'warn' | 'fail';
    stage: Stage;
    error?: string;
    warnings: string[];
    domains: number;
    address?: string;
    dateOffsetHours?: number;
    ms: number;
}

const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => {
    const [k, v] = a.slice(2).split('=');
    return [k, v ?? 'true'];
}));
const wanted = process.argv.slice(2).filter(a => !a.startsWith('--'));

const CONCURRENCY = Number(flags.concurrency ?? 4);
const MAIL_WAIT = Number(flags.wait ?? 60) * 1000;
const OUT = flags.out ?? 'health.json';

if (!process.env.RESEND_API_KEY || !process.env.RESEND_SENDER_EMAIL) {
    console.error('RESEND_API_KEY and RESEND_SENDER_EMAIL must be set in .env');
    process.exit(1);
}

if (process.env.PROXY) {
    const probe = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { proxy: process.env.PROXY, signal: AbortSignal.timeout(10_000) })
        .then(r => r.ok ? '' : `status ${r.status}`)
        .catch(e => String(e?.message ?? e));
    if (probe) {
        console.error(`PROXY is broken (${probe}). Fix .env or rerun with PROXY= to go direct. Aborting before testing providers.`);
        process.exit(2);
    }
}

const providerDir =path.join(import.meta.dirname, '..', 'src', 'providers', 'impl');
const files = Array.from(new Bun.Glob('**/*.ts').scanSync(providerDir))
    .filter(f => !f.includes('_'))
    .filter(f => !wanted.length || wanted.some(w => f.replace('.ts', '') === w || path.basename(f, '.ts') === w))
    .sort();

if (!files.length) {
    console.error('no providers matched', wanted.join(', '));
    process.exit(1);
}

const clean = (e: any) => String(e?.message ?? e).replace(/\s+/g, ' ').trim().slice(0, 300);

const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> => Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${what} timed out after ${ms / 1000}s`)), ms))
]);

let sendChain = Promise.resolve();
const send = (to: string, subject: string, html: string) => {
    const result = sendChain.then(async () => {
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: process.env.RESEND_SENDER_EMAIL, to: [to], subject, html })
        });
        const json = await res.json() as { id?: string, message?: string };
        if (!json.id) throw new Error(`resend rejected: ${json.message ?? res.status}`);
    });
    sendChain = result.then(() => Bun.sleep(600), () => Bun.sleep(600));
    return result;
};

const senderDomain = process.env.RESEND_SENDER_EMAIL.split('@')[1].replace('>', '');

const check = async (file: string, exclude: string[] = []): Promise<Result> => {
    const start = Date.now();
    const name = path.basename(file, '.ts');
    const r: Result = { provider: name, file, status: 'fail', stage: 'load', warnings: [], domains: 0, ms: 0 };
    const finish = () => ({ ...r, ms: Date.now() - start });

    let provider: ProviderImpl;
    try {
        const mod = await import(path.join(providerDir, file));
        provider = new mod.default();
    } catch (e) {
        r.error = clean(e);
        return finish();
    }

    const expectedClass = (/^\d/.test(name) ? '_' : '') + name.replace(/[.-]/g, '$');
    if (!exclude.length && provider.constructor.name !== expectedClass)
        r.warnings.push(`class is ${provider.constructor.name}, should be ${expectedClass}`);

    r.stage = 'domains';
    let domains: string[];
    try {
        domains = await withTimeout(provider.getDomains(), 20_000, 'getDomains');
        if (!Array.isArray(domains) || !domains.length) throw new Error('getDomains returned no domains');
        r.domains = domains.length;
        const bad = domains.filter(d => typeof d !== 'string' || !/^[a-z0-9.-]+\.[a-z0-9-]+$/i.test(d));
        if (bad.length) r.warnings.push(`invalid domains: ${bad.slice(0, 5).join(', ')}`);
        if (domains.length < 6) r.warnings.push(`only ${domains.length} domains (minimum is 6)`);
    } catch (e) {
        r.error = clean(e);
        return finish();
    }

    const pick = domains.filter(d => /^[a-z0-9.-]+\.[a-z0-9-]+$/i.test(d) && !exclude.includes(d));
    const domain = pick[pick.length * Math.random() | 0];
    const address = `xo${Math.random().toString(36).slice(2, 10)}@${domain}`;
    r.address = address;

    r.stage = 'inbox';
    try {
        await withTimeout(provider.createInbox(address), 20_000, 'createInbox');
        await withTimeout(provider.getMail(address), 15_000, 'initial getMail');
    } catch (e) {
        r.error = clean(e);
        return finish();
    }

    const token = Math.random().toString(36).slice(2, 10);
    const subject = `malq health ${token}`;

    r.stage = 'send';
    let sentAt: number;
    try {
        await send(address, subject, `<p>health check body ${token}</p>`);
        sentAt = Date.now();
    } catch (e) {
        r.error = clean(e);
        return finish();
    }

    r.stage = 'mail';
    let mail: Mail | undefined;
    let lastError = '';
    let lastCount = 0;
    while (Date.now() - sentAt < MAIL_WAIT) {
        await Bun.sleep(3000);
        try {
            const list = await withTimeout(provider.getMail(address), 15_000, 'getMail');
            if (!Array.isArray(list)) throw new Error('getMail did not return an array');
            lastCount = list.length;
            lastError = '';
            mail = list.find(m => m.subject?.includes(token) || m.body?.includes(token));
            if (mail) break;
        } catch (e) {
            lastError = clean(e);
        }
    }

    if (!mail && !lastError && !exclude.length && pick.length > 1) {
        const retry = await check(file, [domain]);
        retry.warnings.unshift(`${domain} never received mail; passed/failed on a second domain`);
        retry.ms += Date.now() - start;
        return retry;
    }

    if (!mail) {
        r.error = lastError
            ? `getMail kept failing: ${lastError}`
            : `no matching mail after ${MAIL_WAIT / 1000}s (inbox had ${lastCount} other message${lastCount === 1 ? '' : 's'})`;
        return finish();
    }

    r.stage = 'validate';
    if (!mail.from?.includes(senderDomain)) r.warnings.push(`from mismatch: "${mail.from}"`);
    if (mail.to?.toLowerCase() !== address.toLowerCase()) r.warnings.push(`to mismatch: "${mail.to}"`);
    if (mail.subject !== subject) r.warnings.push(`subject mismatch: "${mail.subject}"`);
    if (!mail.body?.includes(token)) r.warnings.push('body missing or does not contain the sent text');
    if (typeof mail.date !== 'number' || Number.isNaN(mail.date)) r.warnings.push(`date is not a number: ${mail.date}`);
    else {
        const offset = Math.round((mail.date - sentAt) / (1000 * 60 * 30)) / 2;
        if (Math.abs(offset) >= 0.5) {
            r.dateOffsetHours = offset;
            r.warnings.push(`date off by ${offset}h`);
        }
    }

    r.status = r.warnings.length ? 'warn' : 'ok';
    return finish();
};

process.on('unhandledRejection', (e) => console.error(`(stray rejection) ${clean(e)}`));
process.on('uncaughtException', (e) => console.error(`(stray exception) ${clean(e)}`));

console.log(`checking ${files.length} provider${files.length === 1 ? '' : 's'} (concurrency ${CONCURRENCY}, wait ${MAIL_WAIT / 1000}s)`);

const results: Result[] = [];
const queue = [...files];

const line = (r: Result) => {
    const tag = r.status.toUpperCase().padEnd(4);
    const detail = r.status === 'fail' ? `[${r.stage}] ${r.error}` : r.warnings.join('; ');
    return `${tag} ${r.file.replace('.ts', '').padEnd(36)} ${String(r.domains).padStart(4)}d ${detail}`.trimEnd();
};

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, async () => {
    while (queue.length) {
        const file = queue.shift()!;
        const result = await check(file).catch(e => ({
            provider: path.basename(file, '.ts'), file, status: 'fail', stage: 'load', error: clean(e), warnings: [], domains: 0, ms: 0
        } as Result));
        results.push(result);
        console.log(line(result));
    }
}));

results.sort((a, b) => a.file.localeCompare(b.file));

const count = (s: Result['status']) => results.filter(r => r.status === s).length;
const summary = { date: new Date().toISOString(), ok: count('ok'), warn: count('warn'), fail: count('fail'), results };

fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));

console.log(`\n${summary.ok} ok, ${summary.warn} warn, ${summary.fail} fail -> ${OUT}`);
process.exit(0);
