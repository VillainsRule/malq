import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempyx$top implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempyx.top/app.js');
        const res = await req.text();

        return JSON.parse(res.match(/var DOMAINS = (\[.*?\]);/)![1]);
    }

    async createInbox(address: string): Promise<void> {
        await fish('https://tempyx.top/api/box', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ addr: address, ttl_h: 72 })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempyx.top/api/inbox?addr=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string,
                sender: string,
                subject: string,
                created_at: number
            }[]
        };

        await Promise.all(res.messages.filter((m) => !(m.id in this.bodies)).map(async (m) => {
            const bodyReq = await fish(`https://tempyx.top/api/mail?addr=${encodeURIComponent(address)}&id=${encodeURIComponent(m.id)}`);
            const bodyRes = await bodyReq.json() as { html?: string, text?: string };

            this.bodies[m.id] = bodyRes.html || bodyRes.text || '';
        }));

        return res.messages.map((m) => ({
            from: m.sender,
            to: address,
            subject: m.subject,
            body: this.bodies[m.id],
            date: new Date(m.created_at).getTime()
        }));
    }
}
