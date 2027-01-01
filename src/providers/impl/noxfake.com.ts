import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class noxfake$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();
    $csrf = '';

    async $page() {
        const req = await fish('https://noxfake.com/nox/en/', { headers: { cookie: this.$jar.getCookie() } });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        const html = await req.text();
        this.$csrf = html.match(/id="csrf-token-field"[^>]*value="(.*?)"/)?.[1] ?? '';

        return html;
    }

    async $api<T>(fields: Record<string, string>): Promise<T> {
        const req = await fish('https://noxfake.com/api/index.php', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-csrf-token': this.$csrf, 'cookie': this.$jar.getCookie() },
            body: new URLSearchParams(fields).toString()
        });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        return await req.json() as T;
    }

    async getDomains(): Promise<string[]> {
        const html = await this.$page();

        return [...new Set([...html.matchAll(/<option[^>]*value="@?([a-z0-9-]+\.[a-z.]+)"/g)].map(m => m[1]!))];
    }

    async createInbox(address: string): Promise<void> {
        const [local, domain] = address.split('@');

        await this.$page();

        const res = await this.$api<{ ok: boolean }>({ action: 'generate_custom', local: local!, domain: domain! });
        if (!res.ok) throw new Error('noxfake.com inbox creation failed');
    }

    async getMail(address: string): Promise<Mail[]> {
        const res = await this.$api<{ mails: { id: string, from: string, subject: string, date: number }[] }>({ action: 'inbox', email: address });

        return Promise.all(res.mails.map(async (email) => {
            if (!this.bodies[email.id]) {
                const { mail } = await this.$api<{ mail: { body?: string, html?: string } }>({ action: 'read', id: String(email.id), email: address });
                const body = mail.html || mail.body || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: String(email.id),
                from: email.from.match(/<(.*?)>/)?.[1] ?? email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || '',
                date: email.date * 1000
            };
        }));
    }
}
