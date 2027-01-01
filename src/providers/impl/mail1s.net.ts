import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const headers = { 'content-type': 'application/json' };

export default class mail1s$net implements ProviderImpl {
    bodies: Record<string, string> = {};

    ids: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://mail1s.net/api/public/domains');
        const res = await req.json() as { domains: { id: string, domain: string, paidPlanOnly: boolean, accessible: boolean }[] };

        const free = res.domains.filter(d => !d.paidPlanOnly && d.accessible);
        this.ids = Object.fromEntries(free.map(d => [d.domain, d.id]));

        return free.map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const [localPart, domain] = address.split('@');
        if (!this.ids[domain!]) await this.getDomains();

        const req = await fish('https://mail1s.net/api/public/generate-address', { method: 'POST', headers, body: JSON.stringify({ domainId: this.ids[domain!], localPart }) });
        const res = await req.json() as { address?: string };
        if (res.address !== address) throw new Error(`mail1s.net inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://mail1s.net/api/messages?email=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string,
                from: string,
                subject: string,
                date: string,
                text?: string,
                html?: string
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://mail1s.net/api/messages/${email.id}?email=${encodeURIComponent(address)}`);
                const bodyRes = await bodyReq.json() as { message?: { text?: string, html?: string }, text?: string, html?: string };
                const detail = bodyRes.message ?? bodyRes;
                const body = detail.html || detail.text || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || email.html || email.text || '',
                date: new Date(email.date).getTime()
            };
        }));
    }
}
