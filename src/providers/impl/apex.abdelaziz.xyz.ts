import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const base = 'https://apex.abdelaziz.xyz/api';
const tls = { rejectUnauthorized: false };

export default class apex$abdelaziz$xyz implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish(`${base}/domains`, { tls });
        const res = await req.json() as { domains: string[] };

        const routed = await Promise.all(res.domains.map(d => dns.resolveMx(d).then(mx => mx.some(m => m.exchange.startsWith('mail.'))).catch(() => false)));

        return res.domains.filter((_, i) => routed[i]);
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        const req = await fish(`${base}/mailbox/custom`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ username, domain }),
            tls
        });

        const res = await req.json() as { success?: boolean };
        if (!res.success) throw new Error(`apex.abdelaziz.xyz: could not create ${address}`);
    }

    async getMail(address: string): Promise<Mail[]> {
        const url = `${base}/mailbox/${address}/messages`;

        const req = await fish(url, { tls });
        const res = await req.json() as { messages: { id: string, sender: string, subject: string, received_at: number }[] };

        return Promise.all(res.messages.map(async (m) => {
            if (!this.bodies[m.id]) {
                const bodyReq = await fish(`${url}/${m.id}?peek=1`, { tls });
                const bodyRes = await bodyReq.json() as { message: { body_html?: string, body_text?: string } };
                this.bodies[m.id] = bodyRes.message.body_html || bodyRes.message.body_text || '';
            }

            return {
                id: m.id,
                from: m.sender,
                to: address,
                subject: m.subject,
                body: this.bodies[m.id]!,
                date: Math.round(m.received_at * 1000)
            };
        }));
    }
}
