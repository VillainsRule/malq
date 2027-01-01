import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempikwenakbanget$surelkilat$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $session = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempikwenakbanget.surelkilat.my.id/api/config');
        const res = await req.json() as { mailDomains: string[] };

        return res.mailDomains;
    }

    async createInbox(address: string): Promise<void> {
        const [localPart, domain] = address.split('@');

        const sessionReq = await fish('https://tempikwenakbanget.surelkilat.my.id/api/session');
        this.$session = (await sessionReq.json() as { sessionId: string }).sessionId;

        const req = await fish('https://tempikwenakbanget.surelkilat.my.id/api/inboxes', { method: 'POST', headers: { 'content-type': 'application/json', 'x-session-id': this.$session }, body: JSON.stringify({ localPart, domain }) });
        const res = await req.json() as { address?: string };
        if (res.address !== address) throw new Error(`tempikwenakbanget inbox creation failed: ${req.status}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { 'x-session-id': this.$session };

        const req = await fish(`https://tempikwenakbanget.surelkilat.my.id/api/inboxes/${encodeURIComponent(address)}/messages`, { headers });
        const res = await req.json() as {
            id: string,
            from: { address: string },
            subject: string,
            preview?: string,
            receivedAt: string
        }[];

        return Promise.all(res.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://tempikwenakbanget.surelkilat.my.id/api/messages/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { html?: string, text?: string };
                const body = bodyRes.html || bodyRes.text || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: String(email.id),
                from: email.from.address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || email.preview || '',
                date: new Date(email.receivedAt).getTime()
            };
        }));
    }
}
