import { fish } from '@/util/util';

import CookieJar from '@/util/CookieJar';

import type { Mail, ProviderImpl } from '../Provider';

const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36';

export default class mailporary$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();

    async $session(): Promise<void> {
        const req = await fish('https://mailporary.com/', {
            redirect: 'manual',
            headers: { 'user-agent': userAgent, 'accept': 'text/html', 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' }
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());
    }

    async $api(path: string): Promise<Response> {
        const req = await fish(`https://mailporary.com/api/mail/${path}`, {
            headers: { 'user-agent': userAgent, 'cookie': this.$jar.getCookie(), 'x-requested-with': 'mailporary', 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' }
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());
        return req;
    }

    async getDomains(): Promise<string[]> {
        await this.$session();

        const req = await this.$api('domains');
        const res = await req.json() as { domain: string }[];

        return res.map((e) => e.domain);
    }

    async createInbox(_address: string): Promise<void> {
        await this.$session();
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await this.$api(`messages?email=${encodeURIComponent(address)}`);

        const res = await req.json() as {
            mailbox: string,
            id: string,
            from: string,
            subject: string,
            date: string
        }[];

        const returnableMail: Mail[] = res.map((email) => ({
            id: email.id,
            from: email.from,
            to: email.mailbox,
            subject: email.subject,
            body: this.bodies[email.id] || '',
            date: new Date(email.date).getTime()
        }));

        const finalMail: Mail[] = await Promise.all(returnableMail.map(async (e) => {
            if (!e.body && e.id) await this.$api(`message?email=${encodeURIComponent(address)}&id=${e.id}`).then(async (bodyReq) => {
                const bodyRes = await bodyReq.json() as { body: { text: string | null, html: string } };
                e.body = bodyRes.body.text || bodyRes.body.html;
                this.bodies[e.id!] = e.body;
            });

            return e;
        }));

        return finalMail;
    }
}