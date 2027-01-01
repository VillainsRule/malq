import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class heyflatimo$com implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const req = await fish('https://heyflatimo.com/api/domains');
        const res = await req.json() as { domainDetails: { domain: string, isVip: boolean }[] };

        return res.domainDetails.filter(d => !d.isVip).map(d => d.domain);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://heyflatimo.com/api/messages?email=${encodeURIComponent(address)}&_t=${Date.now()}`);
        const res = await req.json() as {
            data: {
                id: string,
                sender: string,
                senderAddress?: string,
                subject: string,
                bodyText?: string,
                bodyHtml?: string,
                createdAt: string
            }[]
        };

        return res.data.map(email => ({
            id: String(email.id),
            from: email.senderAddress || email.sender,
            to: address,
            subject: email.subject,
            body: email.bodyHtml || email.bodyText || '',
            date: new Date(email.createdAt).getTime()
        }));
    }
}
