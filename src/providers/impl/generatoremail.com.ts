import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class generatoremail$com implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://generatoremail.com/api/public/domains');
        const res = await req.json() as { name: string, active: boolean, tier: string }[];

        return res.filter(d => d.active && d.tier === 'free').map(d => d.name);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://generatoremail.com/api/public/inbox?email=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            from: string,
            subject: string,
            date: string,
            body: string
        }[];

        return res.map((email) => ({
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.body,
            date: new Date(email.date).getTime()
        }));
    }
}
