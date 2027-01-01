import dns from 'node:dns/promises';

import laravelCommons from './_constructor';

export default class ti$io$vn extends laravelCommons {
    domain = 'ti.io.vn';
    messageEndpoint = 'messages';
    domainPage = '/';
    utcOffset = 7;

    async getDomains(): Promise<string[]> {
        const domains = (await super.getDomains()).filter(d => d.includes('.'));
        const usable = await Promise.all(domains.map(d => dns.resolveMx(d).then(mx => mx.some(r => r.exchange === 'mail.ti.io.vn'), () => false)));

        return domains.filter((_, i) => usable[i]);
    }
}
