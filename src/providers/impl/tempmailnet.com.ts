import { parse } from 'node-html-parser';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmailnet$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmailnet.com/');
        const res = await req.text();

        return parse(res).querySelectorAll('#tempDomain option').map(o => o.getAttribute('value')!);
    }

    async createInbox(address: string): Promise<void> {
        const [local, domain] = address.split('@');

        await fish('https://tempmailnet.com/api/new', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ local, domain })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempmailnet.com/api/inbox?address=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            mails: {
                id: string,
                from: string,
                subject: string,
                date: string
            }[]
        };

        for (const email of res.mails) {
            if (email.id in this.bodies) continue;

            const bodyReq = await fish(`https://tempmailnet.com/api/mail?address=${encodeURIComponent(address)}&id=${encodeURIComponent(email.id)}`);
            const bodyRes = await bodyReq.json() as { body: string };

            this.bodies[email.id] = bodyRes.body;
        }

        return res.mails.map((email) => ({
            from: email.from,
            to: address,
            subject: email.subject,
            body: this.bodies[email.id],
            date: new Date(email.date).getTime()
        }));
    }
}
