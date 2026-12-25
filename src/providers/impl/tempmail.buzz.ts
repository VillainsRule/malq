import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmail$buzz implements ProviderImpl {
    bodies: Record<string, string> = {};

    $inbox = '';
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmail.buzz/api/v1/domains');
        const res = await req.json() as { data: { domain: string, mxVerified: boolean }[] };

        return res.data.filter(d => d.mxVerified).map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const [prefix, domain] = address.split('@');

        const req = await fish('https://tempmail.buzz/api/v1/inboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ prefix, domain })
        });

        const res = await req.json() as { data: { id: string, token: string } };

        this.$inbox = res.data.id;
        this.$token = res.data.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const url = `https://tempmail.buzz/api/v1/inboxes/${this.$inbox}/messages`;
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish(`${url}?limit=50`, { headers });
        const res = await req.json() as { data: { id: string, from: { address: string }, subject: string, receivedAt: number }[] };

        return Promise.all(res.data.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`${url}/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { data: { html?: string, text?: string } };
                this.bodies[email.id] = bodyRes.data.html || bodyRes.data.text || '';
            }

            return {
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.receivedAt * 1000
            };
        }));
    }
}
