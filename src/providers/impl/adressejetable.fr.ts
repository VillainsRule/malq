import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

export default class adressejetable$fr implements ProviderImpl {
    $key: CryptoKey | null = null;

    async getDomains(): Promise<string[]> {
        const req = await fish('https://adressejetable.fr/api/config');
        const res = await req.json() as { domains: string[] };

        return res.domains;
    }

    async createInbox(address: string): Promise<void> {
        const pair = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
        this.$key = pair.privateKey;

        const publicKey = Buffer.from(await crypto.subtle.exportKey('spki', pair.publicKey)).toString('base64');

        await fish('https://adressejetable.fr/api/mailbox/register', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ address, publicKey })
        });
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://adressejetable.fr/api/inbox?address=${encodeURIComponent(address)}`);

        const res = await req.json() as {
            messages: {
                received_at: number,
                enc_key: string,
                enc_iv: string,
                enc_ct: string
            }[]
        };

        return Promise.all(res.messages.map(async (message) => {
            const rawKey = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, this.$key!, Buffer.from(message.enc_key, 'base64'));
            const aesKey = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
            const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(message.enc_iv, 'base64') }, aesKey, Buffer.from(message.enc_ct, 'base64'));

            const email = JSON.parse(new TextDecoder().decode(plain)) as {
                from_address: string,
                subject: string,
                text_body?: string,
                html_body?: string
            };

            return {
                from: email.from_address,
                to: address,
                subject: email.subject,
                body: email.html_body || email.text_body || '',
                date: message.received_at
            };
        }));
    }
}
