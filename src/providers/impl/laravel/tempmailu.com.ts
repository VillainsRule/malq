import laravelCommons from './_constructor';

export default class tempmailu$com extends laravelCommons {
    domain = 'tempmailu.com';
    messageEndpoint = 'get_messages';
    domainPage = '/';
    utcOffset = 6;

    async getDomains(): Promise<string[]> {
        return (await super.getDomains()).filter(d => /^[a-z0-9.-]+\.[a-z]+$/.test(d));
    }
}
