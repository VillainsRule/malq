import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class temp$mail$io implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://api.internal.temp-mail.io/api/v3/domains');
        const res = await req.json() as { domains: { name: string, type: string }[] };

        return res.domains.filter(d => d.type === 'public').map(d => d.name);
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const req = await fish('https://api.internal.temp-mail.io/api/v3/email/new', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, domain }) });
        const res = await req.json() as { email?: string };
        if (res.email !== address) throw new Error(`temp-mail.io inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://api.internal.temp-mail.io/api/v3/email/${address}/messages`);
        const res = await req.json() as {
            id: string,
            from: string,
            subject: string,
            body_text?: string,
            body_html?: string,
            created_at: string
        }[];

        return res.map(email => ({
            id: email.id,
            from: email.from.match(/<(.*?)>/)?.[1] ?? email.from,
            to: address,
            subject: email.subject,
            body: email.body_html || email.body_text || '',
            date: new Date(email.created_at).getTime()
        }));
    }
}
