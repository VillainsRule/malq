import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class throwaway$io implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();

    async $request(path: string, body?: string) {
        const xsrf = this.$jar.getCookie().match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '';

        const req = await fish(`https://throwaway.io${path}`, {
            method: body === undefined ? 'GET' : 'POST',
            headers: {
                'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
                'cookie': this.$jar.getCookie(),
                'x-requested-with': 'XMLHttpRequest',
                'x-xsrf-token': decodeURIComponent(xsrf)
            },
            body
        });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        return req;
    }

    async getDomains(): Promise<string[]> {
        const res = await (await fish('https://throwaway.io/domain-list.json')).json() as { domains: string[] };
        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        await this.$request('/spa/bootstrap');

        const req = await this.$request('/change', new URLSearchParams({ name: name!, domain: domain!, ttl_seconds: '3600' }).toString());
        const res = await req.json() as { mailbox?: string };
        if (res.mailbox !== address) throw new Error(`throwaway.io inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const res = await (await this.$request('/get_messages', '')).json() as {
            messages: {
                id: string,
                from?: string,
                from_email: string,
                subject: string,
                content?: string,
                receivedAtUnix?: number,
                receivedAt?: string,
                received_at?: string
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!email.content && !this.bodies[email.id]) this.bodies[email.id] = await (await this.$request(`/msg/${email.id}`)).text();

            return {
                id: String(email.id),
                from: email.from_email,
                to: address,
                subject: email.subject,
                body: email.content || this.bodies[email.id] || '',
                date: email.receivedAtUnix ? email.receivedAtUnix * 1000 : new Date(email.receivedAt ?? email.received_at!).getTime()
            };
        }));
    }
}
