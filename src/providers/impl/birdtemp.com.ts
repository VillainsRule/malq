import dns from 'node:dns/promises';

import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class birdtemp$com implements ProviderImpl {
    $token = '';

    async getDomains(): Promise<string[]> {
        const req = await fish('https://birdtemp.com/api/domains');
        const domains = await req.json() as string[];
        const usable = await Promise.all(domains.map(d => dns.resolveMx(d).then(mx => mx.length > 0, () => false)));

        return domains.filter((_, i) => usable[i]);
    }

    async createInbox(address: string): Promise<void> {
        const [username, domain] = address.split('@');

        const req = await fish('https://birdtemp.com/api/identity/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ country: 'USA', domain, username }) });
        const res = await req.json() as { inboxToken?: string, email?: string };
        if (!res.inboxToken || res.email !== address) throw new Error(`birdtemp.com inbox creation failed: ${req.status}`);

        this.$token = res.inboxToken;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://birdtemp.com/api/inbox/${encodeURIComponent(address)}`, { headers: { 'x-inbox-token': this.$token } });
        const res = await req.json() as {
            id?: string | number,
            sender: string,
            subject: string,
            body: string,
            date?: string,
            createdAt?: string,
            receivedAt?: string,
            timestamp?: string | number
        }[];

        return res.map(email => ({
            from: email.sender.match(/<(.*?)>/)?.[1] ?? email.sender,
            to: address,
            subject: email.subject,
            body: email.body,
            date: new Date(email.receivedAt ?? email.createdAt ?? email.date ?? email.timestamp ?? Date.now()).getTime()
        }));
    }
}
