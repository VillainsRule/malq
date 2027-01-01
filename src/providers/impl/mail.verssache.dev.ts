import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class mail$verssache$dev implements ProviderImpl {
    bodies: Record<string, string> = {};

    async getDomains(): Promise<string[]> {
        const req = await fish('https://mail.verssache.dev/');
        const res = await req.text();

        return [...new Set([...res.matchAll(/\\"domain\\":\\"([a-z0-9.-]+)\\",\\"type\\":\\"OPEN\\"/g)].map(m => m[1]))];
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        const req = await fish('https://mail.verssache.dev/api/trpc/email.accessEmail?batch=1', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ 0: { username, domain } })
        });

        const res = await req.json() as { result?: { data: { email?: string } } }[];
        if (res[0].result?.data.email !== address) throw new Error('mail.verssache.dev: createInbox: ' + JSON.stringify(res));
    }

    async getMail(address: string): Promise<Mail[]> {
        const input = encodeURIComponent(JSON.stringify({ 0: { email: address } }));
        const req = await fish(`https://mail.verssache.dev/api/trpc/message.list?batch=1&input=${input}`);

        const res = await req.json() as {
            result: {
                data: {
                    items: {
                        id: string,
                        fromEmail: string,
                        subject: string,
                        receivedAt: string
                    }[]
                }
            }
        }[];

        const { items } = res[0].result.data;

        await Promise.all(items.filter(e => !(e.id in this.bodies)).map(async (email) => {
            const bodyInput = encodeURIComponent(JSON.stringify({ 0: { id: email.id } }));
            const bodyReq = await fish(`https://mail.verssache.dev/api/trpc/message.get?batch=1&input=${bodyInput}`);
            const bodyRes = await bodyReq.json() as { result: { data: { htmlBody: string, textBody: string } } }[];

            this.bodies[email.id] = bodyRes[0].result.data.htmlBody || bodyRes[0].result.data.textBody;
        }));

        return items.map((email) => ({
            id: email.id,
            from: email.fromEmail,
            to: address,
            subject: email.subject,
            body: this.bodies[email.id],
            date: new Date(email.receivedAt).getTime()
        }));
    }
}
