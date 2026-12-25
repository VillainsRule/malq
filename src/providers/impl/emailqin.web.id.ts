import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class emailqin$web$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://emailqin.web.id/api/domains');
        const res = await req.json() as { domains: { domain: string, status: string }[] };

        return res.domains.filter(d => d.status === 'verified').map(d => d.domain);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://emailqin.web.id/api/inbox/${encodeURIComponent(address)}`);
        const res = await req.json() as {
            messages: {
                id: string,
                from_addr: string,
                subject: string,
                intro: string,
                created_at: number
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://emailqin.web.id/api/messages/${email.id}`);
                const bodyRes = await bodyReq.json() as { html_body?: string, text_body?: string };
                const body = bodyRes.html_body || bodyRes.text_body;
                if (body) this.bodies[email.id] = body;
            }

            return {
                from: email.from_addr,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || email.intro,
                date: email.created_at
            };
        }));
    }
}
