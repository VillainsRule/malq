import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class botmail$site implements ProviderImpl {
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://botmail.site/pub/domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [local, domain] = address.split('@');

        const req = await fish('https://botmail.site/pub/mailbox', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ local, domain })
        });

        const res = await req.json() as { token: string };

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish('https://botmail.site/pub/inbox', {
            headers: { authorization: `Bearer ${this.$token}` }
        });

        const res = await req.json() as {
            messages: {
                from_email?: string,
                from_addr?: string,
                subject: string,
                html?: string,
                text?: string,
                received_at: number
            }[]
        };

        return res.messages.map((email) => ({
            from: email.from_email || email.from_addr || '',
            to: address,
            subject: email.subject,
            body: email.html || email.text || '',
            date: email.received_at * 1000
        }));
    }
}
