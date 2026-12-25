import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tm$mails$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const domains: string[] = [];

        for (let page = 1; ; page++) {
            const req = await fish(`https://tm-mails.com/domains?page=${page}`);
            const res = await req.json() as { 'hydra:totalItems': number, 'hydra:member': { domain: string, isActive: boolean, isPrivate: boolean }[] };

            domains.push(...res['hydra:member'].filter(d => d.isActive && !d.isPrivate).map(d => d.domain));

            if (!res['hydra:member'].length || page * 100 >= res['hydra:totalItems']) return domains;
        }
    }

    async createInbox(address: string): Promise<void> {
        const req = await fish('https://tm-mails.com/token', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ address })
        });

        const res = await req.json() as { token?: string };
        if (!res.token) throw new Error('tm-mails.com: createInbox: ' + JSON.stringify(res));

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish('https://tm-mails.com/messages', { headers });
        const res = await req.json() as {
            'hydra:member': {
                id: string,
                from: { address: string },
                subject: string,
                createdAt: string
            }[]
        };

        return Promise.all(res['hydra:member'].map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://tm-mails.com/messages/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { text?: string, html?: string[] };
                this.bodies[email.id] = bodyRes.html?.join('') || bodyRes.text || '';
            }

            return {
                id: email.id,
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.createdAt).getTime()
            };
        }));
    }
}
