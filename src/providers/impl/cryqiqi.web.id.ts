import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class cryqiqi$web$id implements ProviderImpl {
    $token = '';
    $accountId = 0;

    async call<T>(path: string, body?: Record<string, string>): Promise<T> {
        const req = await fish(`https://cryqiqi.web.id/api${path}`, {
            method: body ? 'POST' : 'GET',
            headers: { 'content-type': 'application/json', 'authorization': this.$token },
            body: body && JSON.stringify(body)
        });

        const res = await req.json() as { code: number, message: string, data: T };
        if (res.code !== 200) throw new Error(`cryqiqi.web.id: ${res.message}`);

        return res.data;
    }

    async getDomains(): Promise<string[]> {
        const config = await this.call<{ domainList: string[] }>('/setting/websiteConfig');

        return config.domainList.map(d => d.replace('@', ''));
    }

    async createInbox(address: string): Promise<void> {
        const password = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2).toUpperCase();

        await this.call('/register', { email: address, password });
        this.$token = (await this.call<{ token: string }>('/login', { email: address, password })).token;
        this.$accountId = (await this.call<{ account: { accountId: number } }>('/my/loginUserInfo')).account.accountId;
    }

    async getMail(address: string): Promise<Mail[]> {
        const res = await this.call<{ list: { emailId: number, sendEmail: string, subject: string, content: string, text: string, createTime: string }[] }>(`/email/list?accountId=${this.$accountId}&emailId=0&size=50&type=0&timeSort=0&allReceive=0`);

        return res.list.map(m => ({
            id: String(m.emailId),
            from: m.sendEmail,
            to: address,
            subject: m.subject,
            body: m.content || m.text,
            date: new Date(m.createTime.replace(' ', 'T') + 'Z').getTime()
        }));
    }
}
