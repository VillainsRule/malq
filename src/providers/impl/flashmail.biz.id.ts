import { createHmac } from 'node:crypto';
import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import CookieJar from '@/util/CookieJar';

import type { Mail, ProviderImpl } from '../Provider';

export default class flashmail$biz$id implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();
    $csrfToken = '';
    $token = '';

    async $api(path: string, options: RequestInit = {}): Promise<Response> {
        const timestamp = Math.floor(Date.now() / 1000);
        const nonce = Math.random().toString(36).slice(2);
        const signature = createHmac('sha256', 'BebasIsiStringAcakPanjangDanSangatRahasia123!@').update(`${timestamp}.${nonce}.${path}`).digest('hex');

        const req = await fish(`https://flashmail.biz.id/${path}`, {
            ...options,
            headers: {
                'accept': 'application/json',
                'content-type': 'application/json',
                'origin': 'https://flashmail.biz.id',
                'referer': 'https://flashmail.biz.id/',
                'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
                'cookie': this.$jar.getCookie(),
                'x-csrf-token': this.$csrfToken,
                'x-nonce': nonce,
                'x-signature': signature,
                'x-signature-order': 't-n-p',
                'x-timestamp': String(timestamp)
            }
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());

        return req;
    }

    async getDomains(): Promise<string[]> {
        const req = await fish('https://flashmail.biz.id/');
        const res = await req.text();

        const domains = [...res.matchAll(/domain-option-item[^>]*data-value="(.*?)"/g)].map((e) => e[1]);

        const usable = await Promise.all(domains.map((domain) => dns.resolveMx(domain)
            .then((records) => records.length > 0)
            .catch(() => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const homeReq = await fish('https://flashmail.biz.id/');
        const homeRes = await homeReq.text();

        this.$jar.addSetCookie(homeReq.headers.getSetCookie());
        this.$csrfToken = homeRes.match(/name="csrf-token" content="(.*?)"/)![1];

        const [username, domain] = address.split('@');

        const req = await this.$api('api/generate', { method: 'POST', body: JSON.stringify({ username, domain }) });
        const res = await req.json() as { data: { token: string } };

        this.$token = res.data.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await this.$api(`api/inbox/${this.$token}`);
        const res = await req.json() as {
            data: {
                messages: {
                    uuid: string,
                    from_email: string,
                    subject: string,
                    received_at: string
                }[]
            }
        };

        return Promise.all(res.data.messages.map(async (email) => {
            if (!this.bodies[email.uuid]) {
                const bodyReq = await this.$api(`api/message/${this.$token}/${email.uuid}`);
                const bodyRes = await bodyReq.json() as { data: { html_body?: string, text_body?: string } };

                this.bodies[email.uuid] = bodyRes.data.html_body || bodyRes.data.text_body || '';
            }

            return {
                from: email.from_email,
                to: address,
                subject: email.subject,
                body: this.bodies[email.uuid],
                date: new Date(email.received_at).getTime()
            };
        }));
    }
}
