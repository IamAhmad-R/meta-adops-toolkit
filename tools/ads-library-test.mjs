// Ads Library brand-link routing: URL parsing and library target building.
await import('../extension/src/lib/adsLibrary.js');
const { pageIdFromUrl, brandLibraryUrl, isBrandLink, cleanBrandName, advertiserRecords, landingDomain, cardDomain } = globalThis.AdsLibrary;

import { JSDOM } from 'jsdom';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}\n     ${error.message}`);
    process.exitCode = 1;
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

test('reads page ids from profile, slug, numeric path and pages URLs', () => {
  assert(pageIdFromUrl('https://www.facebook.com/profile.php?id=123456789') === '123456789', 'profile');
  assert(pageIdFromUrl('https://www.facebook.com/magnesium-123456789/') === '123456789', 'slug-id');
  assert(pageIdFromUrl('https://www.facebook.com/123456789') === '123456789', 'numeric');
  assert(pageIdFromUrl('https://www.facebook.com/pages/Magnesium/123456789') === '123456789', 'pages');
  assert(pageIdFromUrl('https://www.facebook.com/magnesium/') === null, 'slug only has no id');
});

test('decodes l.facebook.com redirects before reading the page id', () => {
  const redirect = 'https://l.facebook.com/l.php?u=' +
    encodeURIComponent('https://www.facebook.com/magnesium-123456789/') + '&h=abc';
  assert(pageIdFromUrl(redirect) === '123456789');
});

test('builds a brand library URL and preserves the search country', () => {
  const url = new URL(brandLibraryUrl({
    linkUrl: 'https://www.facebook.com/ads/library/?view_all_page_id=123456789',
    pageUrl: 'https://www.facebook.com/ads/library/?country=US&q=test',
  }));
  assert(url.pathname === '/ads/library/', 'path');
  assert(url.searchParams.get('view_all_page_id') === '123456789', 'page id');
  assert(url.searchParams.get('country') === 'US', 'country');
  assert(url.searchParams.get('search_type') === 'page', 'search type');
  assert(url.searchParams.get('active_status') === 'all', 'active status');
  assert(url.searchParams.get('media_type') === 'all', 'media type');
});

test('does not trust a profile-path page id that Ads Library ignores', () => {
  const url = new URL(brandLibraryUrl({
    linkUrl: 'https://www.facebook.com/61575209741577/',
    brandName: 'TATA 1mg Wellness',
    pageUrl: 'https://www.facebook.com/ads/library/?country=IN&q=magnesium',
  }));
  assert(url.searchParams.get('view_all_page_id') === null, 'profile id not used');
  assert(url.searchParams.get('q') === 'TATA 1mg Wellness', 'brand query used');
  assert(url.searchParams.get('search_type') === 'keyword_unordered', 'keyword search');
  assert(url.searchParams.get('country') === 'IN', 'country retained');
});

test('slug-only brands fall back to an exact brand-name search, not the Page', () => {
  const url = new URL(brandLibraryUrl({
    linkUrl: 'https://www.facebook.com/nutrifactor.inc/',
    brandName: 'Nutrifactor',
    pageUrl: 'https://www.facebook.com/ads/library/?country=PK',
  }));
  assert(url.searchParams.get('q') === 'Nutrifactor', 'brand query');
  assert(url.searchParams.get('search_type') === 'keyword_unordered', 'keyword search');
  assert(url.searchParams.get('view_all_page_id') === null, 'no page id');
  assert(url.searchParams.get('country') === 'PK', 'country retained');
});

test('dotted brand names are not dropped', () => {
  for (const [name, path] of [
    ['Alibaba.com Global', 'https://www.facebook.com/Alibaba.comGlobal/'],
    ['be.bodywise', 'https://www.facebook.com/be.bodywise/'],
  ]) {
    const url = new URL(brandLibraryUrl({
      linkUrl: path,
      brandName: name,
      pageUrl: 'https://www.facebook.com/ads/library/?country=ALL',
    }));
    assert(url.searchParams.get('q') === name, `${name} query`);
    assert(url.searchParams.get('view_all_page_id') === null, `${name} has no profile id`);
  }
});

test('uses one verified candidate and defaults the country to ALL', () => {
  const url = new URL(brandLibraryUrl({
    linkUrl: 'https://www.facebook.com/magnesium/',
    candidateIds: ['bad', '123456789', '123456789'],
    pageUrl: 'https://www.facebook.com/ads/library/',
  }));
  assert(url.searchParams.get('view_all_page_id') === '123456789', 'unique valid candidate');
  assert(url.searchParams.get('country') === 'ALL', 'default country');
});

test('keeps advertiser ids and labels within the same parsed JSON record', () => {
  const first = { page_id: '111111', page_name: 'Nutrifactor' };
  const second = { page_name: 'Nutrifactor Careers', page_id: '222222' };
  const records = advertiserRecords(JSON.stringify({ data: [first, second, { page_id: '444444' }, { page_name: 'Unrelated' },
    { page_profile_uri: 'https://www.facebook.com/example/', page_name: 'Nutrifactor Sri Lanka', page_id: '333333' }] }));
  assert(records.length === 3, 'adjacent partial records are not combined');
  for (const [id, name] of [['111111', 'Nutrifactor'], ['222222', 'Nutrifactor Careers'], ['333333', 'Nutrifactor Sri Lanka']]) {
    assert(records.some((record) => record.id === id && record.name === name), name);
  }
});

test('conflicting Page ids fall back to the complete advertiser name', () => {
  const url = new URL(brandLibraryUrl({ candidateIds: ['111111', '222222'], brandName: 'Nutrifactor Careers' }));
  assert(!url.searchParams.has('view_all_page_id'), 'ambiguous Page has no id');
  assert(url.searchParams.get('q') === 'Nutrifactor Careers', 'complete name retained');
});

test('returns null when no page id or usable brand name can be found', () => {
  assert(brandLibraryUrl({ linkUrl: 'https://www.facebook.com/magnesium/' }) === null);
  assert(brandLibraryUrl({ linkUrl: 'https://www.facebook.com/x/', brandName: 'Shop now' }) === null);
});

test('only brand-like Facebook and Instagram links are considered', () => {
  assert(isBrandLink('https://www.facebook.com/magnesium/') === true, 'page');
  assert(isBrandLink('https://www.facebook.com/Alibaba.comGlobal/') === true, 'dotted brand');
  assert(isBrandLink('https://www.facebook.com/be.bodywise/') === true, 'dotted brand 2');
  assert(isBrandLink('https://www.facebook.com/profile.php?id=123456789') === true, 'profile');
  assert(isBrandLink('https://www.instagram.com/robertlinton1') === true, 'instagram');
  assert(isBrandLink('https://www.instagram.com/_u/robertlinton1') === true, 'instagram _u');
  assert(isBrandLink('https://www.facebook.com/ads/library/?view_all_page_id=1') === false, 'library');
  assert(isBrandLink('https://www.facebook.com/magnesium/posts/123') === false, 'post');
  assert(isBrandLink('https://www.facebook.com/help/123') === false, 'help');
  assert(isBrandLink('https://example.com/magnesium/') === false, 'external');
  assert(isBrandLink('https://l.facebook.com/l.php?u=' +
    encodeURIComponent('https://www.facebook.com/magnesium/') + '&h=x') === true, 'redirect');
  assert(isBrandLink('https://l.facebook.com/l.php?u=' +
    encodeURIComponent('https://www.nutrifactor.com.pk/') + '&h=x') === false, 'redirect cta');
});

test('brand names can contain dots but not CTA phrasing or long text', () => {
  assert(cleanBrandName('  Nutrifactor  ') === 'Nutrifactor');
  assert(cleanBrandName('Alibaba.com Global') === 'Alibaba.com Global');
  assert(cleanBrandName('be.bodywise') === 'be.bodywise');
  assert(cleanBrandName('Shop now') === null);
  assert(cleanBrandName('Visit Instagram profile') === null);
  assert(cleanBrandName('x'.repeat(61)) === null);
});

test('opens a verified Page, then searches the advertised website, then the name', () => {
  const input = { linkUrl: 'https://www.facebook.com/magnesium/', brandName: 'Magnesium', candidateIds: ['123456789'],
    pageUrl: 'https://www.facebook.com/ads/library/?country=PK' };
  const domain = 'https://www.brand.com.pk/product?utm_source=meta';
  const page = new URL(brandLibraryUrl({ ...input, domain }));
  assert(page.searchParams.get('view_all_page_id') === '123456789' && !page.searchParams.has('q'), page.href);
  const url = new URL(brandLibraryUrl({ ...input, candidateIds: [], domain }));
  assert(url.searchParams.get('q') === 'brand.com.pk' && !url.searchParams.has('view_all_page_id'), url.href);
  assert(url.searchParams.get('country') === 'PK', 'country retained');
  assert(new URL(brandLibraryUrl({ ...input, candidateIds: ['123456789', '987654321'], domain })).searchParams.get('q') === 'brand.com.pk', 'ambiguous Page');
  assert(new URL(brandLibraryUrl({ ...input, candidateIds: [], domain: 'https://wa.me/123' })).searchParams.get('q') === 'Magnesium', 'shared host falls back');
  assert(brandLibraryUrl({ domain: 'brand.com' }) === null, 'a website alone does not make a link a brand link');
});

test('landing domains decode Meta redirects and reject shared or unsafe hosts', () => {
  assert(landingDomain('https://l.facebook.com/l.php?u=' + encodeURIComponent('https://shop.brand.com/x')) === 'shop.brand.com', 'redirect');
  assert(landingDomain('https://m.com/') === 'm.com', 'short domain kept');
  for (const value of ['https://l.facebook.com/l.php', 'https://play.google.com/store', 'https://bit.ly/x', 'javascript:alert(1)',
    'https://user:pass@brand.com/', 'https://127.0.0.1/', '', null]) assert(landingDomain(value) === null, String(value));
});

test('a brand link uses only the website from its own card', () => {
  const { document } = new JSDOM(`<main><a id="header" href="https://www.facebook.com/header/">Header</a>
    <div><span>Library ID: 111111</span><a id="one" href="https://www.facebook.com/one/">One</a>
      <a href="https://one.example/a">Shop now</a><a href="https://one.example/b">B</a><a href="https://blog.example/">Blog</a></div>
    <div><span>Library ID: 222222</span><a id="two" href="https://www.facebook.com/two/">Two</a></div></main>`).window;
  assert(cardDomain(document.getElementById('one')) === 'one.example', 'own card');
  assert(cardDomain(document.getElementById('two')) === null, 'never the neighbouring card');
  assert(cardDomain(document.getElementById('header')) === null, 'outside cards');
});

console.log(`\n${passed} Ads Library checks passed`);
