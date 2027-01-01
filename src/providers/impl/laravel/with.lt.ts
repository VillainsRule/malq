import laravelCommons from './_constructor';

export default class with$lt extends laravelCommons {
    domain = 'with.lt';
    messageEndpoint = 'get_messages';
    domainPage = '/en';
    utcOffset = 9;

    async getDomains(): Promise<string[]> {
        return (await super.getDomains()).filter(d => /^[a-z0-9.-]+\.[a-z]+$/.test(d));
    }
}
