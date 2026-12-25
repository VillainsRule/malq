import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

export default class tempmails$cc implements ProviderImpl {
    bodies: Record<string, Mail> = {};

    $jar = new CookieJar();

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmails.cc/api/domains');
        const res = await req.json() as { domainInfo: { domain: string, expiresAt: string | null }[] };

        return res.domainInfo.filter(d => !d.expiresAt || new Date(d.expiresAt).getTime() > Date.now()).map(d => d.domain);
    }

    async createInbox(_address: string): Promise<void> {
        this.$jar = new CookieJar();

        const req = await fish('https://tempmails.cc/', {
            headers: {
                'user-agent': userAgent,
                accept: 'text/html',
                'sec-fetch-mode': 'navigate',
                'sec-fetch-dest': 'document',
                'sec-fetch-site': 'none'
            }
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());
    }

    async $get(path: string): Promise<Response> {
        const req = await fish(`https://tempmails.cc/api/web/${path}`, {
            headers: {
                'user-agent': userAgent,
                'x-requested-with': 'XMLHttpRequest',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                referer: 'https://tempmails.cc/',
                cookie: this.$jar.getCookie()
            }
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());

        return req;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await this.$get(`inbox/${encodeURIComponent(address)}?limit=20&offset=0`);
        const res = await req.json() as { messages: { id: string }[] };

        for (const { id } of res.messages) {
            if (this.bodies[id]) continue;

            const mailReq = await this.$get(`message/${id}?address=${encodeURIComponent(address)}`);
            if (!mailReq.ok) continue;

            const email = await mailReq.json() as { from: string, subject: string, htmlBody?: string, textBody?: string, receivedAtUnix: number };

            this.bodies[id] = {
                from: email.from,
                to: address,
                subject: email.subject,
                body: email.htmlBody || email.textBody || '',
                date: email.receivedAtUnix * 1000
            };
        }

        return res.messages.map(m => this.bodies[m.id]).filter(m => m !== undefined);
    }
}
