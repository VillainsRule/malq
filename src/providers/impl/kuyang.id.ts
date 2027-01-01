import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const apikey = 'asjdmksajdmalksdsa6672532';

export default class kuyang$id implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://kuyang.id/mail/GetDomains', { headers: { apikey } });
        const res = await req.json() as { domains: { domain: string }[] };

        const domains = res.domains.map(d => d.domain);
        const usable = await Promise.all(domains.map(d => dns.resolveMx(d).then(mx => mx.some(r => r.exchange === 'mx.kuyang.id'), () => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://kuyang.id/mail/GetMessages?address=${encodeURIComponent(address)}`, { headers: { apikey } });
        const res = await req.json() as {
            messages: {
                from: string,
                subject: string,
                date: number,
                html: string,
                text: string
            }[]
        };

        return res.messages.map((email) => ({
            from: email.from,
            to: address,
            subject: email.subject,
            body: email.html || email.text,
            date: email.date
        }));
    }
}
