import { libraryContext, sameSearch, searchLabel } from '../src/core/context.js';
import { LIMITS } from '../src/analytics/normalize.js';
import { element, panel } from './research-panel.js';

export function showResearchPanel(tab, initial, settings) {
  const main = panel('Ad Library Intelligence', 'Advertiser and keyword research');
  const card = element('section', null, { class: 'card research-panel' });
  const title = element('h2', searchLabel(initial));
  const details = element('p', '');
  const select = element('select', null, { id: 'researchLimit' });
  const hint = element('p', 'Analyze Ads loads and reads results from this tab up to your selected limit.');
  const analyze = element('button', 'Analyze Ads', { type: 'button' });
  const overview = element('button', 'Open Analytics Dashboard', { type: 'button', class: 'secondary' });
  const saved = element('button', 'Saved Research', { type: 'button', class: 'secondary' });
  const reported = element('p', 'Meta-reported result count: unavailable from the URL.');
  const progress = element('p', 'Ready', { role: 'status' });
  const stop = element('button', 'Stop', { type: 'button', class: 'secondary', hidden: '' });
  const brand = element('input', null, { type: 'checkbox' });
  brand.checked = settings.adsLibraryBrandTab;
  brand.onchange = () => chrome.storage.sync.set({ adsLibraryBrandTab: brand.checked });
  const brandLabel = element('label', ' Open brands in their Ad Library');
  brandLabel.prepend(brand);
  const collection = element('div', null, { class: 'research-controls' });
  for (const [limit, label] of Object.entries(LIMITS)) select.append(element('option', `${Number(limit).toLocaleString()} Ads — ${label}`, { value: limit }));
  let context = initial;
  function refreshContext() {
    title.textContent = searchLabel(context);
    details.textContent = context ? [
      context.type === 'advertiser' ? 'Advertiser research' : context.type === 'keyword' ? 'Keyword research' : 'Browse',
      `Country: ${context.country || 'unknown'}`,
      ...Object.entries(context.filters).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`),
    ].join(' / ') : 'Return to Meta Ad Library to start research.';
    analyze.disabled = !context;
  }
  function dashboard(view, withSource = false) {
    const url = new URL(chrome.runtime.getURL('ui/analytics.html'));
    url.searchParams.set('view', view);
    if (withSource && context) {
      url.searchParams.set('tab', String(tab.id));
      url.searchParams.set('source', context.url);
      url.searchParams.set('limit', select.value);
      url.searchParams.set('auto', '1');
    }
    chrome.tabs.create({ url: url.href });
  }
  const onTabUpdate = (tabId, change, updated) => {
    if (tabId !== tab.id || !change.url) return;
    context = libraryContext(updated.url);
    refreshContext();
    renderProgress(lastRun);
  };
  const stopKey = `researchStop:${tab.id}`;
  const progressKey = `researchProgress:${tab.id}`;
  let lastRun;
  function renderProgress(run) {
    lastRun = run;
    if (!sameSearch(context, libraryContext(run?.source))) run = null;
    stop.hidden = run?.status !== 'collecting';
    if (!run) {
      progress.textContent = 'Ready';
      reported.textContent = 'Meta-reported result count: unavailable from the URL.';
      return;
    }
    const elapsed = Math.floor((run.elapsedMs || 0) / 1000);
    const percent = Math.floor(run.count / run.limit * 100);
    progress.textContent = `${run.status} / ${run.count} of ${run.limit} ads / ${run.advertisers} advertisers / ${elapsed}s / ${percent}%`;
    reported.textContent = !Number.isSafeInteger(run.reportedCount) ? 'Meta-reported count unavailable.' :
      `Meta-reported count: ${run.reportedCountApproximate ? 'about ' : ''}${run.reportedCount.toLocaleString()}`;
  }
  stop.onclick = async () => {
    const run = (await chrome.storage.session.get(progressKey))[progressKey];
    if (run?.status === 'collecting' && sameSearch(context, libraryContext(run.source))) await chrome.storage.session.set({ [stopKey]: run.id });
  };
  const onStorageChange = (changes, area) => {
    if (area === 'session' && changes[progressKey]) renderProgress(changes[progressKey].newValue);
    if (area !== 'sync') return;
    if (changes.adsLibraryBrandTab) brand.checked = changes.adsLibraryBrandTab.newValue !== false;
    if (changes.adLibraryIntelligence) collection.hidden = changes.adLibraryIntelligence.newValue === false;
  };
  chrome.tabs.onUpdated.addListener(onTabUpdate);
  chrome.storage.onChanged.addListener(onStorageChange);
  window.addEventListener('pagehide', () => {
    chrome.tabs.onUpdated.removeListener(onTabUpdate);
    chrome.storage.onChanged.removeListener(onStorageChange);
  }, { once: true });
  if (settings.adLibraryIntelligence) {
    chrome.storage.session.get(progressKey).then(async (bag) => {
      const run = bag[progressKey];
      if (run?.status === 'collecting' && run.owner && !await chrome.tabs.get(run.owner).catch(() => null)) {
        renderProgress({ ...run, status: 'interrupted' });
      } else renderProgress(run);
    });
  }
  analyze.onclick = () => dashboard('import', true);
  overview.onclick = () => dashboard('overview');
  saved.onclick = () => dashboard('saved');
  const label = element('label', 'Collection limit', { for: 'researchLimit' });
  collection.append(reported, label, select, analyze, hint, progress, stop, overview, saved);
  collection.hidden = !settings.adLibraryIntelligence;
  card.append(title, details, collection, brandLabel);
  main.append(card);
  refreshContext();
}
