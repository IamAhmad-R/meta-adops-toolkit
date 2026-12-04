import { domain, term } from './platforms.js';
import { pageId } from './identity.js';

const key = 'brandAdvertiserMappings';
const maximum = 150;
const empty = () => ({ brandName: '', names: [], domains: [], advertisers: [], rejected: [] });
const list = (value) => Array.isArray(value) ? value : [];
export const relationships = { associated: 'User-confirmed association', promoter: 'Advertiser promoting the website',
  official: 'Official brand Page (user-labeled)', regional: 'Regional advertiser (user-labeled)',
  affiliate: 'Potential affiliate or reseller (user-labeled)' };

export function cleanMapping(value) {
  return {
    brandName: term(value?.brandName),
    names: [...new Set(list(value?.names).map(term).filter(Boolean))].slice(0, 12),
    domains: [...new Set(list(value?.domains).map(domain).filter(Boolean))].slice(0, 12),
    advertisers: [...new Map(list(value?.advertisers).filter((item) => pageId(item?.id)).slice(0, 40)
      .map(({ id, name, alias, relationship }) => [id, { id, name: term(name), alias: /^[\w.-]{1,100}$/.test(alias || '') ? alias : '',
        relationship: Object.hasOwn(relationships, relationship) ? relationship : 'associated' }])).values()],
    rejected: [...new Set(list(value?.rejected).filter(pageId))].slice(0, 80),
  };
}

export async function allMappings() {
  const value = (await chrome.storage.local.get(key))[key] || {};
  return Object.fromEntries(Object.entries(value).filter(([host]) => domain(host) === host).slice(0, maximum)
    .map(([host, mapping]) => [host, cleanMapping(mapping)]));
}

export async function editMapping(host, update) {
  if (domain(host) !== host || !host) throw new Error('Choose a valid website domain.');
  return navigator.locks.request(key, async () => {
    const mappings = await allMappings();
    const old = mappings[host] || empty();
    const next = update(old);
    if (next === null) delete mappings[host];
    else {
      if (next.advertisers.length > 40 || next.rejected.length > 80) throw new Error('Mapping limit reached for this domain. Remove an existing entry in Settings.');
      if (!Object.hasOwn(mappings, host) && Object.keys(mappings).length >= maximum) {
        throw new Error('Saved mapping limit reached. Remove a domain in Settings.');
      }
      mappings[host] = cleanMapping(next);
    }
    await chrome.storage.local.set({ [key]: mappings });
    return mappings[host] || empty();
  });
}

export function clearMappings() {
  return navigator.locks.request(key, () => chrome.storage.local.remove(key));
}
