import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class minekeneko$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://www.minekeneko.my.id/');
        const res = await req.text();

        const scripts = [...res.matchAll(/src="(\/_next\/static\/chunks\/[^"]+\.js)"/g)].map(m => m[1]);

        for (const script of scripts) {
            const js = await (await fish(`https://www.minekeneko.my.id${script}`)).text();
            const list = js.match(/"(minekeneko\.my\.id,[a-z0-9.,-]+)"\.split\(","\)/);
            if (list) return list[1].split(',');
        }

        throw new Error('minekeneko.my.id: domain list not found');
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://www.minekeneko.my.id/api/inbox/${encodeURIComponent(address)}`);

        const res = await req.json() as {
            emails: {
                id: string,
                from: string,
                subject: string,
                receivedAt: string
            }[]
        };

        await Promise.all(res.emails.filter(e => !(e.id in this.bodies)).map(async (email) => {
            const bodyReq = await fish(`https://www.minekeneko.my.id/api/email/${email.id}`);
            const bodyRes = await bodyReq.json() as { bodyText: string, bodyHtml: string };

            this.bodies[email.id] = bodyRes.bodyHtml || bodyRes.bodyText;
        }));

        return res.emails.map((email) => ({
            id: email.id,
            from: email.from,
            to: address,
            subject: email.subject,
            body: this.bodies[email.id],
            date: new Date(email.receivedAt).getTime()
        }));
    }
}
