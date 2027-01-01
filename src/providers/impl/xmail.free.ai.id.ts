import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class xmail$free$ai$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://xmail.free.ai.id/ui-api/domains');
        const res = await req.json() as { active: string[] };

        return res.active;
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://xmail.free.ai.id/ui-api/mailbox?address=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            id: string,
            from: string,
            subject: string,
            date: string
        }[];

        await Promise.all(res.filter((m) => !(m.id in this.bodies)).map(async (m) => {
            const bodyReq = await fish(`https://xmail.free.ai.id/ui-api/message?address=${encodeURIComponent(address)}&id=${encodeURIComponent(m.id)}`);
            const bodyRes = await bodyReq.json() as { body: { html?: string, text?: string } };

            this.bodies[m.id] = bodyRes.body.html || bodyRes.body.text || '';
        }));

        return res.map((m) => ({
            from: m.from.replace(/^<|>$/g, ''),
            to: address,
            subject: m.subject,
            body: this.bodies[m.id],
            date: new Date(m.date).getTime()
        }));
    }
}
