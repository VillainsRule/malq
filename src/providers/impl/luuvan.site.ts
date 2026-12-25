import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class luuvan$site implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://luuvan.site/');
        const res = await req.text();

        return [...new Set([...res.matchAll(/<option value="([a-z0-9-]+(?:\.[a-z0-9-]+)+)"/g)].map(m => m[1]!))];
    }

    async createInbox(address: string): Promise<void> {
        const req = await fish(`https://luuvan.site/api/public/inbox?address=${encodeURIComponent(address)}`);
        const res = await req.json() as { mailbox?: { address: string } };
        if (!res.mailbox) throw new Error('luuvan.site: createInbox: ' + JSON.stringify(res));
    }

    async getMail(address: string): Promise<Mail[]> {
        const query = `address=${encodeURIComponent(address)}`;

        const req = await fish(`https://luuvan.site/api/public/inbox?${query}`);
        const res = await req.json() as {
            messages: {
                id: string,
                from: string,
                subject: string,
                receivedAt: string
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://luuvan.site/api/public/messages/${encodeURIComponent(email.id)}?${query}`);
                const { message } = await bodyReq.json() as { message: { html?: string, text?: string } };
                this.bodies[email.id] = message.html || message.text || '';
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
