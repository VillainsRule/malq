import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class remail$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://remail.my.id/config.js');
        const res = await req.text();
        return JSON.parse(res.match(/"domains":(\[.*?\])/)![1]);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://remail.my.id/api/inbox?address=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string;
                from: string;
                subject: string;
                receivedAt: number;
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!(email.id in this.bodies)) {
                const bodyReq = await fish(`https://remail.my.id/api/message?id=${encodeURIComponent(email.id)}&address=${encodeURIComponent(address)}`);
                const bodyRes = await bodyReq.json() as { message: { text: string | null; html?: string | null } };
                this.bodies[email.id] = bodyRes.message.html || bodyRes.message.text || '';
            }

            return {
                id: email.id,
                from: email.from.replace(/^<(.*)>$/, '$1'),
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: email.receivedAt * 1000
            };
        }));
    }
}
