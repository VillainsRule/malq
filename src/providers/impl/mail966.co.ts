import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class mail966$co implements ProviderImpl {
    bodies: Record<number, string> = {};

    $jar = new CookieJar();

    async getDomains(): Promise<string[]> {
        const req = await fish('https://mail966.co/tempmail_api.php?action=domains');
        const res = await req.json() as { domains: { domain: string }[] };

        return res.domains.map(d => d.domain);
    }

    async createInbox(address: string): Promise<void> {
        const [local_part, domain] = address.split('@');

        const sessionReq = await fish('https://mail966.co/tempmail_api.php?action=session');
        this.$jar.addSetCookie(sessionReq.headers.getSetCookie());
        const { csrf } = await sessionReq.json() as { csrf: string };

        const req = await fish('https://mail966.co/tempmail_api.php?action=create', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie: this.$jar.getCookie() },
            body: JSON.stringify({ domain, local_part })
        });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        const res = await req.json() as { ok: boolean };
        if (!res.ok) throw new Error('mail966.co: createInbox: ' + JSON.stringify(res));
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { cookie: this.$jar.getCookie() };

        const req = await fish('https://mail966.co/tempmail_api.php?action=messages&after_id=0&limit=50', { headers });
        const res = await req.json() as {
            messages: {
                id: number,
                sender: string,
                subject: string,
                received_at: string
            }[]
        };

        return Promise.all(res.messages.map(async (email) => {
            if (!this.bodies[email.id]) {
                const bodyReq = await fish(`https://mail966.co/tempmail_html.php?id=${email.id}&images=0`, { headers });
                this.bodies[email.id] = await bodyReq.text();
            }

            return {
                id: String(email.id),
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id]!,
                date: new Date(email.received_at).getTime()
            };
        }));
    }
}
