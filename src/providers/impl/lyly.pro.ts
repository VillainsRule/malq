import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class lyly$pro implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://lyly.pro/api/domains');
        const res = await req.json() as { data: { domain: string, privacy: string, status: string }[] };

        return res.data.filter(d => d.privacy === 'shared' && d.status === 'active').map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const [local, domain] = address.split('@');

        const req = await fish('https://lyly.pro/api/mailboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ domain, local })
        });

        const res = await req.json() as { ok: boolean };
        if (!res.ok) throw new Error('lyly.pro: createInbox: ' + JSON.stringify(res));
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://lyly.pro/api/mailboxes/${encodeURIComponent(address)}/messages?after=0`);
        const res = await req.json() as {
            data: {
                messages: {
                    id: string,
                    from_addr: string,
                    subject: string,
                    received_at: number
                }[]
            }
        };

        return Promise.all(res.data.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://lyly.pro/api/messages/${email.id}`);
                const { data } = await bodyReq.json() as { data: { html_body?: string, text_body?: string } };
                this.bodies[email.id] = data.html_body || data.text_body || '';
            }

            return {
                id: email.id,
                from: email.from_addr,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.received_at
            };
        }));
    }
}
