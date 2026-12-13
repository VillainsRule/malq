import dns from 'node:dns/promises';

import lwMessageCommons from './_constructor';

export default class tmail$thangdeptrai$net extends lwMessageCommons {
    domainsPath = '/mailbox';
    initialPath = '/mailbox';
    refetchPath = '/mailbox';

    constructor() {
        super('tmail.thangdeptrai.net', false);
    }

    async getDomains(): Promise<string[]> {
        const domains = await super.getDomains();

        const usable = await Promise.all(domains.map((domain) => dns.resolveMx(domain)
            .then((records) => records.some((r) => r.exchange === 'smtp.checkccv.info'))
            .catch(() => false)));

        return domains.filter((_, i) => usable[i]);
    }
}