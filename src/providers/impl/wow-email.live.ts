import { fish } from '@/util/util';

import type { Mail, ProviderImpl } from '../Provider';

const decode = (data: string, encoding: string, charset = 'utf-8') => {
    const bytes = encoding === 'base64' ? Buffer.from(data, 'base64')
        : encoding === 'quoted-printable' ? Buffer.from(data.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1')
        : Buffer.from(data);

    return new TextDecoder(charset as 'utf-8').decode(bytes);
};

const decodeWords = (value: string) => value
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?(.+?)\?([bq])\?(.*?)\?=/gi, (_, charset, type, data) => type.toLowerCase() === 'b' ? decode(data, 'base64', charset) : decode(data.replaceAll('_', ' '), 'quoted-printable', charset));

const parsePart = (raw: string): { headers: Record<string, string>, html: string, text: string } => {
    const split = raw.match(/\r?\n\r?\n/);
    const head = raw.slice(0, split?.index).replace(/\r?\n[ \t]+/g, ' ');
    const body = split ? raw.slice(split.index! + split[0].length) : '';

    const headers = Object.fromEntries(head.split(/\r?\n/).map((line) => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]));
    const type = headers['content-type'] || 'text/plain';
    const boundary = type.match(/boundary="?([^";]+)"?/i)?.[1];

    if (boundary) {
        const parts = body.split(`--${boundary}`).slice(1, -1).map((part) => parsePart(part.replace(/^\r?\n/, '').replace(/\r?\n$/, '')));
        return { headers, html: parts.find((p) => p.html)?.html || '', text: parts.find((p) => p.text)?.text || '' };
    }

    const content = decode(body, headers['content-transfer-encoding']?.toLowerCase() || '', type.match(/charset="?([^";]+)"?/i)?.[1]);

    return { headers, html: /^text\/html/i.test(type) ? content : '', text: /^text\/plain/i.test(type) ? content : '' };
};

export default class wow$email$live implements ProviderImpl {
    async getDomains(): Promise<string[]> {
        const pageReq = await fish('https://wow-email.live/');
        const pageRes = await pageReq.text();

        const scriptReq = await fish(`https://wow-email.live${pageRes.match(/src="(\/assets\/index-.*?\.js)"/)![1]}`);
        const scriptRes = await scriptReq.text();

        return JSON.parse(scriptRes.match(/\["[^\]]*"wow-email\.live"[^\]]*\]/)![0]);
    }

    async createInbox(_address: string): Promise<void> {
        void 0;
    }

    async getMail(address: string): Promise<Mail[]> {
        const req = await fish(`https://white-leaf-a99c.regamemylife.workers.dev/?to=${encodeURIComponent(address)}`);
        const res = await req.json() as {
            time: string,
            from: string,
            subject: string,
            body: string
        }[];

        return res.map((email) => {
            const { headers, html, text } = parsePart(email.body);

            return {
                from: decodeWords(headers.from || email.from),
                to: address,
                subject: decodeWords(headers.subject || email.subject),
                body: html || text,
                date: new Date(email.time).getTime()
            };
        });
    }
}
