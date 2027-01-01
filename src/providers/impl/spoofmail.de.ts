import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class spoofmail$de implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();

    async $request(path: string, init: RequestInit = {}) {
        const req = await fish(`https://spoofmail.de${path}`, { ...init, redirect: 'manual', headers: { ...init.headers, 'cookie': this.$jar.getCookie(), 'x-requested-with': 'XMLHttpRequest' } });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        return req;
    }

    async getDomains(): Promise<string[]> {
        const html = await (await fish('https://spoofmail.de/')).text();

        return [...new Set([...html.matchAll(/<option[^>]*value="@?([a-z0-9-]+\.[a-z]{2,})"/g)].map(m => m[1]!))];
    }

    async createInbox(address: string): Promise<void> {
        const [alias, domain] = address.split('@');

        const html = await (await this.$request('/')).text();
        const _token = html.match(/name="_token" value="(.*?)"/)?.[1] || '';

        const req = await this.$request('/login', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ _token, alias, domain }).toString()
        });
        if (req.status !== 302) throw new Error(`spoofmail.de inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const res = await (await this.$request('/api/mailbox')).json() as {
            messages: { id: string, from: string[], subject: string, created_at: number[] }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) this.bodies[email.id] = await (await this.$request(`/api/mailbox/read?id=m${email.id}`)).text();

            return {
                id: String(email.id),
                from: email.from[0]!,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.created_at[0]! * 1000
            };
        }));
    }
}
