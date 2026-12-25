import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class xgmail$bond implements ProviderImpl {
    bodies: Record<string, string> = {};

    $headers = { referer: 'https://xgmail.bond/' };

    async getDomains(): Promise<string[]> {
        const req = await fish('https://xgmail.bond/api/domains', { headers: this.$headers });
        const res = await req.json() as { data: { domains: { name: string, is_active: boolean, mx_verified: boolean }[] } };

        return res.data.domains.filter((d) => d.is_active && d.mx_verified).map((d) => d.name);
    }

    async createInbox(address: string): Promise<void> {
        await fish('https://xgmail.bond/api/inboxes/ensure', {
            method: 'POST',
            headers: { ...this.$headers, 'content-type': 'application/json' },
            body: JSON.stringify({ email: address })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://xgmail.bond/api/emails?email=${encodeURIComponent(address)}`, { headers: this.$headers });

        const res = await req.json() as {
            data: {
                emails: {
                    id: string,
                    from: string,
                    subject: string,
                    received_at: string
                }[]
            }
        };

        return Promise.all(res.data.emails.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://xgmail.bond/api/email/${email.id}`, { headers: this.$headers });
                const bodyRes = await bodyReq.json() as { data: { html: string, text: string } };

                this.bodies[email.id] = bodyRes.data.html || bodyRes.data.text;
            }

            return {
                id: email.id,
                from: email.from,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.received_at).getTime()
            };
        }));
    }
}
