import dns from 'node:dns/promises';

import { parse } from 'node-html-parser';

import { fish } from '@/util/util';

import CookieJar from '@/util/CookieJar';

import type { Mail, ProviderImpl } from '../Provider';

export default class mmail$com$tr implements ProviderImpl {
    $jar = new CookieJar();

    async getDomains(): Promise<string[]> {
        const domains = new Set<string>();

        for (let i = 0; i < 6; i++) await Promise.all(Array.from({ length: 10 }, async () => {
            const req = await fish('https://mmail.com.tr/user.php?user=');
            const domain = (await req.text()).trim().split('@')[1];
            if (domain) domains.add(domain);
        }));

        const found = [...domains];
        const usable = await Promise.all(found.map((domain) => dns.resolveMx(domain)
            .then((records) => records.some((r) => r.exchange && r.exchange !== 'cloud.marka.red'))
            .catch(() => false)));

        return found.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const req = await fish(`https://mmail.com.tr/user.php?user=${address}`);
        this.$jar.addSetCookie(req.headers.getSetCookie());
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish('https://mmail.com.tr/mail.php', {
            headers: { cookie: this.$jar.getCookie() }
        });

        const res = parse(await req.text());

        return res.querySelectorAll('.mmail-email-content-li').map((email) => ({
            from: email.querySelector('.mmail-email-sender')!.text.trim(),
            to: address,
            subject: email.querySelector('.mmail-email-title')!.text.trim(),
            body: email.querySelector('.mmail-email-body-content')!.innerHTML.trim(),
            date: new Date(email.querySelector('.mmail-email-time')!.text.trim().replace(' ', 'T') + 'Z').getTime()
        }));
    }
}
