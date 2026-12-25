import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class temp$beneviento$my$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $inbox = '';
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://temp.beneviento.my.id/api/domains');
        const res = await req.json() as { domains: { name: string, private: number, enabled: number }[] };

        return res.domains.filter(d => d.enabled && !d.private).map(d => d.name);
    }

    async createInbox(address: string): Promise<void> {
        const [localpart, domain] = address.split('@');

        const req = await fish('https://temp.beneviento.my.id/api/inboxes', {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: 'https://temp.beneviento.my.id' },
            body: JSON.stringify({ domain, localpart })
        });

        const res = await req.json() as { inboxes: { id: string, capability: string }[] };

        this.$inbox = res.inboxes[0]!.id;
        this.$token = res.inboxes[0]!.capability;
    }

    async getMail(address: string): Promise<Mail[]> {
        const url = `https://temp.beneviento.my.id/api/inboxes/${this.$inbox}`;
        const headers = { 'x-inbox-token': this.$token };

        const req = await fish(url, { headers });
        const res = await req.json() as { messages: { id: string, sender: string, subject: string, received_at: number }[] };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`${url}/messages/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { text: string };
                this.bodies[email.id] = bodyRes.text;
            }

            return {
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.received_at * 1000
            };
        }));
    }
}
