import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmail$cfd implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmail.cfd/api/config');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        const req = await fish('https://tempmail.cfd/api/inbox', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ username, domain })
        });

        const res = await req.json() as { token: string };

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish('https://tempmail.cfd/api/messages', { headers });
        const res = await req.json() as { id: string, from: { address: string }, subject: string, receivedAt: number }[];

        return Promise.all(res.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://tempmail.cfd/api/messages/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { html?: string, text?: string };
                this.bodies[email.id] = bodyRes.html || bodyRes.text || '';
            }

            return {
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.receivedAt
            };
        }));
    }
}
