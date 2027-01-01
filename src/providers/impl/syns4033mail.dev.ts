import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class syns4033mail$dev implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://syns4033mail.dev/pub/domains');
        const res = await req.json() as { data: { domains: { domain: string }[] } };
        const domains = res.data.domains.map(d => d.domain);
        const usable = await Promise.all(domains.map(d => dns.resolveMx(d).then(mx => mx.length > 0, () => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        const req = await fish('https://syns4033mail.dev/pub/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ count: 1, domain, username }) });
        const res = await req.json() as { data?: { email: string } };
        if (res.data?.email !== address) throw new Error(`syns4033mail.dev inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://syns4033mail.dev/pub/inbox/${encodeURIComponent(address)}`);
        const res = await req.json() as {
            data: {
                emails: {
                    id: string,
                    from_address: string,
                    subject: string,
                    created_at: string
                }[]
            }
        };

        return Promise.all(res.data.emails.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://syns4033mail.dev/pub/email/${email.id}`);
                const bodyRes = await bodyReq.json() as { data?: { html_content?: string, text_content?: string } };
                const body = bodyRes.data?.html_content || bodyRes.data?.text_content || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: String(email.id),
                from: email.from_address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || '',
                date: new Date(email.created_at.replace(' ', 'T').replace(/(Z|[+-]\d\d:\d\d)?$/, (_, z) => z ?? 'Z')).getTime()
            };
        }));
    }
}
