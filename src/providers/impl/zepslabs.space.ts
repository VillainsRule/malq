import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class zepslabs$space implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://zepslabs.space/api/v1/public/config');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://zepslabs.space/api/v1/public/messages?email=${encodeURIComponent(address)}&limit=30`);

        const res = await req.json() as {
            data: {
                id: string,
                senderEmail: string,
                subject: string,
                receivedAt: string
            }[]
        };

        return Promise.all(res.data.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://zepslabs.space/api/v1/public/messages/${email.id}?email=${encodeURIComponent(address)}`);
                const bodyRes = await bodyReq.json() as { htmlBody?: string, textBody: string };

                this.bodies[email.id] = bodyRes.htmlBody || bodyRes.textBody;
            }

            return {
                id: email.id,
                from: email.senderEmail,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
