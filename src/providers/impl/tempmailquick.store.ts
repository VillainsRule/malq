import { parse } from 'node-html-parser';

import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class tempmailquick$store implements ProviderImpl {
    $jar = new CookieJar();
    bodies: Record<string, string> = {};
    inboxId = 0;

    async getDomains(): Promise<string[]> {
        const req = await fish('https://tempmailquick.store/');
        const res = await req.text();

        return parse(res).querySelectorAll('#domainSel option').map((o) => o.getAttribute('value')!);
    }

    async createInbox(address: string): Promise<void> {
        const pageReq = await fish('https://tempmailquick.store/');
        const pageRes = await pageReq.text();

        this.$jar.addSetCookie(pageReq.headers.getSetCookie());

        const [local, domain] = address.split('@');

        const req = await fish('https://tempmailquick.store/api.php', {
            method: 'POST',
            headers: { cookie: this.$jar.getCookie(), origin: 'https://tempmailquick.store' },
            body: new URLSearchParams({
                action: 'generate',
                csrf: parse(pageRes).querySelector('meta[name="csrf"]')!.getAttribute('content')!,
                local,
                domain,
                lifetime: '24h'
            })
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());

        const res = await req.json() as { ok: boolean, id: number, error?: string };
        if (!res.ok) throw new Error(res.error);

        this.inboxId = res.id;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://tempmailquick.store/api.php?action=inbox_mails&alias_id=${this.inboxId}`, {
            headers: { cookie: this.$jar.getCookie() }
        });
        const res = await req.json() as {
            mails: {
                id: number,
                mail_from: string,
                subject: string,
                mail_date: string
            }[]
        };

        await Promise.all(res.mails.filter((m) => !(m.id in this.bodies)).map(async (m) => {
            const bodyReq = await fish(`https://tempmailquick.store/api.php?action=mail_body&id=${m.id}`, {
                headers: { cookie: this.$jar.getCookie() }
            });
            const bodyRes = await bodyReq.json() as { body: string };

            this.bodies[m.id] = bodyRes.body;
        }));

        return res.mails.map((m) => ({
            from: m.mail_from.replace(/^<|>$/g, ''),
            to: address,
            subject: m.subject,
            body: this.bodies[m.id],
            date: new Date(m.mail_date.replace(' ', 'T') + 'Z').getTime()
        }));
    }
}
