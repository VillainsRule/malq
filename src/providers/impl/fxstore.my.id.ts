import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class fxstore$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://fxstore.my.id/api/domains');
        const res = await req.json() as { 'hydra:member': { domain: string, isVerified: boolean }[] };

        return res['hydra:member'].filter((e) => e.isVerified).map((e) => e.domain);
    }

    async createInbox(address: string): Promise<void> {
        const req = await fish('https://fxstore.my.id/api/custom', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ address })
        });

        const res = await req.json() as { token: string };

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish('https://fxstore.my.id/api/messages', { headers });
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
                const bodyReq = await fish(`https://fxstore.my.id/api/messages/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { text?: string, html?: string[] };

                this.bodies[email.id] = bodyRes.html?.join('') || bodyRes.text || '';
            }

            return {
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.createdAt.replace(' ', 'T') + 'Z').getTime()
            };
        }));
    }
}
