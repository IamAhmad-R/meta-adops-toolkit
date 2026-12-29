import { platforms, metaDomain, metaUrl, dateRange, term } from '../src/brand/platforms.js';
import { quickMetaIdentity, rankAdvertisers, websiteIdentity } from '../src/brand/identity.js';
import { allMappings, editMapping, cleanMapping, relationships } from '../src/brand/store.js';
import { discover, discoveryCacheKey } from '../src/brand/discovery.js';
import { readFindBrand } from '../src/brand/launch.js';
import { element, icon, panel, showNavigation } from './research-panel.js';

const $ = (id) => document.getElementById(id);
const button = (text, action) => {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  node.onclick = () => Promise.resolve().then(action).catch((error) => report(error.message));
  return node;
};
const node = (tag, text, parent) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  parent?.append(element);
  return element;
};
const report = (message) => {
  const progress = $('progress');
  if (progress) { progress.textContent = message; progress.hidden = !message; }
};

const countries = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ ' +
  'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');

export function attachFindBrand(tab, pixelsEnabled = true) {
  const nav = $('findBrandNav');
  const find = $('findBrandAds');
  const other = $('brandOtherTools');
  const trackingTab = $('brandTrackingTab');
  let generation = 0;
  let mounted;
  let inspected;
  let trackingModule;
  const loadTracking = () => {
    trackingModule ||= import('./tracking-details.js');
    return trackingModule;
  };
  const stop = () => {
    generation += 1;
    mounted?.dispose();
    mounted = undefined;
  };
  function select(isBrand) {
    find.setAttribute('aria-pressed', String(isBrand));
    other.setAttribute('aria-pressed', String(!isBrand));
    trackingTab.hidden = !isBrand || !pixelsEnabled;
    trackingTab.setAttribute('aria-pressed', 'false');
    document.body.classList.toggle('brand-popup', isBrand);
  }
  const show = async () => {
    if (find.getAttribute('aria-pressed') === 'true' && $('brandDisplay')) return;
    const version = ++generation;
    select(true);
    panel().append(element('p', 'Reading website identity…', { role: 'status' }));
    try {
      if (pixelsEnabled) void loadTracking().catch(() => {});
      inspected ||= readFindBrand(tab).catch(() => ({ identity: websiteIdentity({}, tab.url), restricted: true }));
      const [{ identity, documentId, restricted }, mappings] = await Promise.all([inspected, allMappings()]);
      if (!identity.website) throw new Error('Find Brand Ads needs a website with a public domain.');
      const mapping = mappings[identity.website] || cleanMapping(null);
      if (version !== generation) return;
      panel().append($('findBrandTemplate').content.cloneNode(true));
      mounted = initialize(identity, tab, mapping, { documentId, restricted }, loadTracking);
      mounted.tracking(pixelsEnabled);
      const details = $('trackingDetails');
      details.addEventListener('toggle', () => {
        trackingTab.setAttribute('aria-pressed', String(details.open));
        find.setAttribute('aria-pressed', String(!details.open));
      });
    } catch (error) {
      if (version === generation) panel().append(element('p', error.message || 'Could not inspect this website.', { role: 'status' }));
    }
  };
  nav.hidden = false;
  find.onclick = () => {
    const details = $('trackingDetails');
    if (details && document.body.classList.contains('brand-popup')) {
      details.open = false;
      $('brandDisplay').scrollIntoView({ block: 'nearest' });
      return;
    }
    return show();
  };
  trackingTab.onclick = () => {
    const details = $('trackingDetails');
    if (!details || details.hidden) return;
    details.open = true;
    details.querySelector('summary').focus({ preventScroll: true });
    details.scrollIntoView({ block: 'start' });
  };
  other.onclick = () => { stop(); select(false); showNavigation(); };
  const onSetting = (changes, area) => {
    if (area !== 'sync') return;
    if (changes.findBrandAds?.newValue === false) {
      teardown();
      nav.hidden = true;
      select(false);
      showNavigation();
    } else if (changes.findBrandPixels) {
      pixelsEnabled = changes.findBrandPixels.newValue !== false;
      mounted?.tracking(pixelsEnabled);
      trackingTab.hidden = !pixelsEnabled || !document.body.classList.contains('brand-popup');
    }
  };
  function teardown() {
    stop();
    find.onclick = other.onclick = trackingTab.onclick = null;
    chrome.storage.onChanged?.removeListener(onSetting);
    window.removeEventListener('pagehide', teardown);
  }
  chrome.storage.onChanged?.addListener(onSetting);
  window.addEventListener('pagehide', teardown);
  void show();
}

function platformOverflow(row, platform, label, searchTerm, launch) {
  const toggle = element('button', null, { type: 'button', class: 'icon-btn brand-overflow',
    'aria-label': `${label} options`, 'aria-expanded': 'false', popovertarget: `brand-menu-${platform}` });
  toggle.append(icon('more'));
  const menu = element('div', null, { id: `brand-menu-${platform}`, class: 'brand-overflow-menu', popover: 'auto' });
  function action(text, handler, name) {
    const item = button(text, () => {
      menu.hidePopover();
      toggle.focus();
      return handler();
    });
    if (name) item.setAttribute('aria-label', name);
    menu.append(item);
  }
  action('Open manual search', () => launch(platform, true), `Open ${label} Library for a manual search`);
  action('Copy search term', async () => { await navigator.clipboard.writeText(searchTerm()); report('Search term copied.'); });
  if (platform === 'snapchat') menu.append(element('p', 'EU and other supported jurisdictions, last 12 months.', { class: 'brand-coverage' }));
  if (platform === 'x') menu.append(element('p', 'Country filters and recent history depend on repository coverage.', { class: 'brand-coverage' }));
  menu.addEventListener('beforetoggle', (event) => toggle.setAttribute('aria-expanded', String(event.newState === 'open')));
  menu.addEventListener('toggle', (event) => {
    if (event.newState === 'open') {
      const rect = toggle.getBoundingClientRect();
      menu.style.insetInlineEnd = Math.max(8, document.documentElement.clientWidth - rect.right) + 'px';
      const height = menu.getBoundingClientRect().height;
      menu.style.top = (rect.bottom + height + 8 <= innerHeight ? rect.bottom + 4 : Math.max(4, rect.top - height - 4)) + 'px';
      menu.querySelector('button').focus();
    }
  });
  row.append(toggle, menu);
}

function initialize(identity, tab, savedMapping, { documentId, restricted }, loadTracking) {
  let mapping = savedMapping;
  let rows = [];
  let controller;
  let disposed = false;
  const launches = new Set();
  const platformRows = new Map();
  const trackingRows = new Map();
  const selected = new Set();
  let trackingGeneration = 0;
  let stopTracking;
  const trackingDetails = $('trackingDetails');
  const brand = () => term($('brand').value) || identity.brandName;
  const xSearch = () => {
    const candidates = identity.profiles.filter(({ platform }) => platform === 'X');
    const structured = candidates.filter(({ source }) => source === 'structured');
    const match = candidates.find(({ handle }) => handle.replaceAll('_', '').toLowerCase() === brand().replace(/[^a-z0-9]/gi, '').toLowerCase());
    const account = match || (structured.length === 1 ? structured[0] : candidates.length === 1 ? candidates[0] : null);
    return account ? '@' + account.handle : brand();
  };
  const localRows = () => rankAdvertisers({ identity, brand: brand(), mapping });
  const updateQuick = () => {
    if (disposed) return;
    $('brandDisplay').title = $('brandDisplay').textContent = brand();
    $('identityStatus').textContent = mapping.brandName ? 'Saved name' : restricted ? 'Name from domain' : 'Website name';
    const resolved = quickMetaIdentity(mapping, rows);
    for (const [platform, { label, subtitle, state, statusGlyph, statusLabel }] of platformRows) {
      const meta = platform === 'meta';
      const google = platform === 'google';
      const x = platform === 'x';
      const confirmed = meta && resolved.advertiser;
      const warning = meta && resolved.state === 'conflict';
      state.dataset.state = warning ? 'conflict' : confirmed ? 'confirmed' : 'search';
      statusGlyph.setAttribute('href', '../icons/popup-symbols.svg#' + (warning ? 'warning' : confirmed ? 'check' : 'search'));
      statusLabel.textContent = warning ? 'Review Pages' : confirmed ?
        (resolved.state === 'profile' ? 'Profile match' : 'Page confirmed') : google || meta && metaDomain(identity.website) ? 'Domain search' : x ? 'Manual search' : 'Keyword search';
      state.title = platform === 'snapchat' ? 'Snap Ads Gallery covers the EU and other supported jurisdictions.' :
        meta && !warning && !confirmed && identity.profiles.some(({ platform }) => platform === 'Facebook') ?
          'Website profiles are hints until matched or confirmed.' : state.textContent;
      subtitle.textContent = google ? identity.website : meta && metaDomain(identity.website) ? metaDomain(identity.website) : confirmed ? resolved.advertiser.name || resolved.advertiser.id : x ? xSearch() : brand();
      subtitle.title = subtitle.textContent;
      label.title = `${platforms[platform].label} · ${subtitle.textContent}`;
    }
  };
  const filters = () => {
    const country = $('country').value.trim().toUpperCase() || 'ALL';
    if (!/^(ALL|[A-Z]{2})$/.test(country)) throw new Error('Use ALL or a two-letter country code.');
    return { country, range: dateRange($('dates').value, $('from').value, $('to').value) };
  };
  async function launch(platform, base = false) {
    const choices = platform === 'all' ? Object.keys(platforms) : [platform];
    if (choices.some((key) => launches.has(key))) return;
    const input = { query: brand(), website: identity.website, pageId: quickMetaIdentity(mapping, rows).advertiser?.id, base,
      ...(platform === 'meta' || platform === 'all' ? filters() : {}) };
    for (const key of choices) launches.add(key);
    try {
      const result = await chrome.runtime.sendMessage({ action: 'findBrandPlatforms', platform, input });
      if (result?.error) throw new Error(result.error);
      if (!disposed) report(result?.opened > 1 ? `Opened ${result.opened} ad libraries in background tabs.` : 'Opened in a background tab.');
    } finally {
      setTimeout(() => { for (const key of choices) launches.delete(key); }, 700);
    }
  }
  async function openResearch(id) {
    const source = await chrome.tabs.create({ url: metaUrl({ pageId: id, ...filters() }), active: false });
    const params = new URLSearchParams({ view: 'import', tab: String(source.id), source: source.pendingUrl || source.url ||
      metaUrl({ pageId: id, ...filters() }), limit: '1000' });
    await chrome.tabs.create({ url: chrome.runtime.getURL('ui/analytics.html?' + params) });
  }
  function currentResults(results) {
    const current = new Map(localRows().map((row) => [row.id, row]));
    for (const row of results) {
      if (mapping.rejected.includes(row.id)) continue;
      const saved = current.get(row.id);
      const confirmed = Boolean(saved?.confirmed);
      const evidence = row.evidence.filter(({ message }) => message !== 'Confirmed by you');
      if (confirmed) evidence.unshift({ weight: 100, message: 'Confirmed by you' });
      current.set(row.id, { ...row, name: confirmed ? saved.name : row.name, confirmed, evidence,
        relationship: saved?.relationship || '',
        confidence: row.confidence === 'Conflicting evidence' ? row.confidence :
          confirmed ? 'User confirmed' : row.confidence === 'User confirmed' ? 'Unconfirmed' : row.confidence });
    }
    return [...current.values()].sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.total - a.total).slice(0, 30);
  }
  function render(results = rows) {
    if (disposed) return;
    rows = results;
    updateQuick();
    const container = $('results');
    container.replaceChildren();
    const visible = currentResults(rows);
    for (const id of selected) if (!visible.some((row) => row.id === id)) selected.delete(id);
    $('open-selected').hidden = !selected.size;
    if (!visible.length) return;
    for (const row of visible) {
      const article = node('article', '', container);
      const header = node('div', '', article);
      header.className = 'brand-ad-head';
      const check = node('input', '', header);
      check.type = 'checkbox';
      check.checked = selected.has(row.id);
      check.setAttribute('aria-label', 'Select ' + row.name);
      check.onchange = () => {
        if (check.checked) selected.add(row.id);
        else selected.delete(row.id);
        $('open-selected').hidden = !selected.size;
      };
      if (row.picture) {
        const image = node('img', '', header);
        image.className = 'avatar';
        image.width = image.height = 30;
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.src = row.picture;
      }
      const heading = node('div', '', header);
      heading.className = 'brand-title';
      node('h3', row.name, heading);
      node('p', row.confidence, heading);
      const relationship = row.relationship ? relationships[row.relationship] :
        row.matches.length ? 'Promotes the website' : 'Relationship unconfirmed';
      const summary = node('p', [relationship,
        row.knownDestinations ? row.matches.length + ' matching destinations' : 'Destination evidence unavailable']
        .filter(Boolean).join(' · '), heading);
      summary.className = 'brand-ad-meta';
      summary.title = summary.textContent;
      const actions = node('div', '', article);
      actions.className = 'brand-actions';
      actions.append(button('Open Ads', () => chrome.tabs.create({ url: metaUrl({ pageId: row.id, ...filters() }), active: false })),
        button('Deep Research', () => openResearch(row.id)));
      const details = node('details', '', article);
      node('summary', 'Evidence and mapping', details);
      const evidence = node('ul', '', details);
      node('li', ['Page ' + row.id, row.alias && 'Facebook ' + row.alias, row.instagram && 'Instagram @' + row.instagram,
        row.seenAds ? row.seenAds + ' ads observed' : 'Ad count unavailable'].filter(Boolean).join(' · '), evidence);
      for (const item of row.evidence) node('li', item.message, evidence);
      for (const source of row.sources) node('li', source, evidence);
      for (const [id, host] of row.matches.slice(0, 12)) node('li', 'Ad ' + id + ' → ' + host, evidence);
      const mappingActions = node('div', '', details);
      mappingActions.className = 'brand-actions';
      mappingActions.append(
        button('Facebook Page', () => chrome.tabs.create({ url: 'https://www.facebook.com/' + row.id, active: false })),
        button(row.confirmed ? 'Remove confirmation' : 'Confirm Advertiser', async () => {
          if (!row.confirmed && !window.confirm('Save this Facebook Page as associated with ' + identity.website + '?')) return;
          mapping = await editMapping(identity.website, (current) => ({
            ...current, advertisers: [...current.advertisers.filter(({ id }) => id !== row.id),
              ...(row.confirmed ? [] : [{ id: row.id, name: row.name, alias: row.alias,
                relationship: row.matches.length ? 'promoter' : 'associated' }])],
            rejected: current.rejected.filter((id) => id !== row.id),
          }));
          updateQuick();
          render();
          report(row.confirmed ? 'Confirmation removed.' : 'Advertiser confirmed locally.');
        }),
        button('Reject Advertiser', async () => {
          if (!window.confirm('Hide this advertiser from discovery on ' + identity.website + '?')) return;
          mapping = await editMapping(identity.website, (current) => ({
            ...current, advertisers: current.advertisers.filter(({ id }) => id !== row.id),
            rejected: [row.id, ...current.rejected.filter((id) => id !== row.id)],
          }));
          updateQuick();
          render();
          report('Advertiser rejected. Manage rejections in Settings.');
        }),
        button('Copy Page ID', async () => { await navigator.clipboard.writeText(row.id); report('Page ID copied.'); }),
      );
    }
  }

  $('website').textContent = identity.website;
  const avatar = $('brandAvatar');
  avatar.textContent = identity.website.slice(0, 2).toUpperCase();
  if (typeof tab.favIconUrl === 'string' && tab.favIconUrl.length <= 8192) {
    try {
      const icon = new URL(tab.favIconUrl);
      if ((icon.protocol === 'https:' || icon.protocol === 'http:') && icon.origin === new URL(tab.url).origin ||
          /^data:image\/(png|x-icon|jpeg|gif|webp);base64,/i.test(tab.favIconUrl)) {
        const image = document.createElement('img');
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onload = () => avatar.replaceChildren(image);
        image.src = icon.href;
      }
    } catch { /* Keep the local monogram for invalid icon URLs. */ }
  }
  $('brand').value = mapping.brandName || identity.brandName;
  if (identity.canonical && identity.canonical !== identity.website) node('li', 'Canonical ' + identity.canonical, $('profiles'));
  for (const value of [...identity.names, ...identity.products]) node('li', value, $('profiles'));
  for (const profile of identity.profiles) node('li', profile.platform + ' · ' + profile.handle, $('profiles'));
  $('signals').hidden = !$('profiles').children.length;
  const edit = (enabled) => {
    $('identity-form').hidden = !enabled;
    $('editBrand').setAttribute('aria-expanded', String(enabled));
    if (enabled) { $('brand').focus(); $('brand').select(); }
  };
  $('editBrand').onclick = () => edit($('identity-form').hidden);
  $('cancelBrandEdit').onclick = () => { $('brand').value = mapping.brandName || identity.brandName; edit(false); };
  $('identity-form').onsubmit = async (event) => {
    event.preventDefault();
    try {
      mapping = await editMapping(identity.website, (current) => ({ ...current, brandName: brand() }));
      if (disposed) return;
      edit(false);
      report('Brand name saved locally.');
      render();
    } catch (error) { report(error.message); }
  };
  const country = $('country');
  const metaFilters = $('brandFilters');
  function populateCountries() {
    const countryName = new Intl.DisplayNames(['en'], { type: 'region' });
    const popular = ['PK', 'AE', 'SA', 'US', 'GB', 'CA', 'AU'];
    const more = element('optgroup', null, { label: 'More countries' });
    for (const [code, name] of countries.filter((code) => !popular.includes(code)).map((code) => [code, countryName.of(code)])
      .sort((a, b) => a[1].localeCompare(b[1]))) more.append(element('option', name, { value: code }));
    country.append(...popular.map((code) => element('option', countryName.of(code), { value: code })), more);
    metaFilters.removeEventListener('toggle', showCountries);
    country.removeEventListener('focus', populateCountries);
  }
  function showCountries() {
    if (metaFilters.open) populateCountries();
  }
  metaFilters.addEventListener('toggle', showCountries);
  country.addEventListener('focus', populateCountries);
  const updateFilters = () => {
    $('custom-dates').hidden = $('dates').value !== 'custom';
    $('brandFilterSummary').textContent = $('country').selectedOptions[0]?.textContent + ', ' + $('dates').selectedOptions[0]?.textContent;
  };
  $('dates').onchange = $('country').onchange = updateFilters;
  updateFilters();
  for (const [platform, details] of Object.entries(platforms)) {
    const row = node('div', '', $('brandAllRows'));
    row.className = 'brand-row';
    row.dataset.platform = platform;
    const mark = node('span', '', row);
    mark.className = 'brand-mark';
    mark.dataset.platform = platform;
    mark.setAttribute('aria-hidden', 'true');
    const logo = node('img', '', mark);
    logo.src = `../icons/platforms/${platform}.svg`;
    logo.alt = '';
    const copy = node('div', '', row);
    copy.className = 'brand-row-copy';
    const heading = node('div', '', copy);
    heading.className = 'brand-row-heading';
    const label = node('strong', platform === 'meta' ? 'Meta' : platform === 'google' ? 'Google Ads' : details.label, heading);
    const pixel = node('span', '', heading);
    pixel.className = 'brand-pixel-state';
    pixel.hidden = true;
    const detailLine = node('div', '', copy);
    detailLine.className = 'brand-row-detail';
    const subtitle = node('span', '', detailLine);
    const state = node('span', '', heading);
    state.className = 'brand-state';
    const statusIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    statusIcon.classList.add('icon');
    statusIcon.setAttribute('aria-hidden', 'true');
    const statusGlyph = document.createElementNS(statusIcon.namespaceURI, 'use');
    statusIcon.append(statusGlyph);
    state.append(statusIcon);
    const statusLabel = node('span', '', state);
    platformRows.set(platform, { label, subtitle, state, statusGlyph, statusLabel });
    const pixelId = node('div', '', copy);
    pixelId.className = 'brand-row-pixel-id';
    pixelId.hidden = true;
    trackingRows.set(platform, { row, pixel, pixelId });
    const shortcut = button('Open', () => launch(platform));
    shortcut.className = 'tool-control brand-open';
    shortcut.title = details.filters;
    shortcut.setAttribute('aria-label', 'Open ' + details.label);
    row.append(shortcut);
    if (['tiktok', 'snapchat', 'x'].includes(platform)) platformOverflow(row, platform, details.label, platform === 'x' ? xSearch : brand, launch);
  }
  $('brandOpenAll').onclick = () => launch('all').catch((error) => report(error.message));
  $('open-selected').onclick = async () => {
    if (disposed) return;
    try {
      const search = filters();
      for (const id of [...selected].slice(0, 10)) await chrome.tabs.create({ active: false, url: metaUrl({ ...search, pageId: id }) });
      report(selected.size > 10 ? 'Opened the first 10 selected Pages.' : 'Opened selected Pages.');
    } catch (error) { report(error.message); }
  };
  const refresh = button('Revalidate', () => run(true));
  refresh.hidden = true;
  $('cancel').before(refresh);
  $('discover').onclick = () => run(false).catch((error) => report(error.message));
  $('cancel').onclick = () => controller?.abort();

  async function run(force) {
    if (controller || disposed) return;
    const search = filters();
    const currentBrand = brand();
    const cacheIdentity = JSON.stringify([identity.website, currentBrand, search, mapping, identity.profiles, identity.names, identity.products]);
    const cache = (await chrome.storage.session.get(discoveryCacheKey))[discoveryCacheKey];
    if (disposed) return;
    if (!force && cache?.key === cacheIdentity && Date.now() - cache.at < 15 * 60000) {
      render(cache.results);
      report('Showing cached discovery. Revalidate to sample again.');
      refresh.hidden = false;
      return;
    }
    const { adLibraryIntelligence = true } = await chrome.storage.sync.get('adLibraryIntelligence');
    if (!adLibraryIntelligence) return report('Enable Ad Library Intelligence in Settings to sample Meta ads.');
    if (controller || disposed) return;
    controller = new AbortController();
    $('discover').setAttribute('aria-disabled', 'true');
    $('discover').setAttribute('aria-busy', 'true');
    refresh.disabled = true;
    $('cancel').hidden = false;
    try {
      await navigator.locks.request('find-brand-discovery', { ifAvailable: true }, async (lock) => {
        if (!lock) return report('Discovery is already running in another window.');
        const result = await discover({ identity, mapping, brand: currentBrand, filters: search, signal: controller.signal,
          progress(results, message) { if (!disposed) { render(results); report(message); } } });
        if (disposed) return;
        render(result.results);
        report(result.message);
        refresh.hidden = false;
        if (result.complete) await chrome.storage.session.set({ [discoveryCacheKey]:
          { key: cacheIdentity, at: Date.now(), results: result.results.slice(0, 30) } });
      });
    } catch (error) { if (!disposed) report(error.message); }
    finally {
      controller = undefined;
      if (!disposed) {
        $('discover').removeAttribute('aria-disabled');
        $('discover').removeAttribute('aria-busy');
        refresh.disabled = false;
        $('cancel').hidden = true;
      }
    }
  }

  render();
  return {
    tracking(enabled) {
      const version = ++trackingGeneration;
      stopTracking?.();
      stopTracking = undefined;
      const status = $('brandPixelStatus');
      status.hidden = !enabled;
      status.textContent = enabled ? 'Detecting pixels…' : '';
      if (!enabled) return;
      const request = restricted ? null : { action: 'findBrandPixelScan', tabId: tab.id, documentId,
        origin: new URL(tab.url).origin };
      const initialScan = request && chrome.runtime.sendMessage({ ...request, force: false }).catch(() => null);
      loadTracking().then(({ mountTracking }) => {
        if (version === trackingGeneration && !disposed) {
          stopTracking = mountTracking({ request, initialScan, restricted, rows: trackingRows, details: trackingDetails });
        }
      }).catch(() => {
        if (version === trackingGeneration && !disposed) {
          status.textContent = 'Unable to inspect pixels';
        }
      });
    },
    dispose() { disposed = true; trackingGeneration += 1; stopTracking?.(); controller?.abort(); },
  };
}
