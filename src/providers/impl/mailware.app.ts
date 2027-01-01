import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class mailware$app implements ProviderImpl {
    bodies: Record<string, string> = {};

    $id = '';
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://mailware.app/api/config');
        const res = await req.json() as { domains: { name: string, premium: boolean }[] };

        return res.domains.filter(d => !d.premium).map(d => d.name);
    }

    async createInbox(address: string): Promise<void> {
        const [user, domain] = address.split('@');

        const req = await fish('https://mailware.app/api/inboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ user, domain })
        });
        const res = await req.json() as { id: string, token: string };

        this.$id = res.id;
        this.$token = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { authorization: `Bearer ${this.$token}` };

        const req = await fish(`https://mailware.app/api/inboxes/${this.$id}`, { headers });
        const res = await req.json() as {
            messages: {
                id: string,
                receivedAt: number,
                from: { address: string },
                subject: string
            }[]
        };

        for (const email of res.messages) {
            if (email.id in this.bodies) continue;

            const bodyReq = await fish(`https://mailware.app/api/inboxes/${this.$id}/messages/${email.id}`, { headers });
            const bodyRes = await bodyReq.json() as { html: string, text: string };

            this.bodies[email.id] = bodyRes.html || bodyRes.text;
        }

        return res.messages.map((email) => ({
            from: email.from.address,
            to: address,
            subject: email.subject,
            body: this.bodies[email.id],
            date: email.receivedAt
        }));
    }
}
