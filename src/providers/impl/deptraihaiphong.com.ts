import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class deptraihaiphong$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $id = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmail-worker.taikhoankhmc0.workers.dev/api/system-domains');
        const { domains } = await req.json() as { domains: string[] };
        const usable = await Promise.all(domains.map(d => dns.resolveMx(d).then(mx => mx.length > 0, () => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const [local_part, domain] = address.split('@');

        const req = await fish('https://tempmail-worker.taikhoankhmc0.workers.dev/api/mailboxes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ local_part, domain }) });
        const res = await req.json() as { mailbox?: { id: string } };
        if (!res.mailbox) throw new Error(`deptraihaiphong.com inbox creation failed: ${req.status}`);

        this.$id = res.mailbox.id;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempmail-worker.taikhoankhmc0.workers.dev/api/mailboxes/${this.$id}/emails`);
        const res = await req.json() as {
            emails: {
                id: string,
                from_address: string,
                subject: string,
                received_at: number
            }[]
        };

        return Promise.all(res.emails.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://tempmail-worker.taikhoankhmc0.workers.dev/api/emails/${email.id}`);
                const bodyRes = await bodyReq.json() as { body_html?: string, body_text?: string, email?: { body_html?: string, body_text?: string } };
                const detail = bodyRes.email ?? bodyRes;
                const body = detail.body_html || detail.body_text || '';
                if (body) this.bodies[email.id] = body;
            }

            return {
                id: String(email.id),
                from: email.from_address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id] || '',
                date: new Date(email.received_at).getTime()
            };
        }));
    }
}
