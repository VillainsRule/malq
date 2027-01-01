import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const password = 'Password123!';

export default class cair$eu$cc implements ProviderImpl {
    bodies: Record<string, string> = {};

    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://cair.eu.cc/domains');
        const res = await req.json() as { 'hydra:member': { domain: string, isActive: boolean, isPrivate: boolean }[] };

        return res['hydra:member'].filter(d => d.isActive && !d.isPrivate).map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const body = JSON.stringify({ address, password });

        await fish('https://cair.eu.cc/accounts', { method: 'POST', headers: { 'content-type': 'application/json' }, body });

        const req = await fish('https://cair.eu.cc/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
        const res = await req.json() as { token?: string };
        if (!res.token) throw new Error(`cair.eu.cc inbox creation failed: ${req.status}`);

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const auth = { headers: { authorization: `Bearer ${this.$token}` } };

        const req = await fish('https://cair.eu.cc/messages', auth);
        const res = await req.json() as {
            'hydra:member': {
                id: string,
                from: { address: string },
                subject: string,
                intro?: string,
                createdAt: string
            }[]
        };

        return Promise.all(res['hydra:member'].map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://cair.eu.cc/messages/${email.id}`, auth);
                const bodyRes = await bodyReq.json() as { html?: string | string[], text?: string };
                const body = [bodyRes.html].flat().join('') || bodyRes.text || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: email.id,
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || email.intro || '',
                date: new Date(email.createdAt).getTime()
            };
        }));
    }
}
