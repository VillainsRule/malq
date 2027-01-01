import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class rbpremium$biz$id implements ProviderImpl {
    $session = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://rbpremium.biz.id/api/config');
        const res = await req.json() as { mailDomains: string[] };

        return res.mailDomains;
    }

    async createInbox(address: string): Promise<void> {
        const sessionReq = await fish('https://rbpremium.biz.id/api/session');
        const sessionRes = await sessionReq.json() as { sessionId: string };

        this.$session = sessionRes.sessionId;

        const [localPart, domain] = address.split('@');

        const req = await fish('https://rbpremium.biz.id/api/inboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-session-id': this.$session },
            body: JSON.stringify({ localPart, domain })
        });

        if (!req.ok) throw new Error('rbpremium.biz.id: createInbox: ' + await req.text());
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://rbpremium.biz.id/api/inboxes/${encodeURIComponent(address)}/messages`, {
            headers: { 'x-session-id': this.$session }
        });

        const res = await req.json() as {
            id: string,
            from_address: string,
            subject: string,
            body: string,
            received_at: string
        }[];

        return res.map((email) => ({
            id: email.id,
            from: email.from_address,
            to: address,
            subject: email.subject,
            body: email.body,
            date: new Date(email.received_at.replace(' ', 'T') + 'Z').getTime()
        }));
    }
}
