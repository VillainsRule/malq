import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const headers = { 'accept': 'application/json', 'content-type': 'application/json', 'origin': 'https://tempmail.io.vn', 'referer': 'https://tempmail.io.vn/' };

export default class tempmail$io$vn implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://api.tempmail.io.vn/v1/domains', { headers });
        const res = await req.json() as { domains: { name: string }[] };

        return res.domains.map(d => d.name);
    }

    async createInbox(address: string): Promise<void> {
        const [alias, domain] = address.split('@');

        const req = await fish('https://api.tempmail.io.vn/v1/inboxes', { method: 'POST', headers, body: JSON.stringify({ alias, domain }) });
        const res = await req.json() as { token?: string, error?: { message?: string } };
        if (!res.token) throw new Error(`tempmail.io.vn inbox creation failed: ${res.error?.message ?? req.status}`);

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://api.tempmail.io.vn/v1/inboxes/${encodeURIComponent(this.$token)}/messages`, { headers });
        const res = await req.json() as {
            messages: {
                id: string,
                from: string,
                subject: string,
                preview?: string,
                receivedAt: string
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://api.tempmail.io.vn/v1/inboxes/${encodeURIComponent(this.$token)}/messages/${encodeURIComponent(email.id)}`, { headers });
                const bodyRes = await bodyReq.json() as { content?: string, html?: string, text?: string };
                const body = bodyRes.html || bodyRes.content || bodyRes.text || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || email.preview || '',
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
