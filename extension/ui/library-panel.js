import { libraryContext, sameSearch, searchLabel } from '../src/core/context.js';
import { LIMITS } from '../src/analytics/normalize.js';
import { actionRow, connectSegments, element, panel } from './research-panel.js';

export function showResearchPanel(tab, initial, settings) {
  const main = panel();
  const workspace = document.getElementById('workspaceBar');
  const navigation = workspace.querySelector('nav');
  navigation.replaceChildren();
  workspace.querySelector('#accountContext').hidden = true;
  navigation.setAttribute('aria-label', 'Ad Library tools');
  const researchTab = element('button', 'Research', { type: 'button', 'aria-controls': 'libraryResearch' });
  const downloadsTab = element('button', 'Creative Downloads', { type: 'button', 'aria-controls': 'libraryDownloads' });
  navigation.append(researchTab, downloadsTab);
  const card = element('section', null, { class: 'research-panel', id: 'libraryResearch' });
  const title = element('h1', searchLabel(initial));
  const details = element('p', '', { class: 'hint' });
  const source = element('div', null, { class: 'card research-source' });
  source.append(title, details);
  const select = element('select', null, { id: 'researchLimit' });
  const hint = element('p', 'Reads the loaded and successive results on this tab.', { class: 'hint' });
  const analyze = element('button', 'Analyze Ads', { type: 'button', class: 'primary' });
  const overview = actionRow('library', 'Open Analytics Dashboard', 'Explore advertisers, copy and creative formats');
  const saved = actionRow('presets', 'Saved Research', 'Reopen and compare locally saved samples');
  const discovery = actionRow('budget', 'Top Ads', 'Rank ads by days since launch');
  const reported = element('p', '', { class: 'hint', hidden: '' });
  const progress = element('div', '', { role: 'status', class: 'status', hidden: '' });
  const runText = element('span', '');
  const dots = element('span', null, { class: 'adops-dots', 'aria-hidden': 'true', hidden: '' });
  progress.append(runText, dots);
  const stop = element('button', 'Stop', { type: 'button', class: 'secondary', hidden: '' });
  const brand = element('input', null, { type: 'checkbox' });
  brand.checked = settings.adsLibraryBrandTab;
  brand.onchange = () => chrome.storage.sync.set({ adsLibraryBrandTab: brand.checked });
  const brandLabel = element('label', ' Open brands in their Ad Library', { class: 'inline-checkbox' });
  brandLabel.prepend(brand);
  const collection = element('div', null, { class: 'research-controls' });
  const disabled = element('p', 'Ad Library Intelligence is off in Feature Management.', { class: 'notice' });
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
    const collecting = run?.status === 'collecting';
    stop.hidden = !collecting;
    analyze.disabled = collecting || !context;
    select.disabled = collecting;
    progress.hidden = !run;
    dots.hidden = !collecting;
    reported.hidden = !Number.isSafeInteger(run?.reportedCount);
    if (!run) {
      runText.textContent = '';
      reported.textContent = '';
      return;
    }
    const count = `${run.count} of ${run.limit} ads`;
    const label = { collecting: 'Collecting', exhausted: 'Results exhausted', partial: 'Partial collection', completed: 'Completed',
      stopped: 'Stopped', error: 'Collection failed', interrupted: 'Interrupted', 'access limited': 'Access limited' }[run.status] || 'Collection ended';
    const elapsed = Number.isFinite(run.elapsedMs) ? `${Math.floor(run.elapsedMs / 1000)}s` : '';
    runText.textContent = [label, count, elapsed, run.reason].filter(Boolean).join(' / ');
    if (!reported.hidden) reported.textContent =
      `Meta reports ${run.reportedCountApproximate ? 'about ' : ''}${run.reportedCount.toLocaleString()} results.`;
  }
  stop.onclick = async () => {
    const run = (await chrome.storage.session.get(progressKey))[progressKey];
    if (run?.status === 'collecting' && sameSearch(context, libraryContext(run.source))) await chrome.storage.session.set({ [stopKey]: run.id });
  };
  const onStorageChange = (changes, area) => {
    if (area === 'session' && changes[progressKey]) renderProgress(changes[progressKey].newValue);
    if (area !== 'sync') return;
    if (changes.adsLibraryBrandTab) brand.checked = changes.adsLibraryBrandTab.newValue !== false;
    if (changes.adLibraryIntelligence) {
      collection.hidden = changes.adLibraryIntelligence.newValue === false;
      disabled.hidden = !collection.hidden;
    }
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
  discovery.onclick = () => dashboard('top-ads');
  const label = element('label', 'Collection limit', { for: 'researchLimit' });
  label.append(select);
  const controls = element('div', null, { class: 'research-toolbar' });
  controls.append(label, analyze, stop);
  const actions = element('div', null, { class: 'actions' });
  actions.append(overview, saved, discovery);
  collection.append(controls, hint, progress, reported, actions);
  collection.hidden = !settings.adLibraryIntelligence;
  disabled.hidden = settings.adLibraryIntelligence;
  card.append(source, collection, disabled, brandLabel);
  const downloads = element('section', null, { id: 'libraryDownloads', class: 'card downloads-panel' });
  const preferences = actionRow('download', 'Download preferences', 'Set video quality, file names and download locations');
  preferences.onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('ui/options.html#adlibrary-downloads') });
  downloads.append(element('h1', 'Creative Downloads'),
    element('p', 'Use the download button on an Ad Library card to save its images, videos, or carousel media.'),
    preferences);
  main.append(card, downloads);
  connectSegments([[researchTab, card], [downloadsTab, downloads]]);
  workspace.hidden = false;
  refreshContext();
}
