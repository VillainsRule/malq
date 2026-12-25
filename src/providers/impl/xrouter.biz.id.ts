import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class xrouter$biz$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();

    async getDomains(): Promise<string[]> {
        const req = await fish('https://xrouter.biz.id/');
        const html = await req.text();

        return [...html.matchAll(/<option value="([a-z0-9-]+(?:\.[a-z0-9-]+)+)"/g)].map((m) => m[1]!);
    }

    async createInbox(address: string): Promise<void> {
        const [prefix, domain] = address.split('@') as [string, string];

        const page = await fish('https://xrouter.biz.id/', { redirect: 'manual' });
        this.$jar.addSetCookie(page.headers.getSetCookie());

        const token = (await page.text()).match(/name="csrf-token" content="([^"]+)"/)?.[1];
        if (!token) throw new Error('no csrf token');

        await fish('https://xrouter.biz.id/pub/generate-email', {
            method: 'POST',
            headers: { cookie: this.$jar.getCookie() },
            body: new URLSearchParams({ prefix, domain, csrf_token: token })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { cookie: this.$jar.getCookie() };
        const req = await fish(`https://xrouter.biz.id/pub/emails?email=${encodeURIComponent(address)}`, { headers });

        const res = await req.json() as {
            data: {
                emails: {
                    id: string,
                    from_address: string,
                    subject: string,
                    content: string,
                    timestamp: number
                }[] | null
            }
        };

        return Promise.all((res.data.emails || []).map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://xrouter.biz.id/pub/email/${email.id}`, { headers });
                const bodyRes = await bodyReq.json() as { data: { html_content?: string, content: string } };

                this.bodies[email.id] = bodyRes.data.html_content || bodyRes.data.content;
            }

            return {
                id: email.id,
                from: email.from_address,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: email.timestamp * 1000
            };
        }));
    }
}
