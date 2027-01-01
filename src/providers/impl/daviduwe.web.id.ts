import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class daviduwe$web$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://daviduwe.web.id/api/domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const req = await fish('https://daviduwe.web.id/api/mailboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name, domain })
        });

        const res = await req.json() as { token: string };

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const base = `https://daviduwe.web.id/api/mailboxes/${encodeURIComponent(address)}/messages`;
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish(base, { headers });
        const res = await req.json() as {
            messages: {
                id: string,
                sender: string,
                subject: string,
                received_at: number
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`${base}/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { html_body?: string, text_body?: string };

                this.bodies[email.id] = bodyRes.html_body || bodyRes.text_body || '';
            }

            return {
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: email.received_at * 1000
            };
        }));
    }
}
