import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class fxmail$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://fxmail.my.id/');
        const res = await req.text();

        return [...res.matchAll(/data-domain="(.*?)"/g)].map((e) => e[1]).filter((e) => e.includes('.') && !e.includes('$'));
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://fxmail.my.id/api/messages?email=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            id: number,
            sender: string,
            subject: string,
            created_at: string
        }[];

        return Promise.all(res.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://fxmail.my.id/api/messages/${email.id}?email=${encodeURIComponent(address)}`);
                const bodyRes = await bodyReq.json() as { content_html?: string, content_text?: string };

                this.bodies[email.id] = bodyRes.content_html || bodyRes.content_text || '';
            }

            return {
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.created_at.replace(' ', 'T') + 'Z').getTime()
            };
        }));
    }
}
