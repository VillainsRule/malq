import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class temp$ollamahub$space implements ProviderImpl {
    $jwt = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://temp.ollamahub.space/open_api/settings');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const req = await fish('https://temp.ollamahub.space/api/new_address', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, domain }) });
        const res = await req.json() as { jwt?: string, address?: string };
        if (!res.jwt || res.address !== address) throw new Error(`temp.ollamahub.space inbox creation failed: ${req.status}`);

        this.$jwt = res.jwt;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish('https://temp.ollamahub.space/api/parsed_mails?limit=20&offset=0', { headers: { authorization: `Bearer ${this.$jwt}` } });
        const res = await req.json() as {
            results: {
                id: number,
                source: string,
                sender?: string,
                subject: string,
                html?: string,
                text?: string,
                created_at: string
            }[]
        };

        return res.results.map(email => ({
            id: String(email.id),
            from: email.sender?.match(/<(.*?)>/)?.[1] ?? email.sender ?? email.source,
            to: address,
            subject: email.subject,
            body: email.html || email.text || '',
            date: new Date(email.created_at.replace(' ', 'T').replace(/Z?$/, 'Z')).getTime()
        }));
    }
}
