import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class mail$hassanai$xyz implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://mail.hassanai.xyz/api/domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://mail.hassanai.xyz/api/inbox?email=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            emails: {
                id: string,
                from: string,
                subject: string,
                body_html: string,
                body_text: string,
                received_at: number
            }[]
        };

        return res.emails.map((email) => ({
            id: email.id,
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.body_html || email.body_text,
            date: email.received_at
        }));
    }
}
