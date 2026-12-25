import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class thatmails$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://thatmails.com/');
        const html = await req.text();

        return [...html.matchAll(/<option value="([^"]+\.[^"]+)"/g)].map((m) => m[1]!);
    }

    async createInbox(address: string): Promise<void> {
        const [prefix, domain] = address.split('@');

        const req = await fish('https://thatmails.com/api/emails/generate', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ prefix, domain, password: Math.random().toString(36).slice(2, 14) })
        });

        const res = await req.json() as { token?: string, error?: string };
        if (!res.token) throw new Error(res.error || 'failed to create inbox');

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };
        const req = await fish('https://thatmails.com/api/emails/list', { headers });

        const res = await req.json() as {
            emails: {
                id: number,
                from: string,
                subject: string,
                receivedAt: string
            }[]
        };

        return Promise.all(res.emails.map(async (email) => {
            const id = String(email.id);

            if (!this.bodies[id]) {
                const bodyReq = await fish(`https://thatmails.com/api/emails/${id}`, { headers });
                const bodyRes = await bodyReq.json() as { email: { html: string, text: string } };

                this.bodies[id] = bodyRes.email.html || bodyRes.email.text;
            }

            return {
                id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[id]!,
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
