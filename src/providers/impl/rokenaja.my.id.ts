import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class rokenaja$my$id implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://api.rokenaja.my.id/api/domains');
        const res = await req.json() as { domains: { domain: string }[] };

        return res.domains.map(d => d.domain);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://api.rokenaja.my.id/api/pub/inbox/${encodeURIComponent(address)}`);

        const res = await req.json() as {
            messages: {
                id: string,
                from: string,
                subject: string,
                body_text: string,
                body_html: string,
                received_at: string
            }[]
        };

        return res.messages.map((email) => ({
            id: email.id,
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.body_html || email.body_text,
            date: new Date(email.received_at.replace(' ', 'T') + 'Z').getTime()
        }));
    }
}
