import CookieJar from '@/util/CookieJar';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';

export default class edumailfree$com implements ProviderImpl {
    bodies: Record<string, string> = {};

    $jar = new CookieJar();
    $pageToken = '';
    $inboxToken = '';

    async api(path: string, address = '', body?: object): Promise<any> {
        if (!this.$pageToken) {
            const home = await fish('https://edumailfree.com/', { headers: { 'user-agent': userAgent } });
            this.$jar.addSetCookie(home.headers.getSetCookie());
            this.$pageToken = (await home.text()).match(/PI_TOKEN = "([a-f0-9]+)"/)![1];
        }

        const req = await fish(`https://edumailfree.com/api/free/${path}`, {
            method: body ? 'POST' : 'GET',
            headers: {
                'user-agent': userAgent,
                'origin': 'https://edumailfree.com',
                'referer': 'https://edumailfree.com/',
                'content-type': 'application/json',
                'x-pi-token': this.$pageToken,
                'cookie': this.$jar.getCookie(),
                ...(this.$inboxToken ? { 'x-inbox': address, 'x-inbox-token': this.$inboxToken } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });

        this.$jar.addSetCookie(req.headers.getSetCookie());

        const res = await req.json() as { status: string };
        if (res.status !== 'success') throw new Error(`edumailfree.com: ${path}: ${JSON.stringify(res)}`);

        return res;
    }

    async getDomains(): Promise<string[]> {
        const res = await this.api('config') as { domains: string[] };
        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const [name, domain] = address.split('@');

        const res = await this.api('create', address, { name, domain }) as { token: string };
        this.$inboxToken = res.token;
    }

    async getMail(address: string): Promise<Mail[]> {
        const res = await this.api('messages?since=0', address) as {
            messages?: {
                id: number,
                sender: string,
                subject: string,
                created_at: string
            }[]
        };

        return Promise.all((res.messages || []).map(async (email) => {
            if (!this.bodies[email.id]) {
                const { message } = await this.api(`message?id=${email.id}`, address) as { message: { html?: string, content_text?: string } };
                this.bodies[email.id] = message.html || message.content_text || '';
            }

            return {
                id: String(email.id),
                from: email.sender,
                to: address,
                subject: email.subject,
                body: this.bodies[email.id],
                date: new Date(email.created_at).getTime()
            };
        }));
    }
}
