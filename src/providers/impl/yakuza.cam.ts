import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class yakuza$cam implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://yakuza.cam/api.php?action=domains');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://yakuza.cam/api.php?action=emails&address=${encodeURIComponent(address)}`);

        const res = await req.json() as {
            emails: {
                id: number,
                sender: string,
                subject: string,
                received_at: string
            }[]
        };

        return Promise.all(res.emails.map(async (email) => {
            const id = String(email.id);

            if (!this.bodies[id]) {
                const bodyReq = await fish(`https://yakuza.cam/api.php?action=email&id=${id}&address=${encodeURIComponent(address)}`);
                const bodyRes = await bodyReq.json() as { email: { body_html: string, body_text: string } };

                this.bodies[id] = bodyRes.email.body_html || bodyRes.email.body_text;
            }

            return {
                id,
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[id]!,
                date: new Date(email.received_at.replace(' ', 'T') + '+07:00').getTime()
            };
        }));
    }
}
