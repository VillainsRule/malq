import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class ikikmail$tech implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://ikikmail.tech/api/v1/public/domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [local_part, domain] = address.split('@');

        const req = await fish('https://ikikmail.tech/api/v1/web/create', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ domain, local_part })
        });
        const res = await req.json() as { address: { token: string } };

        this.$token = res.address.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { 'x-inbox-token': this.$token };

        const req = await fish(`https://ikikmail.tech/api/v1/inbox?address=${encodeURIComponent(address)}`, { headers });
        const res = await req.json() as {
            messages: { id: number, from: string, subject: string, text: string, has_html: boolean, received_at: number }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                let body = email.text;

                if (email.has_html) {
                    const bodyReq = await fish(`https://ikikmail.tech/api/v1/inbox/msg?address=${encodeURIComponent(address)}&id=${email.id}`, { headers });
                    body = (await bodyReq.json() as { html: string }).html || body;
                }

                this.bodies[email.id] = body;
            }

            return {
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.received_at * 1000).getTime()
            };
        }));
    }
}
