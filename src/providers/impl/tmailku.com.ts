import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tmailku$com implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://tmailku.com/api/public/domains');
        const res = await req.json() as { domains: { domain: string }[] };

        return res.domains.map(d => d.domain);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tmailku.com/api/public/emails/${encodeURIComponent(address)}`);
        const res = await req.json() as {
            emails: {
                id: number,
                from: string,
                to: string,
                subject: string,
                body_html: string,
                body_text: string,
                received_at: string
            }[]
        };

        return res.emails.map((email) => ({
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.body_html || email.body_text,
            date: new Date(email.received_at.replace(' ', 'T').replace(/(Z|\+00:00)?$/, 'Z')).getTime()
        }));
    }
}
