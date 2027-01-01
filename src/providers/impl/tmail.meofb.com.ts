import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tmail$meofb$com implements ProviderImpl {
    bodies: Record<string, string> = {};
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tmail.meofb.com/');
        const res = await req.text();

        return JSON.parse(res.match(/id="bootConfig" type="application\/json">(.*?)<\/script>/s)![1]).mailDomains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const req = await fish('https://tmail.meofb.com/api/mailboxes/open', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name, domain })
        });
        const res = await req.json() as { data: { access_token: string } };

        this.$token = res.data.access_token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish('https://tmail.meofb.com/api/mailboxes/current/messages?limit=50&page=1', { headers });
        const res = await req.json() as {
            data: {
                items: {
                    id: number,
                    from_email: string,
                    subject: string,
                    received_ts: number
                }[]
            }
        };

        await Promise.all(res.data.items.filter((m) => !(m.id in this.bodies)).map(async (m) => {
            const bodyReq = await fish(`https://tmail.meofb.com/api/messages/${m.id}`, { headers });
            const bodyRes = await bodyReq.json() as { data: { html?: string, text?: string } };

            this.bodies[m.id] = bodyRes.data.html || bodyRes.data.text || '';
        }));

        return res.data.items.map((m) => ({
            from: m.from_email,
            to: address,
            subject: m.subject,
            body: this.bodies[m.id],
            date: m.received_ts * 1000
        }));
    }
}
