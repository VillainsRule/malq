import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmail$beer implements ProviderImpl {
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmail.beer/papi/me');
        const res = await req.json() as { shared: string[] };

        const usable = await Promise.all(res.shared.map(d => dns.resolveMx(d).then(mx => mx.some(r => r.exchange === 'mail.harmanlawllp.com'), () => false)));

        return res.shared.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const req = await fish('https://tempmail.beer/papi/inbox/new', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name, domain })
        });
        const res = await req.json() as { token: string };

        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempmail.beer/papi/inbox?token=${this.$token}`);
        const res = await req.json() as {
            from: string,
            subject: string,
            html_body: string,
            text_body: string,
            received_at: string
        }[];

        return res.map((email) => ({
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.html_body || email.text_body,
            date: new Date(email.received_at).getTime()
        }));
    }
}
