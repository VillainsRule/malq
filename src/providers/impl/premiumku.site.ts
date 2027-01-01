import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class premiumku$site implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://premiumku.site/api/config');
        const res = await req.json() as { domains: string[] };
        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        await fish('https://premiumku.site/api/custom', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ webId: `web_${name}`, name, domain })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://premiumku.site/api/inbox/${encodeURIComponent(address)}`);
        const res = await req.json() as {
            id: string;
            from: string;
            subject: string;
            date: string;
        }[];

        return Promise.all(res.map(async (email) => {
            if (!(email.id in this.bodies)) {
                const bodyReq = await fish(`https://premiumku.site/api/view/${encodeURIComponent(address)}/${email.id}`);
                this.bodies[email.id] = await bodyReq.text();
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.date.replace(/(\d+)\/(\d+)\/(\d+), (\d+)\.(\d+)\.(\d+)/, (_, d, m, y, h, i, s) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${i}:${s}+07:00`)).getTime()
            };
        }));
    }
}
