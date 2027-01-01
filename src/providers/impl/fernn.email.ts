import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class fernn$email implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://fernn.email/api/tmail/public.php');
        const res = await req.json() as { domains: string[], lockedDomains: string[] };

        const domains = res.domains.filter((e) => !res.lockedDomains.includes(e));

        const usable = await Promise.all(domains.map((domain) => dns.resolveMx(domain)
            .then((records) => records.length > 0)
            .catch(() => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://fernn.email/api/tmail/inbox_poll.php?alias=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            list: {
                uid: number,
                at: number,
                emailDateMs: number,
                fromAddr: string,
                subject: string,
                text: string,
                html: string,
                detailFile: string
            }[]
        };

        return Promise.all(res.list.map(async (email) => {
            if (!this.bodies[email.uid]) {
                const query = new URLSearchParams({ alias: address, uid: String(email.uid), file: email.detailFile });
                const bodyReq = await fish(`https://fernn.email/api/tmail/detail_read.php?${query}`);
                const bodyRes = await bodyReq.json() as { html?: string };

                this.bodies[email.uid] = bodyRes.html || email.html || email.text;
            }

            return {
                from: email.fromAddr,
                to: address,
                subject: email.subject,
                body: this.bodies[email.uid],
                date: email.emailDateMs || email.at
            };
        }));
    }
}
