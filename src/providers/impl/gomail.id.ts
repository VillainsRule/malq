import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const headers = {
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    origin: 'https://gomail.id',
    referer: 'https://gomail.id/',
    'sec-fetch-site': 'same-origin'
};

export default class gomail$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://gomail.id/api/inbox', { headers });
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        await fish('https://gomail.id/api/inbox', {
            method: 'POST',
            headers: { ...headers, 'content-type': 'application/json' },
            body: JSON.stringify({ username, domain })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://gomail.id/api/messages?address=${encodeURIComponent(address)}`, { headers });
        const res = await req.json() as {
            messages: { id: string, fromName: string, fromAddr: string, subject: string, receivedAt: string }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://gomail.id/api/messages/${email.id}`, { headers });
                const body = await bodyReq.json() as { html: string, text: string };
                this.bodies[email.id] = body.html || body.text;
            }

            return {
                from: email.fromAddr || email.fromName,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
