import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class emailkita$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $cookie = '';

    async $session(): Promise<void> {
        const req = await fish('https://emailkita.my.id/bff/session', { method: 'POST' });

        this.$cookie = req.headers.getSetCookie().map(e => e.split(';')[0]).join('; ');
    }

    async $get(path: string): Promise<Response> {
        const req = await fish(`https://emailkita.my.id${path}`, { headers: { cookie: this.$cookie } });
        if (req.status !== 401) return req;

        await this.$session();

        return fish(`https://emailkita.my.id${path}`, { headers: { cookie: this.$cookie } });
    }

    async getDomains(): Promise<string[]> {
        const req = await this.$get('/bff/domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(_address: string): Promise<void> {
        await this.$session();
    }

    async getMail(address: string): Promise<Mail[]> {
        const path = `/bff/emails/${encodeURIComponent(address)}`;

        const req = await this.$get(path);
        const res = await req.json() as {
            emails: {
                id: string,
                sender_address: string,
                subject: string,
                received_at: number
            }[]
        };

        return Promise.all(res.emails.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await this.$get(`${path}/${email.id}`);
                const bodyRes = await bodyReq.json() as { email: { html_body?: string, text_body?: string } };

                this.bodies[email.id] = bodyRes.email.html_body || bodyRes.email.text_body || '';
            }

            return {
                from: email.sender_address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: email.received_at * 1000
            };
        }));
    }
}
