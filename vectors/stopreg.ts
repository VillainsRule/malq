const IGNORE_LIST: string[] = [];

import fs from 'fs';
import path from 'path';

import { parse } from 'node-html-parser';

import { launch } from './cdp/browser';

console.log('need to solve the captcha. this may be a second.');

const { page, close } = await launch();

await page.goto('https://stopreg.com/providers');
await page.waitFor((h) => !h.includes('Just a moment') && h.includes('data-search='));

const cookies = await page.cookies().then(c => c.map(c => `${c.name}=${c.value}`).join('; '));
const userAgent = await page.evaluate(`navigator.userAgent`);

await close();

console.log('captcha solved');

const providers = new Map<string, number>();

let i = 0;

while (true) {
    const res = await Bun.$`curl -s --url 'https://stopreg.com/providers?page=${i + 1}' -b '${cookies}' -H 'user-agent: ${userAgent}'`.text();

    if (!res || res.includes('Just a moment')) throw new Error('cf WAF failing...GG');

    const matches = parse(res)
        .querySelectorAll('tr[data-search]')
        .map(e => ({ name: e.getAttribute('data-search')!, domainCount: parseInt(e.querySelectorAll('td')[1].innerText.trim()) }));

    const fresh = matches.filter(m => !providers.has(m.name));
    if (!fresh.length) break;

    fresh.forEach(m => providers.set(m.name, m.domainCount));

    console.log(`scraped page ${i + 1} with ${matches.length} matches (highest: ${Math.max(...matches.map(m => m.domainCount))})`);

    i++;

    await new Promise((r) => setTimeout(r, 1200));
}

const domainFile = path.join(import.meta.dirname, '..', 'DOMAINS.md');
const domainsFromFile = fs.readFileSync(domainFile, 'utf-8').split('\n').filter(l => l.startsWith('Y ') || l.startsWith('N ') || l.startsWith('- ')).map(l => l.split(' ')[1]);
const newDomains = [...providers].filter(([d, count]) => count >= 5 && d.includes('.') && !domainsFromFile.includes(d) && !IGNORE_LIST.includes(d)).map(([d]) => d).sort();

console.log(`identified ${providers.size} domains`);
console.log(newDomains.length ? `new domains found: ${newDomains.join(', ')}` : 'no new domains :D');
