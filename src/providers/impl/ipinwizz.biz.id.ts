import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const host = 'https://temp.ipinwizz.biz.id';

export default class ipinwizz$biz$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish(`${host}/api/domains`);
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        await fish(`${host}/api/inbox/create`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ domain: address.split('@')[1], suggestedAddress: address })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`${host}/api/inbox/${encodeURIComponent(address)}/messages`);
        const res = await req.json() as {
            messages: { id: string, from: string, subject: string, createdAt: string | number }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`${host}/api/message/${encodeURIComponent(email.id)}`);
                const body = await bodyReq.json() as { html: string, text: string };
                this.bodies[email.id] = body.html || body.text;
            }

            return {
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.createdAt).getTime()
            };
        }));
    }
}
