import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmail$vladkuznetsov996$workers$dev implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmail.vladkuznetsov996.workers.dev/');
        const res = await req.text();

        return JSON.parse(res.match(/var DOMAINS = (\[.*?\]);/)![1]);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempmail.vladkuznetsov996.workers.dev/api/messages?to=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string,
                from_addr: string,
                subject: string,
                created_at: number
            }[]
        };

        await Promise.all(res.messages.filter((m) => !(m.id in this.bodies)).map(async (m) => {
            const bodyReq = await fish(`https://tempmail.vladkuznetsov996.workers.dev/api/message?id=${encodeURIComponent(m.id)}`);
            const bodyRes = await bodyReq.json() as { html_body?: string, text_body?: string };

            this.bodies[m.id] = bodyRes.html_body || bodyRes.text_body || '';
        }));

        return res.messages.map((m) => ({
            from: m.from_addr,
            to: address,
            subject: m.subject,
            body: this.bodies[m.id],
            date: new Date(m.created_at).getTime()
        }));
    }
}
