import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class duckmail$qinnaonao$com implements ProviderImpl {
    $token = '';

    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://duckmail.qinnaonao.com/api/mail?endpoint=%2Fdomains');
        const res = await req.json() as { 'hydra:member': { domain: string, isVerified: boolean, isPrivate?: boolean }[] };

        return res['hydra:member'].filter(d => d.isVerified && !d.isPrivate).map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const password = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2).toUpperCase();
        const init = {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ address, password })
        };

        const account = await fish('https://duckmail.qinnaonao.com/api/mail?endpoint=%2Faccounts', init);
        if (!account.ok) throw new Error(`duckmail.qinnaonao.com: account returned ${account.status}`);

        const req = await fish('https://duckmail.qinnaonao.com/api/mail?endpoint=%2Ftoken', init);
        const res = await req.json() as { token?: string };
        if (!res.token) throw new Error('duckmail.qinnaonao.com: no token');

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish('https://duckmail.qinnaonao.com/api/mail?endpoint=%2Fmessages%3Fpage%3D1', { headers });
        const res = await req.json() as { 'hydra:member': { id: string, from: { address: string }, subject: string, createdAt: string }[] };

        return Promise.all(res['hydra:member'].map(async (m) => {
            if (!this.bodies[m.id]) {
                const bodyReq = await fish(`https://duckmail.qinnaonao.com/api/mail?endpoint=%2Fmessages%2F${encodeURIComponent(m.id)}`, { headers });
                const bodyRes = await bodyReq.json() as { html?: string[], text?: string };
                this.bodies[m.id] = bodyRes.html?.join('') || bodyRes.text || '';
            }

            return {
                id: m.id,
                from: m.from.address,
                to: address,
                subject: m.subject,
                body: this.bodies[m.id]!,
                date: new Date(m.createdAt).getTime()
            };
        }));
    }
}
