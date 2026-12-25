import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class mydisposable$email implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://mydisposable.email/');
        const res = await req.text();
        return [...new Set([...res.matchAll(/<option value="([^"]+\.[^"]+)"/g)].map((e) => e[1]))];
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://mydisposable.email/api/inbox?address=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string;
                from: string;
                subject: string;
                date: string;
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!(email.id in this.bodies)) {
                const bodyReq = await fish(`https://mydisposable.email/api/inbox/message?address=${encodeURIComponent(address)}&id=${encodeURIComponent(email.id)}`);
                const bodyRes = await bodyReq.json() as { message: { html: string | null; text: string | null } };
                this.bodies[email.id] = bodyRes.message.html || bodyRes.message.text || '';
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.date).getTime()
            };
        }));
    }
}
