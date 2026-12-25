import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class my0b$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://my0b.my.id/api/domains');
        const res = await req.json() as { domains: string[] };
        return res.domains;
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://my0b.my.id/api/emails?address=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            emails: {
                id: string;
                sender: string;
                subject: string;
                created_at: number;
            }[]
        };

        return Promise.all(res.emails.map(async (email) => {
            if (!(email.id in this.bodies)) {
                const bodyReq = await fish(`https://my0b.my.id/api/email/${email.id}`);
                const bodyRes = await bodyReq.json() as { email: { html_body: string | null; text_body: string | null } };
                this.bodies[email.id] = bodyRes.email.html_body || bodyRes.email.text_body || '';
            }

            return {
                id: email.id,
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: email.created_at
            };
        }));
    }
}
