import CookieJar from '@/util/CookieJar';
import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class _3mail$pw implements ProviderImpl {
    $jar = new CookieJar();
    $mailbox = '';

    bodies: Record<string, string> = {};

    async fetchDomains() {
        const req = await fish('https://3mail.pw/api/domains');
        const res = await req.json() as { domains: { id: number, name: string, visibility: string, status: string }[] };

        return res.domains.filter(d => d.visibility === 'guest' && d.status === 'ready' && !d.name.includes('xn--'));
    }

    async getDomains(): Promise<string[]> {
        return (await this.fetchDomains()).map(d => d.name);
    }

    async createInbox(address: string): Promise<void> {
        const [local, domain] = address.split('@');
        const id = (await this.fetchDomains()).find(d => d.name === domain)?.id;
        if (!id) throw new Error(`3mail.pw: unknown domain ${domain}`);

        const home = await fish('https://3mail.pw/');
        this.$jar.addSetCookie(home.headers.getSetCookie());

        const csrf = (await home.text()).match(/csrf:"([a-f0-9]+)"/)?.[1];
        if (!csrf) throw new Error('3mail.pw: no csrf token');

        const req = await fish('https://3mail.pw/api/mailboxes/create', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie: this.$jar.getCookie() },
            body: JSON.stringify({ mode: 'custom', local, domain_id: id, duration: 'guest' })
        });
        this.$jar.addSetCookie(req.headers.getSetCookie());

        const res = await req.json() as { mailbox?: { id: string }, error?: string };
        if (!res.mailbox) throw new Error(`3mail.pw: ${res.error}`);

        this.$mailbox = res.mailbox.id;
    }

    async getMail(address: string): Promise<Mail[]> {
        const headers = { cookie: this.$jar.getCookie() };

        const req = await fish(`https://3mail.pw/api/inbox?mailbox=${this.$mailbox}&page=1&filter=all&q=`, { headers });
        const res = await req.json() as { messages: { id: string, sender: string, subject: string, created_at: string }[] };

        return Promise.all(res.messages.map(async (m) => {
            if (!this.bodies[m.id]) {
                const bodyReq = await fish(`https://3mail.pw/api/message/${m.id}?mailbox=${this.$mailbox}`, { headers });
                const bodyRes = await bodyReq.json() as { html?: string, text?: string };
                this.bodies[m.id] = bodyRes.html || bodyRes.text || '';
            }

            return {
                id: String(m.id),
                from: m.sender,
                to: address,
                subject: m.subject,
                body: this.bodies[m.id]!,
                date: new Date(m.created_at.replace(' ', 'T').replace(/Z?$/, 'Z')).getTime()
            };
        }));
    }
}
