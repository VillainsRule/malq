import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const base = 'https://www.bansosmail.com';

interface Node {
    t: number;
    s?: string | number;
    a?: Node[];
    p?: { k: string[], v: Node[] };
}

const escapes: Record<string, string> = { x3C: '<', n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', u2028: '\u2028', u2029: '\u2029' };

const decode = (node: Node): any => {
    if (node.t === 0) return node.s;
    if (node.t === 1) return String(node.s).replace(/\\(x3C|u2028|u2029|.)/g, (_, c) => escapes[c] ?? c);
    if (node.t === 2) return [null, undefined, true, false][node.s as number];
    if (node.a) return node.a.map(decode);
    if (node.p) return Object.fromEntries(node.p.k.map((k, i) => [k, decode(node.p!.v[i]!)]));
};

export default class bansosmail$com implements ProviderImpl {
    static $fns?: Promise<{ domains: string, open: string, messages: string }>;

    $inbox = '';

    async findFns() {
        const get = async (path: string) => (await fish(base + path)).text();

        const index = (await get('/')).match(/\/assets\/index-[\w-]+\.js/)?.[0];
        if (!index) throw new Error('bansosmail.com: no index bundle');
        const main = await get(index);

        const reader = main.match(/assets\/inbox-reader-[\w-]+\.js/)?.[0];
        if (!reader) throw new Error('bansosmail.com: no inbox reader bundle');
        const inbox = await get('/' + reader);

        const hash = (source: string, name?: string) => {
            const found = name && source.match(new RegExp(`[ ,;{}]${name.replace(/\$/g, '\\$')}=[\\w$]+\\(\\{method:\`\\w+\`\\}\\)[^;]{0,200}?\\(\`([0-9a-f]{64})\`\\)`))?.[1];
            if (!found) throw new Error('bansosmail.com: server function not found');
            return found;
        };

        return {
            domains: hash(main, main.match(/listPublicDomains:\(\)=>([\w$]+)\(\),generateRandomUsername/)?.[1]),
            open: hash(main, main.match(/openPublic:[\w$]+=>([\w$]+)\(\{data:/)?.[1]),
            messages: hash(inbox, inbox.match(/listMessages:async [\w$]+=>([\w$]+)\(\{data:\{inboxId:/)?.[1])
        };
    }

    async call(name: 'domains' | 'open' | 'messages', data?: Record<string, string>) {
        bansosmail$com.$fns ??= this.findFns().catch(e => {
            bansosmail$com.$fns = undefined;
            throw e;
        });
        const fns = await bansosmail$com.$fns;

        const object = (i: number, value: Record<string, object>) => ({ t: 10, i, p: { k: Object.keys(value), v: Object.values(value) }, o: 0 });
        const body = data && JSON.stringify({ t: object(0, { data: object(1, Object.fromEntries(Object.entries(data).map(([k, s]) => [k, { t: 1, s }]))) }), f: 63, m: [] });

        const req = await fish(`${base}/_serverFn/${fns[name]}`, {
            method: body ? 'POST' : 'GET',
            headers: { 'x-tsr-serverfn': 'true', 'accept': 'application/x-ndjson, application/json', 'content-type': 'application/json', 'origin': base },
            body
        });
        if (!req.ok) {
            bansosmail$com.$fns = undefined;
            throw new Error(`bansosmail.com: ${name} returned ${req.status}`);
        }

        return decode(await req.json() as Node).result;
    }

    async getDomains(): Promise<string[]> {
        const domains = await this.call('domains') as { domain: string, state: string }[];

        return domains.filter(d => d.state === 'ACTIVE').map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@') as [string, string];

        const res = await this.call('open', { username, domain }) as { kind: string, inbox?: { id: string } };
        if (!res.inbox) throw new Error(`bansosmail.com: ${address} is ${res.kind}`);

        this.$inbox = res.inbox.id;
    }

    async getMail(address: string): Promise<Mail[]> {
        const mails = await this.call('messages', { inboxId: this.$inbox }) as { id: string, fromAddress: string, subject: string, htmlBody: string | null, textBody: string | null, receivedAt: string }[];

        return mails.map(m => ({
            id: m.id,
            from: m.fromAddress,
            to: address,
            subject: m.subject,
            body: m.htmlBody || m.textBody || '',
            date: new Date(m.receivedAt).getTime()
        }));
    }
}
