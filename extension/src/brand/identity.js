import '../lib/adsLibrary.js';
import { domain, domainMatches, term } from './platforms.js';

const { isBrandLink, pageIdFromUrl } = globalThis.AdsLibrary;
export const pageId = (value) => typeof value === 'string' && /^\d{5,30}$/.test(value) ? value : '';
const key = (value) => term(value).normalize('NFKC').toLocaleLowerCase('en-US');
const unique = (values) => [...new Map(values.filter(Boolean).map((value) => [key(value), value])).values()];
const excluded = /^(?:about|accounts|ads|business|channel|dialog|events|explore|feed|help|home|intent|legal|login|marketplace|oauth|p|plugins|policies|privacy|reel|reels|search|share|sharer(?:\.php)?|stories|watch)$/i;

export function socialProfile(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^(?:www|m|web)\./, '');
    const path = url.pathname.replace(/\/+$/, '');
    const match = (pattern) => path.match(pattern)?.[1] || '';
    const cleanHandle = (value) => excluded.test(value) ? '' : value;
    if (host === 'facebook.com' && isBrandLink(url.href)) {
      const id = pageId(pageIdFromUrl(path === '/profile.php' ? url.href : url.origin + path));
      const alias = path === '/profile.php' ? '' : cleanHandle(match(/^\/([\w.-]+)$/));
      if (!id && !alias) return null;
      const handle = alias || id;
      return { platform: 'Facebook', handle, id, alias, url: 'https://www.facebook.com/' + handle };
    }
    if (host === 'x.com' || host === 'twitter.com') {
      const handle = cleanHandle(match(/^\/([a-z0-9_]{1,15})$/i));
      if (!handle || /^(?:analytics|communities|compose|download|hashtag|i|jobs|lists|logout|messages|notifications|premium|settings|signup|tos|widgets)$/i.test(handle)) return null;
      return { platform: 'X', handle, url: 'https://x.com/' + handle };
    }
    const platforms = {
      'instagram.com': ['Instagram', /^\/(?:_u\/)?([\w.]+)$/, '/'],
      'tiktok.com': ['TikTok', /^\/@([\w.]+)$/, '/@'],
      'linkedin.com': ['LinkedIn', /^\/company\/([\w-]+)$/, '/company/'],
      'youtube.com': ['YouTube', /^\/(@[\w.-]+|(?:c|user|channel)\/[\w.-]+)$/, '/'],
      'snapchat.com': ['Snapchat', /^\/(?:add\/|@)([a-z][a-z0-9._-]{2,29})$/i, '/add/'],
    };
    if (!Object.hasOwn(platforms, host)) return null;
    const [platform, pattern, prefix] = platforms[host];
    const handle = cleanHandle(match(pattern));
    return handle ? { platform, handle, url: 'https://www.' + host + prefix + handle } : null;
  } catch { return null; }
}

function domainLabel(host) {
  const labels = host.split('.');
  const sharedSuffix = labels.at(-1)?.length === 2 && /^(?:com|co|net|org|ac|gov)$/.test(labels.at(-2));
  return labels.at(sharedSuffix ? -3 : -2) || '';
}

export function websiteIdentity(raw, fallback) {
  const website = domain(raw?.origin || fallback);
  const canonical = domain(raw?.canonical);
  const profiles = new Map();
  for (const item of (Array.isArray(raw?.profiles) ? raw.profiles : []).slice(0, 90)) {
    const profile = socialProfile(item?.url);
    if (!profile) continue;
    const identity = profile.platform + ':' + key(profile.handle);
    if (!profiles.has(identity)) profiles.set(identity, { ...profile, source: item.source === 'structured' ? 'structured' : 'link' });
  }
  const label = domainLabel(website);
  const compact = (value) => key(value).replace(/[^\p{L}\p{N}]/gu, '');
  const aligned = (value) => Boolean(label && compact(value) === compact(label));
  const domainName = label.replace(/(^|-)([a-z])/g, (_, separator, first) => (separator ? ' ' : '') + first.toUpperCase())
    .replace(/gpt$/i, 'GPT');
  const productBrands = Array.isArray(raw?.brands) ? raw.brands : [];
  const titles = [raw?.title, raw?.ogTitle].flatMap((value) => term(value).split(/\s+[|–—-]\s+|\s*:\s+/)).filter(aligned);
  const corroborated = [...profiles.values()].find(({ handle, source }) => source === 'structured' && aligned(handle) && /[A-Z]/.test(handle));
  const names = unique([...(Array.isArray(raw?.names) ? raw.names : []), ...productBrands.filter(aligned), raw?.siteName,
    corroborated?.handle, raw?.applicationName, raw?.logo, ...titles, domainName, ...(Array.isArray(raw?.aliases) ? raw.aliases : [])]
    .map((value) => term(value).replace(/\s+logo$/i, '')).filter((value) => !/^(?:logo|home|welcome)$/i.test(value)));
  return { website, canonical, names, products: unique((Array.isArray(raw?.products) ? raw.products : []).map(term)).slice(0, 5),
    profiles: [...profiles.values()].slice(0, 32), brandName: names[0] || website };
}

export function destinationHost(value) {
  try {
    let url = new URL(value);
    for (let depth = 0; depth < 2 && ['l.facebook.com', 'lm.facebook.com', 'l.instagram.com'].includes(url.hostname); depth += 1) {
      url = new URL(url.searchParams.get('u'));
    }
    return domain(url.href);
  } catch { return ''; }
}

function profilePicture(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      /(?:^|\.)(?:fbcdn\.net|fbsbx\.com|cdninstagram\.com)$/.test(url.hostname) ? url.href : '';
  } catch { return ''; }
}

export function discoveryTerms(identity, mapping, brand) {
  const social = (platform) => identity.profiles.filter((profile) => profile.platform === platform).map(({ handle }) => handle);
  const [alias, ...otherPages] = social('Facebook');
  const [instagram, ...otherHandles] = social('Instagram');
  const [product, ...otherProducts] = identity.products;
  return unique([identity.website, brand, alias, instagram, product, ...(mapping.names || []), ...identity.names,
    ...otherPages, ...otherHandles, ...otherProducts].map(term).filter((value) => !/^\d+$/.test(value))).slice(0, 7);
}

export function quickMetaIdentity(mapping, rows) {
  const confirmed = mapping.advertisers;
  const rejected = new Set(mapping.rejected);
  const available = rows.filter((row) => !rejected.has(row.id));
  const corroborated = available.filter(({ evidence }) => {
    const messages = new Set(evidence.map(({ message }) => message));
    return (messages.has('Exact Facebook alias match') || messages.has('Exact Instagram username match')) &&
      (messages.has('Sampled ads link to this website') || messages.has('Advertiser website matches the domain'));
  });
  if (confirmed.length > 1 || corroborated.length > 1 || available.some((row) => row.confidence === 'Conflicting evidence') ||
      (confirmed.length === 1 && corroborated.length === 1 && confirmed[0].id !== corroborated[0].id)) return { state: 'conflict' };
  if (confirmed.length === 1) return { state: 'confirmed', advertiser: confirmed[0] };
  if (corroborated.length === 1) return { state: 'profile', advertiser: corroborated[0] };
  return { state: 'search' };
}

export function rankAdvertisers({ identity, brand, mapping = {}, groups = [], weights = {} }) {
  const baseDomains = [identity.website, ...(mapping.domains || [])].map(domain).filter(Boolean);
  const names = new Set([brand, ...identity.names, ...(mapping.names || [])].map(key).filter(Boolean));
  const candidates = new Map();
  const profilesByKey = new Map();
  const rejected = new Set(mapping.rejected || []);
  const websiteProfiles = new Map(identity.profiles.map((profile) => [profile.platform + ':' + key(profile.handle), profile]));
  const score = { confirmed: 100, destination: 60, website: 45, facebook: 35, instagram: 30, social: 20,
    name: 15, conflict: -50, ...weights };
  function get(id) {
    if (!pageId(id) || rejected.has(id)) return null;
    if (!candidates.has(id) && candidates.size < 180) candidates.set(id, {
      id, name: '', aliases: new Set(), instagram: new Set(), linked: false, confirmed: false, conflict: false,
      website: false, picture: '', seenAds: new Set(), knownDestinations: new Set(), matches: new Map(), sources: new Set(),
    });
    return candidates.get(id);
  }
  function addProfile(candidate, url) {
    const profile = socialProfile(url);
    if (!profile || !['Facebook', 'Instagram'].includes(profile.platform)) return;
    if (profile.platform === 'Facebook' && profile.alias) candidate.aliases.add(profile.alias);
    if (profile.platform === 'Instagram') candidate.instagram.add(profile.handle);
    if (profile.id && profile.id !== candidate.id) candidate.conflict = true;
    const identity = profile.platform + ':' + key(profile.handle);
    if (!profilesByKey.has(identity)) profilesByKey.set(identity, new Set());
    profilesByKey.get(identity).add(candidate.id);
  }
  for (const saved of mapping.advertisers || []) {
    const candidate = get(saved.id);
    if (!candidate) continue;
    candidate.name = term(saved.name);
    candidate.confirmed = true;
    candidate.relationship = saved.relationship;
    candidate.sources.add('Saved mapping');
    if (saved.alias) addProfile(candidate, 'https://www.facebook.com/' + saved.alias);
  }
  for (const profile of identity.profiles) {
    if (profile.platform !== 'Facebook' || !profile.id) continue;
    const candidate = get(profile.id);
    if (!candidate) continue;
    candidate.linked = true;
    addProfile(candidate, profile.url);
    candidate.sources.add('Website Facebook link');
  }
  for (const group of groups) {
    const records = group.identities || [];
    const exactNames = new Map();
    for (const item of records) {
      if (!pageId(item.id) || !key(item.name)) continue;
      const value = key(item.name);
      if (!exactNames.has(value)) exactNames.set(value, new Set());
      exactNames.get(value).add(item.id);
    }
    for (const item of records) {
      const candidate = get(item.id);
      if (!candidate) continue;
      if (!candidate.name) candidate.name = term(item.name);
      if (!candidate.picture) candidate.picture = profilePicture(item.picture);
      for (const url of [item.uri, item.instagram && 'https://www.instagram.com/' + item.instagram]) addProfile(candidate, url);
      if (baseDomains.some((base) => domainMatches(destinationHost(item.website) || domain(item.website), base))) candidate.website = true;
      candidate.sources.add(group.source);
    }
    for (const ad of group.ads || []) {
      const nameIds = exactNames.get(key(ad.advertiser));
      const id = pageId(ad.pageId) || (nameIds?.size === 1 ? [...nameIds][0] : '');
      const candidate = get(id);
      if (!candidate) continue;
      if (id && nameIds?.size && !nameIds.has(id)) candidate.conflict = true;
      if (!candidate.name) candidate.name = term(ad.advertiser);
      addProfile(candidate, ad.advertiserUrl);
      candidate.sources.add(group.source);
      if (!/^\d{3,30}$/.test(ad.id)) continue;
      candidate.seenAds.add(ad.id);
      const host = destinationHost(ad.destination);
      if (!host) continue;
      candidate.knownDestinations.add(ad.id);
      if (baseDomains.some((base) => domainMatches(host, base))) candidate.matches.set(ad.id, host);
    }
  }
  return [...candidates.values()].map((candidate) => {
    const evidence = [];
    const add = (type, message) => evidence.push({ weight: score[type], message });
    if (candidate.confirmed) add('confirmed', 'Confirmed by you');
    if (candidate.matches.size) add('destination', 'Sampled ads link to this website');
    if (candidate.website) add('website', 'Advertiser website matches the domain');
    const facebook = [...candidate.aliases].find((value) => websiteProfiles.has('Facebook:' + key(value)));
    const instagram = [...candidate.instagram].find((value) => websiteProfiles.has('Instagram:' + key(value)));
    const contested = [facebook && 'Facebook:' + key(facebook), instagram && 'Instagram:' + key(instagram)]
      .some((value) => value && profilesByKey.get(value)?.size > 1);
    if (facebook) add('facebook', 'Exact Facebook alias match');
    if (instagram) add('instagram', 'Exact Instagram username match');
    if (candidate.linked && !facebook) add('social', 'Website links to this Page ID');
    if (names.has(key(candidate.name))) add('name', 'Exact advertiser name match');
    if (candidate.conflict || contested) add('conflict', 'Conflicting Page identities');
    const total = evidence.reduce((sum, item) => sum + item.weight, 0);
    const confidence = candidate.conflict || contested ? 'Conflicting evidence' : candidate.confirmed ? 'User confirmed' :
      total >= 60 ? 'Strong match' : total >= 35 ? 'Likely related advertiser' : total > 0 ? 'Possible match' : 'Unconfirmed';
    return { id: candidate.id, name: candidate.name || 'Facebook Page ' + candidate.id,
      picture: candidate.picture,
      relationship: candidate.relationship || '',
      alias: facebook || [...candidate.aliases][0] || '', instagram: instagram || [...candidate.instagram][0] || '',
      confirmed: candidate.confirmed, confidence, total, evidence, matches: [...candidate.matches],
      seenAds: candidate.seenAds.size, knownDestinations: candidate.knownDestinations.size, sources: [...candidate.sources].filter(Boolean) };
  }).sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.total - a.total || a.name.localeCompare(b.name));
}
