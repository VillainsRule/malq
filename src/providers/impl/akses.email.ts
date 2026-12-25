import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class akses$email implements ProviderImpl {
    cookie: string = '';

    async getDomains(): Promise<string[]> {
        const c = await fish('http://akses.email/');

        const req = await fish('https://akses.email/internal/domains', {
            headers: {
                'cookie': c.headers.get('set-cookie')!,
                'referer': 'https://akses.email/',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
            }
        });
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(_address: string): Promise<void> {
        const c = await fish('http://akses.email/');
        this.cookie = c.headers.get('set-cookie')!;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`http://akses.email/internal/inbox/${encodeURIComponent(address)}?v=`, {
            headers: {
                'cookie': this.cookie,
                'referer': 'https://akses.email/' + address,
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
            }
        });
        const res = await req.json() as {
            mails: {
                id: string,
                from: string,
                subject: string,
                html: string,
                text: string,
                ts: number
            }[]
        };

        return res.mails.map((email) => ({
            id: email.id,
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.html || email.text,
            date: email.ts
        }));
    }
}
