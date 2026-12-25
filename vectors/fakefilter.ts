const IGNORE_LIST: string[] = [];

import fs from 'node:fs';
import path from 'node:path';

const req = await fetch('https://raw.githubusercontent.com/7c/fakefilter/main/json/data.json');
const res = await req.json() as { domains: Record<string, { provider?: string }> };

const counts = new Map<string, number>();
for (const { provider } of Object.values(res.domains)) {
    const name = provider?.toLowerCase().replace(/^www\./, '');
    if (name?.includes('.')) counts.set(name, (counts.get(name) || 0) + 1);
}

const providers = [...counts].filter(([, count]) => count >= 5).map(([d]) => d);

const domainFile = path.join(import.meta.dirname, '..', 'DOMAINS.md');
const domainsFromFile = fs.readFileSync(domainFile, 'utf-8').split('\n').filter(l => l.startsWith('Y ') || l.startsWith('N ') || l.startsWith('- ')).map(l => l.split(' ')[1]);
const newDomains = providers.filter(d => !domainsFromFile.includes(d) && !IGNORE_LIST.includes(d)).sort();

console.log(`identified ${providers.length} domains`);
console.log(newDomains.length ? `new domains found: ${newDomains.join(', ')}` : 'no new domains :D');
